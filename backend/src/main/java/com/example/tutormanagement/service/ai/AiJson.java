package com.example.tutormanagement.service.ai;

import com.example.tutormanagement.exception.ExternalServiceException;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.ArrayList;
import java.util.List;

/** Tiện ích đọc/kiểm tra JSON do AI trả về — mọi giá trị đều được cắt độ dài và kiểm tra kiểu trước khi dùng. */
public final class AiJson {

    private AiJson() {}

    public static JsonNode parse(ObjectMapper mapper, String raw) {
        String text = raw == null ? "" : raw.strip();
        // Phòng khi model vẫn bọc kết quả trong ```json ... ```
        if (text.startsWith("```")) {
            int firstNewline = text.indexOf('\n');
            int lastFence = text.lastIndexOf("```");
            if (firstNewline > 0 && lastFence > firstNewline) text = text.substring(firstNewline + 1, lastFence).strip();
        }
        try {
            JsonNode node = mapper.readTree(text);
            if (node == null || !node.isObject()) throw invalid();
            return node;
        } catch (RuntimeException e) {
            throw invalid();
        }
    }

    public static ExternalServiceException invalid() {
        return new ExternalServiceException("AI trả kết quả sai định dạng. Dữ liệu hiện tại được giữ nguyên; vui lòng thử lại.");
    }

    public static String text(JsonNode node, String field, int maxLength) {
        JsonNode value = node.path(field);
        if (value.isMissingNode() || value.isNull()) return "";
        return truncate(value.isString() ? value.asString() : value.toString(), maxLength);
    }

    public static List<String> textList(JsonNode node, String field, int maxItems, int maxLength) {
        List<String> result = new ArrayList<>();
        for (JsonNode item : node.path(field)) {
            if (result.size() >= maxItems) break;
            String value = truncate(item.isString() ? item.asString() : item.toString(), maxLength);
            if (!value.isBlank()) result.add(value);
        }
        return result;
    }

    /** Số thực trong [min, max], hoặc null nếu thiếu/không hợp lệ. */
    public static BigDecimal decimal(JsonNode node, String field, double min, double max) {
        JsonNode value = node.path(field);
        double number;
        if (value.isNumber()) number = value.asDouble();
        else if (value.isString()) {
            try { number = Double.parseDouble(value.asString().replace(',', '.').trim()); }
            catch (NumberFormatException e) { return null; }
        } else return null;
        if (!Double.isFinite(number) || number < min || number > max) return null;
        return BigDecimal.valueOf(number);
    }

    /** Làm tròn tới bước 0.25 — bước điểm lẻ quen thuộc của giáo viên (7.25, 7.5, 7.75). */
    public static BigDecimal quarter(BigDecimal value) {
        return BigDecimal.valueOf(Math.round(value.doubleValue() * 4) / 4.0).setScale(2, RoundingMode.HALF_UP);
    }

    public static String truncate(String text, int maxLength) {
        if (text == null) return "";
        String value = text.strip();
        return value.length() <= maxLength ? value : value.substring(0, maxLength - 1).strip() + "…";
    }
}
