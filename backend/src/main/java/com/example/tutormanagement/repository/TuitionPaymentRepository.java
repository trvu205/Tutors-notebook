package com.example.tutormanagement.repository;

import com.example.tutormanagement.entity.TuitionPayment;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface TuitionPaymentRepository extends JpaRepository<TuitionPayment, Long> {

    Optional<TuitionPayment> findByStudentIdAndYearAndMonth(Long studentId, Integer year, Integer month);

    // Dùng cho trang tổng hợp — lấy 1 lần trạng thái thu tiền tháng X của TẤT CẢ học sinh
    // thuộc 1 teacher, tránh lặp query N+1 khi build danh sách.
    List<TuitionPayment> findAllByStudentTeacherIdAndYearAndMonth(Long teacherId, Integer year, Integer month);

    // Bản ghi đã thu từ trước khi có số liệu chốt — TuitionSnapshotMigration bổ sung khi khởi động
    @EntityGraph(attributePaths = "student")
    List<TuitionPayment> findAllByPaidTrueAndPaidAmountIsNull();

    // Dùng khi xóa Student — Student không cascade sang TuitionPayment nên phải xóa tay trước,
    // nếu không sẽ vướng khóa ngoại tuition_payments.student_id
    void deleteAllByStudentId(Long studentId);
}