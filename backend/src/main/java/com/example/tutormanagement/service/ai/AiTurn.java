package com.example.tutormanagement.service.ai;

/**
 * Một lượt trong cuộc trò chuyện gửi cho AI: role "user" (giáo viên) hoặc "model" (câu trả lời trước đó của AI).
 */
public record AiTurn(String role, String text) {

    public static AiTurn user(String text) {
        return new AiTurn("user", text);
    }

    public static AiTurn model(String text) {
        return new AiTurn("model", text);
    }
}
