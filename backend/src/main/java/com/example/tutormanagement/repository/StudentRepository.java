package com.example.tutormanagement.repository;

import com.example.tutormanagement.entity.Student;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface StudentRepository extends JpaRepository<Student, Long> {

    // GET /api/students — chỉ trả học sinh của teacher đang đăng nhập
    List<Student> findAllByTeacherId(Long teacherId);

    @EntityGraph(attributePaths = "subjects")
    List<Student> findWithSubjectsByTeacherId(Long teacherId);

    // GET/PUT/DELETE /api/students/{id} — CỐT LÕI của multi-tenant
    // trả Optional.empty() nếu student không tồn tại HOẶC không thuộc teacher này
    Optional<Student> findByIdAndTeacherId(Long id, Long teacherId);

    @org.springframework.data.jpa.repository.Lock(jakarta.persistence.LockModeType.PESSIMISTIC_WRITE)
    @org.springframework.data.jpa.repository.Query("select s from Student s where s.id = :id and s.teacher.id = :teacherId")
    Optional<Student> findOwnedForAccountCreation(Long id, Long teacherId);

    Optional<Student> findByUserId(Long userId);

    // --- Dùng cho Dashboard ---
    long countByTeacherId(Long teacherId);

    List<Student> findTop5ByTeacherIdOrderByCreatedAtDesc(Long teacherId);
}
