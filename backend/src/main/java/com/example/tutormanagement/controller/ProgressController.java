package com.example.tutormanagement.controller;

import com.example.tutormanagement.dto.progress.ProgressReportRequest;
import com.example.tutormanagement.dto.progress.ProgressReportResponse;
import com.example.tutormanagement.dto.progress.ProgressReportUpdateRequest;
import com.example.tutormanagement.dto.progress.ProgressStatsResponse;
import com.example.tutormanagement.security.CurrentUserProvider;
import com.example.tutormanagement.service.ProgressService;
import com.example.tutormanagement.service.ai.AiProgressReportService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;

/**
 * Tab "Phân tích học tập" (TEACHER):
 * - GET    /api/students/{studentId}/progress?from&to&subjectId : số liệu do backend tính (không gọi AI, không tốn lượt)
 * - GET    /api/students/{studentId}/progress/reports          : các báo cáo đã lưu
 * - POST   /api/students/{studentId}/progress/reports          : AI tổng hợp -> lưu thành báo cáo MỚI
 * - PUT    /api/progress-reports/{id}                          : sửa bản gửi phụ huynh (có version, 409 khi xung đột)
 * - DELETE /api/progress-reports/{id}
 */
@RestController
@RequiredArgsConstructor
public class ProgressController {

    private final ProgressService progressService;
    private final AiProgressReportService reportService;
    private final CurrentUserProvider currentUserProvider;

    @GetMapping("/api/students/{studentId}/progress")
    public ResponseEntity<ProgressStatsResponse> stats(
            @PathVariable Long studentId,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
            @RequestParam(required = false) Long subjectId) {
        Long teacherId = currentUserProvider.getCurrentTeacherId();
        return ResponseEntity.ok(progressService.computeStats(studentId, teacherId, from, to, subjectId));
    }

    @GetMapping("/api/students/{studentId}/progress/reports")
    public ResponseEntity<List<ProgressReportResponse>> list(@PathVariable Long studentId) {
        Long teacherId = currentUserProvider.getCurrentTeacherId();
        return ResponseEntity.ok(reportService.list(studentId, teacherId));
    }

    @PostMapping("/api/students/{studentId}/progress/reports")
    public ResponseEntity<ProgressReportResponse> create(
            @PathVariable Long studentId, @Valid @RequestBody ProgressReportRequest request) {
        Long teacherId = currentUserProvider.getCurrentTeacherId();
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(reportService.create(studentId, teacherId, request.getFrom(), request.getTo(), request.getSubjectId()));
    }

    @PutMapping("/api/progress-reports/{id}")
    public ResponseEntity<ProgressReportResponse> update(
            @PathVariable Long id, @Valid @RequestBody ProgressReportUpdateRequest request) {
        Long teacherId = currentUserProvider.getCurrentTeacherId();
        return ResponseEntity.ok(reportService.update(id, teacherId, request));
    }

    @DeleteMapping("/api/progress-reports/{id}")
    public ResponseEntity<Void> delete(@PathVariable Long id) {
        Long teacherId = currentUserProvider.getCurrentTeacherId();
        reportService.delete(id, teacherId);
        return ResponseEntity.noContent().build();
    }
}
