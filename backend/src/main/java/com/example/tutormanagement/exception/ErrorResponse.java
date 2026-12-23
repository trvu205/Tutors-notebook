package com.example.tutormanagement.exception;

import com.fasterxml.jackson.annotation.JsonInclude;
import lombok.Builder;
import lombok.Getter;

import java.time.LocalDateTime;
import java.util.Map;

/**
 * Format lỗi thống nhất cho toàn bộ API (đúng theo mục 7 của prompt).
 * "errors" chỉ xuất hiện khi lỗi đến từ validate nhiều field (@Valid) — dùng @JsonInclude
 * để không trả field null/rỗng vô nghĩa cho các lỗi khác.
 */
@Getter
@Builder
public class ErrorResponse {
    private int status;
    private String message;
    private LocalDateTime timestamp;

    @JsonInclude(JsonInclude.Include.NON_NULL)
    private Map<String, String> errors;
}
