package com.example.tutormanagement.dto.submission;

import com.example.tutormanagement.entity.Role;
import com.example.tutormanagement.entity.Submission;
import lombok.Builder;
import lombok.Getter;

import java.math.BigDecimal;
import java.time.LocalDateTime;

@Getter
@Builder
public class SubmissionResponse {
    private Long id;
    private String content;
    private String fileOriginalName;
    private String downloadUrl; // /api/submissions/{id}/download -- KHÔNG lộ fileUrl (tên UUID) thật trên server
    private Role submittedByRole;
    private LocalDateTime submittedAt;
    private BigDecimal score;
    private String feedback;

    public static SubmissionResponse fromEntity(Submission s) {
        return SubmissionResponse.builder()
                .id(s.getId())
                .content(s.getContent())
                .fileOriginalName(s.getFileOriginalName())
                .downloadUrl("/api/submissions/" + s.getId() + "/download")
                .submittedByRole(s.getSubmittedByRole())
                .submittedAt(s.getSubmittedAt())
                .score(s.getScore())
                .feedback(s.getFeedback())
                .build();
    }
}
