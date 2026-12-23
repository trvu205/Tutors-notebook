package com.example.tutormanagement.dto.dashboard;

import lombok.Builder;
import lombok.Getter;

import java.util.List;

@Getter
@Builder
public class DashboardResponse {
    private long totalStudents;
    private long totalSessions;
    private long totalAssignments;
    private long pendingGrading; // tổng số bài nộp CHƯA chấm điểm, tính trên toàn bộ học sinh của teacher
    private List<RecentStudentItem> recentStudents;
    private List<UpcomingDeadlineItem> upcomingDeadlines;
}