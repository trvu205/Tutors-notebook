package com.example.tutormanagement.service;

import com.example.tutormanagement.dto.score.ScoreEntryResponse;
import com.example.tutormanagement.dto.score.ScoreRecordRequest;
import com.example.tutormanagement.entity.Assignment;
import com.example.tutormanagement.entity.Role;
import com.example.tutormanagement.entity.ScoreRecord;
import com.example.tutormanagement.entity.ScoreSource;
import com.example.tutormanagement.entity.Student;
import com.example.tutormanagement.entity.Subject;
import com.example.tutormanagement.entity.Submission;
import com.example.tutormanagement.exception.BadRequestException;
import com.example.tutormanagement.exception.ResourceNotFoundException;
import com.example.tutormanagement.repository.ScoreRecordRepository;
import com.example.tutormanagement.repository.StudentRepository;
import com.example.tutormanagement.repository.SubmissionRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.OptionalDouble;

/**
 * Bảng điểm = điểm bài tập (tự lấy từ bài nộp đã chấm) + điểm giáo viên nhập tay (ScoreRecord).
 *
 * Quy tắc điểm bài tập (dùng chung cho trang Điểm số và Tổng quan học sinh):
 *  - Mỗi bài tập chỉ đóng góp 1 điểm dù học sinh nộp nhiều lần: lấy lần nộp MỚI NHẤT ĐÃ CHẤM.
 *  - Lần nộp lại sau đó chưa chấm -> vẫn giữ điểm cũ, trạng thái REGRADE_PENDING ("Chờ chấm lại").
 *  - Chưa chấm lần nào -> score = null ("—"), không tính thành 0; điểm 0 thật vẫn được tính.
 */
@Service
@RequiredArgsConstructor
@Transactional
public class ScoreService {

    private static final ZoneId VIETNAM = ZoneId.of("Asia/Ho_Chi_Minh");

    private final ScoreRecordRepository scoreRecordRepository;
    private final SubmissionRepository submissionRepository;
    private final StudentRepository studentRepository;
    private final StudentService studentService;
    private final SubjectService subjectService;
    private final NotificationService notificationService;

    // ---------- Đọc bảng điểm ----------

    /** TEACHER: toàn bộ học sinh (studentId = null) hoặc 1 học sinh của mình. */
    @Transactional(readOnly = true)
    public List<ScoreEntryResponse> getForTeacher(Long teacherId, Long studentId) {
        if (studentId != null) studentService.findOwnedOrThrow(studentId, teacherId);
        List<ScoreRecord> records = studentId == null
                ? scoreRecordRepository.findAllByStudentTeacherId(teacherId)
                : scoreRecordRepository.findAllByStudentId(studentId);
        return combine(submissionRepository.findStudentSubmissionsForScores(teacherId, studentId), records);
    }

    /** STUDENT: chỉ điểm của chính mình. */
    @Transactional(readOnly = true)
    public List<ScoreEntryResponse> getForStudent(Long studentId) {
        Student student = studentRepository.findById(studentId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy học sinh"));
        return combine(
                submissionRepository.findStudentSubmissionsForScores(student.getTeacher().getId(), studentId),
                scoreRecordRepository.findAllByStudentId(studentId));
    }

    /**
     * Điểm trung bình hiển thị ở Tổng quan học sinh = "điểm gia sư": bài tập + kiểm tra tại buổi học.
     * Điểm ở trường thống kê riêng (trang Điểm số), không gộp vào con số này.
     */
    @Transactional(readOnly = true)
    public Double averageTutorScore(Long studentId) {
        OptionalDouble average = getForStudent(studentId).stream()
                .filter(e -> !ScoreSource.SCHOOL_TEST.name().equals(e.getSource()))
                .map(ScoreEntryResponse::getScore)
                .filter(Objects::nonNull)
                .mapToDouble(BigDecimal::doubleValue)
                .average();
        return average.isPresent() ? average.getAsDouble() : null;
    }

    private List<ScoreEntryResponse> combine(List<Submission> studentSubmissions, List<ScoreRecord> records) {
        List<ScoreEntryResponse> entries = new ArrayList<>(assignmentEntries(studentSubmissions));
        records.stream().map(ScoreEntryResponse::fromRecord).forEach(entries::add);
        // Mới nhất ở trên; cùng ngày thì giữ thứ tự ổn định theo key
        entries.sort(Comparator.comparing(ScoreEntryResponse::getDate).reversed()
                .thenComparing(ScoreEntryResponse::getKey));
        return entries;
    }

    /** submissions phải sắp tăng dần theo thời gian nộp (cũ -> mới). */
    private List<ScoreEntryResponse> assignmentEntries(List<Submission> submissions) {
        Map<Long, List<Submission>> byAssignment = new LinkedHashMap<>();
        submissions.forEach(s -> byAssignment.computeIfAbsent(s.getAssignment().getId(), k -> new ArrayList<>()).add(s));

        List<ScoreEntryResponse> entries = new ArrayList<>();
        byAssignment.values().forEach(list -> {
            Submission latest = list.get(list.size() - 1);
            Submission latestGraded = null;
            for (int i = list.size() - 1; i >= 0; i--) {
                if (list.get(i).getScore() != null) {
                    latestGraded = list.get(i);
                    break;
                }
            }
            String status = latestGraded == null ? ScoreEntryResponse.STATUS_PENDING
                    : latestGraded == latest ? ScoreEntryResponse.STATUS_GRADED
                    : ScoreEntryResponse.STATUS_REGRADE_PENDING;

            Assignment a = latest.getAssignment();
            Subject subject = subjectOf(a);
            entries.add(ScoreEntryResponse.builder()
                    .key("A-" + a.getId())
                    .source("ASSIGNMENT")
                    .assignmentId(a.getId())
                    .studentId(a.getStudent().getId())
                    .studentName(a.getStudent().getName())
                    .subjectId(subject != null ? subject.getId() : null)
                    .subjectName(subject != null ? subject.getName() : null)
                    .title(a.getTitle())
                    // Ngày = ngày nộp của lần đã chấm (chưa chấm thì lần nộp mới nhất) — đúng lúc học sinh làm bài,
                    // không dùng hạn nộp vì hạn có thể ở tương lai làm "điểm gần nhất" sai
                    .date((latestGraded != null ? latestGraded : latest).getSubmittedAt().toLocalDate())
                    .score(latestGraded != null ? latestGraded.getScore() : null)
                    .comment(latestGraded != null ? latestGraded.getFeedback() : null)
                    .status(status)
                    .build());
        });
        return entries;
    }

    // Bài giao trước khi có trường "môn": nếu học sinh chỉ học 1 môn thì coi là môn đó
    private Subject subjectOf(Assignment a) {
        if (a.getSubject() != null) return a.getSubject();
        var subjects = a.getStudent().getSubjects();
        return subjects.size() == 1 ? subjects.iterator().next() : null;
    }

    // ---------- Điểm nhập tay (TEACHER) ----------

    public ScoreEntryResponse create(ScoreRecordRequest req, Long teacherId) {
        ScoreRecord record = new ScoreRecord();
        apply(record, req, teacherId);
        ScoreRecord saved = scoreRecordRepository.save(record);

        notificationService.notify(
                saved.getStudent().getUser(),
                "Giáo viên vừa nhập điểm \"" + saved.getTitle() + "\".",
                "/student/scores");
        return ScoreEntryResponse.fromRecord(saved);
    }

    public ScoreEntryResponse update(Long recordId, ScoreRecordRequest req, Long teacherId) {
        ScoreRecord record = findOwnedOrThrow(recordId, teacherId);
        apply(record, req, teacherId);
        return ScoreEntryResponse.fromRecord(scoreRecordRepository.save(record));
    }

    public void delete(Long recordId, Long teacherId) {
        scoreRecordRepository.delete(findOwnedOrThrow(recordId, teacherId));
    }

    private void apply(ScoreRecord record, ScoreRecordRequest req, Long teacherId) {
        if (req.getTestDate().isAfter(LocalDate.now(VIETNAM))) {
            throw new BadRequestException("Ngày kiểm tra không được ở tương lai");
        }
        record.setStudent(studentService.findOwnedOrThrow(req.getStudentId(), teacherId));
        record.setSubject(req.getSubjectId() == null ? null : subjectService.findOwnedOrThrow(req.getSubjectId(), teacherId));
        record.setTitle(req.getTitle().trim());
        record.setTestDate(req.getTestDate());
        record.setSource(req.getSource());
        record.setScore(req.getScore());
        record.setComment(req.getComment() == null || req.getComment().isBlank() ? null : req.getComment().trim());
    }

    private ScoreRecord findOwnedOrThrow(Long recordId, Long teacherId) {
        return scoreRecordRepository.findByIdAndStudentTeacherId(recordId, teacherId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy điểm"));
    }
}
