package com.example.tutormanagement.dto.ai;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

/**
 * Bản nháp "AI hỗ trợ chấm" của 1 bài nộp — CHỈ là đề xuất, không phải điểm chính thức.
 * Được lưu dạng JSON trong submissions.ai_draft_json (phần nội dung), các field meta đọc từ cột riêng.
 *
 * @param stale true khi đề/đáp án đã thay đổi sau lúc AI chấm -> giáo viên nên chạy lại
 */
@JsonIgnoreProperties(ignoreUnknown = true)
public record AiGradingDraftResponse(
        Long submissionId,
        BigDecimal suggestedScore,
        List<Item> items,
        List<String> strengths,
        List<String> mistakes,
        List<String> suggestions,
        String feedback,
        String unreadable,
        String confidence,
        List<String> warnings,
        String criteria,
        String model,
        LocalDateTime createdAt,
        boolean stale) {

    @JsonIgnoreProperties(ignoreUnknown = true)
    public record Item(String label, BigDecimal score, BigDecimal maxScore, String correct, String mistakes, String deduction) {}

    public AiGradingDraftResponse withMeta(Long submissionId, String criteria, String model, LocalDateTime createdAt, boolean stale) {
        return new AiGradingDraftResponse(submissionId, suggestedScore, items, strengths, mistakes, suggestions, feedback,
                unreadable, confidence, warnings, criteria, model, createdAt, stale);
    }
}
