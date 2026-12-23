package com.example.tutormanagement.dto.session;

import com.example.tutormanagement.entity.ClassSession;
import lombok.Builder;
import lombok.Getter;

import java.time.LocalDate;
import java.time.LocalTime;

// Dùng cho trang "Buổi học" tổng hợp (tất cả học sinh) — khác ClassSessionResponse
// vốn chỉ dùng trong ngữ cảnh 1 học sinh cụ thể nên không cần lộ studentName.
@Getter
@Builder
public class ClassSessionOverviewResponse {
    private Long id;
    private LocalDate sessionDate;
    private LocalTime startTime;
    private Integer duration;
    private String note;
    private Long subjectId;
    private String subjectName;
    private String subjectColor;
    private Long studentId;
    private String studentName;

    public static ClassSessionOverviewResponse fromEntity(ClassSession cs) {
        return ClassSessionOverviewResponse.builder()
                .id(cs.getId())
                .sessionDate(cs.getSessionDate())
                .startTime(cs.getStartTime())
                .duration(cs.getDuration())
                .note(cs.getNote())
                .subjectId(cs.getSubject() != null ? cs.getSubject().getId() : null)
                .subjectName(cs.getSubject() != null ? cs.getSubject().getName() : null)
                .subjectColor(cs.getSubject() != null ? cs.getStudent().getSubjectColors().get(cs.getSubject().getId()) : null)
                .studentId(cs.getStudent().getId())
                .studentName(cs.getStudent().getName())
                .build();
    }
}
