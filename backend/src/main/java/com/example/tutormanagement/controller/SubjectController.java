package com.example.tutormanagement.controller;

import com.example.tutormanagement.dto.subject.SubjectRequest;
import com.example.tutormanagement.dto.subject.SubjectResponse;
import com.example.tutormanagement.security.CurrentUserProvider;
import com.example.tutormanagement.service.SubjectService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/subjects")
@RequiredArgsConstructor
public class SubjectController {

    private final SubjectService subjectService;
    private final CurrentUserProvider currentUserProvider;

    @GetMapping
    public ResponseEntity<List<SubjectResponse>> getAll() {
        Long teacherId = currentUserProvider.getCurrentTeacherId();
        return ResponseEntity.ok(subjectService.getAllForTeacher(teacherId));
    }

    @PostMapping
    public ResponseEntity<SubjectResponse> create(@Valid @RequestBody SubjectRequest request) {
        Long teacherId = currentUserProvider.getCurrentTeacherId();
        SubjectResponse created = subjectService.create(request, teacherId);
        return ResponseEntity.status(HttpStatus.CREATED).body(created);
    }

    @PutMapping("/{id}")
    public ResponseEntity<SubjectResponse> update(@PathVariable Long id, @Valid @RequestBody SubjectRequest request) {
        Long teacherId = currentUserProvider.getCurrentTeacherId();
        return ResponseEntity.ok(subjectService.update(id, request, teacherId));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable Long id) {
        Long teacherId = currentUserProvider.getCurrentTeacherId();
        subjectService.delete(id, teacherId);
        return ResponseEntity.noContent().build();
    }
}