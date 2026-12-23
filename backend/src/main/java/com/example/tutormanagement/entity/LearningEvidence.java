package com.example.tutormanagement.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.CreationTimestamp;
import java.time.LocalDate;
import java.time.LocalDateTime;

/** Source IDs are validated on write; snapshots survive deletion of the original work. */
@Entity
@Table(name = "learning_evidence", indexes = @Index(name = "idx_learning_evidence_issue", columnList = "issue_id"))
@Getter @Setter @NoArgsConstructor
public class LearningEvidence {
    public enum Outcome { INCORRECT, WITH_HELP, INDEPENDENT, NOTE }
    public enum SourceType { OBSERVATION, SUBMISSION, SESSION, PLAN }

    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @ManyToOne(fetch = FetchType.LAZY) @JoinColumn(name = "issue_id", nullable = false)
    private LearningIssue issue;
    @Enumerated(EnumType.STRING) @Column(nullable = false, length = 20)
    private Outcome outcome;
    @Column(nullable = false, length = 2000)
    private String note;
    @Column(nullable = false)
    private LocalDate observedOn;
    @Enumerated(EnumType.STRING) @Column(nullable = false, length = 20)
    private SourceType sourceType;
    private Long sourceId;
    private Long assignmentId;
    @Column(nullable = false, length = 500)
    private String sourceLabel;
    @CreationTimestamp @Column(updatable = false)
    private LocalDateTime createdAt;
}
