package com.example.tutormanagement;

import com.example.tutormanagement.entity.*;
import com.example.tutormanagement.repository.*;
import com.example.tutormanagement.security.JwtService;
import com.example.tutormanagement.service.ai.AiClient;
import com.example.tutormanagement.service.ai.AiPart;
import com.example.tutormanagement.service.ai.AiTurn;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.context.annotation.Primary;
import org.springframework.test.context.ActiveProfiles;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

import java.math.BigDecimal;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.*;
import java.util.concurrent.ConcurrentLinkedDeque;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Kiểm thử 3 chức năng AI với AI GIẢ (không gọi mạng): phân quyền, không lộ đáp án cho học sinh,
 * bản nháp chấm không ghi đè điểm chính thức, xử lý AI trả sai định dạng, số liệu tiến bộ và version báo cáo.
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@ActiveProfiles("test")
@Import(AiFeaturesIntegrationTests.FakeAiConfig.class)
class AiFeaturesIntegrationTests {

    static final String SECRET_NAME = "Nguyễn Bí Mật";

    /** AI giả: trả lần lượt các phản hồi được xếp hàng và ghi lại nội dung đã gửi để kiểm tra dữ liệu ra ngoài. */
    static class FakeAiClient implements AiClient {
        final Deque<String> responses = new ConcurrentLinkedDeque<>();
        final List<String> sentTexts = Collections.synchronizedList(new ArrayList<>());
        @Override public boolean isConfigured() { return true; }
        @Override public String modelName() { return "fake-model"; }
        @Override public String generateJson(String systemInstruction, List<AiPart> parts) {
            parts.stream().filter(p -> !p.isFile()).forEach(p -> sentTexts.add(p.text()));
            String next = responses.poll();
            if (next == null) throw new IllegalStateException("Không có phản hồi AI giả được xếp hàng");
            return next;
        }
        @Override public String generateText(String systemInstruction, List<AiTurn> turns) {
            sentTexts.add(systemInstruction);
            turns.forEach(t -> sentTexts.add(t.role() + ": " + t.text()));
            String next = responses.poll();
            if (next == null) throw new IllegalStateException("Không có phản hồi AI giả được xếp hàng");
            return next;
        }
    }

    @TestConfiguration
    static class FakeAiConfig {
        @Bean @Primary FakeAiClient fakeAiClient() { return new FakeAiClient(); }
    }

    @Autowired FakeAiClient ai;
    @Autowired UserRepository users;
    @Autowired TeacherRepository teachers;
    @Autowired StudentRepository students;
    @Autowired SubjectRepository subjects;
    @Autowired AssignmentRepository assignments;
    @Autowired SubmissionRepository submissions;
    @Autowired ClassSessionRepository sessions;
    @Autowired JwtService jwt;
    @Autowired ObjectMapper json;
    @Value("${local.server.port}") int port;

    Teacher teacher;
    String teacherToken;
    String studentToken;
    Student student;
    Subject subject;

    @BeforeEach void setup() {
        ai.responses.clear();
        ai.sentTexts.clear();
        var teacherUser = users.saveAndFlush(User.builder().email(UUID.randomUUID() + "@t.local").password("x").role(Role.TEACHER).build());
        teacher = teachers.saveAndFlush(Teacher.builder().name("Teacher").user(teacherUser).build());
        teacherToken = jwt.generateToken(teacherUser.getId(), Role.TEACHER, teacher.getId(), null);
        subject = subjects.saveAndFlush(Subject.builder().name("Toán 9").teacher(teacher).build());
        var studentUser = users.saveAndFlush(User.builder().email(UUID.randomUUID() + "@s.local").password("x").role(Role.STUDENT).build());
        student = students.saveAndFlush(Student.builder().name(SECRET_NAME).phone("0900000000").teacher(teacher).user(studentUser)
                .subjects(new HashSet<>(Set.of(subject))).build());
        studentToken = jwt.generateToken(studentUser.getId(), Role.STUDENT, null, student.getId());
    }

    HttpResponse<String> call(String token, String method, String path, Object body) throws Exception {
        var request = HttpRequest.newBuilder(URI.create("http://localhost:" + port + "/api" + path))
                .header("Authorization", "Bearer " + token);
        if (body != null) request.header("Content-Type", "application/json");
        return HttpClient.newHttpClient().send(request.method(method, body == null ? HttpRequest.BodyPublishers.noBody()
                : HttpRequest.BodyPublishers.ofString(json.writeValueAsString(body))).build(), HttpResponse.BodyHandlers.ofString());
    }

    JsonNode read(HttpResponse<String> response) { return json.readTree(response.body()); }

    Map<String, Object> question(String content, String points, String answer) {
        return Map.of("content", content, "points", new BigDecimal(points), "skill", "Phương trình", "answer", answer, "explanation", "Giải thích " + content);
    }

    long createAssignmentWithQuestions() throws Exception {
        var body = new HashMap<String, Object>();
        body.put("title", "Phương trình bậc hai");
        body.put("description", "Làm hết các câu");
        body.put("deadline", LocalDateTime.now().plusDays(3).withNano(0).toString());
        body.put("subjectId", subject.getId());
        body.put("questions", List.of(question("Giải x^2-4=0", "4", "x=±2"), question("Giải x^2-1=0", "6", "x=±1")));
        var created = call(teacherToken, "POST", "/students/" + student.getId() + "/assignments", body);
        assertThat(created.statusCode()).as(created.body()).isEqualTo(201);
        return read(created).get("id").asLong();
    }

    Submission studentSubmission(Assignment assignment, String note) {
        return submissions.saveAndFlush(Submission.builder().assignment(assignment).content(note)
                .fileUrl("missing.doc").fileOriginalName("bai-lam.doc").submittedByRole(Role.STUDENT).build());
    }

    @Test void structuredQuestionsAreValidatedAndAnswersNeverReachStudents() throws Exception {
        long id = createAssignmentWithQuestions();

        JsonNode teacherView = read(call(teacherToken, "GET", "/assignments/" + id, null));
        assertThat(teacherView.get("questions")).hasSize(2);
        assertThat(teacherView.get("questions").get(0).get("answer").asString()).isEqualTo("x=±2");

        var studentResponse = call(studentToken, "GET", "/student/assignments/" + id, null);
        assertThat(studentResponse.statusCode()).isEqualTo(200);
        JsonNode studentView = read(studentResponse);
        assertThat(studentView.get("questions")).hasSize(2);
        assertThat(studentResponse.body()).doesNotContain("x=±2").doesNotContain("Giải thích");

        // Sửa không gửi "questions" (client cũ/sửa nhanh) -> giữ nguyên đề
        var update = Map.of("title", "Đổi tên", "deadline", teacherView.get("deadline").asString());
        assertThat(call(teacherToken, "PUT", "/assignments/" + id, update).statusCode()).isEqualTo(200);
        assertThat(read(call(teacherToken, "GET", "/assignments/" + id, null)).get("questions")).hasSize(2);

        // Tổng điểm khác 10 bị từ chối
        var bad = new HashMap<String, Object>(update);
        bad.put("questions", List.of(question("Câu lẻ", "3", "a")));
        var rejected = call(teacherToken, "PUT", "/assignments/" + id, bad);
        assertThat(rejected.statusCode()).isEqualTo(400);
        assertThat(rejected.body()).contains("Tổng điểm");
    }

    @Test void aiGradingOnlyWritesADraftAndFlagsStaleAfterAssignmentChanges() throws Exception {
        long id = createAssignmentWithQuestions();
        Assignment assignment = assignments.findById(id).orElseThrow();
        Submission submission = studentSubmission(assignment, "Câu 1: x=2 và x=-2. Câu 2: x=1");

        ai.responses.add("""
                ```json
                {"totalScore": 7.4, "items": [{"label":"Câu 1","score":4,"maxScore":4,"correct":"Đúng","mistakes":"","deduction":""},
                  {"label":"Câu 2","score":3.5,"maxScore":6,"correct":"Đúng x=1","mistakes":"Thiếu x=-1","deduction":"Thiếu nghiệm"}],
                 "strengths":["Trình bày rõ"], "mistakes":["Thiếu nghiệm âm"], "suggestions":["Kiểm tra lại dấu ±"],
                 "feedback":"Em làm tốt câu 1, câu 2 thiếu nghiệm.", "unreadable":"", "confidence":"HIGH"}
                ```""");
        var drafted = call(teacherToken, "POST", "/submissions/" + submission.getId() + "/ai-grading", Map.of("criteria", "Thiếu nghiệm trừ 2,5 điểm"));
        assertThat(drafted.statusCode()).as(drafted.body()).isEqualTo(200);
        JsonNode draft = read(drafted);
        assertThat(draft.get("suggestedScore").decimalValue()).isEqualByComparingTo("7.5"); // làm tròn bước 0,25
        assertThat(draft.get("items")).hasSize(2);
        assertThat(draft.get("stale").asBoolean()).isFalse();

        // Điểm chính thức KHÔNG đổi, học sinh không thấy bản nháp
        Submission reloaded = submissions.findById(submission.getId()).orElseThrow();
        assertThat(reloaded.getScore()).isNull();
        assertThat(reloaded.getFeedback()).isNull();
        assertThat(call(studentToken, "GET", "/student/assignments/" + id, null).body()).doesNotContain("Thiếu nghiệm");
        assertThat(call(studentToken, "GET", "/submissions/" + submission.getId() + "/ai-grading", null).statusCode()).isEqualTo(403);

        // Đề + đáp án + bài làm được gửi cho AI; tên/SĐT học sinh thì không
        String sent = String.join("\n", ai.sentTexts);
        assertThat(sent).contains("x=±2").contains("Câu 1: x=2").contains("Thiếu nghiệm trừ 2,5 điểm");
        assertThat(sent).doesNotContain(SECRET_NAME).doesNotContain("0900000000");

        // Sửa đề -> bản nháp bị đánh dấu cũ
        var update = Map.of("title", "Phương trình bậc hai (sửa)", "deadline", assignment.getDeadline().withNano(0).toString());
        assertThat(call(teacherToken, "PUT", "/assignments/" + id, update).statusCode()).isEqualTo(200);
        assertThat(read(call(teacherToken, "GET", "/submissions/" + submission.getId() + "/ai-grading", null)).get("stale").asBoolean()).isTrue();
    }

    @Test void invalidAiOutputKeepsPreviousDraftAndTeacherFilesAreNotGraded() throws Exception {
        long id = createAssignmentWithQuestions();
        Assignment assignment = assignments.findById(id).orElseThrow();
        Submission submission = studentSubmission(assignment, "Bài làm");

        ai.responses.add("{\"totalScore\": 11, \"feedback\": \"quá điểm\"}");
        var invalid = call(teacherToken, "POST", "/submissions/" + submission.getId() + "/ai-grading", null);
        assertThat(invalid.statusCode()).isEqualTo(502);
        assertThat(call(teacherToken, "GET", "/submissions/" + submission.getId() + "/ai-grading", null).statusCode()).isEqualTo(204);

        Submission teacherFile = submissions.saveAndFlush(Submission.builder().assignment(assignment).content("Đáp án")
                .fileUrl("missing.doc").fileOriginalName("dap-an.doc").submittedByRole(Role.TEACHER).build());
        assertThat(call(teacherToken, "POST", "/submissions/" + teacherFile.getId() + "/ai-grading", null).statusCode()).isEqualTo(400);

        // Giáo viên khác không chấm được bài của học sinh không thuộc mình
        var otherUser = users.saveAndFlush(User.builder().email(UUID.randomUUID() + "@o.local").password("x").role(Role.TEACHER).build());
        var other = teachers.saveAndFlush(Teacher.builder().name("Other").user(otherUser).build());
        String otherToken = jwt.generateToken(otherUser.getId(), Role.TEACHER, other.getId(), null);
        assertThat(call(otherToken, "POST", "/submissions/" + submission.getId() + "/ai-grading", null).statusCode()).isEqualTo(404);
        assertThat(ai.responses).isEmpty();
    }

    @Test void assignmentDraftHasExactCountAndPointsSumToTen() throws Exception {
        ai.responses.add("""
                {"title":"Luyện phương trình","instructions":"Trình bày đầy đủ",
                 "questions":[{"content":"Câu A","points":2,"skill":"Đặt ẩn","answer":"1","explanation":"..."},
                              {"content":"Câu B","points":3,"skill":"Biến đổi","answer":"2","explanation":"..."},
                              {"content":"Câu C","points":4,"skill":"Kết luận","answer":"3","explanation":"..."},
                              {"content":"Câu thừa","points":1,"answer":"4"}]}""");
        var body = Map.of("subjectId", subject.getId(), "topic", "Phương trình", "level", "Lớp 9", "difficulty", "MEDIUM",
                "questionCount", 3, "useHistory", true);
        var response = call(teacherToken, "POST", "/students/" + student.getId() + "/assignments/ai-draft", body);
        assertThat(response.statusCode()).as(response.body()).isEqualTo(200);
        JsonNode draft = read(response);
        assertThat(draft.get("questions")).hasSize(3);
        BigDecimal sum = BigDecimal.ZERO;
        for (JsonNode q : draft.get("questions")) sum = sum.add(q.get("points").decimalValue());
        assertThat(sum).isEqualByComparingTo("10");
        assertThat(response.body()).contains("chưa đủ cơ sở cá nhân hóa");
        assertThat(assignments.findAllByStudentId(student.getId())).isEmpty(); // bản nháp không tự giao bài

        ai.responses.add("{\"title\":\"Thiếu\",\"questions\":[{\"content\":\"Một câu\",\"points\":10}]}");
        assertThat(call(teacherToken, "POST", "/students/" + student.getId() + "/assignments/ai-draft", body).statusCode()).isEqualTo(502);
    }

    @Test void progressStatsCountEachAssignmentOnceAndReportsAreVersioned() throws Exception {
        LocalDate today = LocalDate.now();
        LocalDate from = today.minusDays(13);
        sessions.saveAndFlush(ClassSession.builder().student(student).subject(subject).sessionDate(today.minusDays(2))
                .startTime(LocalTime.of(18, 0)).duration(90).build());
        sessions.saveAndFlush(ClassSession.builder().student(student).subject(subject).sessionDate(today.minusDays(20))
                .startTime(LocalTime.of(18, 0)).duration(90).build()); // kỳ trước

        Assignment gradedTwice = assignments.saveAndFlush(Assignment.builder().student(student).subject(subject)
                .title("Bài đã chấm").deadline(today.minusDays(1).atTime(20, 0)).build());
        Submission first = studentSubmission(gradedTwice, "lần 1");
        first.setScore(new BigDecimal("6"));
        submissions.saveAndFlush(first);
        Submission second = studentSubmission(gradedTwice, "lần 2");
        second.setScore(new BigDecimal("8"));
        second.setFeedback("Tiến bộ rõ, còn sai dấu");
        submissions.saveAndFlush(second);
        assignments.saveAndFlush(Assignment.builder().student(student).subject(subject)
                .title("Bài quá hạn").deadline(today.minusDays(3).atTime(20, 0)).build());
        assignments.saveAndFlush(Assignment.builder().student(student).subject(subject)
                .title("Bài chưa đến hạn").deadline(today.atTime(23, 59)).build());

        var statsResponse = call(teacherToken, "GET", "/students/" + student.getId() + "/progress?from=" + from + "&to=" + today, null);
        assertThat(statsResponse.statusCode()).as(statsResponse.body()).isEqualTo(200);
        JsonNode stats = read(statsResponse);
        assertThat(stats.get("sessions").get("count").asInt()).isEqualTo(1);
        assertThat(stats.get("sessions").get("previousCount").asInt()).isEqualTo(1);
        JsonNode a = stats.get("assignments");
        assertThat(a.get("due").asInt()).isEqualTo(3);
        assertThat(a.get("submitted").asInt()).isEqualTo(1); // nộp 2 lần vẫn tính 1 bài
        assertThat(a.get("graded").asInt()).isEqualTo(1);
        assertThat(a.get("missingOverdue").asInt()).isEqualTo(1);
        assertThat(a.get("notYetDue").asInt()).isEqualTo(1);
        assertThat(stats.get("subjects").get(0).get("tutorAverage").decimalValue()).isEqualByComparingTo("8"); // chỉ lần chấm mới nhất
        assertThat(stats.get("evidence")).hasSize(1);
        assertThat(stats.get("evidence").get(0).get("ref").asString()).isEqualTo("E1");

        ai.responses.add("""
                {"summary":"Em tiến bộ.","highlights":[{"text":"Điểm tăng lên 8","evidence":["E1"]},{"text":"Bịa","evidence":["E9"]}],
                 "difficulties":[{"text":"Còn sai dấu","evidence":["e1"]}],"recommendations":["Luyện dấu"],
                 "practiceSkills":[{"skill":"Quy tắc dấu","reason":"Sai dấu","evidence":["E1"]}],
                 "dataGaps":[],"parentReport":"Kính gửi phụ huynh, em đạt 8 điểm."}""");
        var created = call(teacherToken, "POST", "/students/" + student.getId() + "/progress/reports",
                Map.of("from", from.toString(), "to", today.toString()));
        assertThat(created.statusCode()).as(created.body()).isEqualTo(201);
        JsonNode report = read(created);
        assertThat(report.get("analysis").get("highlights")).hasSize(1); // nhận định không có bằng chứng bị loại
        assertThat(report.get("analysis").get("difficulties").get(0).get("evidence").get(0).asString()).isEqualTo("E1");
        assertThat(report.get("analysis").get("practiceSkills").get(0).get("skill").asString()).isEqualTo("Quy tắc dấu");
        assertThat(String.join("\n", ai.sentTexts)).doesNotContain(SECRET_NAME);

        long reportId = report.get("id").asLong();
        long version = report.get("version").asLong();
        var stale = call(teacherToken, "PUT", "/progress-reports/" + reportId, Map.of("parentReport", "Sửa", "version", version + 5));
        assertThat(stale.statusCode()).isEqualTo(409);
        var saved = call(teacherToken, "PUT", "/progress-reports/" + reportId, Map.of("parentReport", "Bản đã sửa", "version", version));
        assertThat(saved.statusCode()).isEqualTo(200);
        assertThat(read(call(teacherToken, "GET", "/students/" + student.getId() + "/progress/reports", null)).get(0)
                .get("parentReport").asString()).isEqualTo("Bản đã sửa");
        assertThat(call(studentToken, "GET", "/students/" + student.getId() + "/progress/reports", null).statusCode()).isEqualTo(403);
    }

    @Test void chatAnswersWithTeachersOwnDataOnlyAndIsTeacherOnly() throws Exception {
        sessions.saveAndFlush(ClassSession.builder().student(student).subject(subject).sessionDate(LocalDate.now().plusDays(1))
                .startTime(LocalTime.of(18, 0)).duration(90).build());
        // Học sinh của giáo viên khác không được lọt vào ngữ cảnh
        var otherUser = users.saveAndFlush(User.builder().email(UUID.randomUUID() + "@t.local").password("x").role(Role.TEACHER).build());
        var otherTeacher = teachers.saveAndFlush(Teacher.builder().name("Other").user(otherUser).build());
        var outsider = students.saveAndFlush(Student.builder().name("Người Ngoài Lớp").teacher(otherTeacher).build());

        ai.responses.add("  Em **" + SECRET_NAME + "** có buổi học ngày mai.  ");
        var body = Map.of("studentId", student.getId(), "messages", List.of(
                Map.of("role", "user", "content", "Chào"),
                Map.of("role", "model", "content", "Chào thầy"),
                Map.of("role", "user", "content", "Em này tuần tới học khi nào?")));
        var response = call(teacherToken, "POST", "/ai/chat", body);
        assertThat(response.statusCode()).as(response.body()).isEqualTo(200);
        assertThat(read(response).get("reply").asString()).isEqualTo("Em **" + SECRET_NAME + "** có buổi học ngày mai.");
        assertThat(read(response).get("contextLabel").asString()).isEqualTo(SECRET_NAME);

        String sent = String.join(" | ", ai.sentTexts);
        assertThat(sent).contains(SECRET_NAME).contains("focusStudent").contains(LocalDate.now().plusDays(1).toString())
                .contains("model: Chào thầy").contains("user: Em này tuần tới học khi nào?");
        assertThat(sent).doesNotContain("Người Ngoài Lớp");

        // Không xem được học sinh của giáo viên khác, học sinh không dùng được chat, lượt cuối phải là câu hỏi
        var foreign = Map.of("studentId", outsider.getId(), "messages", List.of(Map.of("role", "user", "content", "Hi")));
        assertThat(call(teacherToken, "POST", "/ai/chat", foreign).statusCode()).isIn(403, 404);
        var simple = Map.of("messages", List.of(Map.of("role", "user", "content", "Hi")));
        assertThat(call(studentToken, "POST", "/ai/chat", simple).statusCode()).isEqualTo(403);
        var endsWithModel = Map.of("messages", List.of(Map.of("role", "model", "content", "Hi")));
        assertThat(call(teacherToken, "POST", "/ai/chat", endsWithModel).statusCode()).isEqualTo(400);
    }
}
