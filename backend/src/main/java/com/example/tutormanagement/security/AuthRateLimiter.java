/**
 * ============================================================
 * FILE: backend/src/main/java/com/example/tutormanagement/security/AuthRateLimiter.java
 * ============================================================
 * 🎯 CHỨC NĂNG:
 *    - Bộ đếm giới hạn tần suất (rate limit) lưu trong RAM cho các API đăng nhập / đăng ký:
 *      + Theo IP: giới hạn số request /api/auth/login và /api/auth/register trong 1 khoảng thời gian
 *        (chống dò mật khẩu hàng loạt và tạo tài khoản rác).
 *      + Theo tài khoản: đăng nhập SAI quá N lần trong cửa sổ thời gian -> khóa tạm tài khoản đó,
 *        kể cả khi kẻ tấn công đổi IP liên tục. Đăng nhập đúng sẽ xóa bộ đếm.
 *    - Dùng cửa sổ trượt (sliding window) bằng danh sách mốc thời gian; tự dọn khóa hết hạn để không phình RAM.
 *    - Lưu ý: bộ đếm nằm trong RAM của 1 instance — chạy nhiều instance thì mỗi instance đếm riêng.
 *
 * 🔗 MỐI QUAN HỆ & LUỒNG DỮ LIỆU:
 *    - Nhận vào từ: application.yml (app.security.rate-limit.*).
 *    - Cung cấp cho: AuthRateLimitFilter (giới hạn theo IP), AuthService (giới hạn đăng nhập sai theo email).
 * ============================================================
 */
package com.example.tutormanagement.security;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.time.Clock;
import java.time.Duration;
import java.util.ArrayDeque;
import java.util.Deque;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

@Component
public class AuthRateLimiter {

    private static final int CLEANUP_THRESHOLD = 10_000;

    private final Clock clock;
    private final Rule loginPerIp;
    private final Rule registerPerIp;
    private final Rule failedLoginPerAccount;
    private final Map<String, Deque<Long>> buckets = new ConcurrentHashMap<>();

    // @Autowired: lớp có 2 constructor (bản package-private dành cho test) -> phải chỉ rõ bản Spring dùng
    @Autowired
    public AuthRateLimiter(
            @Value("${app.security.rate-limit.login-per-ip:20}") int loginPerIp,
            @Value("${app.security.rate-limit.login-window:PT5M}") Duration loginWindow,
            @Value("${app.security.rate-limit.register-per-ip:5}") int registerPerIp,
            @Value("${app.security.rate-limit.register-window:PT1H}") Duration registerWindow,
            @Value("${app.security.rate-limit.failed-login-per-account:5}") int failedLoginPerAccount,
            @Value("${app.security.rate-limit.failed-login-window:PT15M}") Duration failedLoginWindow
    ) {
        this(Clock.systemUTC(),
                new Rule("login-ip", loginPerIp, loginWindow),
                new Rule("register-ip", registerPerIp, registerWindow),
                new Rule("login-fail", failedLoginPerAccount, failedLoginWindow));
    }

    AuthRateLimiter(Clock clock, Rule loginPerIp, Rule registerPerIp, Rule failedLoginPerAccount) {
        this.clock = clock;
        this.loginPerIp = loginPerIp;
        this.registerPerIp = registerPerIp;
        this.failedLoginPerAccount = failedLoginPerAccount;
    }

    /** Ghi nhận 1 request đăng nhập từ IP; trả về số giây phải chờ nếu vượt giới hạn, 0 nếu được phép. */
    public long tryLoginFromIp(String ip) {
        return tryAcquire(loginPerIp, ip);
    }

    public long tryRegisterFromIp(String ip) {
        return tryAcquire(registerPerIp, ip);
    }

    /** Số giây tài khoản còn bị khóa do đăng nhập sai quá nhiều (0 = không bị khóa). Không ghi nhận thêm. */
    public long accountLockedSeconds(String email) {
        return retryAfterSeconds(failedLoginPerAccount, accountKey(email), false);
    }

    public void recordFailedLogin(String email) {
        record(failedLoginPerAccount, accountKey(email));
    }

    public void resetFailedLogins(String email) {
        buckets.remove(failedLoginPerAccount.name() + ":" + accountKey(email));
    }

    private long tryAcquire(Rule rule, String key) {
        return retryAfterSeconds(rule, key, true);
    }

    private void record(Rule rule, String key) {
        retryAfterSeconds(rule, key, true);
    }

    // Cửa sổ trượt: bỏ các mốc cũ hơn window; nếu đã đủ "limit" mốc thì từ chối và báo thời gian chờ.
    private long retryAfterSeconds(Rule rule, String key, boolean consume) {
        if (rule.limit() <= 0) return 0;
        cleanupIfNeeded();
        long now = clock.millis();
        long windowMs = rule.window().toMillis();
        Deque<Long> hits = buckets.computeIfAbsent(rule.name() + ":" + key, k -> new ArrayDeque<>());
        synchronized (hits) {
            while (!hits.isEmpty() && hits.peekFirst() <= now - windowMs) hits.pollFirst();
            if (hits.size() >= rule.limit()) {
                long waitMs = hits.peekFirst() + windowMs - now;
                return Math.max(1, (waitMs + 999) / 1000);
            }
            if (consume) hits.addLast(now);
            return 0;
        }
    }

    private void cleanupIfNeeded() {
        if (buckets.size() < CLEANUP_THRESHOLD) return;
        long now = clock.millis();
        long maxWindow = Math.max(loginPerIp.window().toMillis(),
                Math.max(registerPerIp.window().toMillis(), failedLoginPerAccount.window().toMillis()));
        buckets.entrySet().removeIf(e -> {
            synchronized (e.getValue()) {
                Long last = e.getValue().peekLast();
                return last == null || last <= now - maxWindow;
            }
        });
    }

    private static String accountKey(String email) {
        return email == null ? "" : email.trim().toLowerCase(Locale.ROOT);
    }

    record Rule(String name, int limit, Duration window) {
    }
}
