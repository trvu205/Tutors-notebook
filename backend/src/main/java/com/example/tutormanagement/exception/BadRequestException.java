package com.example.tutormanagement.exception;

/** Dùng cho lỗi input sai logic nghiệp vụ mà Bean Validation không bắt được
 *  (vd: file nộp bài sai định dạng cho phép, deadline nhỏ hơn ngày hiện tại...). */
public class BadRequestException extends RuntimeException {
    public BadRequestException(String message) {
        super(message);
    }
}
