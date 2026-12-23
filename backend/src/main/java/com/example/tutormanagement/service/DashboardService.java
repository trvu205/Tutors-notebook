package com.example.tutormanagement.service;

import com.example.tutormanagement.dto.comment.CommentResponse;
import com.example.tutormanagement.dto.dashboard.DashboardResponse;
import com.example.tutormanagement.dto.dashboard.RecentStudentItem;
import com.example.tutormanagement.dto.dashboard.StudentDashboardResponse;
import com.example.tutormanagement.dto.dashboard.UpcomingDeadlineItem;
import com.example.tutormanagement.entity.CommentVisibility;
import com.example.tutormanagement.entity.Role;
import com.example.tutormanagement.repository.AssignmentRepository;
import com.example.tutormanagement.repository.ClassSessionRepository;
import com.example.tutormanagement.repository.CommentRepository;
import com.example.tutormanagement.repository.StudentRepository;
import com.example.tutormanagement.repository.SubmissionRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class DashboardService {

    private final StudentRepository studentRepository;
    private final ClassSessionRepository classSessionRepository;
    private final AssignmentRepository assignmentRepository;
    private final SubmissionRepository submissionRepository;
    private final CommentRepository commentRepository;
    private final ScoreService scoreService;

    public DashboardResponse getForTeacher(Long teacherId) {
        return DashboardResponse.builder()
                .totalStudents(studentRepository.countByTeacherId(teacherId))
                .totalSessions(classSessionRepository.countByStudentTeacherId(teacherId))
                .totalAssignments(assignmentRepository.countByStudentTeacherId(teacherId))
                .pendingGrading(submissionRepository.countByAssignmentStudentTeacherIdAndScoreIsNullAndSubmittedByRole(
                        teacherId, Role.STUDENT))
                .recentStudents(studentRepository.findTop5ByTeacherIdOrderByCreatedAtDesc(teacherId).stream()
                        .map(RecentStudentItem::fromEntity)
                        .toList())
                .upcomingDeadlines(assignmentRepository
                        .findTop5ByStudentTeacherIdAndDeadlineAfterOrderByDeadlineAsc(teacherId, LocalDateTime.now())
                        .stream()
                        .map(UpcomingDeadlineItem::fromEntity)
                        .toList())
                .build();
    }

    /** STUDENT tự xem thống kê của mình — studentId lấy từ CurrentUserProvider. */
    public StudentDashboardResponse getForStudent(Long studentId) {
        return StudentDashboardResponse.builder()
                .totalAssignments(assignmentRepository.countByStudentId(studentId))
                .incompleteAssignments(assignmentRepository.countWithoutSubmissionByRole(studentId, Role.STUDENT))
                .averageScore(scoreService.averageTutorScore(studentId))
                .totalSessions(classSessionRepository.countByStudentId(studentId))
                // CHỈ lấy nhận xét PUBLIC — dashboard học sinh không được lộ ghi chú riêng của giáo viên
                .recentComments(commentRepository
                        .findTop5ByStudentIdAndVisibilityOrderByCreatedAtDesc(studentId, CommentVisibility.PUBLIC)
                        .stream()
                        .map(CommentResponse::fromEntity)
                        .toList())
                .build();
    }
}
