package com.example.tutormanagement.exception;

/**
 * Lỗi đến từ dịch vụ bên ngoài mà backend phụ thuộc (Gemini API lỗi/timeout/trả sai định dạng,
 * hoặc chưa cấu hình API key) — GlobalExceptionHandler trả 502 kèm message rõ ràng thay vì 500 chung chung.
 */
public class ExternalServiceException extends RuntimeException {
    public ExternalServiceException(String message) {
        super(message);
    }
}
