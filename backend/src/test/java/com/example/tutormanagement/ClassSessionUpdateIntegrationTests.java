package com.example.tutormanagement;

import com.example.tutormanagement.entity.*;
import com.example.tutormanagement.repository.*;
import com.example.tutormanagement.security.JwtService;
import com.example.tutormanagement.service.TuitionService;
import jakarta.persistence.EntityManagerFactory;
import org.hibernate.SessionFactory;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import tools.jackson.databind.ObjectMapper;

import java.net.URI;
import java.net.http.*;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.Map;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@ActiveProfiles("test")
class ClassSessionUpdateIntegrationTests {
    @Autowired UserRepository users;
    @Autowired TeacherRepository teachers;
    @Autowired StudentRepository students;
    @Autowired ClassSessionRepository sessions;
    @Autowired JwtService jwt;
    @Autowired TuitionService tuition;
    @Autowired EntityManagerFactory entityManagerFactory;
    @Autowired ObjectMapper json;
    @Value("${local.server.port}") int port;
    Student student;
    ClassSession session;
    String teacherToken;
    String studentToken;
    String foreignToken;

    @BeforeEach void setup() {
        var user = users.saveAndFlush(User.builder().email(UUID.randomUUID() + "@test.local")
                .password("unused").role(Role.TEACHER).build());
        var teacher = teachers.saveAndFlush(Teacher.builder().name("Teacher").user(user).build());
        student = students.saveAndFlush(Student.builder().name("Student").teacher(teacher).pricePerSession(200000).build());
        session = sessions.saveAndFlush(ClassSession.builder().student(student).sessionDate(LocalDate.of(2026, 11, 4))
                .startTime(LocalTime.of(18, 0)).duration(120).note("Old note").build());
        teacherToken = jwt.generateToken(user.getId(), Role.TEACHER, teacher.getId(), null);
        studentToken = jwt.generateToken(user.getId(), Role.STUDENT, null, student.getId());
        foreignToken = jwt.generateToken(user.getId(), Role.TEACHER, -1L, null);
    }

    HttpResponse<String> request(String token, String path, String body) throws Exception {
        var builder = HttpRequest.newBuilder(URI.create("http://localhost:" + port + "/api" + path));
        if (token != null) builder.header("Authorization", "Bearer " + token);
        if (body != null) builder.header("Content-Type", "application/json");
        return HttpClient.newHttpClient().send(builder.method(body == null ? "GET" : "PUT", body == null
                ? HttpRequest.BodyPublishers.noBody() : HttpRequest.BodyPublishers.ofString(body)).build(),
                HttpResponse.BodyHandlers.ofString());
    }

    String updateBody(String date, String time, int duration, String note) throws Exception {
        return json.writeValueAsString(Map.of("sessionDate", date, "startTime", time, "duration", duration, "note", note));
    }

    @Test void updatesExistingSessionAndRecalculatesMonthlyTuition() throws Exception {
        var updated = request(teacherToken, "/sessions/" + session.getId(),
                updateBody("2026-12-01", "19:15", 90, "Ôn tập phân số"));
        assertThat(updated.statusCode()).as(updated.body()).isEqualTo(200);
        assertThat(json.readTree(updated.body()).get("id").asLong()).isEqualTo(session.getId());
        var saved = sessions.findById(session.getId()).orElseThrow();
        assertThat(saved.getSessionDate()).isEqualTo(LocalDate.of(2026, 12, 1));
        assertThat(saved.getStartTime()).isEqualTo(LocalTime.of(19, 15));
        assertThat(saved.getDuration()).isEqualTo(90);
        assertThat(saved.getNote()).isEqualTo("Ôn tập phân số");
        assertThat(sessions.countByStudentId(student.getId())).isEqualTo(1);

        var history = request(studentToken, "/student/sessions", null);
        assertThat(history.statusCode()).as(history.body()).isEqualTo(200);
        assertThat(json.readTree(history.body()).get(0).get("note").asText()).isEqualTo(saved.getNote());
        var overview = request(teacherToken, "/sessions", null);
        assertThat(overview.statusCode()).isEqualTo(200);
        assertThat(json.readTree(overview.body()).get(0).get("startTime").asText()).startsWith("19:15");

        var oldMonth = request(teacherToken, "/students/" + student.getId() + "/tuition?year=2026&month=11", null);
        var newMonth = request(teacherToken, "/students/" + student.getId() + "/tuition?year=2026&month=12", null);
        assertThat(oldMonth.statusCode()).isEqualTo(200);
        assertThat(newMonth.statusCode()).isEqualTo(200);
        assertThat(json.readTree(oldMonth.body()).get("sessionCount").asLong()).isZero();
        assertThat(json.readTree(newMonth.body()).get("sessionCount").asLong()).isEqualTo(1);
        assertThat(json.readTree(newMonth.body()).get("totalAmount").asLong()).isEqualTo(200000);
    }

    @Test void rejectsUnauthorizedEditsAndMissingSessionsWithoutChangingData() throws Exception {
        var body = updateBody("2026-12-01", "19:00", 60, "Unauthorized");
        assertThat(request(null, "/sessions/" + session.getId(), body).statusCode()).isEqualTo(401);
        assertThat(request(studentToken, "/sessions/" + session.getId(), body).statusCode()).isEqualTo(403);
        assertThat(request(foreignToken, "/sessions/" + session.getId(), body).statusCode()).isEqualTo(404);
        assertThat(request(teacherToken, "/sessions/0", body).statusCode()).isEqualTo(404);
        assertThat(sessions.findById(session.getId()).orElseThrow().getNote()).isEqualTo("Old note");
    }

    @Test void summaryIncludesEmptyMonthsAndOnlyOwnedStudents() throws Exception {
        var second = students.saveAndFlush(Student.builder().name("Second").teacher(student.getTeacher()).build());
        String path = "/tuition/summary?year=2026&month=";
        var summary = request(teacherToken, path + "11", null);
        assertThat(summary.statusCode()).as(summary.body()).isEqualTo(200);
        var rows = json.readTree(summary.body());
        assertThat(rows.size()).isEqualTo(2);
        for (var row : rows) {
            long id = row.get("studentId").asLong();
            assertThat(id).isIn(student.getId(), second.getId());
            assertThat(row.get("sessionCount").asLong()).isEqualTo(id == student.getId() ? 1L : 0L);
            assertThat(row.get("totalAmount").asLong()).isEqualTo(id == student.getId() ? 200000L : 0L);
        }
        for (var row : json.readTree(request(teacherToken, path + "12", null).body())) {
            assertThat(row.get("sessionCount").asLong()).isZero();
        }
        var foreign = request(foreignToken, path + "11", null);
        assertThat(foreign.statusCode()).isEqualTo(200);
        assertThat(json.readTree(foreign.body()).size()).isZero();
    }

    @Test void tuitionSummaryUsesThreeStatementsForTwelveStudents() {
        var teacher = student.getTeacher();
        for (int i = 1; i < 12; i++) {
            students.saveAndFlush(Student.builder().name("Student " + i).teacher(teacher).build());
        }
        var stats = entityManagerFactory.unwrap(SessionFactory.class).getStatistics();
        boolean previouslyEnabled = stats.isStatisticsEnabled();
        stats.setStatisticsEnabled(true);
        try {
            long before = stats.getPrepareStatementCount();
            assertThat(tuition.getSummaryForTeacher(teacher.getId(), 2026, 11)).hasSize(12);
            assertThat(stats.getPrepareStatementCount() - before).isEqualTo(3);
        } finally {
            stats.setStatisticsEnabled(previouslyEnabled);
        }
    }

    @Test void validatesEditsAndAllowsClearingOptionalTimeAndNote() throws Exception {
        String path = "/sessions/" + session.getId();
        for (String body : new String[]{
                updateBody("2026-11-04", "18:00", 0, "Invalid duration"),
                updateBody("2026-11-04", "18:00", -1, "Invalid duration"),
                updateBody("2026-11-04", "18:00", 60, "x".repeat(1001)),
                "{\"duration\":60}",
                updateBody("2026-11-04", "25:00", 60, "Invalid time")}) {
            var response = request(teacherToken, path, body);
            assertThat(response.statusCode()).as(response.body()).isEqualTo(400);
        }
        assertThat(sessions.findById(session.getId()).orElseThrow().getNote()).isEqualTo("Old note");
        var cleared = request(teacherToken, path,
                "{\"sessionDate\":\"2026-11-04\",\"startTime\":null,\"duration\":60,\"note\":\"\"}");
        assertThat(cleared.statusCode()).as(cleared.body()).isEqualTo(200);
        var saved = sessions.findById(session.getId()).orElseThrow();
        assertThat(saved.getStartTime()).isNull();
        assertThat(saved.getNote()).isEmpty();
        assertThat(saved.getDuration()).isEqualTo(60);
    }
}
