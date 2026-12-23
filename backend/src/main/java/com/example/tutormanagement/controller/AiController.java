package com.example.tutormanagement.controller;

import com.example.tutormanagement.dto.ai.AiAssignmentDraftRequest;
import com.example.tutormanagement.dto.ai.AiChatRequest;
import com.example.tutormanagement.dto.ai.AiChatResponse;
import com.example.tutormanagement.dto.ai.AiAssignmentDraftResponse;
import com.example.tutormanagement.dto.ai.AiGradingDraftResponse;
import com.example.tutormanagement.dto.ai.AiGradingRequest;
import com.example.tutormanagement.security.CurrentUserProvider;
import com.example.tutormanagement.service.ai.AiAssignmentService;
import com.example.tutormanagement.service.ai.AiChatService;
import com.example.tutormanagement.service.ai.AiClient;
import com.example.tutormanagement.service.ai.AiGradingService;
import com.example.tutormanagement.service.ai.AiUsageGuard;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

/**
 * API AI dành riêng cho TEACHER (getCurrentTeacherId() trả 403 với STUDENT):
 * - GET  /api/ai/status                              : AI đã cấu hình chưa + hạn mức hôm nay (FE khóa nút khi chưa có key)
 * - GET  /api/submissions/{id}/ai-grading            : bản nháp chấm AI đã lưu (204 nếu chưa có)
 * - POST /api/submissions/{id}/ai-grading            : chạy AI hỗ trợ chấm -> lưu bản NHÁP, không đổi điểm chính thức
 * - POST /api/students/{studentId}/assignments/ai-draft : AI tạo bản nháp bài tập (không lưu, không giao)
 * - POST /api/ai/chat                                : khung chat trợ lý AI (đọc dữ liệu lớp, không sửa gì)
 */
@RestController
@RequiredArgsConstructor
public class AiController {

    private final AiClient aiClient;
    private final AiUsageGuard usageGuard;
    private final AiGradingService aiGradingService;
    private final AiAssignmentService aiAssignmentService;
    private final AiChatService aiChatService;
    private final CurrentUserProvider currentUserProvider;

    public record AiStatusResponse(boolean enabled, String model, int dailyLimit, int usedToday) {}

    @GetMapping("/api/ai/status")
    public ResponseEntity<AiStatusResponse> status() {
        Long teacherId = currentUserProvider.getCurrentTeacherId();
        return ResponseEntity.ok(new AiStatusResponse(aiClient.isConfigured(), aiClient.modelName(),
                usageGuard.dailyLimit(), usageGuard.usedToday(teacherId)));
    }

    @GetMapping("/api/submissions/{id}/ai-grading")
    public ResponseEntity<AiGradingDraftResponse> getGradingDraft(@PathVariable Long id) {
        Long teacherId = currentUserProvider.getCurrentTeacherId();
        AiGradingDraftResponse draft = aiGradingService.get(id, teacherId);
        return draft == null ? ResponseEntity.noContent().build() : ResponseEntity.ok(draft);
    }

    @PostMapping("/api/submissions/{id}/ai-grading")
    public ResponseEntity<AiGradingDraftResponse> createGradingDraft(
            @PathVariable Long id, @Valid @RequestBody(required = false) AiGradingRequest request) {
        Long teacherId = currentUserProvider.getCurrentTeacherId();
        return ResponseEntity.ok(aiGradingService.draft(id, teacherId, request == null ? null : request.getCriteria()));
    }

    @PostMapping("/api/students/{studentId}/assignments/ai-draft")
    public ResponseEntity<AiAssignmentDraftResponse> draftAssignment(
            @PathVariable Long studentId, @Valid @RequestBody AiAssignmentDraftRequest request) {
        Long teacherId = currentUserProvider.getCurrentTeacherId();
        return ResponseEntity.ok(aiAssignmentService.generate(studentId, teacherId, request));
    }

    @PostMapping("/api/ai/chat")
    public ResponseEntity<AiChatResponse> chat(@Valid @RequestBody AiChatRequest request) {
        Long teacherId = currentUserProvider.getCurrentTeacherId();
        return ResponseEntity.ok(aiChatService.chat(teacherId, request));
    }
}
