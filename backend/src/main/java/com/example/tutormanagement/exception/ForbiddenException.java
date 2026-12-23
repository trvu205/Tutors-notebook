package com.example.tutormanagement.exception;

/** Dùng khi biết rõ người gọi là ai (đã đăng nhập, đúng role) nhưng cố thao tác sai role
 *  (vd: STUDENT gọi API quản lý học sinh của TEACHER). Với trường hợp TEACHER cố truy cập
 *  học sinh không phải của mình, prompt yêu cầu ưu tiên trả 404 (ResourceNotFoundException)
 *  thay vì 403, để không "confirm" cho kẻ tấn công biết ID đó tồn tại. */
public class ForbiddenException extends RuntimeException {
    public ForbiddenException(String message) {
        super(message);
    }
}
