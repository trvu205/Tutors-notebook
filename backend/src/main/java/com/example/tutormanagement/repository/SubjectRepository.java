package com.example.tutormanagement.repository;

import com.example.tutormanagement.entity.Subject;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface SubjectRepository extends JpaRepository<Subject, Long> {

    // GET /api/subjects — chỉ trả môn học của teacher đang đăng nhập
    List<Subject> findAllByTeacherIdOrderByNameAsc(Long teacherId);

    // GET/PUT/DELETE /api/subjects/{id} — CỐT LÕI của multi-tenant, y hệt StudentRepository
    // trả Optional.empty() nếu subject không tồn tại HOẶC không thuộc teacher này
    Optional<Subject> findByIdAndTeacherId(Long id, Long teacherId);
}