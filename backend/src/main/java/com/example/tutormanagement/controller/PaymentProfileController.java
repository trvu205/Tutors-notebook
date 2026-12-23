/**
 * ============================================================
 * FILE: backend/src/main/java/com/example/tutormanagement/controller/PaymentProfileController.java
 * ============================================================
 * 🎯 CHỨC NĂNG (chỉ TEACHER — getCurrentTeacherId() trả 403 với STUDENT):
 *    + `GET  /api/teacher/payment-profile`: Thông tin in trên phiếu học phí.
 *    + `PUT  /api/teacher/payment-profile`: Cập nhật tên, SĐT, ngân hàng, câu kết.
 *    + `POST /api/teacher/payment-profile/qr`: Tải ảnh QR chuyển khoản (multipart "file").
 *    + `GET  /api/teacher/payment-profile/qr`: Lấy ảnh QR (FE tải qua axios có JWT rồi tạo blob URL).
 *    + `DELETE /api/teacher/payment-profile/qr`: Gỡ ảnh QR.
 *
 * 🔗 MỐI QUAN HỆ & LUỒNG DỮ LIỆU:
 *    - Nhận vào từ: paymentProfileApi.js (Frontend: trang Cài đặt, hộp thoại Phiếu học phí).
 *    - Gọi: PaymentProfileService.
 * ============================================================
 */
package com.example.tutormanagement.controller;

import com.example.tutormanagement.dto.payment.PaymentProfileRequest;
import com.example.tutormanagement.dto.payment.PaymentProfileResponse;
import com.example.tutormanagement.security.CurrentUserProvider;
import com.example.tutormanagement.service.PaymentProfileService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.core.io.Resource;
import org.springframework.http.CacheControl;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequestMapping("/api/teacher/payment-profile")
@RequiredArgsConstructor
public class PaymentProfileController {

    private final PaymentProfileService paymentProfileService;
    private final CurrentUserProvider currentUserProvider;

    @GetMapping
    public ResponseEntity<PaymentProfileResponse> get() {
        return ResponseEntity.ok(paymentProfileService.get(currentUserProvider.getCurrentTeacherId()));
    }

    @PutMapping
    public ResponseEntity<PaymentProfileResponse> update(@Valid @RequestBody PaymentProfileRequest request) {
        return ResponseEntity.ok(paymentProfileService.update(currentUserProvider.getCurrentTeacherId(), request));
    }

    @PostMapping(value = "/qr", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<PaymentProfileResponse> uploadQr(@RequestPart("file") MultipartFile file) {
        return ResponseEntity.ok(paymentProfileService.uploadQr(currentUserProvider.getCurrentTeacherId(), file));
    }

    @GetMapping("/qr")
    public ResponseEntity<Resource> getQr() {
        PaymentProfileService.QrImage qr = paymentProfileService.loadQr(currentUserProvider.getCurrentTeacherId());
        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType(qr.contentType()))
                .cacheControl(CacheControl.noStore())
                .body(qr.resource());
    }

    @DeleteMapping("/qr")
    public ResponseEntity<PaymentProfileResponse> deleteQr() {
        return ResponseEntity.ok(paymentProfileService.deleteQr(currentUserProvider.getCurrentTeacherId()));
    }
}
