package com.example.tutormanagement.config;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.dao.DataAccessException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

import java.util.List;
import java.util.Map;

/**
 * Nới các cột văn bản dài đã lỡ được tạo là TINYTEXT/TEXT (do @Lob thiếu length) thành MEDIUMTEXT.
 * ddl-auto=update không đổi kiểu cột đã có, nên CSDL cũ cần bước này — nếu không, lưu bản nháp
 * "AI hỗ trợ chấm" hoặc báo cáo tiến bộ sẽ lỗi "Data too long for column".
 *
 * Chạy mỗi lần khởi động, an toàn khi chạy lại: cột đã là MEDIUMTEXT/LONGTEXT thì bỏ qua.
 * Chỉ áp dụng MySQL; CSDL khác (H2 khi test) không có cột TINYTEXT/TEXT nên không làm gì.
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class LargeTextColumnMigration implements ApplicationRunner {

    /** bảng -> các cột cần nới */
    private static final Map<String, List<String>> COLUMNS = Map.of(
            "submissions", List.of("ai_draft_json"),
            "progress_reports", List.of("stats_json", "analysis_json", "parent_report"));

    private final JdbcTemplate jdbcTemplate;

    @Override
    public void run(ApplicationArguments args) {
        COLUMNS.forEach((table, columns) -> columns.forEach(column -> widen(table, column)));
    }

    private void widen(String table, String column) {
        try {
            List<Map<String, Object>> rows = jdbcTemplate.queryForList(
                    "SELECT DATA_TYPE, IS_NULLABLE FROM information_schema.COLUMNS "
                            + "WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ?",
                    table, column);
            if (rows.isEmpty()) return;
            String type = String.valueOf(rows.get(0).get("DATA_TYPE")).toLowerCase();
            if (!type.equals("tinytext") && !type.equals("text")) return;
            String nullable = "NO".equalsIgnoreCase(String.valueOf(rows.get(0).get("IS_NULLABLE"))) ? "NOT NULL" : "NULL";
            // table/column lấy từ hằng số ở trên, không từ dữ liệu người dùng
            jdbcTemplate.execute("ALTER TABLE " + table + " MODIFY " + column + " MEDIUMTEXT " + nullable);
            log.info("Đã nới cột {}.{} từ {} lên MEDIUMTEXT", table, column, type.toUpperCase());
        } catch (DataAccessException e) {
            log.warn("Không nới được cột {}.{}: {}", table, column, e.getMostSpecificCause().getMessage());
        }
    }
}
