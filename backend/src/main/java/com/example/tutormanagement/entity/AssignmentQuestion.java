package com.example.tutormanagement.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.math.BigDecimal;

/**
 * Một câu hỏi trong đề có cấu trúc (bảng assignment_questions, thuộc Assignment).
 * - content/points/skill: học sinh xem được.
 * - answer/explanation: đáp án + hướng dẫn chấm, CHỈ trả cho giáo viên (AssignmentResponse lọc theo role).
 */
@Embeddable
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class AssignmentQuestion {

    @Column(nullable = false, length = 2000)
    private String content;

    // Điểm tối đa của câu; tổng các câu = 10 (kiểm tra ở AssignmentService)
    @Column(nullable = false, precision = 4, scale = 2)
    private BigDecimal points;

    // Chủ đề/kỹ năng mà câu này kiểm tra — phục vụ phân tích tiến bộ sau này
    @Column(length = 160)
    private String skill;

    @Column(length = 2000)
    private String answer;

    @Column(length = 2000)
    private String explanation;
}
