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
import java.time.LocalTime;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;

// Ghi nhiều buổi một lần + gắn môn học cho buổi học
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@ActiveProfiles("test")
class ClassSessionBulkIntegrationTests {
    @Autowired UserRepository users;
    @Autowired TeacherRepository teachers;
    @Autowired StudentRepository students;
    @Autowired SubjectRepository subjects;
    @Autowired ClassSessionRepository sessions;
    @Autowired JwtService jwt;
    @Autowired ObjectMapper json;
    @Value("${local.server.port}") int port;
    Student student;
    Subject math;
    Subject foreignSubject;
    String teacherToken;

    @BeforeEach void setup() {
        var user = users.saveAndFlush(User.builder().email(UUID.randomUUID() + "@test.local")
                .password("unused").role(Role.TEACHER).build());
        var teacher = teachers.saveAndFlush(Teacher.builder().name("Teacher").user(user).build());
        var otherUser = users.saveAndFlush(User.builder().email(UUID.randomUUID() + "@test.local")
                .password("unused").role(Role.TEACHER).build());
        var otherTeacher = teachers.saveAndFlush(Teacher.builder().name("Other").user(otherUser).build());
        student = students.saveAndFlush(Student.builder().name("Student").teacher(teacher).pricePerSession(200000).build());
        math = subjects.saveAndFlush(Subject.builder().name("Toán").teacher(teacher).build());
        foreignSubject = subjects.saveAndFlush(Subject.builder().name("Lý").teacher(otherTeacher).build());
        // Buổi đã có sẵn 03/11 18:00 -> bulk cùng giờ phải bỏ qua ngày này
        sessions.saveAndFlush(ClassSession.builder().student(student).sessionDate(LocalDate.of(2026, 11, 3))
                .startTime(LocalTime.of(18, 0)).duration(90).build());
        teacherToken = jwt.generateToken(user.getId(), Role.TEACHER, teacher.getId(), null);
    }

    HttpResponse<String> post(String path, Object body) throws Exception {
        return HttpClient.newHttpClient().send(HttpRequest.newBuilder(URI.create("http://localhost:" + port + "/api" + path))
                .header("Authorization", "Bearer " + teacherToken).header("Content-Type", "application/json")
                .POST(HttpRequest.BodyPublishers.ofString(json.writeValueAsString(body))).build(),
                HttpResponse.BodyHandlers.ofString());
    }

    @Test void createsManySessionsWithSubjectAndSkipsDuplicates() throws Exception {
        var res = post("/students/" + student.getId() + "/sessions/bulk", Map.of(
                "sessionDates", List.of("2026-11-05", "2026-11-03", "2026-11-10", "2026-11-05"),
                "startTime", "18:00", "duration", 90, "subjectId", math.getId(), "note", "Lịch cố định"));
        assertThat(res.statusCode()).as(res.body()).isEqualTo(201);
        var body = json.readTree(res.body());
        assertThat(body.get("created").size()).isEqualTo(2);
        assertThat(body.get("created").get(0).get("subjectName").asText()).isEqualTo("Toán");
        assertThat(body.get("skippedDates").get(0).asText()).isEqualTo("2026-11-03");
        assertThat(sessions.countByStudentId(student.getId())).isEqualTo(3);
    }

    @Test void rejectsEmptyDatesAndForeignSubject() throws Exception {
        String path = "/students/" + student.getId() + "/sessions/bulk";
        assertThat(post(path, Map.of("sessionDates", List.of(), "duration", 60)).statusCode()).isEqualTo(400);
        assertThat(post(path, Map.of("sessionDates", List.of("2026-11-05"), "duration", 60,
                "subjectId", foreignSubject.getId())).statusCode()).isEqualTo(404);
        var single = post("/students/" + student.getId() + "/sessions", Map.of(
                "sessionDate", "2026-11-06", "duration", 60, "subjectId", foreignSubject.getId()));
        assertThat(single.statusCode()).isEqualTo(404);
        assertThat(sessions.countByStudentId(student.getId())).isEqualTo(1);
    }

    @Test void deletingSubjectKeepsSessions() throws Exception {
        var res = post("/students/" + student.getId() + "/sessions", Map.of(
                "sessionDate", "2026-11-06", "duration", 60, "subjectId", math.getId()));
        assertThat(res.statusCode()).as(res.body()).isEqualTo(201);
        long id = json.readTree(res.body()).get("id").asLong();
        var del = HttpClient.newHttpClient().send(HttpRequest.newBuilder(
                URI.create("http://localhost:" + port + "/api/subjects/" + math.getId()))
                .header("Authorization", "Bearer " + teacherToken).DELETE().build(), HttpResponse.BodyHandlers.ofString());
        assertThat(del.statusCode()).as(del.body()).isBetween(200, 204);
        assertThat(sessions.findById(id).orElseThrow().getSubject()).isNull();
    }
}
