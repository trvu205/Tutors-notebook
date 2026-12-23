package com.example.tutormanagement.entity;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "assignments")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Assignment {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "student_id", nullable = false)
    private Student student;

    // Môn của bài tập — dùng để lọc/tính điểm theo môn ở trang Điểm số.
    // Nullable: bài giao trước khi có trường này, hoặc môn đã bị xóa (SubjectService.delete gỡ liên kết).
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "subject_id")
    private Subject subject;

    @Column(nullable = false)
    private String title;

    @Column(length = 2000)
    private String description;

    // lưu UTC — frontend tự format ra giờ VN
    @Column(nullable = false)
    private LocalDateTime deadline;

    @CreationTimestamp
    @Column(updatable = false)
    private LocalDateTime createdAt;

    @Builder.Default
    @OneToMany(mappedBy = "assignment", cascade = CascadeType.ALL, orphanRemoval = true)
    private List<Submission> submissions = new ArrayList<>();

    // Đề có cấu trúc (tạo bằng AI hoặc nhập tay). Rỗng = bài tập kiểu cũ chỉ có mô tả — vẫn hoạt động như trước.
    // Element collection: tự xóa theo bài tập, không cần cascade riêng.
    @Builder.Default
    @ElementCollection
    @CollectionTable(name = "assignment_questions", joinColumns = @JoinColumn(name = "assignment_id"))
    @OrderColumn(name = "question_order")
    private List<AssignmentQuestion> questions = new ArrayList<>();
}
