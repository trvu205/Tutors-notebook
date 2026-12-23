/**
 * ============================================================
 * FILE: backend/src/main/java/com/example/tutormanagement/service/NotificationService.java
 * ============================================================
 * 🎯 CHỨC NĂNG:
 *    - Trung tâm quản lý thông báo (Notification Hub) giữa Giáo viên và Học sinh:
 *      + Hàm `notify(recipient, message, link)`: Được các Service khác gọi nội bộ khi có sự kiện (Học sinh nộp bài ➔ báo Thầy; Thầy giao bài/chấm điểm ➔ báo Trò).
 *      + Truy vấn danh sách thông báo của người dùng kèm cờ `read` (đã đọc / chưa đọc).
 *      + Đếm nhanh số lượng chưa đọc (`unreadCount`) phục vụ icon chuông báo.
 *      + Đánh dấu đã đọc từng thông báo hoặc "Đọc tất cả".
 *
 * 🔗 MỐI QUAN HỆ & LUỒNG DỮ LIỆU:
 *    - Nhận vào từ: AssignmentService, SubmissionService, CommentService (khi có tương tác mới), NotificationController.
 *    - Tương tác với: NotificationRepository, User entity.
 *    - Luồng dữ liệu: Sự kiện xảy ra ➔ notify() lưu bản ghi Notification vào DB ➔ Frontend gọi API polling nhận thông báo ➔ Hiển thị trên NotificationBell.
 * ============================================================
 */
package com.example.tutormanagement.service;

import com.example.tutormanagement.dto.notification.NotificationResponse;
import com.example.tutormanagement.dto.notification.UnreadCountResponse;
import com.example.tutormanagement.entity.Notification;
import com.example.tutormanagement.entity.User;
import com.example.tutormanagement.exception.ResourceNotFoundException;
import com.example.tutormanagement.repository.NotificationRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

/**
 * Notification không có API tạo trực tiếp từ client — chỉ được các Service khác
 * (CommentService, SubmissionService, AssignmentService) gọi nội bộ qua hàm notify()
 * khi có sự kiện cần báo cho phía bên kia (giáo viên <-> học sinh).
 */
@Service
@RequiredArgsConstructor
@Transactional
public class NotificationService {

    private final NotificationRepository notificationRepository;

    /** Dùng bởi các Service khác để tạo thông báo. recipient có thể null (VD: học sinh chưa có tài khoản) -> bỏ qua, không tạo. */
    public void notify(User recipient, String message, String link) {
        if (recipient == null) {
            return; // chưa có tài khoản đăng nhập -> không có ai để nhận thông báo
        }
        Notification notification = Notification.builder()
                .recipient(recipient)
                .message(message)
                .link(link)
                .build();
        notificationRepository.save(notification);
    }

    @Transactional(readOnly = true)
    public List<NotificationResponse> getAllForCurrentUser(Long userId) {
        return notificationRepository.findAllByRecipientIdOrderByCreatedAtDesc(userId).stream()
                .map(NotificationResponse::fromEntity)
                .toList();
    }

    @Transactional(readOnly = true)
    public UnreadCountResponse getUnreadCount(Long userId) {
        return UnreadCountResponse.builder()
                .count(notificationRepository.countByRecipientIdAndReadFalse(userId))
                .build();
    }

    public NotificationResponse markAsRead(Long notificationId, Long userId) {
        Notification notification = notificationRepository.findByIdAndRecipientId(notificationId, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy thông báo"));
        notification.setRead(true);
        return NotificationResponse.fromEntity(notification);
    }

    public void markAllAsRead(Long userId) {
        List<Notification> unread = notificationRepository.findAllByRecipientIdAndReadFalse(userId);
        unread.forEach(n -> n.setRead(true));
    }
}