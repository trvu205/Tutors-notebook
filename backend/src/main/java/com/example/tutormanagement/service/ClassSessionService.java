package com.example.tutormanagement.service;

import com.example.tutormanagement.dto.session.ClassSessionBulkRequest;
import com.example.tutormanagement.dto.session.ClassSessionBulkResponse;
import com.example.tutormanagement.dto.session.ClassSessionOverviewResponse;
import com.example.tutormanagement.dto.session.ClassSessionRequest;
import com.example.tutormanagement.dto.session.ClassSessionResponse;
import com.example.tutormanagement.entity.ClassSession;
import com.example.tutormanagement.entity.Student;
import com.example.tutormanagement.entity.Subject;
import com.example.tutormanagement.exception.ResourceNotFoundException;
import com.example.tutormanagement.repository.ClassSessionRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Objects;
import java.util.Set;
import java.util.TreeSet;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@Transactional
public class ClassSessionService {

    private final ClassSessionRepository classSessionRepository;
    private final StudentService studentService; // dùng để verify quyền sở hữu học sinh
    private final SubjectService subjectService; // verify môn học thuộc giáo viên hiện tại

    public List<ClassSessionResponse> getAllForStudent(Long studentId, Long teacherId) {
        // ném ResourceNotFoundException nếu student không tồn tại hoặc không thuộc teacher này
        studentService.findOwnedOrThrow(studentId, teacherId);

        return classSessionRepository.findAllByStudentId(studentId).stream()
                .map(ClassSessionResponse::fromEntity)
                .toList();
    }

    public ClassSessionResponse create(Long studentId, ClassSessionRequest req, Long teacherId) {
        Student student = studentService.findOwnedOrThrow(studentId, teacherId);

        ClassSession session = ClassSession.builder()
                .student(student)
                .sessionDate(req.getSessionDate())
                .startTime(req.getStartTime())
                .duration(req.getDuration())
                .note(req.getNote())
                .subject(resolveSubject(req.getSubjectId(), teacherId))
                .build();

        return ClassSessionResponse.fromEntity(classSessionRepository.save(session));
    }

    /**
     * Ghi nhiều buổi một lần (VD: mọi T3, T5 trong tháng). Ngày trùng lặp trong request bị gộp;
     * ngày đã có buổi cùng giờ bắt đầu thì bỏ qua để bấm lưu 2 lần không bị nhân đôi học phí.
     */
    public ClassSessionBulkResponse createBulk(Long studentId, ClassSessionBulkRequest req, Long teacherId) {
        Student student = studentService.findOwnedOrThrow(studentId, teacherId);
        Subject subject = resolveSubject(req.getSubjectId(), teacherId);

        TreeSet<LocalDate> dates = new TreeSet<>(req.getSessionDates());
        Set<LocalDate> existing = classSessionRepository
                .findAllByStudentIdAndSessionDateBetween(studentId, dates.first(), dates.last()).stream()
                .filter(cs -> Objects.equals(cs.getStartTime(), req.getStartTime()))
                .map(ClassSession::getSessionDate)
                .collect(Collectors.toSet());

        List<ClassSession> toSave = new ArrayList<>();
        List<LocalDate> skipped = new ArrayList<>();
        for (LocalDate date : dates) {
            if (existing.contains(date)) {
                skipped.add(date);
                continue;
            }
            toSave.add(ClassSession.builder()
                    .student(student)
                    .sessionDate(date)
                    .startTime(req.getStartTime())
                    .duration(req.getDuration())
                    .note(req.getNote())
                    .subject(subject)
                    .build());
        }

        return ClassSessionBulkResponse.builder()
                .created(classSessionRepository.saveAll(toSave).stream().map(ClassSessionResponse::fromEntity).toList())
                .skippedDates(skipped)
                .build();
    }

    private Subject resolveSubject(Long subjectId, Long teacherId) {
        return subjectId == null ? null : subjectService.findOwnedOrThrow(subjectId, teacherId);
    }

    /** Cập nhật ngày, giờ, thời lượng và ghi chú của buổi học thuộc giáo viên hiện tại. */
    public ClassSessionResponse update(Long sessionId, ClassSessionRequest req, Long teacherId) {
        ClassSession session = classSessionRepository.findByIdAndStudentTeacherId(sessionId, teacherId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy buổi học"));
        session.setSessionDate(req.getSessionDate());
        session.setStartTime(req.getStartTime());
        session.setDuration(req.getDuration());
        session.setNote(req.getNote());
        session.setSubject(resolveSubject(req.getSubjectId(), teacherId));
        return ClassSessionResponse.fromEntity(classSessionRepository.save(session));
    }

    /** STUDENT tự xem lịch sử buổi học của mình — studentId lấy từ CurrentUserProvider nên không cần check quyền thêm. */
    public List<ClassSessionResponse> getAllForCurrentStudent(Long studentId) {
        return classSessionRepository.findAllByStudentIdOrderBySessionDateDesc(studentId).stream()
                .map(ClassSessionResponse::fromEntity)
                .toList();
    }

    /** TEACHER xem toàn bộ buổi học của tất cả học sinh mình phụ trách — trang "Buổi học" tổng hợp. */
    public List<ClassSessionOverviewResponse> getOverviewForTeacher(Long teacherId) {
        return classSessionRepository.findAllByStudentTeacherIdOrderBySessionDateDesc(teacherId).stream()
                .map(ClassSessionOverviewResponse::fromEntity)
                .toList();
    }

    /** TEACHER xóa 1 buổi học — kiểm tra buổi học đó có thuộc học sinh CỦA MÌNH trước khi xóa. */
    public void delete(Long sessionId, Long teacherId) {
        ClassSession session = classSessionRepository.findByIdAndStudentTeacherId(sessionId, teacherId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy buổi học"));
        classSessionRepository.delete(session);
    }
}
