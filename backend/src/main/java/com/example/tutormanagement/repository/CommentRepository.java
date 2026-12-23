package com.example.tutormanagement.repository;

import com.example.tutormanagement.entity.Comment;
import com.example.tutormanagement.entity.CommentVisibility;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface CommentRepository extends JpaRepository<Comment, Long> {
    // TEACHER xem — trả TẤT CẢ (cả PUBLIC lẫn PRIVATE), vì đây là ghi chú của chính giáo viên
    List<Comment> findAllByStudentIdOrderByCreatedAtDesc(Long studentId);

    // STUDENT xem — CHỈ trả PUBLIC, không được thấy ghi chú riêng của giáo viên
    List<Comment> findAllByStudentIdAndVisibilityOrderByCreatedAtDesc(Long studentId, CommentVisibility visibility);

    // Dùng cho Dashboard STUDENT — 5 nhận xét PUBLIC gần đây nhất (KHÔNG dùng bản không lọc,
    // tránh lộ ghi chú riêng của giáo viên ra dashboard học sinh)
    List<Comment> findTop5ByStudentIdAndVisibilityOrderByCreatedAtDesc(Long studentId, CommentVisibility visibility);
}