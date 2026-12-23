/**
 * ============================================================
 * FILE: backend/src/main/java/com/example/tutormanagement/service/PaymentProfileService.java
 * ============================================================
 * 🎯 CHỨC NĂNG:
 *    - Lưu thông tin giáo viên in trên phiếu học phí: tên hiển thị, SĐT, ngân hàng, số tài khoản,
 *      chủ tài khoản, câu kết mặc định.
 *    - Quản lý ảnh QR chuyển khoản do giáo viên tự tải lên (PNG/JPG, tối đa 2MB). QR tĩnh, không gắn
 *      số tiền: phụ huynh tự nhập số tiền khi chuyển khoản.
 *
 * 🔗 MỐI QUAN HỆ & LUỒNG DỮ LIỆU:
 *    - Nhận vào từ: PaymentProfileController (teacherId lấy từ CurrentUserProvider).
 *    - Gọi: TeacherRepository, FileStorageService (lưu/đọc/xóa file ảnh QR trong thư mục uploads).
 *    - Luồng: Trang Cài đặt (FE) ➔ Controller ➔ Service cập nhật bảng teachers ➔ Phiếu học phí đọc lại để hiển thị.
 * ============================================================
 */
package com.example.tutormanagement.service;

import com.example.tutormanagement.dto.payment.PaymentProfileRequest;
import com.example.tutormanagement.dto.payment.PaymentProfileResponse;
import com.example.tutormanagement.entity.Teacher;
import com.example.tutormanagement.exception.BadRequestException;
import com.example.tutormanagement.exception.ResourceNotFoundException;
import com.example.tutormanagement.repository.TeacherRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.core.io.Resource;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;
import java.util.Locale;

@Service
@RequiredArgsConstructor
@Transactional
public class PaymentProfileService {

    private static final long MAX_QR_BYTES = 2L * 1024 * 1024;

    private final TeacherRepository teacherRepository;
    private final FileStorageService fileStorageService;

    public record QrImage(Resource resource, String contentType) {}

    @Transactional(readOnly = true)
    public PaymentProfileResponse get(Long teacherId) {
        return PaymentProfileResponse.fromEntity(findTeacher(teacherId));
    }

    public PaymentProfileResponse update(Long teacherId, PaymentProfileRequest req) {
        Teacher teacher = lockTeacher(teacherId);
        teacher.setSlipDisplayName(req.getDisplayName().trim());
        teacher.setSlipPhone(req.getPhone().trim());
        teacher.setBankName(blankToNull(req.getBankName()));
        teacher.setBankAccountNo(blankToNull(req.getBankAccountNo()));
        teacher.setBankAccountName(blankToNull(req.getBankAccountName()));
        teacher.setSlipClosingNote(blankToNull(req.getClosingNote()));
        return PaymentProfileResponse.fromEntity(teacher);
    }

    public PaymentProfileResponse uploadQr(Long teacherId, MultipartFile file) {
        if (file == null || file.isEmpty()) {
            throw new BadRequestException("Chưa chọn ảnh QR");
        }
        String name = file.getOriginalFilename() == null ? "" : file.getOriginalFilename().toLowerCase(Locale.ROOT);
        if (!(name.endsWith(".png") || name.endsWith(".jpg") || name.endsWith(".jpeg"))) {
            throw new BadRequestException("Ảnh QR phải là file PNG hoặc JPG");
        }
        if (file.getSize() > MAX_QR_BYTES) {
            throw new BadRequestException("Ảnh QR tối đa 2MB");
        }

        Teacher teacher = lockTeacher(teacherId);
        String oldFile = teacher.getPaymentQrFile();
        String stored = fileStorageService.store(file); // kiểm tra chữ ký file thật (PNG/JPG)
        fileStorageService.deleteOnRollback(stored);
        teacher.setPaymentQrFile(stored);
        fileStorageService.deleteAfterCommit(oldFile == null ? List.of() : List.of(oldFile));
        return PaymentProfileResponse.fromEntity(teacher);
    }

    @Transactional(readOnly = true)
    public QrImage loadQr(Long teacherId) {
        String file = findTeacher(teacherId).getPaymentQrFile();
        if (file == null) {
            throw new ResourceNotFoundException("Chưa tải ảnh QR");
        }
        String contentType = file.toLowerCase(Locale.ROOT).endsWith(".png") ? "image/png" : "image/jpeg";
        return new QrImage(fileStorageService.load(file), contentType);
    }

    public PaymentProfileResponse deleteQr(Long teacherId) {
        Teacher teacher = lockTeacher(teacherId);
        String oldFile = teacher.getPaymentQrFile();
        teacher.setPaymentQrFile(null);
        fileStorageService.deleteAfterCommit(oldFile == null ? List.of() : List.of(oldFile));
        return PaymentProfileResponse.fromEntity(teacher);
    }

    private Teacher findTeacher(Long teacherId) {
        return teacherRepository.findById(teacherId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy giáo viên"));
    }

    private Teacher lockTeacher(Long teacherId) {
        return teacherRepository.findLockedById(teacherId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy giáo viên"));
    }

    private static String blankToNull(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }
}
