package com.example.tutormanagement.dto.progress;

import java.time.LocalDate;
import java.time.LocalDateTime;

/** Báo cáo tiến bộ đã lưu: ảnh chụp số liệu + diễn giải AI + bản gửi phụ huynh (đã sửa nếu có). */
public record ProgressReportResponse(
        Long id,
        Long subjectId,
        String subjectName,
        LocalDate fromDate,
        LocalDate toDate,
        ProgressStatsResponse stats,
        ProgressAnalysis analysis,
        String parentReport,
        String model,
        Long version,
        LocalDateTime createdAt,
        LocalDateTime updatedAt) {}
