/**
 * ============================================================
 * FILE: backend/src/main/java/com/example/tutormanagement/controller/SubmissionController.java
 * ============================================================
 * 🎯 CHỨC NĂNG:
 *    - REST Controller xử lý toàn bộ quy trình nộp bài và chấm bài:
 *      + `POST /api/assignments/{assignmentId}/submissions`: Tiếp nhận file nộp bài (Multipart/form-data) từ học sinh hoặc giáo viên.
 *      + `GET /api/submissions/{id}/download`: Tải file bài làm về máy hoặc truyền luồng stream xem trước trên trình duyệt.
 *      + `PATCH /api/submissions/{id}/grade`: Giáo viên chấm điểm (0-10) và lưu nhận xét.
 *
 * 🔗 MỐI QUAN HỆ & LUỒNG DỮ LIỆU:
 *    - Nhận vào từ: `submissionApi.js` (Frontend).
 *    - Luồng dữ liệu: Upload file ➔ SubmissionController ➔ FileStorageService (lưu ổ đĩa) ➔ SubmissionRepository ➔ Trả về SubmissionResponse.
 * ============================================================
 */
package com.example.tutormanagement.controller;

import com.example.tutormanagement.dto.submission.GradeRequest;
import com.example.tutormanagement.dto.submission.SubmissionResponse;
import com.example.tutormanagement.entity.Role;
import com.example.tutormanagement.security.CurrentUserProvider;
import com.example.tutormanagement.service.SubmissionService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.core.io.Resource;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequiredArgsConstructor
public class SubmissionController {

    private final SubmissionService submissionService;
    private final CurrentUserProvider currentUserProvider;

    // POST /api/assignments/{id}/submissions -- cả TEACHER và STUDENT đều gọi được,
    // Service sẽ tự rẽ nhánh theo role lấy từ CurrentUserProvider (không nhận role từ client gửi lên)
    @PostMapping(value = "/api/assignments/{assignmentId}/submissions", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<SubmissionResponse> submit(
            @PathVariable Long assignmentId,
            @RequestParam(required = false) String content,
            @RequestPart("file") MultipartFile file) {

        Role role = currentUserProvider.getCurrentRole();
        SubmissionResponse response = switch (role) {
            case TEACHER -> submissionService.submitAsTeacher(
                    assignmentId, content, file, currentUserProvider.getCurrentTeacherId());
            case STUDENT -> submissionService.submitAsStudent(
                    assignmentId, content, file, currentUserProvider.getCurrentStudentId());
        };
        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }

    // GET /api/submissions/{id}/download -- kiểm tra quyền trước khi cho tải, trả file thật
    @GetMapping("/api/submissions/{id}/download")
    public ResponseEntity<Resource> download(@PathVariable Long id) {
        Role role = currentUserProvider.getCurrentRole();
        SubmissionService.FileDownload download = switch (role) {
            case TEACHER -> submissionService.downloadAsTeacher(id, currentUserProvider.getCurrentTeacherId());
            case STUDENT -> submissionService.downloadAsStudent(id, currentUserProvider.getCurrentStudentId());
        };

        return ResponseEntity.ok()
                .contentType(MediaType.APPLICATION_OCTET_STREAM)
                .header(HttpHeaders.CONTENT_DISPOSITION,
                        ContentDisposition.attachment().filename(download.originalFileName(), java.nio.charset.StandardCharsets.UTF_8).build().toString())
                .body(download.resource());
    }

    // PATCH /api/submissions/{id}/grade -- chỉ TEACHER được chấm điểm
    @PatchMapping("/api/submissions/{id}/grade")
    public ResponseEntity<SubmissionResponse> grade(@PathVariable Long id, @Valid @RequestBody GradeRequest request) {
        Long teacherId = currentUserProvider.getCurrentTeacherId();
        return ResponseEntity.ok(submissionService.grade(id, request, teacherId));
    }
}
