package com.example.tutormanagement.service.ai;

import com.example.tutormanagement.exception.TooManyRequestsException;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.time.Duration;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.util.function.Supplier;

/**
 * Kiểm soát chi phí và chống gửi trùng cho mọi lời gọi AI:
 * - Mỗi giáo viên tối đa N lượt/ngày (AI_DAILY_LIMIT, mặc định 60). Lượt thất bại không bị tính.
 * - Cùng một thao tác (VD chấm cùng 1 bài nộp) đang chạy thì lần bấm thứ 2 bị từ chối ngay (429),
 *   tránh 2 request song song cùng tốn tiền và ghi đè nhau.
 * Lưu trong bộ nhớ: đủ cho 1 instance backend; chạy nhiều instance cần chuyển sang Redis/DB.
 */
@Component
public class AiUsageGuard {

    private final int dailyLimit;
    private final Set<String> inFlight = ConcurrentHashMap.newKeySet();
    private final ConcurrentHashMap<Long, DailyCount> usage = new ConcurrentHashMap<>();

    public AiUsageGuard(@Value("${app.ai.daily-limit-per-teacher:60}") int dailyLimit) {
        this.dailyLimit = dailyLimit;
    }

    private record DailyCount(LocalDate day, int count) {}

    public int dailyLimit() {
        return dailyLimit;
    }

    public int usedToday(Long teacherId) {
        DailyCount current = usage.get(teacherId);
        return current == null || !current.day().equals(LocalDate.now()) ? 0 : current.count();
    }

    /**
     * Chạy 1 lời gọi AI nếu còn hạn mức và thao tác này chưa đang chạy.
     * Lượt được giữ chỗ trước khi gọi và hoàn lại nếu lời gọi thất bại -> chỉ tính lượt khi thành công.
     */
    public <T> T run(Long teacherId, String operationKey, Supplier<T> call) {
        String key = teacherId + ":" + operationKey;
        if (!inFlight.add(key)) {
            throw new TooManyRequestsException("Yêu cầu AI này đang được xử lý, vui lòng đợi kết quả.", 10);
        }
        try {
            // Giữ chỗ 1 lượt NGUYÊN TỬ trước khi gọi AI: nhiều request song song không thể cùng lọt qua hạn mức.
            LocalDate reservedDay = reserve(teacherId);
            boolean success = false;
            try {
                T result = call.get();
                success = true;
                return result;
            } finally {
                if (!success) release(teacherId, reservedDay); // lượt thất bại không bị tính
            }
        } finally {
            inFlight.remove(key);
        }
    }

    private LocalDate reserve(Long teacherId) {
        LocalDate today = LocalDate.now();
        boolean[] granted = {false};
        usage.compute(teacherId, (id, old) -> {
            int used = old == null || !old.day().equals(today) ? 0 : old.count();
            if (used >= dailyLimit) return old;
            granted[0] = true;
            return new DailyCount(today, used + 1);
        });
        if (!granted[0]) {
            long untilTomorrow = Duration.between(LocalDateTime.now(), today.plusDays(1).atStartOfDay()).toSeconds();
            throw new TooManyRequestsException("Bạn đã dùng hết " + dailyLimit + " lượt AI hôm nay. Hạn mức sẽ được làm mới vào ngày mai.",
                    Math.max(1, untilTomorrow));
        }
        return today;
    }

    private void release(Long teacherId, LocalDate reservedDay) {
        usage.computeIfPresent(teacherId, (id, old) -> old.day().equals(reservedDay) && old.count() > 0
                ? new DailyCount(old.day(), old.count() - 1)
                : old);
    }
}
