package com.example.tutormanagement.dto.ai;

import jakarta.validation.constraints.Size;
import lombok.Getter;
import lombok.Setter;

/** Giáo viên bấm "AI hỗ trợ chấm" — có thể bổ sung tiêu chí chấm (nhất là bài cũ chưa có đáp án). */
@Getter
@Setter
public class AiGradingRequest {

    @Size(max = 2000, message = "Tiêu chí chấm tối đa 2000 ký tự")
    private String criteria;
}
