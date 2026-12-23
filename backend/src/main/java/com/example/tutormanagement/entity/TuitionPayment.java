package com.example.tutormanagement.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDateTime;

/**
 * Trạng thái thu học phí của 1 học sinh trong 1 tháng.
 * - Chưa thu: số tiền tính LIVE từ ClassSession + Student.pricePerSession, không lưu ở đây.
 * - Đã thu: CHỐT số buổi, đơn giá, số tiền tại lúc thu. Sau đó đổi giá hoặc thêm/xóa buổi học
 *   không làm thay đổi khoản tiền đã nhận.
 */
@Entity
@Table(name = "tuition_payments",
        uniqueConstraints = @UniqueConstraint(columnNames = {"student_id", "year", "month"}))
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class TuitionPayment {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "student_id", nullable = false)
    private Student student;

    @Column(nullable = false)
    private Integer year;

    @Column(nullable = false)
    private Integer month; // 1-12

    @Builder.Default
    @Column(nullable = false)
    private boolean paid = false;

    private LocalDateTime paidAt;

    // Số liệu chốt lúc thu; null khi chưa thu (hoặc bản ghi cũ chưa được TuitionSnapshotMigration chốt).
    private Long paidSessionCount;

    // Null khi học sinh chưa đặt giá, hoặc các buổi trong tháng được thu theo nhiều mức giá.
    private Integer paidPricePerSession;

    private Long paidAmount;

    public void settle(Long sessionCount, Integer pricePerSession, Long amount) {
        paidSessionCount = sessionCount;
        paidPricePerSession = pricePerSession;
        paidAmount = amount;
    }
}