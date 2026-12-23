package com.example.tutormanagement.dto.auth;

import com.example.tutormanagement.entity.Role;
import lombok.Builder;
import lombok.Getter;

@Getter
@Builder
public class LoginResponse {
    private String accessToken;
    private Long userId;
    private Role role;
    private String name;
    private Long teacherId;
    private Long studentId;
}