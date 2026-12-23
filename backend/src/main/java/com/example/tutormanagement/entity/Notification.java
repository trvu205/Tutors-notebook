package com.example.tutormanagement.entity;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;

import java.time.LocalDateTime;

@Entity
@Table(name = "notifications")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Notification {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    // Người NHẬN thông báo — dùng User (chung cho cả Teacher lẫn Student) vì cả hai
    // role đều có thể nhận thông báo (VD: học sinh nộp bài -> báo giáo viên;
    // giáo viên chấm điểm -> báo học sinh).
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "recipient_user_id", nullable = false)
    private User recipient;

    @Column(nullable = false, length = 500)
    private String message;

    // Đường dẫn frontend để điều hướng khi click vào thông báo (VD: /student/assignments/12).
    // Nullable vì không phải thông báo nào cũng cần điều hướng.
    private String link;

    // Đặt tên cột rõ ràng "is_read" vì READ là từ khóa dành riêng (reserved word) trong MySQL,
    // để tên cột trùng có thể gây lỗi khi Hibernate sinh DDL/SQL.
    @Builder.Default
    @Column(name = "is_read", nullable = false)
    private boolean read = false;

    @CreationTimestamp
    @Column(updatable = false)
    private LocalDateTime createdAt;
}