package com.example.tutormanagement.dto.subject;

import com.example.tutormanagement.entity.Subject;
import lombok.Builder;
import lombok.Getter;

import java.time.LocalDateTime;

@Getter
@Builder
public class SubjectResponse {
    private Long id;
    private String name;
    private String color;
    private LocalDateTime createdAt;

    public static SubjectResponse fromEntity(Subject s) {
        return fromEntity(s, null);
    }

    public static SubjectResponse fromEntity(Subject s, String color) {
        return SubjectResponse.builder()
                .id(s.getId())
                .name(s.getName())
                .color(color)
                .createdAt(s.getCreatedAt())
                .build();
    }
}
