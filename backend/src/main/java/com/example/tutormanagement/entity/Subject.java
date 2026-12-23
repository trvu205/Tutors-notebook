package com.example.tutormanagement.entity;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;

import java.time.LocalDateTime;
import java.util.HashSet;
import java.util.Set;

@Entity
@Table(name = "subjects")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Subject {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private String name;

    // BẮT BUỘC — môn học thuộc về 1 giáo viên, không dùng chung giữa các giáo viên
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "teacher_id", nullable = false)
    private Teacher teacher;

    @CreationTimestamp
    @Column(updatable = false)
    private LocalDateTime createdAt;

    // Phía "không sở hữu" (mappedBy) của quan hệ N-N — chủ sở hữu thật sự là Student
    // (xem @JoinTable ở Student.subjects). Để ở đây chỉ để tiện truy vấn 2 chiều.
    @Builder.Default
    @ManyToMany(mappedBy = "subjects")
    private Set<Student> students = new HashSet<>();
}