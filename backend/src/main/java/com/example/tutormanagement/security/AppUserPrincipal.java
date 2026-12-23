package com.example.tutormanagement.security;

import com.example.tutormanagement.entity.Role;

public record AppUserPrincipal(
        Long userId,
        Role role,
        Long teacherId,   // null nếu role = STUDENT
        Long studentId    // null nếu role = TEACHER
) {
}