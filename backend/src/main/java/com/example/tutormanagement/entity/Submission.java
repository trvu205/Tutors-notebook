package com.example.tutormanagement.entity;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;

import java.math.BigDecimal;
import java.time.LocalDateTime;

@Entity
@Table(name = "submissions")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Submission {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "assignment_id", nullable = false)
    private Assignment assignment;

    @Column(length = 2000)
    private String content;

    // tên file thật trên server — backend tự sinh UUID (Phase sau)
    @Column(nullable = false)
    private String fileUrl;

    @Column(nullable = false)
    private String fileOriginalName;

    // ai là người nộp — vì cả TEACHER và STUDENT đều nộp được (đã chốt)
    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private Role submittedByRole;

    @CreationTimestamp
    @Column(updatable = false)
    private LocalDateTime submittedAt;

    // Thang 10, cho phép điểm lẻ (7.5, 8.25). Cột mới "score_value" thay cho cột INT "score" cũ:
    // ddl-auto=update không đổi kiểu cột đã có, nên điểm cũ được chép sang bởi ScoreDataMigration.
    @Column(name = "score_value", precision = 4, scale = 2)
    private BigDecimal score;

    @Column(length = 2000)
    private String feedback;

    // ---- Bản nháp "AI hỗ trợ chấm" — TÁCH RIÊNG khỏi điểm chính thức (score/feedback) ở trên. ----
    // Chỉ giáo viên xem được (SubmissionResponse không trả các field này). Điểm chính thức chỉ đổi khi
    // giáo viên bấm "Lưu điểm" qua SubmissionService.grade. Chạy lại AI chỉ thay bản nháp này.
    // length lớn -> Hibernate tạo MEDIUMTEXT trên MySQL (@Lob mặc định chỉ là TINYTEXT 255 byte)
    @Lob
    @Column(name = "ai_draft_json", length = LargeText.LENGTH)
    private String aiDraftJson;

    @Column(name = "ai_draft_score", precision = 4, scale = 2)
    private BigDecimal aiDraftScore;

    // SHA-256 của đề + đáp án lúc AI chấm -> đề/đáp án đổi sau đó thì cảnh báo bản nháp đã cũ
    @Column(name = "ai_draft_fingerprint", length = 64)
    private String aiDraftFingerprint;

    @Column(name = "ai_draft_criteria", length = 2000)
    private String aiDraftCriteria;

    @Column(name = "ai_draft_model", length = 100)
    private String aiDraftModel;

    @Column(name = "ai_draft_created_at")
    private LocalDateTime aiDraftCreatedAt;
}
