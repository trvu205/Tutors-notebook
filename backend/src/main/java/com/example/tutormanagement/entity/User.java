package com.example.tutormanagement.entity;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;

import java.time.LocalDateTime;

@Entity
@Table(name = "users")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class User {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true)
    private String email;

    /** Tên đăng nhập do giáo viên tự chọn khi đăng ký (lưu chữ thường). Null với tài khoản cũ / Google. */
    @Column(unique = true, length = 30)
    private String username;

    @Column(unique = true)
    private String googleSubject;

    @Column(nullable = false)
    private String password;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private Role role;

    @CreationTimestamp
    @Column(updatable = false)
    private LocalDateTime createdAt;

    /**
     * Phiên bản token: mỗi JWT mang claim "ver" = giá trị này lúc phát hành.
     * Tăng lên (đổi/reset mật khẩu) -> mọi token cũ của tài khoản bị vô hiệu ngay.
     * DEFAULT 0 để ddl-auto=update thêm cột cho các tài khoản đang có mà không lỗi NOT NULL.
     */
    @Builder.Default
    @Column(nullable = false, columnDefinition = "INT DEFAULT 0")
    private int tokenVersion = 0;
}
