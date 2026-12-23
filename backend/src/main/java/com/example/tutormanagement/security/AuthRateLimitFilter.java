/**
 * ============================================================
 * FILE: backend/src/main/java/com/example/tutormanagement/security/AuthRateLimitFilter.java
 * ============================================================
 * 🎯 CHỨC NĂNG:
 *    - Bộ lọc chạy trước Spring Security cho các API đăng nhập và hoàn tất đăng ký:
 *      vượt giới hạn theo IP -> trả ngay HTTP 429 (JSON ErrorResponse + header Retry-After),
 *      không chạm tới BCrypt/CSDL nên kẻ tấn công không làm quá tải server được.
 *    - IP lấy từ request.getRemoteAddr(). Khi deploy sau proxy/load balancer, đặt
 *      SERVER_FORWARD_HEADERS_STRATEGY=native để Tomcat lấy IP thật từ X-Forwarded-For
 *      (chỉ tin proxy nội bộ), nếu không mọi người dùng sẽ chung 1 bộ đếm của IP proxy.
 *
 * 🔗 MỐI QUAN HỆ & LUỒNG DỮ LIỆU:
 *    - Nhận vào từ: AuthRateLimiter (bộ đếm), ObjectMapper (ghi JSON lỗi).
 *    - Cung cấp cho: SecurityConfig (đăng ký trước JwtAuthenticationFilter).
 *    - Luồng dữ liệu: Request đăng nhập/đăng ký ➔ Filter đếm theo IP ➔ Quá giới hạn: 429 | Hợp lệ: AuthController.
 * ============================================================
 */
package com.example.tutormanagement.security;

import com.example.tutormanagement.exception.ErrorResponse;
import tools.jackson.databind.ObjectMapper;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.lang.NonNull;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.time.LocalDateTime;

@Component
@RequiredArgsConstructor
public class AuthRateLimitFilter extends OncePerRequestFilter {

    private static final String LOGIN_PATH = "/api/auth/login";
    private static final String GOOGLE_PATH = "/api/auth/google";
    private static final String REGISTER_PATH = "/api/auth/register";

    private final AuthRateLimiter rateLimiter;
    private final ObjectMapper objectMapper;

    @Override
    protected boolean shouldNotFilter(@NonNull HttpServletRequest request) {
        if (!"POST".equalsIgnoreCase(request.getMethod())) return true;
        String path = request.getServletPath();
        return !isLogin(path) && !REGISTER_PATH.equals(path);
    }

    @Override
    protected void doFilterInternal(
            @NonNull HttpServletRequest request,
            @NonNull HttpServletResponse response,
            @NonNull FilterChain filterChain
    ) throws ServletException, IOException {
        String ip = request.getRemoteAddr();
        boolean login = isLogin(request.getServletPath());
        long retryAfter = login ? rateLimiter.tryLoginFromIp(ip) : rateLimiter.tryRegisterFromIp(ip);

        if (retryAfter > 0) {
            String message = login
                    ? "Bạn đăng nhập quá nhiều lần. Vui lòng thử lại sau " + retryAfter + " giây."
                    : "Bạn đăng ký quá nhiều lần. Vui lòng thử lại sau " + retryAfter + " giây.";
            ErrorResponse body = ErrorResponse.builder()
                    .status(HttpStatus.TOO_MANY_REQUESTS.value())
                    .message(message)
                    .timestamp(LocalDateTime.now())
                    .build();
            response.setStatus(HttpStatus.TOO_MANY_REQUESTS.value());
            response.setHeader(HttpHeaders.RETRY_AFTER, String.valueOf(retryAfter));
            response.setCharacterEncoding("UTF-8");
            response.setContentType(MediaType.APPLICATION_JSON_VALUE);
            response.getWriter().write(objectMapper.writeValueAsString(body));
            return;
        }

        filterChain.doFilter(request, response);
    }

    private static boolean isLogin(String path) {
        return LOGIN_PATH.equals(path) || GOOGLE_PATH.equals(path);
    }
}
