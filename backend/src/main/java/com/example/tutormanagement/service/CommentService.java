package com.example.tutormanagement.service;

import com.example.tutormanagement.dto.comment.CommentRequest;
import com.example.tutormanagement.dto.comment.CommentResponse;
import com.example.tutormanagement.entity.Comment;
import com.example.tutormanagement.entity.CommentVisibility;
import com.example.tutormanagement.entity.Student;
import com.example.tutormanagement.entity.Teacher;
import com.example.tutormanagement.exception.ResourceNotFoundException;
import com.example.tutormanagement.repository.CommentRepository;
import com.example.tutormanagement.repository.TeacherRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@RequiredArgsConstructor
@Transactional
public class CommentService {

    private final CommentRepository commentRepository;
    private final TeacherRepository teacherRepository;
    private final StudentService studentService;
    private final NotificationService notificationService;

    /** TEACHER xem — trả cả PUBLIC lẫn PRIVATE, vì đây là ghi chú của chính giáo viên. */
    public List<CommentResponse> getAllForStudent(Long studentId, Long teacherId) {
        studentService.findOwnedOrThrow(studentId, teacherId);
        return commentRepository.findAllByStudentIdOrderByCreatedAtDesc(studentId).stream()
                .map(CommentResponse::fromEntity)
                .toList();
    }

    /** STUDENT tự xem nhận xét của mình — CHỈ trả PUBLIC, không được thấy ghi chú riêng. */
    public List<CommentResponse> getAllForCurrentStudent(Long studentId) {
        return commentRepository
                .findAllByStudentIdAndVisibilityOrderByCreatedAtDesc(studentId, CommentVisibility.PUBLIC).stream()
                .map(CommentResponse::fromEntity)
                .toList();
    }

    public CommentResponse create(Long studentId, CommentRequest req, Long teacherId) {
        Student student = studentService.findOwnedOrThrow(studentId, teacherId);
        Teacher teacher = teacherRepository.findById(teacherId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy giáo viên"));

        CommentVisibility visibility = req.getVisibility() != null ? req.getVisibility() : CommentVisibility.PUBLIC;

        Comment comment = Comment.builder()
                .student(student)
                .teacher(teacher)
                .content(req.getContent())
                .visibility(visibility)
                .build();

        Comment saved = commentRepository.save(comment);

        // Quan trọng: CHỈ notify khi PUBLIC — PRIVATE là ghi chú nội bộ của giáo viên,
        // học sinh không được biết là nó tồn tại (kể cả qua thông báo).
        // Nội dung thông báo KHÔNG chứa nội dung nhận xét thật, tránh lộ dữ liệu qua text thông báo.
        if (visibility == CommentVisibility.PUBLIC) {
            notificationService.notify(
                    student.getUser(),
                    "Giáo viên vừa thêm nhận xét mới cho bạn.",
                    "/student/comments");
        }

        return CommentResponse.fromEntity(saved);
    }
}