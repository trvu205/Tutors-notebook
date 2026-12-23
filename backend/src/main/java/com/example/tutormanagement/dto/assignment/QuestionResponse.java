package com.example.tutormanagement.dto.assignment;

import com.example.tutormanagement.entity.AssignmentQuestion;
import com.fasterxml.jackson.annotation.JsonInclude;
import lombok.Builder;
import lombok.Getter;

import java.math.BigDecimal;

/** Câu hỏi trả về FE. answer/explanation chỉ có khi includeAnswers = true (API phía giáo viên). */
@Getter
@Builder
@JsonInclude(JsonInclude.Include.NON_NULL)
public class QuestionResponse {
    private String content;
    private BigDecimal points;
    private String skill;
    private String answer;
    private String explanation;

    public static QuestionResponse from(AssignmentQuestion q, boolean includeAnswers) {
        return QuestionResponse.builder()
                .content(q.getContent())
                .points(q.getPoints())
                .skill(q.getSkill())
                .answer(includeAnswers ? q.getAnswer() : null)
                .explanation(includeAnswers ? q.getExplanation() : null)
                .build();
    }
}
