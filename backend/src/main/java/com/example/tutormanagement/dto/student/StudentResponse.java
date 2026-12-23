package com.example.tutormanagement.dto.student;

import com.example.tutormanagement.dto.subject.SubjectResponse;
import com.example.tutormanagement.entity.Student;
import lombok.Builder;
import lombok.Getter;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.Comparator;
import java.util.List;

@Getter
@Builder
public class StudentResponse {
    private Long id;
    private String name;
    private LocalDate dateOfBirth;
    private String phone;
    private String address;
    private Integer pricePerSession;
    private boolean hasAccount; // true nếu học sinh đã được cấp tài khoản đăng nhập (Phase 4 sẽ dùng)
    private LocalDateTime createdAt;
    private List<SubjectResponse> subjects;

    public static StudentResponse fromEntity(Student s) {
        return StudentResponse.builder()
                .id(s.getId())
                .name(s.getName())
                .dateOfBirth(s.getDateOfBirth())
                .phone(s.getPhone())
                .address(s.getAddress())
                .pricePerSession(s.getPricePerSession())
                .hasAccount(s.getUser() != null)
                .createdAt(s.getCreatedAt())
                .subjects(s.getSubjects().stream()
                        .map(subject -> SubjectResponse.fromEntity(subject, s.getSubjectColors().get(subject.getId())))
                        .sorted(Comparator.comparing(SubjectResponse::getName))
                        .toList())
                .build();
    }
}
