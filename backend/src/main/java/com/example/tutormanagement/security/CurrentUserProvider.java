package com.example.tutormanagement.security;

import com.example.tutormanagement.entity.Role;

/**
 * Đại diện cho "danh tính người đang gọi API hiện tại".
 *
 * Nhờ Controller/Service chỉ phụ thuộc vào interface này (không phụ thuộc trực tiếp vào header hay JWT),
 * việc đổi cách xác thực sau này KHÔNG cần sửa lại Controller/Service — chỉ cần đổi implementation.
 * Đây chính là nguyên lý Dependency Inversion.
 */
public interface CurrentUserProvider {

    /** Role của người đang gọi API (TEACHER hoặc STUDENT). */
    Role getCurrentRole();

    /** Trả về teacherId. Ném ForbiddenException (403) nếu người gọi không phải TEACHER. */
    Long getCurrentTeacherId();

    /** Trả về studentId. Ném ForbiddenException (403) nếu người gọi không phải STUDENT. */
    Long getCurrentStudentId();

    /**
     * Trả về userId (id bảng users) của người đang gọi API — dùng chung cho cả 2 role,
     * khác với getCurrentTeacherId()/getCurrentStudentId(). Dùng ở nơi cần định danh
     * "người nhận" không phân biệt role, ví dụ NotificationController.
     */
    Long getCurrentUserId();
}