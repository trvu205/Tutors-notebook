package com.example.tutormanagement.dto.assignment;

import com.example.tutormanagement.entity.Assignment;
import com.example.tutormanagement.entity.Role;
import lombok.Builder;
import lombok.Getter;

import java.time.LocalDateTime;

// Dùng cho trang "Bài tập" tổng hợp (tất cả học sinh) — khác AssignmentResponse
// vốn chỉ dùng trong ngữ cảnh 1 học sinh cụ thể nên không cần lộ studentName.
@Getter
@Builder
public class AssignmentOverviewResponse {
    private Long id;
    private String title;
    private LocalDateTime deadline;
    private Long studentId;
    private String studentName;
    private long submissionCount;
    private long pendingCount; // số bài nộp trong assignment này chưa được chấm điểm

    public static AssignmentOverviewResponse fromEntity(Assignment a) {
        // Tài liệu giáo viên dùng chung nơi lưu với bài làm nhưng không tính là lần nộp.
        long submitted = 0;
        long pending = 0;
        for (var submission : a.getSubmissions()) {
            if (submission.getSubmittedByRole() != Role.STUDENT) continue;
            submitted++;
            if (submission.getScore() == null) pending++;
        }
        return AssignmentOverviewResponse.builder()
                .id(a.getId())
                .title(a.getTitle())
                .deadline(a.getDeadline())
                .studentId(a.getStudent().getId())
                .studentName(a.getStudent().getName())
                .submissionCount(submitted)
                .pendingCount(pending)
                .build();
    }
}
