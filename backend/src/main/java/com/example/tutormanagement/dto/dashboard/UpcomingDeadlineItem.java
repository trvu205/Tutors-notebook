package com.example.tutormanagement.dto.dashboard;

import com.example.tutormanagement.entity.Assignment;
import lombok.Builder;
import lombok.Getter;

import java.time.LocalDateTime;

@Getter
@Builder
public class UpcomingDeadlineItem {
    private Long assignmentId;
    private Long studentId;
    private String studentName;
    private String title;
    private LocalDateTime deadline;

    public static UpcomingDeadlineItem fromEntity(Assignment a) {
        return UpcomingDeadlineItem.builder()
                .assignmentId(a.getId())
                .studentId(a.getStudent().getId())
                .studentName(a.getStudent().getName())
                .title(a.getTitle())
                .deadline(a.getDeadline())
                .build();
    }
}