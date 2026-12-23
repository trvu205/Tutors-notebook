package com.example.tutormanagement.controller;

import com.example.tutormanagement.dto.dashboard.DashboardResponse;
import com.example.tutormanagement.security.CurrentUserProvider;
import com.example.tutormanagement.service.DashboardService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/dashboard")
@RequiredArgsConstructor
public class DashboardController {

    private final DashboardService dashboardService;
    private final CurrentUserProvider currentUserProvider;

    @GetMapping
    public ResponseEntity<DashboardResponse> getDashboard() {
        Long teacherId = currentUserProvider.getCurrentTeacherId();
        return ResponseEntity.ok(dashboardService.getForTeacher(teacherId));
    }
}