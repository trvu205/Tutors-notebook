package com.example.tutormanagement.dto.ai;

import java.math.BigDecimal;
import java.util.List;

/**
 * Bản nháp bài tập do AI tạo — KHÔNG được lưu hay giao. Giáo viên xem, sửa trong form rồi bấm "Giao bài"
 * (POST /api/students/{id}/assignments kèm questions) thì mới tạo bài và gửi thông báo cho học sinh.
 */
public record AiAssignmentDraftResponse(
        String title,
        String instructions,
        List<Question> questions,
        List<String> warnings,
        boolean historyUsed,
        int historyCount) {

    public record Question(String content, BigDecimal points, String skill, String answer, String explanation) {}
}
