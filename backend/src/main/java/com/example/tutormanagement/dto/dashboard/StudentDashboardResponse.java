package com.example.tutormanagement.dto.dashboard;

import com.example.tutormanagement.dto.comment.CommentResponse;
import lombok.Builder;
import lombok.Getter;

import java.util.List;

@Getter
@Builder
public class StudentDashboardResponse {
    private long totalAssignments;
    private long incompleteAssignments; // bài tập chưa có bài nộp nào
    private Double averageScore;        // điểm gia sư (bài tập + kiểm tra tại buổi) — null nếu chưa có điểm
    private long totalSessions;
    private List<CommentResponse> recentComments;
}