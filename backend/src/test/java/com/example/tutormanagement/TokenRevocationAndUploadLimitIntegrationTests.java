package com.example.tutormanagement;

import com.example.tutormanagement.entity.*;
import com.example.tutormanagement.repository.*;
import com.example.tutormanagement.security.JwtService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import tools.jackson.databind.ObjectMapper;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.TimeUnit;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * - Thu hồi JWT: đổi mật khẩu, giáo viên reset mật khẩu học sinh, xóa học sinh -> token cũ bị từ chối (401).
 * - Giới hạn upload: số lần nộp file mỗi bài tập và dung lượng mỗi tài khoản mỗi ngày.
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
        properties = {"app.file.max-submissions-per-assignment=2", "app.file.daily-quota-mb=1"})
@ActiveProfiles("test")
class TokenRevocationAndUploadLimitIntegrationTests {
    private static final String PASSWORD = "password-123";
    private final HttpClient http = HttpClient.newHttpClient();

    @Autowired UserRepository users;
    @Autowired TeacherRepository teachers;
    @Autowired StudentRepository students;
    @Autowired AssignmentRepository assignments;
    @Autowired PasswordEncoder passwordEncoder;
    @Autowired JwtService jwt;
    @Autowired ObjectMapper json;
    @Value("${local.server.port}") int port;

    User teacherUser;
    User studentUser;
    Student student;
    String teacherToken;
    String studentToken;

    @BeforeEach void setup() {
        teacherUser = users.saveAndFlush(User.builder().email(UUID.randomUUID() + "@test.local")
                .password(passwordEncoder.encode(PASSWORD)).role(Role.TEACHER).build());
        var teacher = teachers.saveAndFlush(Teacher.builder().name("Teacher").user(teacherUser).build());
        studentUser = users.saveAndFlush(User.builder().email("hs" + UUID.randomUUID().toString().substring(0, 8))
                .password(passwordEncoder.encode(PASSWORD)).role(Role.STUDENT).build());
        student = students.saveAndFlush(Student.builder().name("Student").teacher(teacher).user(studentUser)
                .pricePerSession(100000).build());
        teacherToken = jwt.generateToken(teacherUser.getId(), Role.TEACHER, teacher.getId(), null);
        studentToken = jwt.generateToken(studentUser.getId(), Role.STUDENT, null, student.getId());
    }

    @Test void changingPasswordRevokesOldTokensAndReturnsAWorkingNewToken() throws Exception {
        // Token của "thiết bị khác" cùng tài khoản
        String otherDevice = jwt.generateToken(teacherUser.getId(), Role.TEACHER, student.getTeacher().getId(), null);
        assertThat(send(otherDevice, "GET", "/api/account", null).statusCode()).isEqualTo(200);

        var changed = send(teacherToken, "PUT", "/api/account/password",
                Map.of("currentPassword", PASSWORD, "newPassword", "new-password-456"));
        assertThat(changed.statusCode()).as(changed.body()).isEqualTo(200);
        String newToken = json.readTree(changed.body()).path("accessToken").asText();
        assertThat(newToken).isNotBlank();

        assertThat(send(teacherToken, "GET", "/api/account", null).statusCode()).isEqualTo(401);
        assertThat(send(otherDevice, "GET", "/api/account", null).statusCode()).isEqualTo(401);
        assertThat(send(newToken, "GET", "/api/account", null).statusCode()).isEqualTo(200);
        assertThat(send(newToken, "GET", "/api/students", null).statusCode()).isEqualTo(200); // vẫn đúng quyền giáo viên
    }

    @Test void newPasswordShorterThanEightCharactersIsRejected() throws Exception {
        var res = send(teacherToken, "PUT", "/api/account/password",
                Map.of("currentPassword", PASSWORD, "newPassword", "1234567"));
        assertThat(res.statusCode()).isEqualTo(400);
        assertThat(send(teacherToken, "GET", "/api/account", null).statusCode()).isEqualTo(200);
    }

    @Test void teacherResettingStudentPasswordLogsTheStudentOutEverywhere() throws Exception {
        assertThat(send(studentToken, "GET", "/api/student/profile", null).statusCode()).isEqualTo(200);
        var reset = send(teacherToken, "POST", "/api/students/" + student.getId() + "/account/reset-password", null);
        assertThat(reset.statusCode()).as(reset.body()).isEqualTo(200);
        assertThat(send(studentToken, "GET", "/api/student/profile", null).statusCode()).isEqualTo(401);
    }

    @Test void deletedStudentTokenIsRejected() throws Exception {
        assertThat(send(studentToken, "GET", "/api/student/profile", null).statusCode()).isEqualTo(200);
        assertThat(send(teacherToken, "DELETE", "/api/students/" + student.getId(), null).statusCode()).isEqualTo(204);
        assertThat(send(studentToken, "GET", "/api/student/profile", null).statusCode()).isEqualTo(401);
    }

    @Test void submissionsPerAssignmentAreCapped() throws Exception {
        Long assignmentId = newAssignment();
        assertThat(submit(assignmentId, "%PDF-1.7\nsmall").statusCode()).isEqualTo(201);
        assertThat(submit(assignmentId, "%PDF-1.7\nsmall").statusCode()).isEqualTo(201);
        var third = submit(assignmentId, "%PDF-1.7\nsmall");
        assertThat(third.statusCode()).as(third.body()).isEqualTo(400);
        // Bài tập khác không bị ảnh hưởng
        assertThat(submit(newAssignment(), "%PDF-1.7\nsmall").statusCode()).isEqualTo(201);
    }

    @Test void dailyUploadQuotaPerAccountIsEnforced() throws Exception {
        String big = "%PDF-1.7\n" + "a".repeat(600 * 1024); // ~0,6 MB, hạn mức test = 1 MB/ngày
        assertThat(submit(newAssignment(), big).statusCode()).isEqualTo(201);
        var over = submit(newAssignment(), big);
        assertThat(over.statusCode()).as(over.body()).isEqualTo(429);
        assertThat(over.headers().firstValue("Retry-After")).isPresent();
    }

    private Long newAssignment() {
        return assignments.saveAndFlush(Assignment.builder().title("Bài " + UUID.randomUUID()).description("Mô tả")
                .deadline(LocalDateTime.now().plusDays(3)).student(student).build()).getId();
    }

    @Test void concurrentUploadsShareTheLastSubmissionSlot() throws Exception {
        Long id = newAssignment();
        assertThat(submit(id, "%PDF-1.7\nfirst").statusCode()).isEqualTo(201);
        var first = submitAsync(id, "%PDF-1.7\nsecond");
        var second = submitAsync(id, "%PDF-1.7\nthird");
        assertThat(List.of(first.get(20, TimeUnit.SECONDS).statusCode(),
                second.get(20, TimeUnit.SECONDS).statusCode())).containsExactlyInAnyOrder(201, 400);
    }

    @Test void concurrentUploadsOnDifferentAssignmentsShareTheDailyQuota() throws Exception {
        Long firstId = newAssignment();
        Long secondId = newAssignment();
        String content = "%PDF-1.7\n" + "a".repeat(600 * 1024);
        var first = submitAsync(firstId, content);
        var second = submitAsync(secondId, content);
        assertThat(List.of(first.get(20, TimeUnit.SECONDS).statusCode(),
                second.get(20, TimeUnit.SECONDS).statusCode())).containsExactlyInAnyOrder(201, 429);
    }

    private HttpResponse<String> submit(Long assignmentId, String contents) throws Exception {
        return submitAsync(assignmentId, contents).get(20, TimeUnit.SECONDS);
    }

    private CompletableFuture<HttpResponse<String>> submitAsync(Long assignmentId, String contents) {
        String boundary = "TutorTest" + UUID.randomUUID();
        String body = "--" + boundary
                + "\r\nContent-Disposition: form-data; name=\"file\"; filename=\"bai-lam.pdf\"\r\nContent-Type: application/pdf\r\n\r\n"
                + contents + "\r\n--" + boundary + "--\r\n";
        var request = HttpRequest.newBuilder(URI.create("http://localhost:" + port + "/api/assignments/" + assignmentId + "/submissions"))
                .header("Authorization", "Bearer " + studentToken)
                .header("Content-Type", "multipart/form-data; boundary=" + boundary)
                .POST(HttpRequest.BodyPublishers.ofString(body)).build();
        return http.sendAsync(request, HttpResponse.BodyHandlers.ofString());
    }

    private HttpResponse<String> send(String token, String method, String path, Object body) throws Exception {
        return sendAsync(token, method, path, body).get(20, TimeUnit.SECONDS);
    }

    @Test void concurrentChangesWithTheSameOldPasswordOnlySucceedOnce() throws Exception {
        var a = sendAsync(teacherToken, "PUT", "/api/account/password",
                Map.of("currentPassword", PASSWORD, "newPassword", "new-password-A"));
        var b = sendAsync(teacherToken, "PUT", "/api/account/password",
                Map.of("currentPassword", PASSWORD, "newPassword", "new-password-B"));
        var responses = List.of(a.get(20, TimeUnit.SECONDS), b.get(20, TimeUnit.SECONDS));
        assertThat(responses.stream().map(HttpResponse::statusCode).toList())
                .containsOnlyOnce(200).allMatch(status -> status == 200 || status == 400 || status == 401);
        var success = responses.stream().filter(r -> r.statusCode() == 200).findFirst().orElseThrow();
        String replacement = json.readTree(success.body()).path("accessToken").asText();
        assertThat(send(replacement, "GET", "/api/account", null).statusCode()).isEqualTo(200);
        assertThat(send(teacherToken, "GET", "/api/account", null).statusCode()).isEqualTo(401);
    }

    private CompletableFuture<HttpResponse<String>> sendAsync(String token, String method, String path, Object body) throws Exception {
        var request = HttpRequest.newBuilder(URI.create("http://localhost:" + port + path))
                .header("Authorization", "Bearer " + token)
                .header("Content-Type", "application/json")
                .method(method, body == null ? HttpRequest.BodyPublishers.noBody()
                        : HttpRequest.BodyPublishers.ofString(json.writeValueAsString(body)));
        return http.sendAsync(request.build(), HttpResponse.BodyHandlers.ofString());
    }
}
