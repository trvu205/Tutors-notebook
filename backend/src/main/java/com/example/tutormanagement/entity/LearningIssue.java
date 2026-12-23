package com.example.tutormanagement.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

/** Teacher-owned learning difficulty, backed by an append-only observation history. */
@Entity
@Table(name = "learning_issues", indexes = @Index(name = "idx_learning_issue_student", columnList = "student_id"))
@Getter @Setter @NoArgsConstructor
public class LearningIssue {
    public enum Status { OPEN, PRACTICING, MONITORING, RESOLVED }
    public enum Priority { LOW, MEDIUM, HIGH }

    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @ManyToOne(fetch = FetchType.LAZY) @JoinColumn(name = "student_id", nullable = false)
    private Student student;
    @Column(nullable = false, length = 160)
    private String title;
    @Column(nullable = false, length = 100)
    private String subject;
    @Column(nullable = false, length = 160)
    private String skill;
    @Column(length = 2000)
    private String hypothesis;
    @Enumerated(EnumType.STRING) @Column(nullable = false, length = 20)
    private Priority priority = Priority.MEDIUM;
    @Enumerated(EnumType.STRING) @Column(nullable = false, length = 20)
    private Status status = Status.OPEN;
    private LocalDate reviewOn;
    @Version private Long version;
    @CreationTimestamp @Column(updatable = false)
    private LocalDateTime createdAt;
    @UpdateTimestamp private LocalDateTime updatedAt;
    @OneToMany(mappedBy = "issue", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("observedOn DESC, createdAt DESC, id DESC")
    private List<LearningEvidence> evidence = new ArrayList<>();
}
