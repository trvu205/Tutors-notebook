package com.example.tutormanagement.controller;

import com.example.tutormanagement.dto.assignment.AssignmentOverviewResponse;
import com.example.tutormanagement.dto.assignment.AssignmentRequest;
import com.example.tutormanagement.dto.assignment.AssignmentResponse;
import com.example.tutormanagement.security.CurrentUserProvider;
import com.example.tutormanagement.service.AssignmentService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;

@RestController
@RequiredArgsConstructor
public class AssignmentController {

    private final AssignmentService assignmentService;
    private final CurrentUserProvider currentUserProvider;

    @GetMapping("/api/students/{studentId}/assignments")
    public ResponseEntity<List<AssignmentResponse>> getAllForStudent(@PathVariable Long studentId) {
        Long teacherId = currentUserProvider.getCurrentTeacherId();
        return ResponseEntity.ok(assignmentService.getAllForStudent(studentId, teacherId));
    }

    @PostMapping(value = "/api/students/{studentId}/assignments", consumes = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<AssignmentResponse> create(
            @PathVariable Long studentId, @Valid @RequestBody AssignmentRequest request) {
        Long teacherId = currentUserProvider.getCurrentTeacherId();
        AssignmentResponse created = assignmentService.create(studentId, request, teacherId);
        return ResponseEntity.status(HttpStatus.CREATED).body(created);
    }

    // Đề bài và file được lưu cùng transaction; giữ API JSON cho giao bài không có file.
    @PostMapping(value = "/api/students/{studentId}/assignments", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<AssignmentResponse> createWithFile(
            @PathVariable Long studentId,
            @Valid @RequestPart("assignment") AssignmentRequest request,
            @RequestPart("file") MultipartFile file) {
        Long teacherId = currentUserProvider.getCurrentTeacherId();
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(assignmentService.create(studentId, request, teacherId, file));
    }

    @GetMapping("/api/assignments/{id}")
    public ResponseEntity<AssignmentResponse> getById(@PathVariable Long id) {
        Long teacherId = currentUserProvider.getCurrentTeacherId();
        return ResponseEntity.ok(assignmentService.getByIdForTeacher(id, teacherId));
    }

    @PutMapping("/api/assignments/{id}")
    public ResponseEntity<AssignmentResponse> update(
            @PathVariable Long id, @Valid @RequestBody AssignmentRequest request) {
        Long teacherId = currentUserProvider.getCurrentTeacherId();
        return ResponseEntity.ok(assignmentService.update(id, request, teacherId));
    }

    @DeleteMapping("/api/assignments/{id}")
    public ResponseEntity<Void> delete(@PathVariable Long id) {
        Long teacherId = currentUserProvider.getCurrentTeacherId();
        assignmentService.delete(id, teacherId);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/api/assignments")
    public ResponseEntity<List<AssignmentOverviewResponse>> getAllForTeacher(
            @RequestParam(required = false, defaultValue = "false") boolean pendingOnly) {
        Long teacherId = currentUserProvider.getCurrentTeacherId();
        return ResponseEntity.ok(assignmentService.getOverviewForTeacher(teacherId, pendingOnly));
    }
}
