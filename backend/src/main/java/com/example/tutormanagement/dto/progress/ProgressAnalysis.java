package com.example.tutormanagement.dto.progress;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;

import java.util.List;

/**
 * Phần diễn giải do AI viết dựa trên ProgressStatsResponse. Mỗi nhận định kèm danh sách mã bằng chứng (E1, E2...)
 * trỏ tới ProgressStatsResponse.evidence; nhận định không có bằng chứng bị loại khi kiểm tra kết quả.
 */
@JsonIgnoreProperties(ignoreUnknown = true)
public record ProgressAnalysis(
        String summary,
        List<Finding> highlights,
        List<Finding> difficulties,
        List<String> recommendations,
        List<PracticeSkill> practiceSkills,
        List<String> dataGaps) {

    @JsonIgnoreProperties(ignoreUnknown = true)
    public record Finding(String text, List<String> evidence) {}

    /** Kỹ năng cần luyện — FE dùng để mở form "Tạo bài luyện tập" điền sẵn. */
    @JsonIgnoreProperties(ignoreUnknown = true)
    public record PracticeSkill(String skill, String reason, List<String> evidence) {}
}
