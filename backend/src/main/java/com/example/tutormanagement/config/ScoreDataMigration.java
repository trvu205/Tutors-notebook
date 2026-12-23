package com.example.tutormanagement.config;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.dao.DataAccessException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

/**
 * Chuyển điểm bài tập từ cột INT cũ "submissions.score" sang cột DECIMAL mới "score_value"
 * (hỗ trợ điểm lẻ). ddl-auto=update chỉ thêm cột mới chứ không đổi kiểu cột cũ, nên cần bước này.
 *
 * Chạy mỗi lần khởi động nhưng an toàn khi chạy lại: chép xong thì xóa giá trị ở cột cũ, nên lần sau
 * không còn dòng nào để chép (và không ghi đè điểm đã sửa sau đó). CSDL mới không có cột cũ -> bỏ qua.
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class ScoreDataMigration implements ApplicationRunner {

    private final JdbcTemplate jdbcTemplate;

    @Override
    public void run(ApplicationArguments args) {
        try {
            int moved = jdbcTemplate.update(
                    "UPDATE submissions SET score_value = score, score = NULL WHERE score IS NOT NULL");
            if (moved > 0) log.info("Đã chuyển {} điểm bài tập sang cột score_value (hỗ trợ điểm lẻ)", moved);
        } catch (DataAccessException e) {
            log.debug("Không có cột submissions.score cũ — bỏ qua chuyển điểm", e);
        }
    }
}
