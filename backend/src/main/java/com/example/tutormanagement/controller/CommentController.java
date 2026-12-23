package com.example.tutormanagement.controller;

import com.example.tutormanagement.dto.comment.CommentRequest;
import com.example.tutormanagement.dto.comment.CommentResponse;
import com.example.tutormanagement.security.CurrentUserProvider;
import com.example.tutormanagement.service.CommentService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/students/{studentId}/comments")
@RequiredArgsConstructor
public class CommentController {

    private final CommentService commentService;
    private final CurrentUserProvider currentUserProvider;

    @GetMapping
    public ResponseEntity<List<CommentResponse>> getAll(@PathVariable Long studentId) {
        Long teacherId = currentUserProvider.getCurrentTeacherId();
        return ResponseEntity.ok(commentService.getAllForStudent(studentId, teacherId));
    }

    @PostMapping
    public ResponseEntity<CommentResponse> create(
            @PathVariable Long studentId, @Valid @RequestBody CommentRequest request) {
        Long teacherId = currentUserProvider.getCurrentTeacherId();
        CommentResponse created = commentService.create(studentId, request, teacherId);
        return ResponseEntity.status(HttpStatus.CREATED).body(created);
    }
}
