package com.example.tutormanagement.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.HashMap;
import java.util.Set;
import org.hibernate.annotations.CreationTimestamp;

@Entity
@Table(name = "students")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Student {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private String name;

    private LocalDate dateOfBirth;

    private String phone;

    private String address;

    // Giá tiền 1 buổi học (VNĐ). Null = chưa đặt giá -> học phí tính ra sẽ là 0.
    // CHỈ 1 mức giá hiện tại, không lưu lịch sử đổi giá (theo yêu cầu — giữ đơn giản).
    private Integer pricePerSession;

    // BẮT BUỘC — cột quyết định multi-tenant
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "teacher_id", nullable = false)
    private Teacher teacher;

    // nullable — học sinh có thể chưa được cấp tài khoản ngay lúc tạo
    @OneToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id", unique = true)
    private User user;

    @CreationTimestamp
    @Column(updatable = false)
    private LocalDateTime createdAt;

    // xóa cứng: xóa Student sẽ cascade xóa luôn các bản ghi liên quan (đã chốt ở Phase 1)
    @Builder.Default
    @OneToMany(mappedBy = "student", cascade = CascadeType.ALL, orphanRemoval = true)
    private List<ClassSession> classSessions = new ArrayList<>();

    @Builder.Default
    @OneToMany(mappedBy = "student", cascade = CascadeType.ALL, orphanRemoval = true)
    private List<Assignment> assignments = new ArrayList<>();

    @Builder.Default
    @OneToMany(mappedBy = "student", cascade = CascadeType.ALL, orphanRemoval = true)
    private List<Comment> comments = new ArrayList<>();

    @Builder.Default
    @OneToMany(mappedBy = "student", cascade = CascadeType.ALL, orphanRemoval = true)
    private List<ScoreRecord> scoreRecords = new ArrayList<>();

    // Tính năng "Hồ sơ lỗi sai" đã gỡ khỏi giao diện/API nhưng vẫn giữ entity: bảng cũ còn dữ liệu
    // và có khóa ngoại tới students -> cần cascade để xóa học sinh không bị lỗi ràng buộc.
    @Builder.Default
    @OneToMany(mappedBy = "student", cascade = CascadeType.ALL, orphanRemoval = true)
    private List<LearningIssue> learningIssues = new ArrayList<>();

    @Builder.Default
    @OneToMany(mappedBy = "student", cascade = CascadeType.ALL, orphanRemoval = true)
    private List<LessonPlan> lessonPlans = new ArrayList<>();

    // Báo cáo tiến bộ (AI) — xóa học sinh thì xóa luôn báo cáo
    @Builder.Default
    @OneToMany(mappedBy = "student", cascade = CascadeType.ALL, orphanRemoval = true)
    private List<ProgressReport> progressReports = new ArrayList<>();

    // Quan hệ N-N với Subject — Student là phía sở hữu (giữ @JoinTable) vì chiều truy vấn
    // chính trong ứng dụng là "học sinh này học những môn nào", set lại qua
    // PUT /api/students/{id}/subjects.
    @Builder.Default
    @ManyToMany(fetch = FetchType.LAZY)
    @JoinTable(
            name = "student_subjects",
            joinColumns = @JoinColumn(name = "student_id"),
            inverseJoinColumns = @JoinColumn(name = "subject_id"))
    private Set<Subject> subjects = new HashSet<>();

    // Màu thuộc từng học sinh, không thay đổi danh mục môn dùng chung của giáo viên.
    @Builder.Default
    @ElementCollection
    @CollectionTable(name = "student_subject_colors", joinColumns = @JoinColumn(name = "student_id"))
    @MapKeyColumn(name = "subject_id")
    @Column(name = "color", nullable = false, length = 7)
    @org.hibernate.annotations.BatchSize(size = 100)
    private Map<Long, String> subjectColors = new HashMap<>();
}
