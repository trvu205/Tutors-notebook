package com.example.tutormanagement.entity;

/**
 * Độ dài dùng cho các cột @Lob chứa văn bản/JSON dài (bản nháp AI chấm, báo cáo tiến bộ).
 * Hibernate trên MySQL chọn kiểu cột theo length: @Lob không ghi length = TINYTEXT (255 byte) — quá nhỏ;
 * length 16_777_215 = MEDIUMTEXT (16 MB). Trên H2 (test) vẫn là CLOB.
 */
public final class LargeText {

    public static final int LENGTH = 16_777_215;

    private LargeText() {}
}
