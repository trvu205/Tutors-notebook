package com.example.tutormanagement.repository;

import com.example.tutormanagement.entity.ProgressReport;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface ProgressReportRepository extends JpaRepository<ProgressReport, Long> {

    List<ProgressReport> findTop30ByStudentIdOrderByCreatedAtDescIdDesc(Long studentId);

    // Kiểm tra quyền: báo cáo phải thuộc học sinh của giáo viên đang đăng nhập
    Optional<ProgressReport> findByIdAndStudentTeacherId(Long id, Long teacherId);
}
