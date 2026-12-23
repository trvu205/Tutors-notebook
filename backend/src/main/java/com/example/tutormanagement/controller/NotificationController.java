package com.example.tutormanagement.controller;

import com.example.tutormanagement.dto.notification.NotificationResponse;
import com.example.tutormanagement.dto.notification.UnreadCountResponse;
import com.example.tutormanagement.security.CurrentUserProvider;
import com.example.tutormanagement.service.NotificationService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/**
 * Dùng chung cho cả TEACHER và STUDENT — thông báo được định danh theo userId
 * (CurrentUserProvider.getCurrentUserId()), không phân biệt role, nên 1 Controller
 * duy nhất là đủ, không cần tách TeacherNotificationController/StudentNotificationController.
 */
@RestController
@RequestMapping("/api/notifications")
@RequiredArgsConstructor
public class NotificationController {

    private final NotificationService notificationService;
    private final CurrentUserProvider currentUserProvider;

    @GetMapping
    public ResponseEntity<List<NotificationResponse>> getAll() {
        Long userId = currentUserProvider.getCurrentUserId();
        return ResponseEntity.ok(notificationService.getAllForCurrentUser(userId));
    }

    @GetMapping("/unread-count")
    public ResponseEntity<UnreadCountResponse> getUnreadCount() {
        Long userId = currentUserProvider.getCurrentUserId();
        return ResponseEntity.ok(notificationService.getUnreadCount(userId));
    }

    @PatchMapping("/{id}/read")
    public ResponseEntity<NotificationResponse> markAsRead(@PathVariable Long id) {
        Long userId = currentUserProvider.getCurrentUserId();
        return ResponseEntity.ok(notificationService.markAsRead(id, userId));
    }

    @PatchMapping("/read-all")
    public ResponseEntity<Void> markAllAsRead() {
        Long userId = currentUserProvider.getCurrentUserId();
        notificationService.markAllAsRead(userId);
        return ResponseEntity.noContent().build();
    }
}