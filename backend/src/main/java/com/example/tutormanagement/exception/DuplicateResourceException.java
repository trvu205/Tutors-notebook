package com.example.tutormanagement.exception;

/** Dùng khi tạo mới nhưng dữ liệu unique đã tồn tại (vd: email đăng ký đã có). */
public class DuplicateResourceException extends RuntimeException {
    public DuplicateResourceException(String message) {
        super(message);
    }
}
