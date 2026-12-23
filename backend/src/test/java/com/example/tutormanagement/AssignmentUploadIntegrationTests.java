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
import java.nio.charset.StandardCharsets;
import java.time.LocalDateTime;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@ActiveProfiles("test")
class AssignmentUploadIntegrationTests {
    @Autowired UserRepository users;
    @Autowired TeacherRepository teachers;
    @Autowired StudentRepository students;
    @Autowired AssignmentRepository assignments;
    @Autowired SubmissionRepository submissions;
    @Autowired JwtService jwt;
    @Autowired ObjectMapper json;
    @Value("${local.server.port}") int port;
    Student student;
    String teacherToken;
    String studentToken;

    @BeforeEach void setup() {
        var teacherUser = users.saveAndFlush(User.builder().email(UUID.randomUUID() + "@test.local")
                .password("unused").role(Role.TEACHER).build());
        var teacher = teachers.saveAndFlush(Teacher.builder().name("Teacher").user(teacherUser).build());
        var studentUser = users.saveAndFlush(User.builder().email(UUID.randomUUID() + "@test.local")
                .password("unused").role(Role.STUDENT).build());
        student = students.saveAndFlush(Student.builder().name("Student").teacher(teacher).user(studentUser).build());
        teacherToken = jwt.generateToken(teacherUser.getId(), Role.TEACHER, teacher.getId(), null);
        studentToken = jwt.generateToken(studentUser.getId(), Role.STUDENT, null, student.getId());
    }

    String path() { return "/students/" + student.getId() + "/assignments"; }
    String metadata(String title) throws Exception {
        return "{\"title\":" + json.writeValueAsString(title) + ",\"deadline\":\""
                + LocalDateTime.now().plusDays(2) + "\",\"description\":\"Bài 1\"}";
    }
    HttpResponse<String> request(String token, String path, String method, String type, String body) throws Exception {
        var builder = HttpRequest.newBuilder(URI.create("http://localhost:" + port + "/api" + path))
                .header("Authorization", "Bearer " + token);
        if (type != null) builder.header("Content-Type", type);
        return HttpClient.newHttpClient().send(builder.method(method, body == null
                ? HttpRequest.BodyPublishers.noBody() : HttpRequest.BodyPublishers.ofString(body)).build(),
                HttpResponse.BodyHandlers.ofString());
    }
    HttpResponse<String> upload(String token, String path, String metadata, String name, String contents) throws Exception {
        String boundary = "TutorTest" + UUID.randomUUID();
        String part = metadata == null ? "" : "--" + boundary
                + "\r\nContent-Disposition: form-data; name=\"assignment\"\r\nContent-Type: application/json\r\n\r\n"
                + metadata + "\r\n";
        String body = part + "--" + boundary
                + "\r\nContent-Disposition: form-data; name=\"file\"; filename=\"" + name
                + "\"\r\nContent-Type: application/pdf\r\n\r\n" + contents + "\r\n--" + boundary + "--\r\n";
        return request(token, path, "POST", "multipart/form-data; boundary=" + boundary, body);
    }

    private void assertOverviewCounts(long submitted, long pending) throws Exception {
        var overview = request(teacherToken, "/assignments", "GET", null, null);
        assertThat(overview.statusCode()).as(overview.body()).isEqualTo(200);
        var assignment = json.readTree(overview.body()).get(0);
        assertThat(assignment.get("submissionCount").asLong()).isEqualTo(submitted);
        assertThat(assignment.get("pendingCount").asLong()).isEqualTo(pending);
    }

    @Test void createsAssignmentWithTeacherFileAndAcceptsStudentWork() throws Exception {
        String name = "assignment-" + "long-name-".repeat(15) + ".pdf";
        var response = upload(teacherToken, path(), metadata("Ôn tập"), name, "%PDF-1.7\nfixture");
        assertThat(response.statusCode()).as(response.body()).isEqualTo(201);
        long id = json.readTree(response.body()).get("id").asLong();
        var files = submissions.findAllByAssignmentIdOrderBySubmittedAtDesc(id);
        assertThat(files).hasSize(1);
        assertThat(files.get(0).getFileOriginalName()).isEqualTo(name);
        assertThat(files.get(0).getSubmittedByRole()).isEqualTo(Role.TEACHER);
        assertOverviewCounts(0, 0);

        var detail = request(studentToken, "/student/assignments/" + id, "GET", null, null);
        assertThat(detail.statusCode()).as(detail.body()).isEqualTo(200);
        assertThat(json.readTree(detail.body()).get("submissions").get(0).get("fileOriginalName").asText()).isEqualTo(name);
        var download = request(studentToken, "/submissions/" + files.get(0).getId() + "/download", "GET", null, null);
        assertThat(download.statusCode()).isEqualTo(200);
        assertThat(download.body().getBytes(StandardCharsets.UTF_8)).isEqualTo("%PDF-1.7\nfixture".getBytes(StandardCharsets.UTF_8));

        var before = request(studentToken, "/student/assignments", "GET", null, null);
        assertThat(json.readTree(before.body()).get(0).get("submitted").asBoolean()).isFalse();
        var submitted = upload(studentToken, "/assignments/" + id + "/submissions", null, "work.pdf", "%PDF-1.7\nstudent work");
        assertThat(submitted.statusCode()).as(submitted.body()).isEqualTo(201);
        assertThat(json.readTree(submitted.body()).get("submittedByRole").asText()).isEqualTo("STUDENT");
        assertOverviewCounts(1, 1);
        var after = request(studentToken, "/student/assignments", "GET", null, null);
        assertThat(json.readTree(after.body()).get(0).get("submitted").asBoolean()).isTrue();
    }

    @Test void preservesJsonCreationAndRollsBackAssignmentWhenAttachmentIsInvalid() throws Exception {
        var plain = request(teacherToken, path(), "POST", "application/json", metadata("No file"));
        assertThat(plain.statusCode()).as(plain.body()).isEqualTo(201);
        int count = assignments.findAllByStudentId(student.getId()).size();
        var invalid = upload(teacherToken, path(), metadata("Invalid file"), "fake.pdf", "not a PDF");
        assertThat(invalid.statusCode()).as(invalid.body()).isEqualTo(400);
        assertThat(assignments.findAllByStudentId(student.getId())).hasSize(count);
        var invalidTitle = upload(teacherToken, path(), metadata(""), "valid.pdf", "%PDF-1.7\nfixture");
        assertThat(invalidTitle.statusCode()).as(invalidTitle.body()).isEqualTo(400);
        assertThat(assignments.findAllByStudentId(student.getId())).hasSize(count);
    }

    @Test void multipartCreationChecksRoleAndStudentOwnership() throws Exception {
        var learner = upload(studentToken, path(), metadata("Forbidden"), "valid.pdf", "%PDF-1.7\nfixture");
        assertThat(learner.statusCode()).isEqualTo(403);
        var foreign = jwt.generateToken(student.getUser().getId(), Role.TEACHER, -1L, null);
        var otherTeacher = upload(foreign, path(), metadata("Foreign"), "valid.pdf", "%PDF-1.7\nfixture");
        assertThat(otherTeacher.statusCode()).isEqualTo(404);
        assertThat(assignments.findAllByStudentId(student.getId())).isEmpty();
    }
}
