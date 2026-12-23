package com.example.tutormanagement.dto.progress;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.Getter;
import lombok.Setter;

/** Giáo viên sửa bản báo cáo gửi phụ huynh. version chống ghi đè khi sửa từ 2 tab (trả 409). */
@Getter
@Setter
public class ProgressReportUpdateRequest {

    @Size(max = 10000, message = "Báo cáo phụ huynh tối đa 10000 ký tự")
    private String parentReport;

    @NotNull(message = "Thiếu phiên bản dữ liệu, hãy tải lại trang")
    private Long version;
}
