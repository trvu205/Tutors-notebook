/**
 * ============================================================
 * FILE: backend/src/main/java/com/example/tutormanagement/security/JwtAuthenticationFilter.java
 * ============================================================
 * 🎯 CHỨC NĂNG:
 *    - Bộ lọc HTTP chạy một lần trên mỗi request (OncePerRequestFilter):
 *      1. Đọc Header "Authorization" từ Request của Frontend gửi sang.
 *      2. Kiểm tra tiền tố "Bearer <token>".
 *      3. Giải mã và kiểm tra tính hợp lệ của Token qua `JwtService`.
 *      4. Trích xuất thông tin User (userId, username, role) và nạp `AppUserPrincipal` vào `SecurityContextHolder`.
 *      5. Từ chối token đã bị thu hồi (claim "ver" lệch User.tokenVersion) hoặc của tài khoản đã xóa, qua `TokenVersionService`.
 *
 * 🔗 MỐI QUAN HỆ & LUỒNG DỮ LIỆU:
 *    - Nhận vào từ: HttpServletRequest (từ axiosClient của Frontend), JwtService.
 *    - Cung cấp cho: SecurityContextHolder (để Controller và CurrentUserProvider lấy thông tin giáo viên/học sinh đang thao tác).
 *    - Luồng dữ liệu: Request gửi đến ➔ Filter bóc tách Bearer Token ➔ Hợp lệ: Gán Authentication vào Context ➔ Chuyển sang bước xử lý tiếp theo trong chuỗi Filter.
 * ============================================================
 */
package com.example.tutormanagement.security;

import com.example.tutormanagement.entity.Role;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.JwtException;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.lang.NonNull;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.List;

@Component
@RequiredArgsConstructor
public class JwtAuthenticationFilter extends OncePerRequestFilter {

    private static final String HEADER_NAME = "Authorization";
    private static final String PREFIX = "Bearer ";

    private final JwtService jwtService;
    private final TokenVersionService tokenVersionService;

    @Override
    protected boolean shouldNotFilterAsyncDispatch() {
        return false;
    }

    @Override
    protected void doFilterInternal(
            @NonNull HttpServletRequest request,
            @NonNull HttpServletResponse response,
            @NonNull FilterChain filterChain
    ) throws ServletException, IOException {

        String header = request.getHeader(HEADER_NAME);

        if (header != null && header.startsWith(PREFIX)) {
            String token = header.substring(PREFIX.length());
            try {
                Claims claims = jwtService.parseClaims(token);
                AppUserPrincipal principal = jwtService.toPrincipal(claims);
                // Token đã bị thu hồi (đổi/reset mật khẩu) hoặc tài khoản đã bị xóa -> coi như chưa đăng nhập (401)
                if (!tokenVersionService.isCurrent(principal.userId(), jwtService.tokenVersion(claims))) {
                    SecurityContextHolder.clearContext();
                    filterChain.doFilter(request, response);
                    return;
                }

                var authorities = List.of(new SimpleGrantedAuthority("ROLE_" + principal.role().name()));
                var authentication = new UsernamePasswordAuthenticationToken(principal, null, authorities);
                SecurityContextHolder.getContext().setAuthentication(authentication);
            } catch (JwtException | IllegalArgumentException e) {
                SecurityContextHolder.clearContext();
            }
        }

        filterChain.doFilter(request, response);
    }

}