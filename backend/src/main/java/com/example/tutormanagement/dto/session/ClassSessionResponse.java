package com.example.tutormanagement.dto.session;

import com.example.tutormanagement.entity.ClassSession;
import lombok.Builder;
import lombok.Getter;

import java.time.LocalDate;
import java.time.LocalTime;

@Getter
@Builder
public class ClassSessionResponse {
    private Long id;
    private LocalDate sessionDate;
    private LocalTime startTime;
    private Integer duration;
    private String note;
    private Long subjectId;
    private String subjectName;
    private String subjectColor;

    public static ClassSessionResponse fromEntity(ClassSession cs) {
        return ClassSessionResponse.builder()
                .id(cs.getId())
                .sessionDate(cs.getSessionDate())
                .startTime(cs.getStartTime())
                .duration(cs.getDuration())
                .note(cs.getNote())
                .subjectId(cs.getSubject() != null ? cs.getSubject().getId() : null)
                .subjectName(cs.getSubject() != null ? cs.getSubject().getName() : null)
                .subjectColor(cs.getSubject() != null ? cs.getStudent().getSubjectColors().get(cs.getSubject().getId()) : null)
                .build();
    }
}
