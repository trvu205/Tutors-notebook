package com.example.tutormanagement.service;

import com.example.tutormanagement.dto.submission.GradeRequest;
import com.example.tutormanagement.dto.submission.SubmissionResponse;
import com.example.tutormanagement.entity.Assignment;
import com.example.tutormanagement.entity.Role;
import com.example.tutormanagement.entity.Submission;
import com.example.tutormanagement.exception.ResourceNotFoundException;
import com.example.tutormanagement.exception.BadRequestException;
import com.example.tutormanagement.repository.SubmissionRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.Resource;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

@Service
@RequiredArgsConstructor
@Transactional
public class SubmissionService {

    private final SubmissionRepository submissionRepository;
    private final AssignmentService assignmentService;
    private final FileStorageService fileStorageService;
    private final NotificationService notificationService;

    // Inject qua field (không final) để giữ nguyên constructor dùng trong test đơn vị; <= 0 là tắt giới hạn
    @Value("${app.file.max-submissions-per-assignment:20}")
    private int maxSubmissionsPerAssignment;

    /** TEACHER nộp file cho bài tập (vd: nộp bài mẫu/tài liệu bổ sung). */
    public SubmissionResponse submitAsTeacher(Long assignmentId, String content, MultipartFile file, Long teacherId) {
        prepareUpload(content);
        Assignment assignment = assignmentService.findOwnedByTeacherOrThrow(assignmentId, teacherId);
        return doSubmit(assignment, content, file, Role.TEACHER);
    }

    /** STUDENT nộp bài làm của mình. */
    public SubmissionResponse submitAsStudent(Long assignmentId, String content, MultipartFile file, Long studentId) {
        prepareUpload(content);
        Assignment assignment = assignmentService.findOwnedByStudentOrThrow(assignmentId, studentId);
        SubmissionResponse response = doSubmit(assignment, content, file, Role.STUDENT);

        notificationService.notify(
                assignment.getStudent().getTeacher().getUser(),
                "Học sinh " + assignment.getStudent().getName() + " vừa nộp bài \"" + assignment.getTitle() + "\".",
                "/teacher/assignments/" + assignment.getId());

        return response;
    }

    private void prepareUpload(String content) {
        if (content != null && content.length() > 2000) {
            throw new BadRequestException("Ghi chú tối đa 2000 ký tự");
        }
        fileStorageService.lockUploadOwner();
    }

    private SubmissionResponse doSubmit(Assignment assignment, String content, MultipartFile file, Role role) {
        if (maxSubmissionsPerAssignment > 0
                && submissionRepository.countByAssignmentIdAndSubmittedByRole(assignment.getId(), role) >= maxSubmissionsPerAssignment) {
            throw new BadRequestException("Bài tập này đã đạt tối đa " + maxSubmissionsPerAssignment
                    + " lần nộp file. Liên hệ giáo viên nếu cần nộp lại.");
        }
        String storedFileName = fileStorageService.store(file);
        fileStorageService.deleteOnRollback(storedFileName);

        Submission submission = Submission.builder()
                .assignment(assignment)
                .content(content)
                .fileUrl(storedFileName)
                .fileOriginalName(file.getOriginalFilename())
                .submittedByRole(role)
                .build();

        return SubmissionResponse.fromEntity(submissionRepository.save(submission));
    }

    /** TEACHER chấm điểm + nhận xét cho bài nộp. */
    public SubmissionResponse grade(Long submissionId, GradeRequest req, Long teacherId) {
        Submission submission = submissionRepository.findByIdAndAssignmentStudentTeacherId(submissionId, teacherId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy bài nộp"));

        if (submission.getSubmittedByRole() != Role.STUDENT) {
            throw new BadRequestException("Chỉ chấm điểm bài làm của học sinh, không chấm tài liệu giáo viên.");
        }
        submission.setScore(req.getScore());
        submission.setFeedback(req.getFeedback());
        Submission saved = submissionRepository.save(submission);

        // Không đưa điểm/feedback vào message thông báo — chỉ báo "đã có kết quả",
        // học sinh bấm vào để xem chi tiết đầy đủ trong trang bài tập.
        notificationService.notify(
                saved.getAssignment().getStudent().getUser(),
                "Bài tập \"" + saved.getAssignment().getTitle() + "\" của bạn đã được chấm điểm.",
                "/student/assignments/" + saved.getAssignment().getId());

        return SubmissionResponse.fromEntity(saved);
    }

    /** Trả về Resource (nội dung file thật) + tên file gốc để Controller set header download. */
    public FileDownload downloadAsTeacher(Long submissionId, Long teacherId) {
        Submission submission = submissionRepository.findByIdAndAssignmentStudentTeacherId(submissionId, teacherId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy bài nộp"));
        return toFileDownload(submission);
    }

    public FileDownload downloadAsStudent(Long submissionId, Long studentId) {
        Submission submission = submissionRepository.findByIdAndAssignmentStudentId(submissionId, studentId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy bài nộp"));
        return toFileDownload(submission);
    }

    private FileDownload toFileDownload(Submission submission) {
        Resource resource = fileStorageService.load(submission.getFileUrl());
        return new FileDownload(resource, submission.getFileOriginalName());
    }

    public record FileDownload(Resource resource, String originalFileName) {
    }
}
