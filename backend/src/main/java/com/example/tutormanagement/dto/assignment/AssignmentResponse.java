package com.example.tutormanagement.dto.assignment;

import com.example.tutormanagement.dto.submission.SubmissionResponse;
import com.example.tutormanagement.entity.Assignment;
import com.example.tutormanagement.entity.Submission;
import lombok.Builder;
import lombok.Getter;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

@Getter
@Builder
public class AssignmentResponse {
    private Long id;
    private String title;
    private String description;
    private LocalDateTime deadline;
    private LocalDateTime createdAt;
    private Long subjectId;      // null = bài chưa gắn môn
    private String subjectName;
    private List<SubmissionResponse> submissions;
    // Chỉ có ở API chi tiết: trang chi tiết bài tập cần hiển thị bài này giao cho ai
    private Long studentId;
    private String studentName;
    // Chỉ có ở danh sách bài tập phía STUDENT: đã nộp chưa + điểm của lần nộp mới nhất (null = chưa chấm)
    private Boolean submitted;
    private BigDecimal score;
    // Chỉ có ở API chi tiết. Phía STUDENT không kèm đáp án/hướng dẫn chấm.
    private List<QuestionResponse> questions;

    // Dùng cho danh sách (không cần load submissions -> nhẹ hơn, tránh N+1 query)
    public static AssignmentResponse fromEntity(Assignment a) {
        return AssignmentResponse.builder()
                .id(a.getId())
                .title(a.getTitle())
                .description(a.getDescription())
                .deadline(a.getDeadline())
                .createdAt(a.getCreatedAt())
                .subjectId(a.getSubject() != null ? a.getSubject().getId() : null)
                .subjectName(a.getSubject() != null ? a.getSubject().getName() : null)
                .build();
    }

    // Danh sách phía STUDENT: latest = bài nộp mới nhất của chính học sinh cho bài tập này (null nếu chưa nộp)
    public static AssignmentResponse fromEntityForStudent(Assignment a, Submission latest) {
        AssignmentResponse res = fromEntity(a);
        res.submitted = latest != null;
        res.score = latest != null ? latest.getScore() : null;
        return res;
    }

    // Dùng cho xem chi tiết -> kèm luôn các bài đã nộp và đề có cấu trúc.
    // includeAnswers = true chỉ dùng ở API giáo viên; học sinh không bao giờ nhận đáp án.
    public static AssignmentResponse fromEntityWithSubmissions(Assignment a, boolean includeAnswers) {
        AssignmentResponse res = fromEntity(a);
        res.questions = a.getQuestions().stream()
                .map(q -> QuestionResponse.from(q, includeAnswers))
                .toList();
        res.submissions = a.getSubmissions().stream()
                .map(SubmissionResponse::fromEntity)
                .toList();
        res.studentId = a.getStudent().getId();
        res.studentName = a.getStudent().getName();
        return res;
    }
}
