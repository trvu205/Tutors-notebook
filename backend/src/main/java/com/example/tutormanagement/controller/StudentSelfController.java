package com.example.tutormanagement.controller;

import com.example.tutormanagement.dto.assignment.AssignmentResponse;
import com.example.tutormanagement.dto.comment.CommentResponse;
import com.example.tutormanagement.dto.dashboard.StudentDashboardResponse;
import com.example.tutormanagement.dto.session.ClassSessionResponse;
import com.example.tutormanagement.dto.student.StudentResponse;
import com.example.tutormanagement.security.CurrentUserProvider;
import com.example.tutormanagement.service.AssignmentService;
import com.example.tutormanagement.service.ClassSessionService;
import com.example.tutormanagement.service.CommentService;
import com.example.tutormanagement.service.DashboardService;
import com.example.tutormanagement.service.StudentService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

/**
 * Khác với StudentController (phía TEACHER quản lý nhiều học sinh), Controller này
 * chỉ phục vụ chính học sinh đang đăng nhập xem dữ liệu CỦA MÌNH — studentId luôn lấy từ
 * CurrentUserProvider nên không cần thêm bước kiểm tra "student này có thuộc ai không".
 */
@RestController
@RequestMapping("/api/student")
@RequiredArgsConstructor
public class StudentSelfController {

    private final StudentService studentService;
    private final AssignmentService assignmentService;
    private final CommentService commentService;
    private final ClassSessionService classSessionService;
    private final DashboardService dashboardService;
    private final CurrentUserProvider currentUserProvider;

    @GetMapping("/dashboard")
    public ResponseEntity<StudentDashboardResponse> getDashboard() {
        Long studentId = currentUserProvider.getCurrentStudentId();
        return ResponseEntity.ok(dashboardService.getForStudent(studentId));
    }

    @GetMapping("/sessions")
    public ResponseEntity<List<ClassSessionResponse>> getSessions() {
        Long studentId = currentUserProvider.getCurrentStudentId();
        return ResponseEntity.ok(classSessionService.getAllForCurrentStudent(studentId));
    }

    @GetMapping("/profile")
    public ResponseEntity<StudentResponse> getProfile() {
        Long studentId = currentUserProvider.getCurrentStudentId();
        return ResponseEntity.ok(studentService.getProfileForCurrentStudent(studentId));
    }

    @GetMapping("/assignments")
    public ResponseEntity<List<AssignmentResponse>> getAssignments() {
        Long studentId = currentUserProvider.getCurrentStudentId();
        return ResponseEntity.ok(assignmentService.getAllForCurrentStudent(studentId));
    }

    @GetMapping("/assignments/{id}")
    public ResponseEntity<AssignmentResponse> getAssignmentById(@PathVariable Long id) {
        Long studentId = currentUserProvider.getCurrentStudentId();
        return ResponseEntity.ok(assignmentService.getByIdForStudent(id, studentId));
    }

    @GetMapping("/comments")
    public ResponseEntity<List<CommentResponse>> getComments() {
        Long studentId = currentUserProvider.getCurrentStudentId();
        return ResponseEntity.ok(commentService.getAllForCurrentStudent(studentId));
    }
}
