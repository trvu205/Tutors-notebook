package com.example.tutormanagement.repository;

import com.example.tutormanagement.entity.ScoreRecord;
import com.example.tutormanagement.entity.Subject;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface ScoreRecordRepository extends JpaRepository<ScoreRecord, Long> {

    @EntityGraph(attributePaths = {"student", "subject"})
    List<ScoreRecord> findAllByStudentTeacherId(Long teacherId);

    @EntityGraph(attributePaths = {"student", "subject"})
    List<ScoreRecord> findAllByStudentId(Long studentId);

    // Kiểm tra quyền: điểm phải thuộc học sinh của giáo viên đang đăng nhập
    Optional<ScoreRecord> findByIdAndStudentTeacherId(Long id, Long teacherId);

    // Xóa môn học: giữ điểm, chỉ bỏ gắn môn
    @Modifying(flushAutomatically = true)
    @Query("UPDATE ScoreRecord r SET r.subject = null WHERE r.subject = :subject")
    void clearSubject(@Param("subject") Subject subject);
}
