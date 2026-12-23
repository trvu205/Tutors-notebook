package com.example.tutormanagement.service.ai;

import com.example.tutormanagement.exception.TooManyRequestsException;
import org.junit.jupiter.api.Test;

import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class AiUsageGuardTests {

    @Test void parallelCallsWithDifferentKeysCannotExceedDailyLimit() throws Exception {
        int limit = 3;
        int callers = 10;
        AiUsageGuard guard = new AiUsageGuard(limit);
        AtomicInteger executed = new AtomicInteger();
        CountDownLatch release = new CountDownLatch(1);
        ExecutorService pool = Executors.newFixedThreadPool(callers);
        try {
            List<Future<?>> futures = new ArrayList<>();
            for (int i = 0; i < callers; i++) {
                String key = "op-" + i;
                futures.add(pool.submit(() -> {
                    try {
                        return guard.run(1L, key, () -> {
                            executed.incrementAndGet();
                            try { release.await(5, TimeUnit.SECONDS); } catch (InterruptedException e) { Thread.currentThread().interrupt(); }
                            return "ok";
                        });
                    } catch (TooManyRequestsException e) {
                        return "limited";
                    }
                }));
            }
            Thread.sleep(300); // để các lời gọi được phép đang "treo" giữa chừng, như AI đang xử lý
            release.countDown();
            for (Future<?> f : futures) f.get(10, TimeUnit.SECONDS);
        } finally {
            pool.shutdownNow();
        }
        assertThat(executed.get()).isEqualTo(limit);
        assertThat(guard.usedToday(1L)).isEqualTo(limit);
    }

    @Test void failedCallIsRefundedAndDuplicateOperationIsRejected() {
        AiUsageGuard guard = new AiUsageGuard(1);
        assertThatThrownBy(() -> guard.run(2L, "x", () -> { throw new IllegalStateException("AI lỗi"); }))
                .isInstanceOf(IllegalStateException.class);
        assertThat(guard.usedToday(2L)).isZero();

        assertThat(guard.run(2L, "x", () -> "ok")).isEqualTo("ok");
        assertThat(guard.usedToday(2L)).isEqualTo(1);
        assertThatThrownBy(() -> guard.run(2L, "y", () -> "again")).isInstanceOf(TooManyRequestsException.class);
        // Giáo viên khác không bị ảnh hưởng
        assertThat(guard.run(3L, "y", () -> "ok")).isEqualTo("ok");
    }
}
