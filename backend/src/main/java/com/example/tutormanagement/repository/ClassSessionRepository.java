package com.example.tutormanagement.repository;

import com.example.tutormanagement.entity.ClassSession;
import com.example.tutormanagement.entity.Subject;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

public interface ClassSessionRepository extends JpaRepository<ClassSession, Long> {
    List<ClassSession> findAllByStudentId(Long studentId);

    // STUDENT tự xem lịch sử buổi học của mình — mới nhất trước
    List<ClassSession> findAllByStudentIdOrderBySessionDateDesc(Long studentId);

    List<ClassSession> findTop100ByStudentIdOrderBySessionDateDescIdDesc(Long studentId);

    // Dùng cho Dashboard — đếm qua chuỗi ClassSession -> Student -> Teacher
    long countByStudentTeacherId(Long teacherId);

    // Dùng cho Dashboard STUDENT — đếm số buổi học của chính học sinh đó
    long countByStudentId(Long studentId);

    // Dùng cho trang "Tất cả buổi học" tổng hợp (mọi học sinh của teacher này)
    List<ClassSession> findAllByStudentTeacherIdOrderBySessionDateDesc(Long teacherId);

    // Dùng để xóa — kiểm tra buổi học này có thực sự thuộc học sinh của teacher đang đăng nhập không
    Optional<ClassSession> findByIdAndStudentTeacherId(Long id, Long teacherId);

    interface StudentSessionCount {
        Long getStudentId();
        long getSessionCount();
        long getTaughtCount(); // buổi có ngày học đến hết :today
    }

    @Query("""
            select cs.student.id as studentId, count(cs) as sessionCount,
                   sum(case when cs.sessionDate <= :today then 1 else 0 end) as taughtCount
            from ClassSession cs
            where cs.student.teacher.id = :teacherId and cs.sessionDate between :start and :end
            group by cs.student.id
            """)
    List<StudentSessionCount> countMonthlySessionsByStudent(@Param("teacherId") Long teacherId,
            @Param("start") LocalDate start, @Param("end") LocalDate end, @Param("today") LocalDate today);

    // Ghi nhiều buổi: lấy các buổi đã có trong khoảng ngày để bỏ qua ngày trùng (cùng ngày + cùng giờ bắt đầu)
    List<ClassSession> findAllByStudentIdAndSessionDateBetween(Long studentId, LocalDate start, LocalDate end);

    // Xóa môn học: giữ buổi học, chỉ bỏ gắn môn
    @Modifying(flushAutomatically = true)
    @Query("UPDATE ClassSession cs SET cs.subject = null WHERE cs.subject = :subject")
    void clearSubject(@Param("subject") Subject subject);
}
