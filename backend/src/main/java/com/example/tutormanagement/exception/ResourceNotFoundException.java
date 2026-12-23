package com.example.tutormanagement.exception;

/** Dùng khi tìm 1 bản ghi theo id nhưng không có, HOẶC có nhưng không thuộc về người đang đăng nhập.
 *  Cố tình dùng chung 1 exception cho cả 2 trường hợp: không được để lộ "học sinh này tồn tại nhưng không phải của bạn"
 *  (khác teacher không nên biết ID đó có tồn tại hay không) -> luôn trả 404, không trả 403 ở đây. */
public class ResourceNotFoundException extends RuntimeException {
    public ResourceNotFoundException(String message) {
        super(message);
    }
}
