package com.example.tutormanagement.dto.progress;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

/**
 * Số liệu học tập của 1 học sinh trong 1 khoảng ngày — do BACKEND tính, AI chỉ diễn giải.
 * Quy ước (ghi rõ để số liệu đối chiếu được với dữ liệu gốc):
 * - Buổi học = buổi được GHI NHẬN trong lịch (hệ thống chưa có điểm danh nên không khẳng định học sinh có mặt).
 * - Bài tập trong kỳ = bài có HẠN NỘP rơi vào khoảng ngày. Mỗi bài tính 1 lần dù học sinh nộp nhiều lần.
 * - Điểm = điểm CHÍNH THỨC đã được giáo viên lưu (bài tập: lần nộp mới nhất đã chấm), không dùng bản nháp AI.
 */
@JsonIgnoreProperties(ignoreUnknown = true)
public record ProgressStatsResponse(
        LocalDate from,
        LocalDate to,
        LocalDate previousFrom,
        LocalDate previousTo,
        Long subjectId,
        String subjectName,
        Sessions sessions,
        Assignments assignments,
        List<SubjectScore> subjects,
        List<Evidence> evidence,
        List<String> dataGaps) {

    public record Sessions(int count, int totalMinutes, int previousCount) {}

    /**
     * @param due                 số bài có hạn trong kỳ
     * @param submitted           đã có bài nộp của học sinh
     * @param submittedLate       lần nộp đầu tiên sau hạn
     * @param missingOverdue      quá hạn mà chưa nộp
     * @param notYetDue           chưa đến hạn và chưa nộp (không tính là thiếu bài)
     * @param graded              đã có điểm chính thức
     * @param awaitingGrading     đã nộp nhưng lần nộp mới nhất chưa được chấm
     */
    public record Assignments(int due, int submitted, int submittedLate, int missingOverdue, int notYetDue,
                              int graded, int awaitingGrading) {}

    /** Điểm gia sư (bài tập + kiểm tra tại buổi) tách riêng điểm ở trường, kèm kỳ trước để so sánh. */
    public record SubjectScore(Long subjectId, String subjectName,
                               int tutorCount, BigDecimal tutorAverage, BigDecimal previousTutorAverage,
                               int schoolCount, BigDecimal schoolAverage) {}

    /** Bằng chứng cụ thể (điểm + nhận xét, nhận xét công khai) — AI phải dẫn chiếu tới các mục này. */
    public record Evidence(String ref, LocalDate date, String source, String title, String subjectName,
                           BigDecimal score, String comment, Long assignmentId) {}
}
