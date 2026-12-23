package com.example.tutormanagement.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

import java.time.LocalDate;
import java.time.LocalDateTime;

/**
 * Báo cáo tiến bộ học tập đã lưu (tab "Phân tích học tập" trong hồ sơ học sinh).
 * - statsJson: ảnh chụp số liệu backend tính tại thời điểm tổng hợp (không đổi khi dữ liệu gốc thay đổi sau đó).
 * - analysisJson: phần diễn giải AI (tiến bộ, khó khăn, đề xuất, kỹ năng cần luyện).
 * - parentReport: bản gửi phụ huynh — giáo viên sửa và lưu lại được. Tạo lại = tạo bản MỚI, không ghi đè bản đã sửa.
 */
@Entity
@Table(name = "progress_reports", indexes = @Index(name = "idx_progress_report_student", columnList = "student_id"))
@Getter
@Setter
@NoArgsConstructor
public class ProgressReport {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "student_id", nullable = false)
    private Student student;

    // Snapshot môn tại lúc tạo (môn có thể bị xóa sau đó). null = tất cả các môn
    private Long subjectId;

    @Column(length = 255)
    private String subjectName;

    @Column(nullable = false)
    private LocalDate fromDate;

    @Column(nullable = false)
    private LocalDate toDate;

    @Lob
    @Column(nullable = false, length = LargeText.LENGTH)
    private String statsJson;

    @Lob
    @Column(nullable = false, length = LargeText.LENGTH)
    private String analysisJson;

    @Lob
    @Column(length = LargeText.LENGTH)
    private String parentReport;

    @Column(length = 100)
    private String model;

    @Version
    private Long version;

    @CreationTimestamp
    @Column(updatable = false)
    private LocalDateTime createdAt;

    @UpdateTimestamp
    private LocalDateTime updatedAt;
}
