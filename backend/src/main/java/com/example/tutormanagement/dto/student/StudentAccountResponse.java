package com.example.tutormanagement.dto.student;

import lombok.Builder;
import lombok.Getter;

@Getter
@Builder
public class StudentAccountResponse {
    private Long studentId;
    private String username;
    private String password;
}