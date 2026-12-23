package com.example.tutormanagement;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import tools.jackson.databind.ObjectMapper;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.util.Map;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Kiểm thử các lớp bảo vệ đăng nhập/đổi mật khẩu:
 * - Khóa tạm tài khoản sau 5 lần sai (429 + Retry-After), không ảnh hưởng tài khoản khác.
 * - Đăng nhập đúng xóa bộ đếm sai.
 * - Tài khoản không tồn tại vẫn trả 401 (không lộ thông tin, không lỗi 500).
 * - Mật khẩu mới vượt 72 byte (giới hạn BCrypt) trả 400 thay vì 500.
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
        properties = {"app.security.rate-limit.register-per-ip=100", "app.security.rate-limit.login-per-ip=200"})
@ActiveProfiles("test")
class AuthSecurityIntegrationTests {
    private static final String PASSWORD = "password-123";
    private final HttpClient http = HttpClient.newHttpClient();

    @Autowired ObjectMapper json;
    @Value("${local.server.port}") int port;

    @Test void accountIsTemporarilyLockedAfterRepeatedFailuresWithoutAffectingOthers() throws Exception {
        String victim = registerTeacher();
        String other = registerTeacher();

        for (int i = 0; i < 5; i++) {
            String identifier = i % 2 == 0 ? victim : victim + "@example.com";
            assertThat(login(identifier, "wrong-pass").statusCode()).isEqualTo(401);
        }
        var locked = login(victim, PASSWORD);
        assertThat(locked.statusCode()).as(locked.body()).isEqualTo(429);
        assertThat(locked.headers().firstValue("Retry-After")).isPresent();
        // Khóa theo tên đăng nhập đã chuẩn hóa: đổi hoa/thường không lách được
        assertThat(login(victim.toUpperCase(), PASSWORD).statusCode()).isEqualTo(429);
        assertThat(login(victim + "@example.com", PASSWORD).statusCode()).isEqualTo(429);

        assertThat(login(other, PASSWORD).statusCode()).isEqualTo(200);
    }

    @Test void successfulLoginResetsFailureCounter() throws Exception {
        String username = registerTeacher();
        for (int i = 0; i < 4; i++) assertThat(login(username, "wrong-pass").statusCode()).isEqualTo(401);
        assertThat(login(username, PASSWORD).statusCode()).isEqualTo(200);
        for (int i = 0; i < 4; i++) assertThat(login(username, "wrong-pass").statusCode()).isEqualTo(401);
        assertThat(login(username, PASSWORD).statusCode()).isEqualTo(200);
    }

    @Test void unknownAccountGetsSameUnauthorizedResponse() throws Exception {
        var res = login("khong-ton-tai-" + UUID.randomUUID().toString().substring(0, 8), PASSWORD);
        assertThat(res.statusCode()).isEqualTo(401);
        assertThat(json.readTree(res.body()).path("message").asText()).isEqualTo("Sai tài khoản hoặc mật khẩu");
    }

    @Test void loginValidatesInputBeforePasswordComparison() throws Exception {
        String username = registerTeacher();
        assertThat(login(username, "ệ".repeat(25)).statusCode()).isEqualTo(400);
        assertThat(login("x".repeat(256), PASSWORD).statusCode()).isEqualTo(400);
        assertThat(login(username, PASSWORD).statusCode()).isEqualTo(200);
    }

    @Test void changePasswordRejectsPasswordsOverBcryptLimitWith400() throws Exception {
        String username = registerTeacher();
        String token = json.readTree(login(username, PASSWORD).body()).path("accessToken").asText();
        // 30 ký tự "ệ" = 90 byte UTF-8: qua được @Size(max=100) nhưng vượt 72 byte của BCrypt
        String tooLong = "ệ".repeat(30);
        var res = send("PUT", "/api/account/password",
                Map.of("currentPassword", PASSWORD, "newPassword", tooLong), token);
        assertThat(res.statusCode()).as(res.body()).isEqualTo(400);
        assertThat(login(username, PASSWORD).statusCode()).isEqualTo(200);
    }

    @Test void roleRulesAndSecurityHeadersApplyAtUrlLevel() throws Exception {
        String token = json.readTree(login(registerTeacher(), PASSWORD).body()).path("accessToken").asText();
        // Giáo viên gọi API dành cho học sinh -> 403 ngay tại SecurityFilterChain
        var forbidden = send("GET", "/api/student/dashboard", null, token);
        assertThat(forbidden.statusCode()).isEqualTo(403);
        var ok = send("GET", "/api/dashboard", null, token);
        assertThat(ok.statusCode()).as(ok.body()).isEqualTo(200);
        assertThat(ok.headers().firstValue("Content-Security-Policy")).hasValue("default-src 'none'; frame-ancestors 'none'");
        assertThat(ok.headers().firstValue("Referrer-Policy")).hasValue("no-referrer");
        assertThat(ok.headers().firstValue("X-Content-Type-Options")).hasValue("nosniff");
        // Chỉ POST đăng nhập/đăng ký là công khai
        assertThat(send("GET", "/api/auth/login", null, null).statusCode()).isEqualTo(401);
    }

    private String registerTeacher() throws Exception {
        String username = "u" + UUID.randomUUID().toString().replace("-", "").substring(0, 12);
        var res = send("POST", "/api/auth/register", Map.of(
                "email", username + "@example.com", "username", username,
                "password", PASSWORD, "name", "Tutor"), null);
        assertThat(res.statusCode()).as(res.body()).isEqualTo(201);
        return username;
    }

    private HttpResponse<String> login(String identifier, String password) throws Exception {
        return send("POST", "/api/auth/login", Map.of("email", identifier, "password", password), null);
    }

    private HttpResponse<String> send(String method, String path, Object body, String token) throws Exception {
        var request = HttpRequest.newBuilder(URI.create("http://localhost:" + port + path))
                .header("Content-Type", "application/json")
                .method(method, HttpRequest.BodyPublishers.ofString(json.writeValueAsString(body)));
        if (token != null) request.header("Authorization", "Bearer " + token);
        return http.send(request.build(), HttpResponse.BodyHandlers.ofString());
    }
}
