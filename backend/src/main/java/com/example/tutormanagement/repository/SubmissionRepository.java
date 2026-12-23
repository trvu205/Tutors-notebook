package com.example.tutormanagement.repository;

import com.example.tutormanagement.entity.Role;
import com.example.tutormanagement.entity.Submission;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface SubmissionRepository extends JpaRepository<Submission, Long> {

    @org.springframework.data.jpa.repository.EntityGraph(attributePaths = "assignment")
    List<Submission> findTop100ByAssignmentStudentIdAndSubmittedByRoleOrderBySubmittedAtDescIdDesc(Long studentId, Role role);

    List<Submission> findAllByAssignmentIdOrderBySubmittedAtDesc(Long assignmentId);

    // Giới hạn số lần nộp file cho 1 bài tập (tính riêng theo người nộp: học sinh / giáo viên)
    long countByAssignmentIdAndSubmittedByRole(Long assignmentId, Role submittedByRole);

    // Trang "Bài tập" của STUDENT: lấy 1 lần mọi bài nộp của học sinh để biết bài nào đã nộp / đã có điểm
    List<Submission> findAllByAssignmentStudentIdAndSubmittedByRoleOrderBySubmittedAtAscIdAsc(Long studentId, Role role);

    // Lấy tên file thật trên đĩa trước khi xóa Student/Assignment (DB cascade xóa Submission
    // nhưng không đụng tới file vật lý trong thư mục uploads/)
    @Query("SELECT s.fileUrl FROM Submission s WHERE s.assignment.student.id = :studentId")
    List<String> findFileUrlsByStudentId(@Param("studentId") Long studentId);

    @Query("SELECT s.fileUrl FROM Submission s WHERE s.assignment.id = :assignmentId")
    List<String> findFileUrlsByAssignmentId(@Param("assignmentId") Long assignmentId);

    // check quyền tải file khi role = TEACHER
    Optional<Submission> findByIdAndAssignmentStudentTeacherId(Long id, Long teacherId);

    // check quyền tải file khi role = STUDENT
    Optional<Submission> findByIdAndAssignmentStudentId(Long id, Long studentId);

    // Dùng cho Dashboard — tổng số bài nộp chưa chấm điểm của toàn bộ học sinh thuộc teacher này
    // (chỉ tính bài HỌC SINH nộp — file giáo viên tự nộp như bài mẫu/tài liệu thì không cần chấm)
    long countByAssignmentStudentTeacherIdAndScoreIsNullAndSubmittedByRole(Long teacherId, Role submittedByRole);

    // Trang Điểm số: mọi bài HỌC SINH nộp (kèm bài tập, học sinh, môn) — cũ trước, mới sau để gom theo bài.
    // studentId = null -> tất cả học sinh của giáo viên
    @Query("SELECT s FROM Submission s JOIN FETCH s.assignment a JOIN FETCH a.student st LEFT JOIN FETCH a.subject "
            + "WHERE st.teacher.id = :teacherId AND (:studentId IS NULL OR st.id = :studentId) "
            + "AND s.submittedByRole = com.example.tutormanagement.entity.Role.STUDENT ORDER BY s.submittedAt ASC, s.id ASC")
    List<Submission> findStudentSubmissionsForScores(@Param("teacherId") Long teacherId, @Param("studentId") Long studentId);
}
