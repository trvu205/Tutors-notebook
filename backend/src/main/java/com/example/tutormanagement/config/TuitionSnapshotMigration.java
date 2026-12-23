package com.example.tutormanagement.config;

import com.example.tutormanagement.service.TuitionService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.dao.DataAccessException;
import org.springframework.stereotype.Component;

/**
 * Chốt số tiền cho các khoản học phí đã thu trước khi hệ thống lưu số liệu chốt.
 * Chạy mỗi lần khởi động, an toàn khi chạy lại: khoản đã chốt thì bỏ qua.
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class TuitionSnapshotMigration implements ApplicationRunner {

    private final TuitionService tuitionService;

    @Override
    public void run(ApplicationArguments args) {
        try {
            int settled = tuitionService.settleLegacyPayments();
            if (settled > 0) log.info("Đã chốt số tiền cho {} khoản học phí thu trước đây", settled);
        } catch (DataAccessException e) {
            log.warn("Chưa chốt được các khoản học phí đã thu trước đây", e);
        }
    }
}
