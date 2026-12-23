package com.example.tutormanagement.dto.score;

import com.example.tutormanagement.entity.ScoreRecord;
import lombok.Builder;
import lombok.Getter;

import java.math.BigDecimal;
import java.time.LocalDate;

/**
 * Một dòng trong bảng điểm — gộp 2 loại dữ liệu:
 *  - source = ASSIGNMENT: điểm bài tập (1 dòng / bài tập, lấy lần nộp mới nhất ĐÃ CHẤM), assignmentId != null.
 *  - source = SESSION_TEST | SCHOOL_TEST: điểm nhập tay, recordId != null (sửa/xóa được).
 */
@Getter
@Builder
public class ScoreEntryResponse {

    public static final String STATUS_GRADED = "GRADED";
    public static final String STATUS_PENDING = "PENDING";                 // đã nộp, chưa chấm lần nào
    public static final String STATUS_REGRADE_PENDING = "REGRADE_PENDING"; // có điểm, nhưng lần nộp lại sau đó chưa chấm

    private String key;          // khóa duy nhất cho FE: "A-{assignmentId}" hoặc "R-{recordId}"
    private String source;       // ASSIGNMENT | SESSION_TEST | SCHOOL_TEST
    private Long recordId;
    private Long assignmentId;
    private Long studentId;
    private String studentName;
    private Long subjectId;
    private String subjectName;
    private String title;
    private LocalDate date;
    private BigDecimal score;    // null = chưa chấm (không tính vào trung bình)
    private String comment;
    private String status;

    public static ScoreEntryResponse fromRecord(ScoreRecord r) {
        return ScoreEntryResponse.builder()
                .key("R-" + r.getId())
                .source(r.getSource().name())
                .recordId(r.getId())
                .studentId(r.getStudent().getId())
                .studentName(r.getStudent().getName())
                .subjectId(r.getSubject() != null ? r.getSubject().getId() : null)
                .subjectName(r.getSubject() != null ? r.getSubject().getName() : null)
                .title(r.getTitle())
                .date(r.getTestDate())
                .score(r.getScore())
                .comment(r.getComment())
                .status(STATUS_GRADED)
                .build();
    }
}
