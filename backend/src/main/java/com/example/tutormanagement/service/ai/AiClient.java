package com.example.tutormanagement.service.ai;

import java.util.List;

/**
 * Cổng gọi mô hình AI dùng chung (tạo bài, hỗ trợ chấm, tổng hợp tiến bộ, khung chat trợ lý).
 * Nghiệp vụ chỉ phụ thuộc interface này -> đổi nhà cung cấp (Gemini, Claude...) chỉ cần viết implementation mới,
 * và test có thể thay bằng bản giả không gọi mạng.
 */
public interface AiClient {

    /** Có API key chưa — dùng để FE ẩn/khóa nút AI thay vì để giáo viên bấm rồi mới báo lỗi. */
    boolean isConfigured();

    /** Tên model đang dùng (hiển thị và lưu kèm kết quả để biết bản nháp do model nào tạo). */
    String modelName();

    /**
     * Gửi yêu cầu và nhận về CHUỖI JSON (model được yêu cầu trả JSON thuần).
     * Ném ExternalServiceException khi chưa cấu hình, timeout, bị chặn hoặc phản hồi rỗng.
     */
    String generateJson(String systemInstruction, List<AiPart> parts);

    /**
     * Trò chuyện nhiều lượt, trả về CHỮ thường (không ép JSON) — dùng cho khung chat trợ lý AI.
     * turns xen kẽ user/model, lượt cuối là câu hỏi mới của giáo viên.
     */
    String generateText(String systemInstruction, List<AiTurn> turns);
}
