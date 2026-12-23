package com.example.tutormanagement.service.ai;

/**
 * Một phần nội dung gửi cho AI: hoặc đoạn chữ, hoặc file nhị phân (PDF/ảnh) để model tự đọc.
 * Mỗi part chỉ mang đúng 1 loại dữ liệu.
 */
public record AiPart(String text, String mimeType, byte[] data) {

    public static AiPart text(String text) {
        return new AiPart(text, null, null);
    }

    public static AiPart file(String mimeType, byte[] data) {
        return new AiPart(null, mimeType, data);
    }

    public boolean isFile() {
        return data != null;
    }
}
