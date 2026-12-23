package com.example.tutormanagement;

import com.example.tutormanagement.entity.Role;
import com.example.tutormanagement.entity.User;
import com.example.tutormanagement.repository.UserRepository;
import com.example.tutormanagement.service.GoogleIdentityService;
import com.example.tutormanagement.service.GoogleIdentityService.Identity;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import tools.jackson.databind.ObjectMapper;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.util.HashMap;
import java.util.Map;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
        properties = "app.security.rate-limit.register-per-ip=30")
@ActiveProfiles("test")
class RegistrationIntegrationTests {
    private static final String ORIGIN = "http://localhost:5173";
    private final HttpClient http = HttpClient.newHttpClient();

    @Autowired ObjectMapper json;
    @Autowired UserRepository users;
    @Value("${local.server.port}") int port;
    @MockitoBean GoogleIdentityService google;

    @Test void registrationCreatesAccountImmediatelyAndAllowsLoginByUsernameOrEmail() throws Exception {
        String email = newEmail();
        String username = newUsername();
        var created = post("/register", form(email, username.toUpperCase()));
        assertThat(created.statusCode()).as(created.body()).isEqualTo(201);
        assertThat(json.readTree(created.body()).path("accessToken").asText()).isNotBlank();
        assertThat(users.findByEmail(email).orElseThrow().getUsername()).isEqualTo(username);

        assertThat(post("/login", Map.of("email", username, "password", "password-123")).statusCode()).isEqualTo(200);
        assertThat(post("/login", Map.of("email", email, "password", "password-123")).statusCode()).isEqualTo(200);
        assertThat(post("/login", Map.of("email", username, "password", "wrong-pass")).statusCode()).isEqualTo(401);
    }

    @Test void registrationRejectsDuplicateUsernameOrEmailAndInvalidUsername() throws Exception {
        String email = newEmail();
        String username = newUsername();
        assertThat(post("/register", form(email, username)).statusCode()).isEqualTo(201);

        assertThat(post("/register", form(newEmail(), username)).statusCode()).isEqualTo(409);
        assertThat(post("/register", form(email, newUsername())).statusCode()).isEqualTo(409);
        assertThat(post("/register", form(newEmail(), "có dấu")).statusCode()).isEqualTo(400);
        assertThat(post("/register", form(newEmail(), "ab")).statusCode()).isEqualTo(400);
    }

    @Test void registrationRejectsUsernameTakenByStudentAccount() throws Exception {
        String studentUsername = newUsername();
        users.saveAndFlush(User.builder().email(studentUsername).password("fixture").role(Role.STUDENT).build());
        assertThat(post("/register", form(newEmail(), studentUsername)).statusCode()).isEqualTo(409);
    }

    @Test void googleCreatesAccountDirectlyAndFutureLoginsUseTheSubject() throws Exception {
        String email = newEmail();
        String subject = UUID.randomUUID().toString();
        when(google.verify("google-first", ORIGIN)).thenReturn(new Identity(subject, email, "Google Tutor"));
        var created = postGoogle("google-first");
        assertThat(created.statusCode()).as(created.body()).isEqualTo(200);
        User user = users.findByEmail(email).orElseThrow();
        assertThat(user.getGoogleSubject()).isEqualTo(subject);
        assertThat(json.readTree(created.body()).path("userId").asLong()).isEqualTo(user.getId());

        when(google.verify("google-next", ORIGIN)).thenReturn(new Identity(subject, newEmail(), "Google Tutor"));
        var login = postGoogle("google-next");
        assertThat(login.statusCode()).as(login.body()).isEqualTo(200);
        assertThat(json.readTree(login.body()).path("userId").asLong()).isEqualTo(user.getId());
    }

    @Test void googleDoesNotTakeOverExistingPasswordAccount() throws Exception {
        String email = newEmail();
        User existing = users.saveAndFlush(User.builder().email(email).password("fixture").role(Role.TEACHER).build());
        when(google.verify("same-email", ORIGIN)).thenReturn(new Identity("another-subject", email, "Google Tutor"));
        assertThat(postGoogle("same-email").statusCode()).isEqualTo(409);
        assertThat(users.findById(existing.getId()).orElseThrow().getGoogleSubject()).isNull();
    }

    @Test void googleRejectsRequestsWithoutPopupHeaders() throws Exception {
        assertThat(post("/google", Map.of("authorizationCode", "untrusted")).statusCode()).isEqualTo(400);
        verifyNoInteractions(google);
    }

    private static Map<String, Object> form(String email, String username) {
        Map<String, Object> body = new HashMap<>();
        body.put("email", email);
        body.put("username", username);
        body.put("password", "password-123");
        body.put("name", "Tutor");
        return body;
    }

    private static String newEmail() {
        return UUID.randomUUID() + "@example.com";
    }

    private static String newUsername() {
        return "gv" + UUID.randomUUID().toString().replace("-", "").substring(0, 12);
    }

    private HttpResponse<String> postGoogle(String code) throws Exception {
        return post("/google", Map.of("authorizationCode", code), "Origin", ORIGIN, "X-Requested-With", "XMLHttpRequest");
    }

    private HttpResponse<String> post(String path, Object body, String... headers) throws Exception {
        var request = HttpRequest.newBuilder(URI.create("http://localhost:" + port + "/api/auth" + path))
                .header("Content-Type", "application/json");
        if (headers.length > 0) request.headers(headers);
        return http.send(request.POST(HttpRequest.BodyPublishers.ofString(json.writeValueAsString(body))).build(),
                HttpResponse.BodyHandlers.ofString());
    }
}
