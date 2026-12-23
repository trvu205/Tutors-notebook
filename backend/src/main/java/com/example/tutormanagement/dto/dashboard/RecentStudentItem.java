package com.example.tutormanagement.dto.dashboard;

import com.example.tutormanagement.entity.Student;
import lombok.Builder;
import lombok.Getter;

import java.time.LocalDateTime;

@Getter
@Builder
public class RecentStudentItem {
    private Long id;
    private String name;
    private LocalDateTime createdAt;

    public static RecentStudentItem fromEntity(Student s) {
        return RecentStudentItem.builder()
                .id(s.getId())
                .name(s.getName())
                .createdAt(s.getCreatedAt())
                .build();
    }
}