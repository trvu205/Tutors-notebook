/**
 * ============================================================
 * FILE: backend/src/main/java/com/example/tutormanagement/service/FileStorageService.java
 * ============================================================
 * 🎯 CHỨC NĂNG:
 *    - Quản lý việc lưu trữ và đọc file upload (ảnh QR thanh toán, file đề bài, bài nộp):
 *      + Giới hạn định dạng cho phép: pdf, doc, docx, jpg, jpeg, png (kiểm tra cả chữ ký nội dung file).
 *      + Bảo mật: Đổi tên file thành UUID ngẫu nhiên + đuôi mở rộng gốc, không dùng tên người dùng gửi lên.
 *      + Nội dung file lưu trong bảng MySQL `stored_files` (ổ đĩa Render gói Free bị xóa mỗi lần
 *        restart/deploy làm ảnh QR, bài nộp biến mất).
 *      + File cũ còn nằm trên đĩa (`uploads/`, trước khi chuyển sang DB) vẫn đọc được.
 *      + Hạn mức dung lượng upload mỗi tài khoản mỗi ngày (FILE_DAILY_QUOTA_MB), vượt thì trả 429.
 *
 * 🔗 MỐI QUAN HỆ & LUỒNG DỮ LIỆU:
 *    - Nhận vào từ: SubmissionService, AssignmentService, PaymentProfileService, StudentService, AiDocumentReader.
 *    - Tương tác với: StoredFileRepository (bảng stored_files); thư mục `uploads/` chỉ để đọc/xóa file cũ.
 *    - Luồng dữ liệu: Client gửi MultipartFile ➔ kiểm tra đuôi + chữ ký ➔ lưu bytes vào stored_files
 *      ➔ trả về tên file (storedFileName) để các bảng nghiệp vụ lưu lại.
 * ============================================================
 */
package com.example.tutormanagement.service;

import com.example.tutormanagement.entity.StoredFile;
import com.example.tutormanagement.entity.Student;
import com.example.tutormanagement.entity.Teacher;
import com.example.tutormanagement.exception.BadRequestException;
import com.example.tutormanagement.exception.ResourceNotFoundException;
import com.example.tutormanagement.exception.TooManyRequestsException;
import com.example.tutormanagement.repository.StoredFileRepository;
import com.example.tutormanagement.security.AppUserPrincipal;
import com.example.tutormanagement.exception.UnauthorizedException;
import jakarta.persistence.EntityManager;
import jakarta.persistence.LockModeType;
import jakarta.persistence.PersistenceContext;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.core.io.Resource;
import org.springframework.core.io.UrlResource;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.util.StringUtils;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.net.MalformedURLException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.time.Duration;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.Collection;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.UUID;
import java.util.regex.Pattern;

/**
 * Lưu file upload vào MySQL (bảng stored_files).
 * - Tên file lưu = UUID + đuôi file gốc -> không dùng trực tiếp tên người dùng gửi lên.
 * - Chỉ cho phép 1 số định dạng nhất định và nội dung phải khớp chữ ký của định dạng đó.
 * - Mọi lời gọi đều chạy trong transaction của service nghiệp vụ, nên bản ghi file
 *   được ghi/xóa/rollback cùng lúc với bản ghi bài tập, bài nộp, hồ sơ thanh toán.
 */
@Slf4j
@Service
public class FileStorageService {

    private static final Set<String> ALLOWED_EXTENSIONS =
            Set.of("pdf", "doc", "docx", "jpg", "jpeg", "png");
    /** Tên file hợp lệ do chính service này sinh ra: UUID + đuôi. Chặn path traversal khi đọc file cũ trên đĩa. */
    private static final Pattern STORED_NAME = Pattern.compile("[0-9a-fA-F-]{36}(\\.[A-Za-z0-9]{1,5})?");

    private final StoredFileRepository repository;
    @PersistenceContext
    private EntityManager entityManager;
    /** Thư mục file cũ (trước khi chuyển sang DB). Chỉ dùng để đọc và dọn file cũ. */
    private final Path legacyDir;
    /** Hạn mức upload mỗi tài khoản mỗi ngày (MB). Inject qua field để giữ nguyên constructor đang dùng ở test. */
    @Value("${app.file.daily-quota-mb:200}")
    private long dailyQuotaMb;

    public FileStorageService(StoredFileRepository repository,
                              @Value("${app.file.upload-dir}") String uploadDirProperty) {
        this.repository = repository;
        this.legacyDir = resolveUploadDir(uploadDirProperty, Paths.get("").toAbsolutePath());
    }

    /**
     * Đường dẫn tương đối (mặc định ./uploads) luôn được neo vào thư mục backend/:
     * chạy từ gốc dự án (có backend/pom.xml) hay chạy trong backend/ đều dùng CHUNG 1 thư mục.
     */
    static Path resolveUploadDir(String uploadDirProperty, Path workingDir) {
        Path configured = Paths.get(uploadDirProperty);
        if (!configured.isAbsolute()
                && !Files.exists(workingDir.resolve("pom.xml"))
                && Files.exists(workingDir.resolve("backend").resolve("pom.xml"))) {
            configured = workingDir.resolve("backend").resolve(configured);
        }
        return workingDir.resolve(configured).toAbsolutePath().normalize();
    }

    /** Lấy khóa trước lần đọc DB đầu tiên của giao dịch upload, kể cả với MySQL REPEATABLE READ. */
    void lockUploadOwner() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null || !(auth.getPrincipal() instanceof AppUserPrincipal owner)) {
            throw new UnauthorizedException("Vui lòng đăng nhập");
        }
        Object profile = switch (owner.role()) {
            case TEACHER -> entityManager.find(Teacher.class, owner.teacherId(), LockModeType.PESSIMISTIC_WRITE);
            case STUDENT -> entityManager.find(Student.class, owner.studentId(), LockModeType.PESSIMISTIC_WRITE);
        };
        if (profile == null) throw new ResourceNotFoundException("Không tìm thấy hồ sơ tài khoản");
    }

    /** Lưu file, trả về tên file đã lưu (chính là giá trị sẽ ghi vào cột fileUrl / paymentQrFile). */
    @Transactional
    public String store(MultipartFile file) {
        if (file == null || file.isEmpty()) {
            throw new BadRequestException("File nộp bài không được để trống");
        }

        String rawName = file.getOriginalFilename() == null ? "" : file.getOriginalFilename();
        String originalName = StringUtils.cleanPath(rawName);
        String extension = getExtension(originalName);

        if (originalName.isBlank() || rawName.length() > 255 || rawName.chars().anyMatch(Character::isISOControl)) {
            throw new BadRequestException("Tên file không hợp lệ hoặc dài quá 255 ký tự");
        }

        if (!ALLOWED_EXTENSIONS.contains(extension.toLowerCase(Locale.ROOT))) {
            throw new BadRequestException(
                    "Định dạng file không được hỗ trợ. Chỉ chấp nhận: " + ALLOWED_EXTENSIONS);
        }

        Long ownerUserId = currentUserIdOrNull();
        enforceDailyQuota(ownerUserId, file.getSize());

        byte[] data;
        try (var input = file.getInputStream()) {
            data = input.readAllBytes();
        } catch (IOException e) {
            throw new IllegalStateException("Lỗi khi đọc file tải lên", e);
        }
        if (!hasSignature(extension.toLowerCase(Locale.ROOT), data)) {
            throw new BadRequestException("Nội dung file không khớp định dạng " + extension);
        }

        String storedFileName = UUID.randomUUID() + (extension.isEmpty() ? "" : "." + extension);
        repository.save(StoredFile.builder().name(storedFileName).data(data).size(data.length)
                .ownerUserId(ownerUserId).build());
        return storedFileName;
    }

    /**
     * Hạn mức dung lượng upload mỗi tài khoản mỗi ngày (app.file.daily-quota-mb, mặc định 200 MB; <= 0 là tắt).
     * Chặn 1 tài khoản tải file liên tục làm đầy MySQL dùng chung cho mọi giáo viên.
     */
    private void enforceDailyQuota(Long ownerUserId, long incomingBytes) {
        if (ownerUserId == null || dailyQuotaMb <= 0) return;
        long quotaBytes = dailyQuotaMb * 1024 * 1024;
        LocalDateTime startOfDay = LocalDate.now().atStartOfDay();
        long usedToday = repository.sumSizeByOwnerSince(ownerUserId, startOfDay);
        if (usedToday + incomingBytes > quotaBytes) {
            long untilTomorrow = Duration.between(LocalDateTime.now(), startOfDay.plusDays(1)).toSeconds();
            throw new TooManyRequestsException("Bạn đã tải lên quá " + dailyQuotaMb
                    + " MB hôm nay. Vui lòng thử lại vào ngày mai.", Math.max(1, untilTomorrow));
        }
    }

    // Upload luôn đi qua API đã đăng nhập; ngoài request (VD test đơn vị) thì không tính hạn mức
    private static Long currentUserIdOrNull() {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        return authentication != null && authentication.getPrincipal() instanceof AppUserPrincipal principal
                ? principal.userId() : null;
    }

    /** Đọc lại file theo tên đã lưu: ưu tiên DB, sau đó tới file cũ còn trên đĩa. */
    @Transactional(readOnly = true)
    public Resource load(String storedFileName) {
        requireValidName(storedFileName);
        var stored = repository.findById(storedFileName);
        if (stored.isPresent()) {
            byte[] data = stored.get().getData();
            return new ByteArrayResource(data) {
                @Override public String getFilename() { return storedFileName; }
            };
        }
        try {
            Resource legacy = new UrlResource(legacyDir.resolve(storedFileName).toUri());
            if (legacy.exists() && legacy.isReadable()) {
                return legacy;
            }
        } catch (MalformedURLException ignored) {
            // rơi xuống báo không tìm thấy
        }
        throw new ResourceNotFoundException("Không tìm thấy file trên server");
    }

    /**
     * Xóa các file khi xóa bài tập / bài nộp / ảnh QR. Bản ghi trong DB bị xóa trong cùng transaction
     * (rollback thì file vẫn còn). File cũ trên đĩa chỉ bị xóa sau khi transaction commit thành công.
     */
    @Transactional
    public void deleteAfterCommit(Collection<String> storedFileNames) {
        List<String> names = storedFileNames.stream()
                .filter(n -> n != null && STORED_NAME.matcher(n).matches())
                .toList();
        if (names.isEmpty()) {
            return;
        }
        repository.deleteAllByIdInBatch(names);
        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCommit() {
                    names.forEach(FileStorageService.this::deleteLegacyQuietly);
                }
            });
        } else {
            names.forEach(this::deleteLegacyQuietly);
        }
    }

    /**
     * Giữ để tương thích với các service đang gọi. File được lưu trong cùng transaction với bản ghi
     * nghiệp vụ, nên khi transaction rollback thì bản ghi file cũng tự rollback - không còn file mồ côi.
     */
    public void deleteOnRollback(String storedFileName) {
        // không cần làm gì
    }

    private void deleteLegacyQuietly(String storedFileName) {
        try {
            Files.deleteIfExists(legacyDir.resolve(storedFileName));
        } catch (Exception e) {
            log.warn("Không xóa được file cũ {}: {}", storedFileName, e.getMessage());
        }
    }

    private static void requireValidName(String storedFileName) {
        if (storedFileName == null || !STORED_NAME.matcher(storedFileName).matches()) {
            throw new BadRequestException("Đường dẫn file không hợp lệ");
        }
    }

    private String getExtension(String fileName) {
        int dotIndex = fileName.lastIndexOf('.');
        return dotIndex == -1 ? "" : fileName.substring(dotIndex + 1);
    }

    private boolean hasSignature(String extension, byte[] bytes) {
        int[] expected = switch (extension) {
            case "pdf" -> new int[]{0x25,0x50,0x44,0x46,0x2d};
            case "png" -> new int[]{0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a};
            case "jpg", "jpeg" -> new int[]{0xff,0xd8,0xff};
            case "doc" -> new int[]{0xd0,0xcf,0x11,0xe0,0xa1,0xb1,0x1a,0xe1};
            case "docx" -> new int[]{0x50,0x4b,0x03,0x04};
            default -> new int[0];
        };
        if (expected.length == 0 || bytes.length < expected.length) return false;
        for (int i = 0; i < expected.length; i++) if ((bytes[i] & 0xff) != expected[i]) return false;
        return true;
    }
}
