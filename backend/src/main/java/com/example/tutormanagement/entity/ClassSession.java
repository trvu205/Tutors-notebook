package com.example.tutormanagement.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDate;
import java.time.LocalTime;

@Entity
@Table(name = "class_sessions")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ClassSession {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "student_id", nullable = false)
    private Student student;

    @Column(nullable = false)
    private LocalDate sessionDate;

    // Giờ bắt đầu — để trống với buổi học ghi trước khi có trường này (lịch tuần xếp vào hàng "Chưa có giờ")
    private LocalTime startTime;

    // đơn vị: phút
    @Column(nullable = false)
    private Integer duration;

    @Column(length = 1000)
    private String note;

    // Môn dạy trong buổi này — không bắt buộc (buổi cũ / học sinh chưa gán môn). Xóa môn thì set null.
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "subject_id")
    private Subject subject;
}