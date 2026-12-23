package com.example.tutormanagement.service.ai;

import com.example.tutormanagement.dto.ai.AiAssignmentDraftRequest;
import com.example.tutormanagement.dto.ai.AiAssignmentDraftResponse;
import com.example.tutormanagement.dto.score.ScoreEntryResponse;
import com.example.tutormanagement.entity.Student;
import com.example.tutormanagement.exception.ExternalServiceException;
import com.example.tutormanagement.service.ScoreService;
import com.example.tutormanagement.service.StudentService;
import com.example.tutormanagement.service.SubjectService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Objects;

/**
 * AI tạo bài tập theo từng học sinh. Chỉ trả BẢN NHÁP — không ghi DB, không thông báo.
 * Dữ liệu gửi cho AI không chứa tên/số điện thoại học sinh; khi bật "dùng lịch sử" chỉ gửi tiêu đề bài, điểm
 * và nhận xét đã được giáo viên chấm (điểm chính thức, không dùng bản nháp AI).
 */
@Service
@RequiredArgsConstructor
public class AiAssignmentService {

    private static final Map<String, String> DIFFICULTY = Map.of(
            "EASY", "dễ (củng cố kiến thức cơ bản)",
            "MEDIUM", "trung bình",
            "HARD", "khó (vận dụng, nâng cao)",
            "MIXED", "trộn từ dễ đến khó");

    private static final String SYSTEM_PROMPT = """
            Bạn là giáo viên giỏi ở Việt Nam, soạn bài tập về nhà cho học sinh học kèm 1-1.
            - Viết bằng tiếng Việt, đúng chương trình và trình độ được nêu, nội dung chính xác.
            - Tạo ĐÚNG số câu được yêu cầu. Mỗi câu kèm đáp án, lời giải/hướng dẫn chấm ngắn gọn và kỹ năng mà câu đó kiểm tra.
            - Câu trắc nghiệm: liệt kê các phương án A, B, C, D ngay trong nội dung câu.
            - Công thức toán viết dạng văn bản thường dễ đọc (VD: x^2 + 3x - 4 = 0).
            - Điểm từng câu cộng lại đúng 10, mỗi câu là bội số của 0,25.
            - Nếu có lịch sử học tập, ưu tiên luyện các lỗi/kỹ năng còn yếu thể hiện trong nhận xét; không bịa thêm thông tin về học sinh.
            Trả về DUY NHẤT một đối tượng JSON:
            {"title": "tiêu đề ngắn", "instructions": "hướng dẫn làm bài chung, tối đa 1000 ký tự",
             "questions": [{"content": "...", "points": number, "skill": "...", "answer": "...", "explanation": "..."}]}
            """;

    private final AiClient aiClient;
    private final AiUsageGuard usageGuard;
    private final StudentService studentService;
    private final SubjectService subjectService;
    private final ScoreService scoreService;
    private final TransactionTemplate transactionTemplate;
    private final ObjectMapper objectMapper;

    private record Context(String subjectName, List<String> history) {}

    public AiAssignmentDraftResponse generate(Long studentId, Long teacherId, AiAssignmentDraftRequest req) {
        Context ctx = transactionTemplate.execute(status -> loadContext(studentId, teacherId, req));
        Objects.requireNonNull(ctx);

        String prompt = buildPrompt(req, ctx);
        String raw = usageGuard.run(teacherId, "assignment:" + studentId, () -> aiClient.generateJson(SYSTEM_PROMPT, List.of(AiPart.text(prompt))));
        return parse(raw, req, ctx);
    }

    private Context loadContext(Long studentId, Long teacherId, AiAssignmentDraftRequest req) {
        Student student = studentService.findOwnedOrThrow(studentId, teacherId);
        String subjectName = req.getSubjectId() == null ? null : subjectService.findOwnedOrThrow(req.getSubjectId(), teacherId).getName();
        List<String> history = new ArrayList<>();
        if (req.isUseHistory()) {
            // Điểm đã chấm chính thức gần đây nhất (cùng môn nếu có chọn môn), tối đa 12 mục
            scoreService.getForTeacher(teacherId, student.getId()).stream()
                    .filter(e -> e.getScore() != null)
                    .filter(e -> req.getSubjectId() == null || req.getSubjectId().equals(e.getSubjectId()))
                    .limit(12)
                    .map(AiAssignmentService::describeEntry)
                    .forEach(history::add);
        }
        return new Context(subjectName, history);
    }

    static String describeEntry(ScoreEntryResponse e) {
        String source = switch (e.getSource()) {
            case "ASSIGNMENT" -> "bài tập";
            case "SESSION_TEST" -> "kiểm tra tại buổi học";
            default -> "kiểm tra ở trường";
        };
        return e.getDate() + " · " + source + " · \"" + AiJson.truncate(e.getTitle(), 150) + "\" · "
                + e.getScore().stripTrailingZeros().toPlainString() + "/10"
                + (e.getComment() == null || e.getComment().isBlank() ? "" : " · nhận xét: " + AiJson.truncate(e.getComment(), 300));
    }

    private String buildPrompt(AiAssignmentDraftRequest req, Context ctx) {
        StringBuilder sb = new StringBuilder();
        if (ctx.subjectName() != null) sb.append("Môn: ").append(ctx.subjectName()).append('\n');
        sb.append("Chủ đề: ").append(req.getTopic().strip()).append('\n');
        if (notBlank(req.getLevel())) sb.append("Trình độ/lớp: ").append(req.getLevel().strip()).append('\n');
        sb.append("Độ khó: ").append(DIFFICULTY.getOrDefault(req.getDifficulty(), "trung bình")).append('\n');
        sb.append("Số câu: ").append(req.getQuestionCount()).append('\n');
        if (notBlank(req.getQuestionTypes())) sb.append("Dạng câu hỏi: ").append(req.getQuestionTypes().strip()).append('\n');
        if (notBlank(req.getFocusSkills())) sb.append("Kỹ năng cần luyện: ").append(req.getFocusSkills().strip()).append('\n');
        if (notBlank(req.getRequirements())) sb.append("Yêu cầu thêm của giáo viên: ").append(req.getRequirements().strip()).append('\n');
        if (!ctx.history().isEmpty()) {
            sb.append("\nLịch sử học tập gần đây (điểm đã được giáo viên chấm, mới nhất trước):\n");
            ctx.history().forEach(h -> sb.append("- ").append(h).append('\n'));
        }
        return sb.toString();
    }

    AiAssignmentDraftResponse parse(String raw, AiAssignmentDraftRequest req, Context ctx) {
        JsonNode root = AiJson.parse(objectMapper, raw);
        List<JsonNode> nodes = new ArrayList<>();
        for (JsonNode q : root.path("questions")) {
            if (!AiJson.text(q, "content", 2000).isBlank()) nodes.add(q);
        }
        int wanted = req.getQuestionCount();
        if (nodes.size() < wanted) {
            throw new ExternalServiceException("AI chỉ tạo được " + nodes.size() + "/" + wanted + " câu hợp lệ. Vui lòng thử lại.");
        }
        nodes = nodes.subList(0, wanted);

        List<BigDecimal> points = normalizePoints(nodes.stream().map(q -> AiJson.decimal(q, "points", 0, 10)).toList());
        List<AiAssignmentDraftResponse.Question> questions = new ArrayList<>();
        for (int i = 0; i < nodes.size(); i++) {
            JsonNode q = nodes.get(i);
            questions.add(new AiAssignmentDraftResponse.Question(
                    AiJson.text(q, "content", 2000),
                    points.get(i),
                    AiJson.text(q, "skill", 160),
                    AiJson.text(q, "answer", 2000),
                    AiJson.text(q, "explanation", 2000)));
        }

        String title = AiJson.text(root, "title", 255);
        if (title.isBlank()) title = AiJson.truncate("Bài tập: " + req.getTopic(), 255);

        List<String> warnings = new ArrayList<>();
        warnings.add("Bản nháp do AI tạo — hãy kiểm tra đề, đáp án và thang điểm trước khi giao.");
        if (req.isUseHistory() && ctx.history().size() < 3) {
            warnings.add("Học sinh mới có " + ctx.history().size() + " điểm đã chấm"
                    + (ctx.subjectName() != null ? " ở môn này" : "")
                    + " — chưa đủ cơ sở cá nhân hóa, đề chủ yếu dựa trên yêu cầu bạn nhập.");
        }
        return new AiAssignmentDraftResponse(title, AiJson.text(root, "instructions", 2000), questions, warnings,
                req.isUseHistory() && !ctx.history().isEmpty(), ctx.history().size());
    }

    /**
     * Chuẩn hóa điểm: giữ tỉ lệ AI đề xuất (thiếu thì chia đều), làm tròn bước 0,25, tổng đúng 10.
     * Phần chênh do làm tròn dồn vào câu điểm cao nhất.
     */
    static List<BigDecimal> normalizePoints(List<BigDecimal> raw) {
        int n = raw.size();
        double[] weights = new double[n];
        double sum = 0;
        for (int i = 0; i < n; i++) {
            BigDecimal value = raw.get(i);
            weights[i] = value == null || value.signum() <= 0 ? 1 : value.doubleValue();
            sum += weights[i];
        }
        List<BigDecimal> result = new ArrayList<>();
        BigDecimal total = BigDecimal.ZERO;
        int largest = 0;
        for (int i = 0; i < n; i++) {
            double quarters = Math.max(1, Math.round(weights[i] / sum * 10 * 4));
            BigDecimal p = BigDecimal.valueOf(quarters / 4).setScale(2, RoundingMode.HALF_UP);
            result.add(p);
            total = total.add(p);
            if (p.compareTo(result.get(largest)) > 0) largest = i;
        }
        BigDecimal diff = BigDecimal.TEN.setScale(2).subtract(total);
        result.set(largest, result.get(largest).add(diff));
        return result;
    }

    private static boolean notBlank(String value) {
        return value != null && !value.isBlank();
    }
}
