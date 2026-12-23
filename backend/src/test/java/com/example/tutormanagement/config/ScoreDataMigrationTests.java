package com.example.tutormanagement.config;

import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DriverManagerDataSource;

import java.math.BigDecimal;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;

/** Chuyển điểm INT cũ sang cột DECIMAL mới: giữ dữ liệu, chạy lại không ghi đè, CSDL mới không lỗi. */
class ScoreDataMigrationTests {

    private JdbcTemplate db(String name) {
        return new JdbcTemplate(new DriverManagerDataSource("jdbc:h2:mem:" + name + ";DB_CLOSE_DELAY=-1", "sa", ""));
    }

    @Test
    void movesLegacyIntegerScoresAndIsSafeToRerun() {
        JdbcTemplate jdbc = db("score-migration-legacy");
        jdbc.execute("CREATE TABLE submissions (id INT PRIMARY KEY, score INT, score_value DECIMAL(4,2))");
        jdbc.update("INSERT INTO submissions VALUES (1, 7, NULL), (2, 0, NULL), (3, NULL, NULL)");

        new ScoreDataMigration(jdbc).run(null);
        assertThat(jdbc.queryForObject("SELECT score_value FROM submissions WHERE id = 1", BigDecimal.class)).isEqualByComparingTo("7");
        // Điểm 0 thật vẫn được giữ, bài chưa chấm vẫn null
        assertThat(jdbc.queryForObject("SELECT score_value FROM submissions WHERE id = 2", BigDecimal.class)).isEqualByComparingTo("0");
        assertThat(jdbc.queryForObject("SELECT score_value FROM submissions WHERE id = 3", BigDecimal.class)).isNull();
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM submissions WHERE score IS NOT NULL", Integer.class)).isZero();

        // Giáo viên sửa điểm lẻ sau khi chuyển -> lần khởi động sau không được ghi đè
        jdbc.update("UPDATE submissions SET score_value = 8.25 WHERE id = 1");
        new ScoreDataMigration(jdbc).run(null);
        assertThat(jdbc.queryForObject("SELECT score_value FROM submissions WHERE id = 1", BigDecimal.class)).isEqualByComparingTo("8.25");
    }

    @Test
    void freshDatabaseWithoutLegacyColumnIsSkipped() {
        JdbcTemplate jdbc = db("score-migration-fresh");
        jdbc.execute("CREATE TABLE submissions (id INT PRIMARY KEY, score_value DECIMAL(4,2))");
        assertThatCode(() -> new ScoreDataMigration(jdbc).run(null)).doesNotThrowAnyException();
    }
}
