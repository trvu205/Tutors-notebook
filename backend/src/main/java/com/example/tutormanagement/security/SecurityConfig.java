/**
 * ============================================================
 * FILE: backend/src/main/java/com/example/tutormanagement/security/SecurityConfig.java
 * ============================================================
 * 🎯 CHỨC NĂNG:
 *    - Trọng tâm cấu hình bảo mật Spring Security và phân quyền truy cập hệ thống:
 *      + Vô hiệu hóa CSRF (do dùng kiến trúc REST API + JWT Token).
 *      + Cấu hình Stateless Session (`SessionCreationPolicy.STATELESS` - không lưu session trên server).
 *      + Cấu hình CORS cho phép Frontend (`http://localhost:5173`) gửi request kèm Header Authorization.
 *      + Phân quyền Endpoint:
 *        * Chỉ công khai POST đăng nhập, đăng ký và xác thực Google.
 *        * `GET /actuator/health`: Công khai cho dịch vụ ping giữ server thức (chỉ trả trạng thái UP/DOWN).
 *        * `/api/student/**`: Dành riêng cho role STUDENT.
 *        * Các API quản lý (`/api/students/**`, `/api/tuition/**`, `/api/sessions/**`...): Dành riêng cho role TEACHER.
 *      + Đăng ký `AuthRateLimitFilter` (giới hạn đăng nhập/đăng ký theo IP, trả 429) rồi
 *        `JwtAuthenticationFilter` trước `UsernamePasswordAuthenticationFilter`.
 *
 * 🔗 MỐI QUAN HỆ & LUỒNG DỮ LIỆU:
 *    - Nhận vào từ: JwtAuthenticationFilter, RestAuthenticationEntryPoint (xử lý 401), RestAccessDeniedHandler (xử lý 403).
 *    - Cung cấp cho: Toàn bộ tầng Controller trong ứng dụng.
 *    - Luồng dữ liệu: HTTP Request từ Frontend ➔ SecurityFilterChain ➔ JwtAuthenticationFilter giải mã Token ➔ Kiểm tra Role ➔ Cho phép vào Controller tương ứng hoặc trả về mã lỗi 401/403.
 * ============================================================
 */
package com.example.tutormanagement.security;

import lombok.RequiredArgsConstructor;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import org.springframework.security.web.header.writers.ReferrerPolicyHeaderWriter;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

import java.util.List;

@Configuration
@EnableWebSecurity
@RequiredArgsConstructor
public class SecurityConfig {

    @org.springframework.beans.factory.annotation.Value("${app.cors.allowed-origins:http://localhost:5173,http://127.0.0.1:5173}")
    private List<String> allowedOrigins;

    private final JwtAuthenticationFilter jwtAuthenticationFilter;
    private final AuthRateLimitFilter authRateLimitFilter;
    private final RestAuthenticationEntryPoint restAuthenticationEntryPoint;
    private final RestAccessDeniedHandler restAccessDeniedHandler;

    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }

    /**
     * Xác thực chỉ qua JWT. Khai báo bean này để Spring Boot KHÔNG tự tạo tài khoản mặc định "user"
     * (InMemoryUserDetailsManager với mật khẩu in ra log) — tài khoản thừa không ai quản lý.
     */
    @Bean
    public UserDetailsService userDetailsService() {
        return username -> {
            throw new UsernameNotFoundException("Đăng nhập bằng JWT");
        };
    }

    @Bean
    public SecurityFilterChain securityFilterChain(HttpSecurity http) throws Exception {
        http
                .csrf(csrf -> csrf.disable())
                .cors(cors -> cors.configurationSource(corsConfigurationSource()))
                .sessionManagement(sm -> sm.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .authorizeHttpRequests(auth -> auth
                        .requestMatchers(HttpMethod.POST, "/api/auth/login", "/api/auth/register", "/api/auth/google").permitAll()
                        // Công khai riêng health check để dịch vụ ping (UptimeRobot…) giữ server Render luôn thức.
                        // Chỉ trả {"status":"UP"}, không lộ chi tiết (management.endpoint.health.show-details=never).
                        .requestMatchers(HttpMethod.GET, "/actuator/health").permitAll()
                        // Phân quyền theo vai trò ngay ở tầng URL (lớp phòng thủ thứ 2, bổ sung cho kiểm tra
                        // CurrentUserProvider trong controller): endpoint mới quên kiểm tra role vẫn bị chặn 403.
                        // Endpoint dùng chung 2 role (nộp bài, tải file, tài khoản, thông báo) đặt TRƯỚC các rule rộng.
                        .requestMatchers(HttpMethod.POST, "/api/assignments/*/submissions").authenticated()
                        .requestMatchers(HttpMethod.GET, "/api/submissions/*/download").authenticated()
                        .requestMatchers("/api/account/**", "/api/notifications/**").authenticated()
                        .requestMatchers("/api/student/**").hasRole("STUDENT")
                        .requestMatchers(
                                "/api/students/**", "/api/sessions/**", "/api/tuition/**", "/api/subjects/**",
                                "/api/scores/**", "/api/dashboard/**", "/api/teacher/**", "/api/ai/**",
                                "/api/progress-reports/**", "/api/assignments/**", "/api/submissions/**"
                        ).hasRole("TEACHER")
                        .anyRequest().authenticated()
                )
                .headers(headers -> headers
                        // API chỉ trả JSON/file: cấm mọi nội dung chủ động và cấm nhúng vào iframe trang khác
                        .contentSecurityPolicy(csp -> csp.policyDirectives("default-src 'none'; frame-ancestors 'none'"))
                        .referrerPolicy(ref -> ref.policy(ReferrerPolicyHeaderWriter.ReferrerPolicy.NO_REFERRER))
                )
                .exceptionHandling(ex -> ex
                        .authenticationEntryPoint(restAuthenticationEntryPoint)
                        .accessDeniedHandler(restAccessDeniedHandler)
                )
                .addFilterBefore(authRateLimitFilter, UsernamePasswordAuthenticationFilter.class)
                .addFilterBefore(jwtAuthenticationFilter, UsernamePasswordAuthenticationFilter.class);

        return http.build();
    }

    @Bean
    public CorsConfigurationSource corsConfigurationSource() {
        CorsConfiguration config = new CorsConfiguration();
        config.setAllowedOrigins(allowedOrigins);
        config.setAllowedMethods(List.of("GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"));
        config.setAllowedHeaders(List.of("Authorization", "Content-Type", "X-Requested-With"));
        // Xác thực bằng header Bearer, không dùng cookie -> không cho gửi kèm credential (cookie) cross-origin
        config.setAllowCredentials(false);

        UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/**", config);
        return source;
    }
}
