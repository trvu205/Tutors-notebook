package com.example.tutormanagement.dto.progress;

import jakarta.validation.constraints.NotNull;
import lombok.Getter;
import lombok.Setter;

import java.time.LocalDate;

/** Tạo báo cáo tiến bộ bằng AI cho 1 khoảng ngày (và 1 môn, không bắt buộc). */
@Getter
@Setter
public class ProgressReportRequest {

    @NotNull(message = "Hãy chọn ngày bắt đầu")
    private LocalDate from;

    @NotNull(message = "Hãy chọn ngày kết thúc")
    private LocalDate to;

    private Long subjectId;
}
