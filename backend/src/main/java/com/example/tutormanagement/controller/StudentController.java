/**
 * ============================================================
 * FILE: backend/src/main/java/com/example/tutormanagement/controller/StudentController.java
 * ============================================================
 * 🎯 CHỨC NĂNG:
 *    - REST Controller xử lý các yêu cầu HTTP quản lý học sinh từ phía Giáo viên (`/api/students`):
 *      + `GET /api/students`: Lấy toàn bộ danh sách học sinh thuộc quyền phụ trách của giáo viên đang đăng nhập.
 *      + `GET /api/students/{id}`: Xem chi tiết 1 học sinh (thông tin cá nhân, môn học, tài khoản).
 *      + `POST /api/students`: Tạo hồ sơ học sinh mới.
 *      + `PUT /api/students/{id}`: Cập nhật thông tin học sinh.
 *      + `DELETE /api/students/{id}`: Xóa học sinh khỏi hệ thống.
 *      + `POST /api/students/{id}/account`: Tạo tài khoản tự động (username/password) cho học sinh.
 *      + `POST /api/students/{id}/account/reset-password`: Cấp lại mật khẩu khi học sinh quên.
 *      + `PUT /api/students/{id}/subjects`: Cập nhật các môn học mà học sinh đăng ký.
 *
 * 🔗 MỐI QUAN HỆ & LUỒNG DỮ LIỆU:
 *    - Nhận vào từ: HTTP Request từ `studentApi.js` (Frontend).
 *    - Cung cấp cho: Gọi `StudentService` xử lý logic nghiệp vụ và trả về DTO `StudentResponse`.
 *    - Luồng dữ liệu: studentApi (FE) ➔ StudentController (xác thực giáo viên qua CurrentUserProvider) ➔ StudentService ➔ StudentRepository ➔ MySQL.
 * ============================================================
 */
package com.example.tutormanagement.controller;

import com.example.tutormanagement.dto.student.StudentAccountResponse;
import com.example.tutormanagement.dto.student.StudentRequest;
import com.example.tutormanagement.dto.student.StudentResponse;
import com.example.tutormanagement.dto.student.StudentSubjectsRequest;
import com.example.tutormanagement.security.CurrentUserProvider;
import com.example.tutormanagement.service.StudentService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/students")
@RequiredArgsConstructor
public class StudentController {

    private final StudentService studentService;
    private final CurrentUserProvider currentUserProvider;

    @GetMapping
    public ResponseEntity<List<StudentResponse>> getAll() {
        Long teacherId = currentUserProvider.getCurrentTeacherId();
        return ResponseEntity.ok(studentService.getAllForTeacher(teacherId));
    }

    @GetMapping("/{id}")
    public ResponseEntity<StudentResponse> getById(@PathVariable Long id) {
        Long teacherId = currentUserProvider.getCurrentTeacherId();
        return ResponseEntity.ok(studentService.getByIdForTeacher(id, teacherId));
    }

    @PostMapping
    public ResponseEntity<StudentResponse> create(@Valid @RequestBody StudentRequest request) {
        Long teacherId = currentUserProvider.getCurrentTeacherId();
        StudentResponse created = studentService.create(request, teacherId);
        return ResponseEntity.status(HttpStatus.CREATED).body(created);
    }

    @PutMapping("/{id}")
    public ResponseEntity<StudentResponse> update(@PathVariable Long id, @Valid @RequestBody StudentRequest request) {
        Long teacherId = currentUserProvider.getCurrentTeacherId();
        return ResponseEntity.ok(studentService.update(id, request, teacherId));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable Long id) {
        Long teacherId = currentUserProvider.getCurrentTeacherId();
        studentService.delete(id, teacherId);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/{id}/account")
    public ResponseEntity<StudentAccountResponse> createAccount(@PathVariable Long id) {
        Long teacherId = currentUserProvider.getCurrentTeacherId();
        return ResponseEntity.status(HttpStatus.CREATED).body(studentService.createAccount(id, teacherId));
    }

    @PostMapping("/{id}/account/reset-password")
    public ResponseEntity<StudentAccountResponse> resetAccountPassword(@PathVariable Long id) {
        Long teacherId = currentUserProvider.getCurrentTeacherId();
        return ResponseEntity.ok(studentService.resetAccountPassword(id, teacherId));
    }

    @PutMapping("/{id}/subjects")
    public ResponseEntity<StudentResponse> updateSubjects(
            @PathVariable Long id, @Valid @RequestBody StudentSubjectsRequest request) {
        Long teacherId = currentUserProvider.getCurrentTeacherId();
        return ResponseEntity.ok(studentService.updateSubjects(id, request.getSubjectIds(), request.getSubjectColors(), teacherId));
    }
}
