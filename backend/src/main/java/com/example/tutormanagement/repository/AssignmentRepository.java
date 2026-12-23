package com.example.tutormanagement.repository;

import com.example.tutormanagement.entity.Assignment;
import com.example.tutormanagement.entity.Role;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

public interface AssignmentRepository extends JpaRepository<Assignment, Long> {

    List<Assignment> findAllByStudentId(Long studentId);

    // role = TEACHER: check qua chuỗi Assignment -> Student -> Teacher
    Optional<Assignment> findByIdAndStudentTeacherId(Long id, Long teacherId);

    // role = STUDENT: chỉ xem bài của chính mình
    Optional<Assignment> findByIdAndStudentId(Long id, Long studentId);

    // --- Dùng cho Dashboard & trang "Bài tập" tổng hợp ---
    long countByStudentTeacherId(Long teacherId);

    List<Assignment> findAllByStudentTeacherIdOrderByDeadlineAsc(Long teacherId);

    List<Assignment> findTop5ByStudentTeacherIdAndDeadlineAfterOrderByDeadlineAsc(
            Long teacherId, LocalDateTime after);

    // --- Dùng cho Dashboard STUDENT ---
    long countByStudentId(Long studentId);

    // "Chưa hoàn thành" = bài tập chưa có bài nộp nào
    // Chỉ xét bài do HỌC SINH nộp — file giáo viên tự đính kèm (bài mẫu/tài liệu) không tính là "đã nộp"
    @Query("SELECT COUNT(a) FROM Assignment a WHERE a.student.id = :studentId AND NOT EXISTS "
            + "(SELECT s.id FROM Submission s WHERE s.assignment = a AND s.submittedByRole = :role)")
    long countWithoutSubmissionByRole(@Param("studentId") Long studentId, @Param("role") Role role);

    // Xóa môn học: giữ bài tập, chỉ bỏ gắn môn
    @org.springframework.data.jpa.repository.Modifying(flushAutomatically = true)
    @org.springframework.data.jpa.repository.Query("UPDATE Assignment a SET a.subject = null WHERE a.subject = :subject")
    void clearSubject(@org.springframework.data.repository.query.Param("subject") com.example.tutormanagement.entity.Subject subject);
}
