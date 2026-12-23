package com.example.tutormanagement.dto.ai;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import lombok.Data;

import java.util.List;

/**
 * Body của POST /api/ai/chat. Lịch sử hội thoại do FE giữ và gửi lại mỗi lượt (backend không lưu),
 * lượt cuối phải là câu hỏi mới của giáo viên.
 * studentId: học sinh đang mở trên màn hình (nếu có) để AI ưu tiên trả lời về học sinh đó.
 */
@Data
public class AiChatRequest {

    @NotEmpty(message = "Chưa có tin nhắn")
    @Size(max = 30, message = "Cuộc trò chuyện quá dài, hãy bắt đầu cuộc trò chuyện mới")
    private List<@Valid Message> messages;

    private Long studentId;

    @Data
    public static class Message {
        @NotBlank
        @Pattern(regexp = "user|model", message = "role không hợp lệ")
        private String role;

        @NotBlank(message = "Tin nhắn trống")
        @Size(max = 4000, message = "Mỗi tin nhắn tối đa 4000 ký tự")
        private String content;
    }
}
