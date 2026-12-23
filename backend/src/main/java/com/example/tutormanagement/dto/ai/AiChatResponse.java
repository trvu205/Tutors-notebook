package com.example.tutormanagement.dto.ai;

/**
 * Câu trả lời của trợ lý AI. contextLabel: tên học sinh AI đang ưu tiên (null nếu đang hỏi chung cả lớp).
 */
public record AiChatResponse(String reply, String contextLabel) {}
