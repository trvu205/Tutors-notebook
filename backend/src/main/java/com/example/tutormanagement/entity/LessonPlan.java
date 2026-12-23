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

@Entity
@Table(name = "lesson_plans", indexes = @Index(name = "idx_lesson_plan_student", columnList = "student_id"))
@Getter @Setter @NoArgsConstructor
public class LessonPlan {
    public enum Status { DRAFT, READY, COMPLETED }

    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @ManyToOne(fetch = FetchType.LAZY) @JoinColumn(name = "student_id", nullable = false)
    private Student student;
    @Column(nullable = false, length = 160)
    private String title;
    @Column(nullable = false)
    private LocalDate scheduledDate;
    @Column(nullable = false)
    private Integer durationMinutes;
    @Enumerated(EnumType.STRING) @Column(nullable = false, length = 20)
    private Status status = Status.DRAFT;
    @Version private Long version;
    @CreationTimestamp @Column(updatable = false)
    private LocalDateTime createdAt;
    @UpdateTimestamp private LocalDateTime updatedAt;
    private LocalDateTime completedAt;
    @ElementCollection
    @CollectionTable(name = "lesson_plan_steps", joinColumns = @JoinColumn(name = "plan_id"))
    @OrderColumn(name = "step_order")
    private List<Step> steps = new ArrayList<>();

    /** Stable snapshots; editing an issue never rewrites an existing lesson plan. */
    @Embeddable @Getter @Setter @NoArgsConstructor
    public static class Step {
        @Column(nullable = false) private Long issueId;
        @Column(nullable = false, length = 160) private String issueTitle;
        @Column(nullable = false, length = 160) private String skill;
        @Column(nullable = false, length = 2400) private String rationale;
        @Column(nullable = false) private Integer minutes;
        @Column(nullable = false, length = 1000) private String objective;
        @Column(nullable = false, length = 2000) private String activity;
        @Column(nullable = false, length = 1000) private String checkQuestion;
        @Column(nullable = false, length = 1000) private String supportPlan;
        @Column(nullable = false, length = 1000) private String extensionPlan;
        @Enumerated(EnumType.STRING) @Column(length = 20) private LearningEvidence.Outcome outcome;
        @Column(length = 2000) private String resultNote;
    }
}
