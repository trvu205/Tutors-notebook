package com.example.tutormanagement.controller;

import com.example.tutormanagement.dto.score.ScoreEntryResponse;
import com.example.tutormanagement.dto.score.ScoreRecordRequest;
import com.example.tutormanagement.security.CurrentUserProvider;
import com.example.tutormanagement.service.ScoreService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/**
 * Bảng điểm: TEACHER xem điểm học sinh của mình + nhập/sửa/xóa điểm tay;
 * STUDENT chỉ xem điểm của chính mình (/api/student/scores).
 */
@RestController
@RequiredArgsConstructor
public class ScoreController {

    private final ScoreService scoreService;
    private final CurrentUserProvider currentUserProvider;

    // studentId bỏ trống -> toàn bộ học sinh của giáo viên
    @GetMapping("/api/scores")
    public ResponseEntity<List<ScoreEntryResponse>> getAll(@RequestParam(required = false) Long studentId) {
        Long teacherId = currentUserProvider.getCurrentTeacherId();
        return ResponseEntity.ok(scoreService.getForTeacher(teacherId, studentId));
    }

    @PostMapping("/api/scores")
    public ResponseEntity<ScoreEntryResponse> create(@Valid @RequestBody ScoreRecordRequest request) {
        Long teacherId = currentUserProvider.getCurrentTeacherId();
        return ResponseEntity.status(HttpStatus.CREATED).body(scoreService.create(request, teacherId));
    }

    @PutMapping("/api/scores/{id}")
    public ResponseEntity<ScoreEntryResponse> update(@PathVariable Long id, @Valid @RequestBody ScoreRecordRequest request) {
        Long teacherId = currentUserProvider.getCurrentTeacherId();
        return ResponseEntity.ok(scoreService.update(id, request, teacherId));
    }

    @DeleteMapping("/api/scores/{id}")
    public ResponseEntity<Void> delete(@PathVariable Long id) {
        Long teacherId = currentUserProvider.getCurrentTeacherId();
        scoreService.delete(id, teacherId);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/api/student/scores")
    public ResponseEntity<List<ScoreEntryResponse>> getMine() {
        Long studentId = currentUserProvider.getCurrentStudentId();
        return ResponseEntity.ok(scoreService.getForStudent(studentId));
    }
}
