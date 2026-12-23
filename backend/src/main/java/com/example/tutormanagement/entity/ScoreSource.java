package com.example.tutormanagement.entity;

/**
 * Nguồn của điểm giáo viên NHẬP TAY (bảng score_records).
 * Điểm bài tập không nằm ở đây — lấy thẳng từ Submission đã chấm (nguồn "ASSIGNMENT" ở ScoreEntryResponse).
 */
public enum ScoreSource {
    SESSION_TEST, // kiểm tra tại buổi học với gia sư
    SCHOOL_TEST   // điểm kiểm tra ở trường, giáo viên nhập để theo dõi
}
