package com.example.tutormanagement.service.ai;

import com.example.tutormanagement.exception.BadRequestException;
import com.example.tutormanagement.service.FileStorageService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import javax.xml.stream.XMLInputFactory;
import javax.xml.stream.XMLStreamConstants;
import javax.xml.stream.XMLStreamException;
import javax.xml.stream.XMLStreamReader;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;

/**
 * Bộ đọc tài liệu dùng chung: biến file đã lưu trong uploads/ thành nội dung gửi cho AI.
 * - PDF, JPG, PNG (kể cả PDF scan / ảnh chụp bài viết tay): gửi nguyên file để model đa phương thức tự đọc.
 * - DOCX: trích chữ ngay tại backend (giới hạn kích thước giải nén, chặn DTD/XXE).
 * - DOC đời cũ: không đọc được -> báo rõ để giáo viên chấm/nhập tay.
 */
@Component
@RequiredArgsConstructor
public class AiDocumentReader {

    static final int MAX_EXTRACTED_TEXT = 30_000;
    private static final long MAX_FILE_BYTES = 15L * 1024 * 1024;
    private static final Map<String, String> INLINE_MIME_TYPES = Map.of(
            "pdf", "application/pdf",
            "jpg", "image/jpeg",
            "jpeg", "image/jpeg",
            "png", "image/png");

    private final FileStorageService fileStorageService;

    /** Kết quả đọc 1 file: các part gửi cho AI và cờ "AI có đọc được nội dung không". */
    public record ReadResult(List<AiPart> parts, boolean readable) {}

    /**
     * @param label mô tả vai trò file trong prompt, VD "BÀI LÀM CỦA HỌC SINH" hoặc "TÀI LIỆU ĐỀ BÀI (không phải bài làm)"
     */
    public ReadResult read(String storedFileName, String originalName, String label) {
        String extension = extensionOf(originalName);
        List<AiPart> parts = new ArrayList<>();
        if (INLINE_MIME_TYPES.containsKey(extension)) {
            parts.add(AiPart.text("[" + label + "] File \"" + originalName + "\" đính kèm ngay sau đây — đọc kỹ toàn bộ nội dung."));
            parts.add(AiPart.file(INLINE_MIME_TYPES.get(extension), readBytes(storedFileName)));
            return new ReadResult(parts, true);
        }
        if ("docx".equals(extension)) {
            String text = extractDocxText(readBytes(storedFileName));
            if (text.isBlank()) {
                parts.add(AiPart.text("[" + label + "] File \"" + originalName + "\" không có nội dung chữ."));
                return new ReadResult(parts, false);
            }
            parts.add(AiPart.text("[" + label + "] Nội dung chữ trích từ file \"" + originalName + "\":\n" + text));
            return new ReadResult(parts, true);
        }
        parts.add(AiPart.text("[" + label + "] File \"" + originalName + "\" ở định dạng AI không đọc được."));
        return new ReadResult(parts, false);
    }

    private byte[] readBytes(String storedFileName) {
        try (InputStream in = fileStorageService.load(storedFileName).getInputStream()) {
            byte[] bytes = in.readNBytes((int) MAX_FILE_BYTES + 1);
            if (bytes.length > MAX_FILE_BYTES) {
                throw new BadRequestException("File quá lớn để gửi cho AI (tối đa 15 MB).");
            }
            return bytes;
        } catch (IOException e) {
            throw new BadRequestException("Không đọc được file trên server.");
        }
    }

    /**
     * DOCX là file ZIP, chữ nằm trong word/document.xml. Trích bằng StAX (tắt DTD/thực thể ngoài),
     * giữ xuống dòng theo đoạn — không cần thêm thư viện Apache POI.
     */
    String extractDocxText(byte[] docxBytes) {
        try (ZipInputStream zip = new ZipInputStream(new ByteArrayInputStream(docxBytes))) {
            ZipEntry entry;
            int entries = 0;
            long expanded = 0;
            while ((entry = zip.getNextEntry()) != null) {
                if (++entries > 1000) throw new BadRequestException("DOCX có quá nhiều thành phần");
                boolean document = "word/document.xml".equals(entry.getName());
                ByteArrayOutputStream xml = new ByteArrayOutputStream();
                byte[] buffer = new byte[8192];
                int count;
                while ((count = zip.read(buffer)) != -1) {
                    expanded += count;
                    if (expanded > 8L * 1024 * 1024) throw new BadRequestException("Nội dung giải nén DOCX vượt giới hạn 8 MB");
                    if (document) xml.write(buffer, 0, count);
                }
                if (document) return parseDocumentXml(xml.toByteArray());
            }
        } catch (IOException | XMLStreamException e) {
            throw new BadRequestException("Không đọc được nội dung DOCX hợp lệ");
        }
        throw new BadRequestException("DOCX không có word/document.xml");
    }

    private String parseDocumentXml(byte[] xml) throws XMLStreamException {
        XMLInputFactory factory = XMLInputFactory.newFactory();
        factory.setProperty(XMLInputFactory.SUPPORT_DTD, false);
        factory.setProperty("javax.xml.stream.isSupportingExternalEntities", false);
        XMLStreamReader reader = factory.createXMLStreamReader(new ByteArrayInputStream(xml), StandardCharsets.UTF_8.name());
        StringBuilder text = new StringBuilder();
        boolean inText = false;
        try {
            while (reader.hasNext() && text.length() < MAX_EXTRACTED_TEXT) {
                int event = reader.next();
                if (event == XMLStreamConstants.DTD) throw new BadRequestException("DOCX chứa DTD không được hỗ trợ");
                if (event == XMLStreamConstants.START_ELEMENT) {
                    String name = reader.getLocalName();
                    inText = "t".equals(name);
                    if ("tab".equals(name)) text.append('\t');
                    if ("br".equals(name)) text.append('\n');
                } else if (event == XMLStreamConstants.CHARACTERS && inText) {
                    String part = reader.getText();
                    text.append(part, 0, Math.min(part.length(), MAX_EXTRACTED_TEXT - text.length()));
                } else if (event == XMLStreamConstants.END_ELEMENT) {
                    if ("p".equals(reader.getLocalName())) text.append('\n');
                    inText = false;
                }
            }
        } finally {
            reader.close();
        }
        return text.toString().strip();
    }

    private static String extensionOf(String fileName) {
        if (fileName == null) return "";
        int dot = fileName.lastIndexOf('.');
        return dot == -1 ? "" : fileName.substring(dot + 1).toLowerCase(Locale.ROOT);
    }
}
