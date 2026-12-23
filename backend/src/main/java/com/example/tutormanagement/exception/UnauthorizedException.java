package com.example.tutormanagement.exception;

/** Dùng khi KHÔNG xác định được người gọi là ai (chưa đăng nhập / thiếu token / token sai).
 *  Khác với ForbiddenException: Unauthorized = "tôi không biết bạn là ai",
 *  Forbidden = "tôi biết bạn là ai nhưng bạn không có quyền với dữ liệu này". */
public class UnauthorizedException extends RuntimeException {
    public UnauthorizedException(String message) {
        super(message);
    }
}
