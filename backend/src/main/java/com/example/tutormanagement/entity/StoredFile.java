package com.example.tutormanagement.entity;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;

import java.time.LocalDateTime;

/**
 * Nội dung file upload (ảnh QR, đề bài, bài nộp) lưu thẳng trong MySQL.
 * Ổ đĩa của Render gói Free bị xóa mỗi lần restart/deploy, nên không lưu file trên đĩa nữa.
 * Khóa chính là tên file đã lưu (UUID + đuôi) - chính là giá trị các bảng khác đang giữ
 * (teachers.payment_qr_file, assignments.file_url, submissions.file_url).
 */
@Entity
@Table(name = "stored_files")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class StoredFile {

    @Id
    @Column(length = 64)
    private String name;

    @Lob
    @Column(nullable = false, columnDefinition = "LONGBLOB")
    private byte[] data;

    @Column(nullable = false)
    private long size;

    @CreationTimestamp
    @Column(updatable = false)
    private LocalDateTime createdAt;

    // Tài khoản đã tải file lên (null với file cũ) — dùng tính hạn mức dung lượng upload mỗi ngày
    @Column(name = "owner_user_id")
    private Long ownerUserId;
}
