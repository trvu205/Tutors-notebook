package com.example.tutormanagement.service.ai;

import com.example.tutormanagement.dto.ai.AiGradingDraftResponse;
import com.example.tutormanagement.entity.Assignment;
import com.example.tutormanagement.entity.AssignmentQuestion;
import com.example.tutormanagement.entity.Role;
import com.example.tutormanagement.entity.Submission;
import com.example.tutormanagement.exception.BadRequestException;
import com.example.tutormanagement.exception.ResourceNotFoundException;
import com.example.tutormanagement.repository.SubmissionRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;

/**
 * AI HỖ TRỢ chấm bài — chỉ tạo BẢN NHÁP, không bao giờ tự công bố điểm.
 * Luồng: (tx đọc ngắn) lấy đề + đáp án + bài làm ➔ (ngoài tx) đọc file, gọi AI, kiểm tra kết quả
 *        ➔ (tx ghi ngắn) lưu vào các cột ai_draft_* của Submission. Điểm chính thức (score/feedback) KHÔNG đổi;
 *        giáo viên xem, sửa rồi bấm "Lưu điểm" (SubmissionService.grade) mới cập nhật và thông báo học sinh.
 * Không giữ transaction/kết nối DB trong lúc chờ AI (có thể vài chục giây).
 */
@Service
@RequiredArgsConstructor
public class AiGradingService {

    private static final String SYSTEM_PROMPT = """
            Bạn là trợ lý chấm bài cho gia sư dạy kèm ở Việt Nam. Nhiệm vụ: ĐỀ XUẤT điểm và nhận xét để giáo viên duyệt lại.
            Quy tắc bắt buộc:
            - Chỉ chấm phần [BÀI LÀM CỦA HỌC SINH]. [TÀI LIỆU ĐỀ BÀI] chỉ để tham khảo, tuyệt đối không chấm nó như bài làm.
            - Chấm theo đáp án/thang điểm/tiêu chí được cung cấp. Thang tổng 10 điểm, bước 0,25.
            - Không suy đoán: phần nào mờ, thiếu trang, không đọc được hoặc không đủ căn cứ thì ghi rõ vào "unreadable"
              và không cho điểm phần đó; đặt "confidence" là "LOW" nếu phần không đọc được ảnh hưởng đáng kể đến điểm.
            - Nhận xét bằng tiếng Việt, cụ thể (chỉ ra câu/bước sai), giọng khích lệ, xưng "em" với học sinh.
            Trả về DUY NHẤT một đối tượng JSON theo đúng cấu trúc:
            {"totalScore": number,
             "items": [{"label": "Câu 1", "score": number, "maxScore": number, "correct": "phần làm đúng",
                        "mistakes": "phần sai", "deduction": "lý do trừ điểm"}],
             "strengths": ["..."], "mistakes": ["..."], "suggestions": ["gợi ý cải thiện"],
             "feedback": "nhận xét tổng hợp gửi học sinh, tối đa 1500 ký tự",
             "unreadable": "phần không đọc được/chưa đủ căn cứ, chuỗi rỗng nếu không có",
             "confidence": "HIGH" | "MEDIUM" | "LOW"}
            """;

    private final SubmissionRepository submissionRepository;
    private final AiClient aiClient;
    private final AiDocumentReader documentReader;
    private final AiUsageGuard usageGuard;
    private final TransactionTemplate transactionTemplate;
    private final ObjectMapper objectMapper;

    private record FileRef(String storedName, String originalName) {}

    private record Context(String title, String description, String subjectName, List<AssignmentQuestion> questions,
                           String note, FileRef studentFile, List<FileRef> teacherFiles, String fingerprint) {}

    /** Bản nháp đã lưu (null nếu chưa chạy AI lần nào) kèm cờ "đề đã đổi". */
    public AiGradingDraftResponse get(Long submissionId, Long teacherId) {
        return readOnly(() -> {
            Submission s = findOwned(submissionId, teacherId);
            if (s.getAiDraftJson() == null) return null;
            AiGradingDraftResponse stored = objectMapper.readValue(s.getAiDraftJson(), AiGradingDraftResponse.class);
            boolean stale = !AssignmentFingerprint.of(s.getAssignment()).equals(s.getAiDraftFingerprint());
            return stored.withMeta(s.getId(), s.getAiDraftCriteria(), s.getAiDraftModel(), s.getAiDraftCreatedAt(), stale);
        });
    }

    public AiGradingDraftResponse draft(Long submissionId, Long teacherId, String criteria) {
        String trimmedCriteria = criteria == null || criteria.isBlank() ? null : criteria.strip();
        Context ctx = readOnly(() -> loadContext(submissionId, teacherId));

        List<AiPart> parts = new ArrayList<>();
        parts.add(AiPart.text(describeAssignment(ctx, trimmedCriteria)));
        for (FileRef ref : ctx.teacherFiles()) {
            parts.addAll(documentReader.read(ref.storedName(), ref.originalName(), "TÀI LIỆU ĐỀ BÀI (không phải bài làm)").parts());
        }
        parts.add(AiPart.text("[GHI CHÚ HỌC SINH GỬI KÈM] " + (ctx.note().isEmpty() ? "(không có)" : ctx.note())));
        AiDocumentReader.ReadResult work = documentReader.read(ctx.studentFile().storedName(), ctx.studentFile().originalName(), "BÀI LÀM CỦA HỌC SINH");
        if (!work.readable() && ctx.note().isEmpty()) {
            throw new BadRequestException("AI không đọc được file \"" + ctx.studentFile().originalName()
                    + "\" (hỗ trợ PDF, DOCX, JPG, PNG) và bài nộp không có ghi chú văn bản. Vui lòng chấm thủ công.");
        }
        parts.addAll(work.parts());

        String raw = usageGuard.run(teacherId, "grade:" + submissionId, () -> aiClient.generateJson(SYSTEM_PROMPT, parts));
        AiGradingDraftResponse result = parseResult(raw, ctx, trimmedCriteria);
        LocalDateTime now = LocalDateTime.now();
        String model = aiClient.modelName();

        transactionTemplate.executeWithoutResult(status -> {
            Submission s = findOwned(submissionId, teacherId);
            s.setAiDraftJson(objectMapper.writeValueAsString(result));
            s.setAiDraftScore(result.suggestedScore());
            s.setAiDraftFingerprint(ctx.fingerprint());
            s.setAiDraftCriteria(trimmedCriteria);
            s.setAiDraftModel(AiJson.truncate(model, 100));
            s.setAiDraftCreatedAt(now);
            submissionRepository.save(s);
        });
        return result.withMeta(submissionId, trimmedCriteria, model, now, false);
    }

    private Context loadContext(Long submissionId, Long teacherId) {
        Submission s = findOwned(submissionId, teacherId);
        if (s.getSubmittedByRole() != Role.STUDENT) {
            throw new BadRequestException("Chỉ chấm bài làm của học sinh, không chấm tài liệu giáo viên tải lên.");
        }
        Assignment a = s.getAssignment();
        // Tối đa 2 file đề/tài liệu do giáo viên đính kèm (cũ nhất trước) — để AI biết đề khi đề nằm trong file
        List<FileRef> teacherFiles = a.getSubmissions().stream()
                .filter(x -> x.getSubmittedByRole() == Role.TEACHER)
                .sorted(Comparator.comparing(Submission::getSubmittedAt, Comparator.nullsLast(Comparator.naturalOrder())))
                .limit(2)
                .map(x -> new FileRef(x.getFileUrl(), x.getFileOriginalName()))
                .toList();
        return new Context(
                a.getTitle(),
                a.getDescription() == null ? "" : a.getDescription(),
                a.getSubject() != null ? a.getSubject().getName() : null,
                List.copyOf(a.getQuestions()),
                s.getContent() == null ? "" : s.getContent().strip(),
                new FileRef(s.getFileUrl(), s.getFileOriginalName()),
                teacherFiles,
                AssignmentFingerprint.of(a));
    }

    private String describeAssignment(Context ctx, String criteria) {
        StringBuilder sb = new StringBuilder("[ĐỀ BÀI]\nTiêu đề: ").append(ctx.title()).append('\n');
        if (ctx.subjectName() != null) sb.append("Môn: ").append(ctx.subjectName()).append('\n');
        sb.append("Hướng dẫn/mô tả: ").append(ctx.description().isBlank() ? "(không có)" : ctx.description()).append('\n');
        if (!ctx.questions().isEmpty()) {
            sb.append("\n[CÂU HỎI, ĐÁP ÁN VÀ THANG ĐIỂM]\n");
            int i = 1;
            for (AssignmentQuestion q : ctx.questions()) {
                sb.append("Câu ").append(i++).append(" (").append(q.getPoints().stripTrailingZeros().toPlainString()).append(" điểm)");
                if (q.getSkill() != null) sb.append(" — kỹ năng: ").append(q.getSkill());
                sb.append("\nĐề: ").append(q.getContent())
                        .append("\nĐáp án: ").append(q.getAnswer() == null ? "(chưa có)" : q.getAnswer())
                        .append("\nHướng dẫn chấm: ").append(q.getExplanation() == null ? "(chưa có)" : q.getExplanation())
                        .append("\n\n");
            }
            sb.append("Chấm theo đúng các câu trên; mỗi câu là 1 phần tử trong \"items\" với maxScore bằng điểm của câu.\n");
        }
        if (criteria != null) sb.append("\n[TIÊU CHÍ CHẤM GIÁO VIÊN BỔ SUNG]\n").append(criteria).append('\n');
        return sb.toString();
    }

    AiGradingDraftResponse parseResult(String raw, Context ctx, String criteria) {
        JsonNode root = AiJson.parse(objectMapper, raw);
        BigDecimal total = AiJson.decimal(root, "totalScore", 0, 10);
        String feedback = AiJson.text(root, "feedback", 2000);
        if (total == null || feedback.isBlank()) throw AiJson.invalid();

        List<AiGradingDraftResponse.Item> items = new ArrayList<>();
        BigDecimal itemSum = BigDecimal.ZERO;
        for (JsonNode node : root.path("items")) {
            if (items.size() >= 30) break;
            BigDecimal max = AiJson.decimal(node, "maxScore", 0, 10);
            BigDecimal score = AiJson.decimal(node, "score", 0, 10);
            if (score == null) continue;
            if (max != null && score.compareTo(max) > 0) score = max;
            itemSum = itemSum.add(score);
            items.add(new AiGradingDraftResponse.Item(
                    AiJson.text(node, "label", 100),
                    AiJson.quarter(score),
                    max == null ? null : AiJson.quarter(max),
                    AiJson.text(node, "correct", 1000),
                    AiJson.text(node, "mistakes", 1000),
                    AiJson.text(node, "deduction", 1000)));
        }

        List<String> warnings = new ArrayList<>();
        if (!items.isEmpty() && itemSum.subtract(total).abs().compareTo(new BigDecimal("0.5")) > 0) {
            warnings.add("Tổng điểm từng câu (" + AiJson.quarter(itemSum).stripTrailingZeros().toPlainString()
                    + ") khác tổng điểm AI đề xuất — hãy kiểm tra lại.");
        }
        if (!ctx.questions().isEmpty() && items.size() != ctx.questions().size()) {
            warnings.add("Đề có " + ctx.questions().size() + " câu nhưng AI chỉ chấm " + items.size() + " mục.");
        }
        boolean hasKey = ctx.questions().stream().anyMatch(q -> q.getAnswer() != null);
        if (!hasKey && criteria == null) {
            warnings.add("Bài chưa có đáp án hoặc tiêu chí chấm — điểm đề xuất chỉ mang tính tham khảo.");
        }
        String unreadable = AiJson.text(root, "unreadable", 1000);
        String confidence = AiJson.text(root, "confidence", 10).toUpperCase();
        if (!List.of("HIGH", "MEDIUM", "LOW").contains(confidence)) confidence = "MEDIUM";
        if (!unreadable.isBlank() && "HIGH".equals(confidence)) confidence = "MEDIUM";

        return new AiGradingDraftResponse(null, AiJson.quarter(total), items,
                AiJson.textList(root, "strengths", 8, 500),
                AiJson.textList(root, "mistakes", 8, 500),
                AiJson.textList(root, "suggestions", 8, 500),
                feedback, unreadable, confidence, warnings, null, null, null, false);
    }

    private Submission findOwned(Long submissionId, Long teacherId) {
        return submissionRepository.findByIdAndAssignmentStudentTeacherId(submissionId, teacherId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy bài nộp"));
    }

    private <T> T readOnly(java.util.function.Supplier<T> work) {
        TransactionTemplate tx = new TransactionTemplate(transactionTemplate.getTransactionManager());
        tx.setReadOnly(true);
        return tx.execute(status -> work.get());
    }
}
