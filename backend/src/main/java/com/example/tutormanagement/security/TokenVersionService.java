/**
 * ============================================================
 * FILE: backend/src/main/java/com/example/tutormanagement/security/TokenVersionService.java
 * ============================================================
 * 🎯 CHỨC NĂNG:
 *    - Thu hồi JWT: so claim "ver" của token với User.tokenVersion trong DB.
 *      + isCurrent(): JwtAuthenticationFilter gọi ở mọi request; tài khoản đã xóa hoặc version lệch -> token vô hiệu.
 *      + revokeAll(): tăng version (đổi/reset mật khẩu) -> mọi token cũ của tài khoản hết hiệu lực.
 *    - Cache ngắn (30 giây) để không truy vấn DB ở mọi request; khi thu hồi thì xóa cache SAU KHI transaction commit,
 *      nên trên 1 instance token cũ bị từ chối ngay. Chạy nhiều instance: chậm nhất 30 giây.
 *
 * 🔗 MỐI QUAN HỆ & LUỒNG DỮ LIỆU:
 *    - Nhận vào từ: UserRepository (cột token_version).
 *    - Cung cấp cho: JwtAuthenticationFilter (kiểm tra), AccountService / StudentService (thu hồi).
 *    - Luồng dữ liệu: Request ➔ Filter giải mã JWT ➔ isCurrent(userId, ver) ➔ hợp lệ thì nạp Authentication.
 * ============================================================
 */
package com.example.tutormanagement.security;

import com.example.tutormanagement.entity.User;
import com.example.tutormanagement.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

@Component
@RequiredArgsConstructor
public class TokenVersionService {

    private static final long CACHE_TTL_MS = 30_000;
    private static final int MAX_CACHE_ENTRIES = 10_000;
    private static final int MISSING = -1;

    private final UserRepository userRepository;
    private final Map<Long, Cached> cache = new ConcurrentHashMap<>();

    private record Cached(int version, long loadedAt) {}

    /** true nếu tài khoản còn tồn tại và token được phát hành với đúng phiên bản hiện tại. */
    public boolean isCurrent(Long userId, int tokenVersion) {
        int current = currentVersion(userId);
        return current != MISSING && current == tokenVersion;
    }

    /**
     * Vô hiệu mọi token đang có của tài khoản. Gọi trong transaction đang sửa entity User;
     * trả về version mới để phát hành token mới cho phiên hiện tại (nếu cần).
     */
    public int revokeAll(User user) {
        user.setTokenVersion(user.getTokenVersion() + 1);
        evictAfterCommit(user.getId());
        return user.getTokenVersion();
    }

    /** Tài khoản bị xóa: bỏ cache để token của nó bị từ chối ngay sau khi xóa xong. */
    public void evictAfterCommit(Long userId) {
        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCommit() {
                    cache.remove(userId);
                }
            });
        } else {
            cache.remove(userId);
        }
    }

    private int currentVersion(Long userId) {
        long now = System.currentTimeMillis();
        Cached cached = cache.get(userId);
        if (cached != null && now - cached.loadedAt() < CACHE_TTL_MS) {
            return cached.version();
        }
        if (cache.size() >= MAX_CACHE_ENTRIES) cache.clear();
        // Serialize reload and eviction for this account so a pre-commit read cannot
        // repopulate the cache after the password change has evicted its old version.
        return cache.compute(userId, (id, previous) -> {
            long loadedAt = System.currentTimeMillis();
            if (previous != null && loadedAt - previous.loadedAt() < CACHE_TTL_MS) return previous;
            return new Cached(userRepository.findTokenVersionById(id).orElse(MISSING), loadedAt);
        }).version();
    }
}
