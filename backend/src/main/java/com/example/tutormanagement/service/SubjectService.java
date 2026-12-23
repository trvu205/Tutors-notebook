package com.example.tutormanagement.service;

import com.example.tutormanagement.dto.subject.SubjectRequest;
import com.example.tutormanagement.dto.subject.SubjectResponse;
import com.example.tutormanagement.entity.Subject;
import com.example.tutormanagement.entity.Teacher;
import com.example.tutormanagement.exception.ResourceNotFoundException;
import com.example.tutormanagement.repository.AssignmentRepository;
import com.example.tutormanagement.repository.ClassSessionRepository;
import com.example.tutormanagement.repository.ScoreRecordRepository;
import com.example.tutormanagement.repository.SubjectRepository;
import com.example.tutormanagement.repository.TeacherRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@RequiredArgsConstructor
@Transactional
public class SubjectService {

    private final SubjectRepository subjectRepository;
    private final TeacherRepository teacherRepository;
    private final AssignmentRepository assignmentRepository;
    private final ScoreRecordRepository scoreRecordRepository;
    private final ClassSessionRepository classSessionRepository;

    public List<SubjectResponse> getAllForTeacher(Long teacherId) {
        return subjectRepository.findAllByTeacherIdOrderByNameAsc(teacherId).stream()
                .map(SubjectResponse::fromEntity)
                .toList();
    }

    public SubjectResponse create(SubjectRequest req, Long teacherId) {
        Teacher teacher = teacherRepository.findById(teacherId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy giáo viên"));

        Subject subject = Subject.builder()
                .name(req.getName())
                .teacher(teacher)
                .build();

        return SubjectResponse.fromEntity(subjectRepository.save(subject));
    }

    public SubjectResponse update(Long subjectId, SubjectRequest req, Long teacherId) {
        Subject subject = findOwnedOrThrow(subjectId, teacherId);
        subject.setName(req.getName());
        return SubjectResponse.fromEntity(subjectRepository.save(subject));
    }

    public void delete(Long subjectId, Long teacherId) {
        Subject subject = findOwnedOrThrow(subjectId, teacherId);
        // Gỡ liên kết khỏi mọi học sinh trước khi xóa, để tránh lỗi ràng buộc khóa ngoại
        // trên bảng student_subjects (Subject không cascade sang Student).
        subject.getStudents().forEach(student -> {
            student.getSubjects().remove(subject);
            student.getSubjectColors().remove(subjectId);
        });
        // Bài tập và điểm đã nhập vẫn giữ lại, chỉ bỏ gắn môn (hiện "Chưa gắn môn")
        assignmentRepository.clearSubject(subject);
        scoreRecordRepository.clearSubject(subject);
        classSessionRepository.clearSubject(subject);
        subjectRepository.delete(subject);
    }

    public Subject findOwnedOrThrow(Long subjectId, Long teacherId) {
        return subjectRepository.findByIdAndTeacherId(subjectId, teacherId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy môn học"));
    }
}
