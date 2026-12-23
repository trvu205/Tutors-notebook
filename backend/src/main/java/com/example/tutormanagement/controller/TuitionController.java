/**
 * ============================================================
 * FILE: backend/src/main/java/com/example/tutormanagement/controller/TuitionController.java
 * ============================================================
 * 🎯 CHỨC NĂNG:
 *    - REST Controller xử lý tính toán và quản lý trạng thái học phí:
 *      + `GET /api/students/{id}/tuition`: Tính học phí cho 1 học sinh theo tháng (Số buổi * Giá/buổi).
 *      + `PUT /api/students/{id}/tuition`: Đánh dấu trạng thái "Đã đóng tiền" (paid=true) hoặc "Chưa đóng".
 *      + `GET /api/tuition/summary`: Tổng hợp toàn bộ số tiền dự kiến thu, thực thu, còn nợ của tất cả học sinh trong tháng.
 *
 * 🔗 MỐI QUAN HỆ & LUỒNG DỮ LIỆU:
 *    - Nhận vào từ: `tuitionApi.js` (Frontend).
 *    - Cung cấp cho: Gọi `TuitionService` để truy vấn CSDL và tính toán số học phí.
 *    - Luồng dữ liệu: tuitionApi (FE) ➔ TuitionController ➔ TuitionService (kết hợp ClassSessionRepository & TuitionPaymentRepository) ➔ Trả về DTO TuitionResponse.
 * ============================================================
 */
package com.example.tutormanagement.controller;

import com.example.tutormanagement.dto.tuition.TuitionPaymentUpdateRequest;
import com.example.tutormanagement.dto.tuition.TuitionResponse;
import com.example.tutormanagement.security.CurrentUserProvider;
import com.example.tutormanagement.service.TuitionService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.YearMonth;
import java.util.List;

@RestController
@RequiredArgsConstructor
public class TuitionController {

    private final TuitionService tuitionService;
    private final CurrentUserProvider currentUserProvider;

    // GET /api/students/{id}/tuition?year=2026&month=9  (bỏ trống -> mặc định tháng hiện tại)
    @GetMapping("/api/students/{id}/tuition")
    public ResponseEntity<TuitionResponse> getForStudent(
            @PathVariable Long id,
            @RequestParam(required = false) Integer year,
            @RequestParam(required = false) Integer month) {
        Long teacherId = currentUserProvider.getCurrentTeacherId();
        YearMonth ym = resolveYearMonth(year, month);
        return ResponseEntity.ok(tuitionService.getForStudent(id, teacherId, ym.getYear(), ym.getMonthValue()));
    }

    // PUT /api/students/{id}/tuition?year=&month=   body: { "paid": true }
    @PutMapping("/api/students/{id}/tuition")
    public ResponseEntity<TuitionResponse> markPaid(
            @PathVariable Long id,
            @RequestParam(required = false) Integer year,
            @RequestParam(required = false) Integer month,
            @Valid @RequestBody TuitionPaymentUpdateRequest req) {
        Long teacherId = currentUserProvider.getCurrentTeacherId();
        YearMonth ym = resolveYearMonth(year, month);
        return ResponseEntity.ok(tuitionService.markPaid(id, teacherId, ym.getYear(), ym.getMonthValue(), req));
    }

    // GET /api/tuition/summary?year=&month=  -> học phí tất cả học sinh của teacher trong 1 tháng
    @GetMapping("/api/tuition/summary")
    public ResponseEntity<List<TuitionResponse>> getSummary(
            @RequestParam(required = false) Integer year,
            @RequestParam(required = false) Integer month) {
        Long teacherId = currentUserProvider.getCurrentTeacherId();
        YearMonth ym = resolveYearMonth(year, month);
        return ResponseEntity.ok(tuitionService.getSummaryForTeacher(teacherId, ym.getYear(), ym.getMonthValue()));
    }

    private YearMonth resolveYearMonth(Integer year, Integer month) {
        return (year == null || month == null) ? YearMonth.now() : YearMonth.of(year, month);
    }
}