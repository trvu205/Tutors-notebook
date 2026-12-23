package com.example.tutormanagement.service;

import com.example.tutormanagement.dto.progress.ProgressStatsResponse;
import com.example.tutormanagement.dto.score.ScoreEntryResponse;
import com.example.tutormanagement.entity.Assignment;
import com.example.tutormanagement.entity.ClassSession;
import com.example.tutormanagement.entity.Comment;
import com.example.tutormanagement.entity.CommentVisibility;
import com.example.tutormanagement.entity.Role;
import com.example.tutormanagement.entity.Student;
import com.example.tutormanagement.entity.Subject;
import com.example.tutormanagement.entity.Submission;
import com.example.tutormanagement.exception.BadRequestException;
import com.example.tutormanagement.repository.AssignmentRepository;
import com.example.tutormanagement.repository.ClassSessionRepository;
import com.example.tutormanagement.repository.CommentRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;

/**
 * Tính số liệu tiến bộ học tập (không gọi AI). Dùng cho tab "Phân tích học tập" và làm đầu vào cho AI.
 * Quy ước tính xem ở ProgressStatsResponse.
 */
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class ProgressService {

    static final int MAX_RANGE_DAYS = 366;
    private static final int MAX_EVIDENCE = 40;

    private final StudentService studentService;
    private final SubjectService subjectService;
    private final ScoreService scoreService;
    private final ClassSessionRepository classSessionRepository;
    private final AssignmentRepository assignmentRepository;
    private final CommentRepository commentRepository;

    public ProgressStatsResponse computeStats(Long studentId, Long teacherId, LocalDate from, LocalDate to, Long subjectId) {
        if (from == null || to == null) throw new BadRequestException("Hãy chọn khoảng thời gian");
        if (from.isAfter(to)) throw new BadRequestException("Ngày bắt đầu phải trước hoặc bằng ngày kết thúc");
        long days = ChronoUnit.DAYS.between(from, to) + 1;
        if (days > MAX_RANGE_DAYS) throw new BadRequestException("Khoảng thời gian tối đa " + MAX_RANGE_DAYS + " ngày");

        Student student = studentService.findOwnedOrThrow(studentId, teacherId);
        Subject subject = subjectId == null ? null : subjectService.findOwnedOrThrow(subjectId, teacherId);
        LocalDate prevTo = from.minusDays(1);
        LocalDate prevFrom = prevTo.minusDays(days - 1);

        // ---- Buổi học được ghi nhận ----
        List<ClassSession> sessions = classSessionRepository.findAllByStudentIdAndSessionDateBetween(studentId, prevFrom, to);
        int sessionCount = 0, minutes = 0, prevSessionCount = 0;
        for (ClassSession cs : sessions) {
            if (!matchesSubject(cs.getSubject(), student, subjectId)) continue;
            if (!cs.getSessionDate().isBefore(from)) {
                sessionCount++;
                minutes += cs.getDuration() == null ? 0 : cs.getDuration();
            } else {
                prevSessionCount++;
            }
        }

        // ---- Bài tập có hạn trong kỳ ----
        LocalDateTime now = LocalDateTime.now();
        int due = 0, submitted = 0, late = 0, missing = 0, notYetDue = 0, graded = 0, awaiting = 0;
        for (Assignment a : assignmentRepository.findAllByStudentId(studentId)) {
            LocalDate deadlineDay = a.getDeadline().toLocalDate();
            if (deadlineDay.isBefore(from) || deadlineDay.isAfter(to) || !matchesSubject(a.getSubject(), student, subjectId)) continue;
            due++;
            List<Submission> subs = a.getSubmissions().stream()
                    .filter(s -> s.getSubmittedByRole() == Role.STUDENT)
                    .sorted(Comparator.comparing(Submission::getSubmittedAt, Comparator.nullsLast(Comparator.naturalOrder()))
                            .thenComparing(Submission::getId))
                    .toList();
            if (subs.isEmpty()) {
                if (a.getDeadline().isBefore(now)) missing++; else notYetDue++;
                continue;
            }
            submitted++;
            Submission first = subs.get(0);
            if (first.getSubmittedAt() != null && first.getSubmittedAt().isAfter(a.getDeadline())) late++;
            Submission latest = subs.get(subs.size() - 1);
            Submission latestGraded = null;
            for (int i = subs.size() - 1; i >= 0; i--) {
                if (subs.get(i).getScore() != null) { latestGraded = subs.get(i); break; }
            }
            if (latestGraded != null) graded++;
            if (latestGraded != latest) awaiting++;
        }

        // ---- Điểm chính thức (bài tập + kiểm tra) ----
        List<ScoreEntryResponse> entries = scoreService.getForTeacher(teacherId, studentId).stream()
                .filter(e -> e.getScore() != null && e.getDate() != null)
                .filter(e -> subjectId == null || subjectId.equals(e.getSubjectId()))
                .toList();
        Map<String, List<ScoreEntryResponse>> current = new LinkedHashMap<>();
        Map<String, List<ScoreEntryResponse>> previous = new LinkedHashMap<>();
        List<ProgressStatsResponse.Evidence> evidence = new ArrayList<>();
        for (ScoreEntryResponse e : entries) {
            String key = e.getSubjectId() == null ? "none" : e.getSubjectId().toString();
            if (inRange(e.getDate(), from, to)) {
                current.computeIfAbsent(key, k -> new ArrayList<>()).add(e);
                evidence.add(new ProgressStatsResponse.Evidence(null, e.getDate(), e.getSource(), e.getTitle(),
                        e.getSubjectName(), e.getScore(), truncate(e.getComment(), 500), e.getAssignmentId()));
            } else if (inRange(e.getDate(), prevFrom, prevTo)) {
                previous.computeIfAbsent(key, k -> new ArrayList<>()).add(e);
            }
        }
        List<ProgressStatsResponse.SubjectScore> subjectScores = new ArrayList<>();
        current.forEach((key, list) -> {
            List<ScoreEntryResponse> tutor = list.stream().filter(e -> !"SCHOOL_TEST".equals(e.getSource())).toList();
            List<ScoreEntryResponse> school = list.stream().filter(e -> "SCHOOL_TEST".equals(e.getSource())).toList();
            List<ScoreEntryResponse> prevTutor = previous.getOrDefault(key, List.of()).stream()
                    .filter(e -> !"SCHOOL_TEST".equals(e.getSource())).toList();
            ScoreEntryResponse sample = list.get(0);
            subjectScores.add(new ProgressStatsResponse.SubjectScore(sample.getSubjectId(),
                    sample.getSubjectName() == null ? "Chưa gắn môn" : sample.getSubjectName(),
                    tutor.size(), average(tutor), average(prevTutor), school.size(), average(school)));
        });

        // ---- Nhận xét CÔNG KHAI của giáo viên (không dùng ghi chú riêng PRIVATE) ----
        // Nhận xét không gắn môn nên chỉ đưa vào khi xem tất cả các môn
        if (subjectId == null) {
            for (Comment c : commentRepository.findAllByStudentIdAndVisibilityOrderByCreatedAtDesc(studentId, CommentVisibility.PUBLIC)) {
                LocalDate day = c.getCreatedAt() == null ? null : c.getCreatedAt().toLocalDate();
                if (day != null && inRange(day, from, to)) {
                    evidence.add(new ProgressStatsResponse.Evidence(null, day, "COMMENT", "Nhận xét của giáo viên", null,
                            null, truncate(c.getContent(), 500), null));
                }
            }
        }
        evidence.sort(Comparator.comparing(ProgressStatsResponse.Evidence::date).reversed());
        List<ProgressStatsResponse.Evidence> numbered = new ArrayList<>();
        for (int i = 0; i < Math.min(evidence.size(), MAX_EVIDENCE); i++) {
            ProgressStatsResponse.Evidence e = evidence.get(i);
            numbered.add(new ProgressStatsResponse.Evidence("E" + (i + 1), e.date(), e.source(), e.title(), e.subjectName(),
                    e.score(), e.comment(), e.assignmentId()));
        }

        List<String> gaps = new ArrayList<>();
        if (sessionCount == 0) gaps.add("Không có buổi học nào được ghi nhận trong kỳ.");
        if (current.isEmpty()) gaps.add("Chưa có điểm chính thức nào trong kỳ.");
        if (!current.isEmpty() && previous.isEmpty()) gaps.add("Kỳ trước không có điểm để so sánh.");
        if (awaiting > 0) gaps.add(awaiting + " bài đã nộp nhưng chưa chấm — chưa được tính vào điểm.");
        gaps.add("Hệ thống chưa có điểm danh: số buổi là buổi được ghi lịch, không khẳng định học sinh có mặt.");

        return new ProgressStatsResponse(from, to, prevFrom, prevTo,
                subject != null ? subject.getId() : null, subject != null ? subject.getName() : null,
                new ProgressStatsResponse.Sessions(sessionCount, minutes, prevSessionCount),
                new ProgressStatsResponse.Assignments(due, submitted, late, missing, notYetDue, graded, awaiting),
                subjectScores, numbered, gaps);
    }

    // Bản ghi chưa gắn môn: nếu học sinh chỉ học đúng 1 môn thì coi là môn đó (cùng quy ước với trang Điểm số)
    private static boolean matchesSubject(Subject recordSubject, Student student, Long subjectId) {
        if (subjectId == null) return true;
        if (recordSubject != null) return subjectId.equals(recordSubject.getId());
        var subjects = student.getSubjects();
        return subjects.size() == 1 && subjectId.equals(subjects.iterator().next().getId());
    }

    private static boolean inRange(LocalDate day, LocalDate from, LocalDate to) {
        return !day.isBefore(from) && !day.isAfter(to);
    }

    private static BigDecimal average(List<ScoreEntryResponse> list) {
        if (list.isEmpty()) return null;
        BigDecimal sum = list.stream().map(ScoreEntryResponse::getScore).filter(Objects::nonNull).reduce(BigDecimal.ZERO, BigDecimal::add);
        return sum.divide(BigDecimal.valueOf(list.size()), 2, RoundingMode.HALF_UP);
    }

    private static String truncate(String text, int max) {
        if (text == null) return null;
        return text.length() <= max ? text : text.substring(0, max - 1) + "…";
    }
}
