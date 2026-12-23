package com.example.tutormanagement.service;

import com.example.tutormanagement.dto.assignment.AssignmentOverviewResponse;
import com.example.tutormanagement.dto.assignment.AssignmentRequest;
import com.example.tutormanagement.dto.assignment.AssignmentResponse;
import com.example.tutormanagement.dto.assignment.QuestionRequest;
import com.example.tutormanagement.entity.Assignment;
import com.example.tutormanagement.entity.AssignmentQuestion;
import com.example.tutormanagement.entity.Role;
import com.example.tutormanagement.entity.Student;
import com.example.tutormanagement.entity.Subject;
import com.example.tutormanagement.entity.Submission;
import com.example.tutormanagement.exception.BadRequestException;
import com.example.tutormanagement.exception.ResourceNotFoundException;
import com.example.tutormanagement.repository.AssignmentRepository;
import com.example.tutormanagement.repository.SubmissionRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

@Service
@RequiredArgsConstructor
@Transactional
public class AssignmentService {

    private final AssignmentRepository assignmentRepository;
    private final StudentService studentService;
    private final NotificationService notificationService;
    private final SubmissionRepository submissionRepository;
    private final FileStorageService fileStorageService;
    private final SubjectService subjectService;

    // ---------- Phía TEACHER ----------

    public List<AssignmentResponse> getAllForStudent(Long studentId, Long teacherId) {
        studentService.findOwnedOrThrow(studentId, teacherId);
        return assignmentRepository.findAllByStudentId(studentId).stream()
                .map(AssignmentResponse::fromEntity)
                .toList();
    }

    public AssignmentResponse create(Long studentId, AssignmentRequest req, Long teacherId) {
        return create(studentId, req, teacherId, null);
    }

    public AssignmentResponse create(Long studentId, AssignmentRequest req, Long teacherId, MultipartFile file) {
        if (file != null) fileStorageService.lockUploadOwner();
        Student student = studentService.findOwnedOrThrow(studentId, teacherId);
        requireFutureDeadline(req.getDeadline());

        Assignment assignment = Assignment.builder()
                .student(student)
                .subject(resolveSubject(req.getSubjectId(), teacherId))
                .title(req.getTitle())
                .description(req.getDescription())
                .deadline(req.getDeadline())
                .build();
        if (req.getQuestions() != null) assignment.setQuestions(toQuestions(req.getQuestions()));

        Assignment saved = assignmentRepository.save(assignment);

        if (file != null) {
            String storedFileName = fileStorageService.store(file);
            fileStorageService.deleteOnRollback(storedFileName);
            submissionRepository.save(Submission.builder()
                    .assignment(saved)
                    .fileUrl(storedFileName)
                    .fileOriginalName(file.getOriginalFilename())
                    .submittedByRole(Role.TEACHER)
                    .build());
        }

        notificationService.notify(
                student.getUser(),
                "Bạn có bài tập mới: \"" + saved.getTitle() + "\".",
                "/student/assignments/" + saved.getId());

        return AssignmentResponse.fromEntity(saved);
    }

    public AssignmentResponse getByIdForTeacher(Long assignmentId, Long teacherId) {
        return AssignmentResponse.fromEntityWithSubmissions(findOwnedByTeacherOrThrow(assignmentId, teacherId), true);
    }

    public AssignmentResponse update(Long assignmentId, AssignmentRequest req, Long teacherId) {
        Assignment assignment = findOwnedByTeacherOrThrow(assignmentId, teacherId);
        // Chỉ bắt deadline ở tương lai khi giáo viên THỰC SỰ đổi deadline (VD gia hạn).
        // Giữ nguyên deadline cũ (kể cả đã quá hạn) để sửa tiêu đề/mô tả thì vẫn hợp lệ.
        // So sánh theo phút vì input datetime-local ở FE không gửi giây.
        if (!sameMinute(assignment.getDeadline(), req.getDeadline())) {
            requireFutureDeadline(req.getDeadline());
        }
        assignment.setTitle(req.getTitle());
        assignment.setDescription(req.getDescription());
        assignment.setDeadline(req.getDeadline());
        assignment.setSubject(resolveSubject(req.getSubjectId(), teacherId));
        // null = client không gửi câu hỏi (VD sửa nhanh từ danh sách) -> giữ nguyên đề có cấu trúc hiện tại
        if (req.getQuestions() != null) {
            assignment.getQuestions().clear();
            assignment.getQuestions().addAll(toQuestions(req.getQuestions()));
        }
        return AssignmentResponse.fromEntity(assignmentRepository.save(assignment));
    }

    /** Chuẩn hóa câu hỏi và bắt buộc tổng điểm = 10 khi có câu hỏi (thang điểm thống nhất với điểm bài tập). */
    private List<AssignmentQuestion> toQuestions(List<QuestionRequest> requests) {
        List<AssignmentQuestion> questions = requests.stream()
                .map(q -> new AssignmentQuestion(q.getContent().strip(), q.getPoints(), blankToNull(q.getSkill()),
                        blankToNull(q.getAnswer()), blankToNull(q.getExplanation())))
                .toList();
        if (!questions.isEmpty()) {
            BigDecimal total = questions.stream().map(AssignmentQuestion::getPoints).reduce(BigDecimal.ZERO, BigDecimal::add);
            if (total.compareTo(BigDecimal.TEN) != 0) {
                throw new BadRequestException("Tổng điểm các câu phải bằng 10 (hiện là " + total.stripTrailingZeros().toPlainString() + ")");
            }
        }
        return new ArrayList<>(questions);
    }

    private static String blankToNull(String value) {
        return value == null || value.isBlank() ? null : value.strip();
    }

    public void delete(Long assignmentId, Long teacherId) {
        Assignment assignment = findOwnedByTeacherOrThrow(assignmentId, teacherId);
        List<String> submissionFiles = submissionRepository.findFileUrlsByAssignmentId(assignment.getId());
        assignmentRepository.delete(assignment); // cascade xóa luôn submissions (chỉ trong DB)
        fileStorageService.deleteAfterCommit(submissionFiles); // dọn file vật lý trong uploads/
    }

    private Subject resolveSubject(Long subjectId, Long teacherId) {
        return subjectId == null ? null : subjectService.findOwnedOrThrow(subjectId, teacherId);
    }

    private void requireFutureDeadline(LocalDateTime deadline) {
        if (!deadline.isAfter(LocalDateTime.now())) {
            throw new BadRequestException("Deadline phải là một thời điểm trong tương lai");
        }
    }

    private boolean sameMinute(LocalDateTime a, LocalDateTime b) {
        return a != null && b != null
                && a.truncatedTo(ChronoUnit.MINUTES).equals(b.truncatedTo(ChronoUnit.MINUTES));
    }

    /** Dùng nội bộ bởi SubmissionService khi TEACHER thao tác (nộp hộ/tải file). */
    public Assignment findOwnedByTeacherOrThrow(Long assignmentId, Long teacherId) {
        return assignmentRepository.findByIdAndStudentTeacherId(assignmentId, teacherId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy bài tập"));
    }

    // ---------- Phía STUDENT ----------

    public List<AssignmentResponse> getAllForCurrentStudent(Long studentId) {
        // Sắp tăng dần theo thời gian nộp -> put sau ghi đè put trước = còn lại bài nộp mới nhất của mỗi bài tập
        Map<Long, Submission> latestByAssignment = new HashMap<>();
        submissionRepository.findAllByAssignmentStudentIdAndSubmittedByRoleOrderBySubmittedAtAscIdAsc(studentId, Role.STUDENT)
                .forEach(s -> latestByAssignment.put(s.getAssignment().getId(), s));

        return assignmentRepository.findAllByStudentId(studentId).stream()
                .map(a -> AssignmentResponse.fromEntityForStudent(a, latestByAssignment.get(a.getId())))
                .toList();
    }

    public AssignmentResponse getByIdForStudent(Long assignmentId, Long studentId) {
        // false: học sinh chỉ thấy đề, không bao giờ nhận đáp án/hướng dẫn chấm
        return AssignmentResponse.fromEntityWithSubmissions(findOwnedByStudentOrThrow(assignmentId, studentId), false);
    }

    /** Dùng nội bộ bởi SubmissionService khi STUDENT nộp bài/tải file. */
    public Assignment findOwnedByStudentOrThrow(Long assignmentId, Long studentId) {
        return assignmentRepository.findByIdAndStudentId(assignmentId, studentId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy bài tập"));
    }

    // ---------- Trang "Bài tập" tổng hợp (tất cả học sinh) ----------

    public List<AssignmentOverviewResponse> getOverviewForTeacher(Long teacherId, boolean pendingOnly) {
        return assignmentRepository.findAllByStudentTeacherIdOrderByDeadlineAsc(teacherId).stream()
                .map(AssignmentOverviewResponse::fromEntity)
                .filter(a -> !pendingOnly || a.getPendingCount() > 0)
                .toList();
    }
}
