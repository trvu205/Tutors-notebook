package com.example.tutormanagement.entity;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;

/** Điểm giáo viên nhập tay: kiểm tra tại buổi học hoặc kiểm tra ở trường (thang 10, cho phép điểm lẻ). */
@Entity
@Table(name = "score_records")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ScoreRecord {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    // Quyền sở hữu đi qua student.teacher — cùng cách với Assignment/ClassSession
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "student_id", nullable = false)
    private Student student;

    // Nullable: môn bị xóa thì giữ điểm, chỉ bỏ gắn môn (SubjectService.delete)
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "subject_id")
    private Subject subject;

    @Column(nullable = false)
    private String title;

    @Column(nullable = false)
    private LocalDate testDate;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private ScoreSource source;

    @Column(nullable = false, precision = 4, scale = 2)
    private BigDecimal score;

    @Column(length = 1000)
    private String comment;

    @CreationTimestamp
    @Column(updatable = false)
    private LocalDateTime createdAt;

    @UpdateTimestamp
    private LocalDateTime updatedAt;
}
