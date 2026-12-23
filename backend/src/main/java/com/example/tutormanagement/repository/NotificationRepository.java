package com.example.tutormanagement.repository;

import com.example.tutormanagement.entity.Notification;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface NotificationRepository extends JpaRepository<Notification, Long> {

    // GET /api/notifications — chỉ trả thông báo của chính người đang đăng nhập, mới nhất trước
    List<Notification> findAllByRecipientIdOrderByCreatedAtDesc(Long recipientUserId);

    // GET /api/notifications/unread-count
    long countByRecipientIdAndReadFalse(Long recipientUserId);

    // PATCH /api/notifications/read-all
    List<Notification> findAllByRecipientIdAndReadFalse(Long recipientUserId);

    // PATCH /api/notifications/{id}/read — CỐT LÕI ownership: chỉ đánh dấu đọc được
    // thông báo của chính mình, không cho đánh dấu hộ người khác dù biết đúng id
    Optional<Notification> findByIdAndRecipientId(Long id, Long recipientUserId);

    // Dùng khi xóa tài khoản User (VD xóa học sinh) — tránh vướng khóa ngoại recipient_user_id
    void deleteAllByRecipientId(Long recipientUserId);
}