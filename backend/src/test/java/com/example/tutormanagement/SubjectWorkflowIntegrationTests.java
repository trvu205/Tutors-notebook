package com.example.tutormanagement;

import com.example.tutormanagement.entity.*;
import com.example.tutormanagement.repository.*;
import com.example.tutormanagement.security.JwtService;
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
import java.time.LocalDateTime;
import java.util.*;
import static org.assertj.core.api.Assertions.assertThat;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@ActiveProfiles("test")
class SubjectWorkflowIntegrationTests {
    @Autowired UserRepository users;
    @Autowired TeacherRepository teachers;
    @Autowired StudentRepository students;
    @Autowired SubjectRepository subjects;
    @Autowired ClassSessionRepository sessions;
    @Autowired AssignmentRepository assignments;
    @Autowired ScoreRecordRepository scores;
    @Autowired JwtService jwt;
    @Autowired ObjectMapper json;
    @Value("${local.server.port}") int port;
    Teacher teacher;
    String token;
    Subject subject;

    @BeforeEach void setup() {
        var user = users.saveAndFlush(User.builder().email(UUID.randomUUID() + "@test.local").password("unused").role(Role.TEACHER).build());
        teacher = teachers.saveAndFlush(Teacher.builder().name("Teacher").user(user).build());
        token = jwt.generateToken(user.getId(), Role.TEACHER, teacher.getId(), null);
        subject = subjects.saveAndFlush(Subject.builder().name("Toán 9").teacher(teacher).build());
    }
    HttpResponse<String> call(String method, String path, Object body) throws Exception {
        var request = HttpRequest.newBuilder(URI.create("http://localhost:" + port + "/api" + path))
                .header("Authorization", "Bearer " + token);
        if (body != null) request.header("Content-Type", "application/json");
        return HttpClient.newHttpClient().send(request.method(method, body == null ? HttpRequest.BodyPublishers.noBody()
                : HttpRequest.BodyPublishers.ofString(json.writeValueAsString(body))).build(), HttpResponse.BodyHandlers.ofString());
    }
    long studentWithSubject() throws Exception {
        var response = call("POST", "/students", Map.of("name", "Test student", "subjectIds", List.of(subject.getId())));
        assertThat(response.statusCode()).as(response.body()).isEqualTo(201);
        assertThat(json.readTree(response.body()).get("subjects").get(0).get("id").asLong()).isEqualTo(subject.getId());
        return json.readTree(response.body()).get("id").asLong();
    }

    @Test void createsStudentAndSubjectsTogetherAndKeepsOldClientPayloadsWorking() throws Exception {
        long id = studentWithSubject();
        var read = call("GET", "/students/" + id, null);
        assertThat(json.readTree(read.body()).get("subjects").size()).isEqualTo(1);
        var plain = call("POST", "/students", Map.of("name", "No subjects"));
        assertThat(plain.statusCode()).as(plain.body()).isEqualTo(201);
        assertThat(json.readTree(plain.body()).get("subjects").size()).isZero();
    }

    @Test void invalidOrForeignSubjectCannotCreateAPartialStudent() throws Exception {
        var otherUser = users.saveAndFlush(User.builder().email(UUID.randomUUID() + "@test.local").password("unused").role(Role.TEACHER).build());
        var otherTeacher = teachers.saveAndFlush(Teacher.builder().name("Other").user(otherUser).build());
        var foreign = subjects.saveAndFlush(Subject.builder().name("Foreign").teacher(otherTeacher).build());
        for (long id : new long[]{foreign.getId(), Long.MAX_VALUE}) {
            var response = call("POST", "/students", Map.of("name", "Invalid", "subjectIds", List.of(subject.getId(), id)));
            assertThat(response.statusCode()).as(response.body()).isEqualTo(404);
        }
        var negative = call("POST", "/students", Map.of("name", "Invalid", "subjectIds", List.of(-1)));
        assertThat(negative.statusCode()).as(negative.body()).isEqualTo(400);
        var tooMany = call("POST", "/students", Map.of("name", "Invalid", "subjectIds", Collections.nCopies(101, subject.getId())));
        assertThat(tooMany.statusCode()).isEqualTo(400);
        assertThat(students.findAllByTeacherId(teacher.getId())).isEmpty();
    }

    @Test void renameAndDeleteKeepLearningRecordsAndClearOnlySubjectLinks() throws Exception {
        long studentId = studentWithSubject();
        assertThat(call("PUT", "/students/" + studentId + "/subjects", Map.of("subjectIds", List.of(subject.getId()),
                "subjectColors", Map.of(subject.getId().toString(), "#ffcc00"))).statusCode()).isEqualTo(200);
        var lesson = call("POST", "/students/" + studentId + "/sessions", Map.of("sessionDate", LocalDate.now().toString(), "duration", 60, "subjectId", subject.getId()));
        var assignment = call("POST", "/students/" + studentId + "/assignments", Map.of("title", "Homework", "deadline", LocalDateTime.now().plusDays(1).toString(), "subjectId", subject.getId()));
        var score = call("POST", "/scores", Map.of("studentId", studentId, "subjectId", subject.getId(), "title", "Test", "testDate", LocalDate.now().toString(), "source", "SESSION_TEST", "score", 8.25));
        assertThat(lesson.statusCode()).as(lesson.body()).isEqualTo(201);
        assertThat(assignment.statusCode()).as(assignment.body()).isEqualTo(201);
        assertThat(score.statusCode()).as(score.body()).isEqualTo(201);
        var renamed = call("PUT", "/subjects/" + subject.getId(), Map.of("name", "Toán lớp 9"));
        assertThat(renamed.statusCode()).isEqualTo(200);
        assertThat(json.readTree(call("GET", "/students/" + studentId, null).body()).get("subjects").get(0).get("name").asText()).isEqualTo("Toán lớp 9");
        assertThat(call("DELETE", "/subjects/" + subject.getId(), null).statusCode()).isEqualTo(204);
        assertThat(json.readTree(call("GET", "/students/" + studentId, null).body()).get("subjects").size()).isZero();
        assertThat(sessions.findById(json.readTree(lesson.body()).get("id").asLong()).orElseThrow().getSubject()).isNull();
        assertThat(assignments.findById(json.readTree(assignment.body()).get("id").asLong()).orElseThrow().getSubject()).isNull();
        var savedScore = scores.findById(json.readTree(score.body()).get("recordId").asLong()).orElseThrow();
        assertThat(savedScore.getSubject()).isNull();
        assertThat(savedScore.getScore()).isEqualByComparingTo("8.25");
    }

    @Test void colorsPersistPerStudentAndSubjectAndReachBothSessionApis() throws Exception {
        long first = studentWithSubject();
        long second = studentWithSubject();
        var science = subjects.saveAndFlush(Subject.builder().name("Khoa học").teacher(teacher).build());
        for (long id : new long[]{first, second}) {
            String color = id == first ? "#123456" : "#ffeedd";
            var saved = call("PUT", "/students/" + id + "/subjects", Map.of(
                    "subjectIds", List.of(subject.getId(), science.getId()),
                    "subjectColors", Map.of(subject.getId().toString(), color, science.getId().toString(), "#abcdef")));
            assertThat(saved.statusCode()).as(saved.body()).isEqualTo(200);
            // Client cũ / tự động gán môn không gửi màu phải giữ nguyên màu đã lưu.
            assertThat(call("PUT", "/students/" + id + "/subjects", Map.of("subjectIds", List.of(subject.getId(), science.getId()))).statusCode()).isEqualTo(200);
            var profile = json.readTree(call("GET", "/students/" + id, null).body());
            for (var item : profile.get("subjects")) {
                assertThat(item.get("color").asText()).isEqualTo(item.get("id").asLong() == subject.getId() ? color : "#abcdef");
            }
            for (var selected : List.of(subject, science)) {
                var created = call("POST", "/students/" + id + "/sessions", Map.of("sessionDate", LocalDate.now().toString(),
                        "duration", 120, "subjectId", selected.getId()));
                assertThat(created.statusCode()).as(created.body()).isEqualTo(201);
            }
            for (var item : json.readTree(call("GET", "/students/" + id + "/sessions", null).body())) {
                assertThat(item.get("subjectColor").asText()).isEqualTo(item.get("subjectId").asLong() == subject.getId() ? color : "#abcdef");
            }
        }
        for (var item : json.readTree(call("GET", "/sessions", null).body())) {
            String expected = item.get("subjectId").asLong() == science.getId() ? "#abcdef"
                    : item.get("studentId").asLong() == first ? "#123456" : "#ffeedd";
            assertThat(item.get("subjectColor").asText()).isEqualTo(expected);
        }
        assertThat(call("PUT", "/students/" + first + "/subjects", Map.of("subjectIds", List.of())).statusCode()).isEqualTo(200);
        assertThat(call("PUT", "/students/" + first + "/subjects", Map.of("subjectIds", List.of(subject.getId()))).statusCode()).isEqualTo(200);
        assertThat(json.readTree(call("GET", "/students/" + first, null).body()).get("subjects").get(0).get("color").isNull()).isTrue();
        // Xóa học sinh có màu không bị vướng bảng phụ.
        assertThat(call("DELETE", "/students/" + second, null).statusCode()).isEqualTo(204);
    }

    @Test void invalidColorsAndForeignStudentsCannotBeUpdated() throws Exception {
        long id = studentWithSubject();
        for (String invalid : List.of("red", "#fff", "#12345678", "url(test)")) {
            var result = call("PUT", "/students/" + id + "/subjects", Map.of("subjectIds", List.of(subject.getId()),
                    "subjectColors", Map.of(subject.getId().toString(), invalid)));
            assertThat(result.statusCode()).as(result.body()).isEqualTo(400);
        }
        assertThat(call("PUT", "/students/" + id + "/subjects", Map.of("subjectIds", List.of(subject.getId()),
                "subjectColors", Map.of("9999999", "#123456"))).statusCode()).isEqualTo(400);
        var otherUser = users.saveAndFlush(User.builder().email(UUID.randomUUID() + "@test.local").password("unused").role(Role.TEACHER).build());
        var otherTeacher = teachers.saveAndFlush(Teacher.builder().name("Other").user(otherUser).build());
        token = jwt.generateToken(otherUser.getId(), Role.TEACHER, otherTeacher.getId(), null);
        assertThat(call("PUT", "/students/" + id + "/subjects", Map.of("subjectIds", List.of(subject.getId()),
                "subjectColors", Map.of(subject.getId().toString(), "#123456"))).statusCode()).isEqualTo(404);
    }
}
