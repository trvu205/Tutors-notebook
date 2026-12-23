/**
 * ============================================================
 * FILE: backend/src/main/java/com/example/tutormanagement/controller/ClassSessionController.java
 * ============================================================
 * 🎯 CHỨC NĂNG:
 *    - REST Controller xử lý ghi nhận và theo dõi các buổi học:
 *      + `GET /api/sessions`: Lấy danh sách tổng hợp tất cả các buổi dạy của giáo viên (dùng cho Thời khóa biểu tuần).
 *      + `GET /api/students/{studentId}/sessions`: Lấy lịch sử buổi học của một học sinh cụ thể.
 *      + `POST /api/students/{studentId}/sessions`: Điểm danh và ghi chép nội dung buổi học mới.
 *      + `POST /api/students/{studentId}/sessions/bulk`: Ghi nhiều buổi một lần (nhiều ngày, cùng giờ/môn).
 *      + `PUT /api/sessions/{id}`: Sửa ngày học, giờ, thời lượng và ghi chú.
 *      + `DELETE /api/sessions/{id}`: Xóa buổi học (tự động điều chỉnh giảm số buổi trong học phí).
 *
 * 🔗 MỐI QUAN HỆ & LUỒNG DỮ LIỆU:
 *    - Nhận vào từ: `sessionApi.js` (Frontend).
 *    - Cung cấp cho: Gọi `ClassSessionService` xử lý nghiệp vụ, kiểm tra quyền sở hữu và lưu DB.
 *    - Luồng dữ liệu: sessionApi (FE) ➔ ClassSessionController ➔ ClassSessionService ➔ ClassSessionRepository.
 * ============================================================
 */
package com.example.tutormanagement.controller;

import com.example.tutormanagement.dto.session.ClassSessionBulkRequest;
import com.example.tutormanagement.dto.session.ClassSessionBulkResponse;
import com.example.tutormanagement.dto.session.ClassSessionOverviewResponse;
import com.example.tutormanagement.dto.session.ClassSessionRequest;
import com.example.tutormanagement.dto.session.ClassSessionResponse;
import com.example.tutormanagement.security.CurrentUserProvider;
import com.example.tutormanagement.service.ClassSessionService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequiredArgsConstructor
public class ClassSessionController {

    private final ClassSessionService classSessionService;
    private final CurrentUserProvider currentUserProvider;

    @GetMapping("/api/students/{studentId}/sessions")
    public ResponseEntity<List<ClassSessionResponse>> getAll(@PathVariable Long studentId) {
        Long teacherId = currentUserProvider.getCurrentTeacherId();
        return ResponseEntity.ok(classSessionService.getAllForStudent(studentId, teacherId));
    }

    @PostMapping("/api/students/{studentId}/sessions")
    public ResponseEntity<ClassSessionResponse> create(
            @PathVariable Long studentId, @Valid @RequestBody ClassSessionRequest request) {
        Long teacherId = currentUserProvider.getCurrentTeacherId();
        ClassSessionResponse created = classSessionService.create(studentId, request, teacherId);
        return ResponseEntity.status(HttpStatus.CREATED).body(created);
    }

    @PostMapping("/api/students/{studentId}/sessions/bulk")
    public ResponseEntity<ClassSessionBulkResponse> createBulk(
            @PathVariable Long studentId, @Valid @RequestBody ClassSessionBulkRequest request) {
        Long teacherId = currentUserProvider.getCurrentTeacherId();
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(classSessionService.createBulk(studentId, request, teacherId));
    }

    @GetMapping("/api/sessions")
    public ResponseEntity<List<ClassSessionOverviewResponse>> getAllForTeacher() {
        Long teacherId = currentUserProvider.getCurrentTeacherId();
        return ResponseEntity.ok(classSessionService.getOverviewForTeacher(teacherId));
    }

    @PutMapping("/api/sessions/{id}")
    public ResponseEntity<ClassSessionResponse> update(
            @PathVariable Long id, @Valid @RequestBody ClassSessionRequest request) {
        Long teacherId = currentUserProvider.getCurrentTeacherId();
        return ResponseEntity.ok(classSessionService.update(id, request, teacherId));
    }

    @DeleteMapping("/api/sessions/{id}")
    public ResponseEntity<Void> delete(@PathVariable Long id) {
        Long teacherId = currentUserProvider.getCurrentTeacherId();
        classSessionService.delete(id, teacherId);
        return ResponseEntity.noContent().build();
    }
}
