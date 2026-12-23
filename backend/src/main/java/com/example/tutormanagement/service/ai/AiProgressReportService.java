package com.example.tutormanagement.service.ai;

import com.example.tutormanagement.dto.progress.ProgressAnalysis;
import com.example.tutormanagement.dto.progress.ProgressReportResponse;
import com.example.tutormanagement.dto.progress.ProgressReportUpdateRequest;
import com.example.tutormanagement.dto.progress.ProgressStatsResponse;
import com.example.tutormanagement.entity.ProgressReport;
import com.example.tutormanagement.exception.BadRequestException;
import com.example.tutormanagement.exception.ResourceNotFoundException;
import com.example.tutormanagement.repository.ProgressReportRepository;
import com.example.tutormanagement.service.ProgressService;
import com.example.tutormanagement.service.StudentService;
import lombok.RequiredArgsConstructor;
import org.springframework.orm.ObjectOptimisticLockingFailureException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;

/**
 * Tổng hợp tiến bộ học tập bằng AI.
 * Luồng: ProgressService tính số liệu (tx đọc riêng) ➔ AI diễn giải NGOÀI transaction ➔ kiểm tra mọi nhận định đều
 * dẫn chiếu bằng chứng có thật ➔ lưu thành 1 báo cáo MỚI (tạo lại không ghi đè bản giáo viên đã sửa).
 */
@Service
@RequiredArgsConstructor
public class AiProgressReportService {

    private static final String SYSTEM_PROMPT = """
            Bạn là trợ lý của gia sư ở Việt Nam, viết phân tích tiến bộ học tập của MỘT học sinh dựa DUY NHẤT trên dữ liệu JSON được cung cấp.
            Quy tắc bắt buộc:
            - Không bịa số liệu, không suy diễn ngoài dữ liệu. Mọi con số phải khớp dữ liệu.
            - Mỗi nhận định (highlights, difficulties, practiceSkills) phải kèm mã bằng chứng trong "evidence" (VD ["E1","E3"]),
              lấy từ trường "ref" của danh sách evidence. Không có bằng chứng thì không đưa nhận định đó.
            - "sessions" là số buổi được ghi lịch, KHÔNG phải điểm danh — không được viết học sinh "đã tham gia đầy đủ".
            - Bài "notYetDue" là chưa đến hạn, không phải thiếu bài.
            - Dữ liệu thiếu hoặc quá ít thì ghi rõ trong "dataGaps" thay vì kết luận.
            - "parentReport": thư ngắn gửi phụ huynh (tối đa 2500 ký tự), lịch sự, tích cực nhưng trung thực, gọi học sinh là "em",
              nêu số liệu chính, điểm tiến bộ, điều cần cố gắng và kế hoạch buổi tới. Không nhắc tới mã E1, E2.
            Trả về DUY NHẤT một đối tượng JSON:
            {"summary": "2-3 câu tóm tắt",
             "highlights": [{"text": "...", "evidence": ["E1"]}],
             "difficulties": [{"text": "...", "evidence": ["E2"]}],
             "recommendations": ["đề xuất cho các buổi tiếp theo"],
             "practiceSkills": [{"skill": "kỹ năng cụ thể cần luyện", "reason": "...", "evidence": ["E2"]}],
             "dataGaps": ["..."],
             "parentReport": "..."}
            """;

    private final ProgressService progressService;
    private final StudentService studentService;
    private final ProgressReportRepository reportRepository;
    private final AiClient aiClient;
    private final AiUsageGuard usageGuard;
    private final TransactionTemplate transactionTemplate;
    private final ObjectMapper objectMapper;

    public List<ProgressReportResponse> list(Long studentId, Long teacherId) {
        return transactionTemplate.execute(status -> {
            studentService.findOwnedOrThrow(studentId, teacherId);
            return reportRepository.findTop30ByStudentIdOrderByCreatedAtDescIdDesc(studentId).stream().map(this::toResponse).toList();
        });
    }

    public ProgressReportResponse create(Long studentId, Long teacherId, LocalDate from, LocalDate to, Long subjectId) {
        ProgressStatsResponse stats = progressService.computeStats(studentId, teacherId, from, to, subjectId);
        if (stats.evidence().isEmpty() && stats.sessions().count() == 0 && stats.assignments().due() == 0) {
            throw new BadRequestException("Chưa có buổi học, bài tập hay điểm nào trong khoảng thời gian này để tổng hợp.");
        }
        String data = objectMapper.writeValueAsString(stats);
        String raw = usageGuard.run(teacherId, "progress:" + studentId,
                () -> aiClient.generateJson(SYSTEM_PROMPT, List.of(AiPart.text("Dữ liệu học tập (JSON):\n" + data))));
        Parsed parsed = parse(raw, stats);
        String model = aiClient.modelName();

        return transactionTemplate.execute(status -> {
            ProgressReport report = new ProgressReport();
            report.setStudent(studentService.findOwnedOrThrow(studentId, teacherId));
            report.setSubjectId(stats.subjectId());
            report.setSubjectName(stats.subjectName());
            report.setFromDate(from);
            report.setToDate(to);
            report.setStatsJson(data);
            report.setAnalysisJson(objectMapper.writeValueAsString(parsed.analysis()));
            report.setParentReport(parsed.parentReport());
            report.setModel(AiJson.truncate(model, 100));
            return toResponse(reportRepository.saveAndFlush(report));
        });
    }

    public ProgressReportResponse update(Long reportId, Long teacherId, ProgressReportUpdateRequest req) {
        return transactionTemplate.execute(status -> {
            ProgressReport report = findOwned(reportId, teacherId);
            if (!report.getVersion().equals(req.getVersion())) {
                throw new ObjectOptimisticLockingFailureException(ProgressReport.class, reportId);
            }
            report.setParentReport(req.getParentReport() == null ? "" : req.getParentReport());
            return toResponse(reportRepository.saveAndFlush(report));
        });
    }

    public void delete(Long reportId, Long teacherId) {
        transactionTemplate.executeWithoutResult(status -> reportRepository.delete(findOwned(reportId, teacherId)));
    }

    record Parsed(ProgressAnalysis analysis, String parentReport) {}

    Parsed parse(String raw, ProgressStatsResponse stats) {
        JsonNode root = AiJson.parse(objectMapper, raw);
        Set<String> refs = stats.evidence().stream().map(ProgressStatsResponse.Evidence::ref).collect(Collectors.toSet());
        String parentReport = AiJson.text(root, "parentReport", 10000);
        String summary = AiJson.text(root, "summary", 1500);
        if (parentReport.isBlank() || summary.isBlank()) throw AiJson.invalid();

        List<String> gaps = new ArrayList<>(stats.dataGaps());
        AiJson.textList(root, "dataGaps", 8, 400).stream().filter(g -> !gaps.contains(g)).forEach(gaps::add);
        int[] dropped = {0};
        List<ProgressAnalysis.Finding> highlights = findings(root.path("highlights"), refs, dropped);
        List<ProgressAnalysis.Finding> difficulties = findings(root.path("difficulties"), refs, dropped);
        List<ProgressAnalysis.PracticeSkill> skills = new ArrayList<>();
        for (JsonNode node : root.path("practiceSkills")) {
            if (skills.size() >= 6) break;
            String skill = AiJson.text(node, "skill", 160);
            List<String> evidence = validRefs(node, refs);
            if (skill.isBlank()) continue;
            if (evidence.isEmpty()) { dropped[0]++; continue; }
            skills.add(new ProgressAnalysis.PracticeSkill(skill, AiJson.text(node, "reason", 500), evidence));
        }
        if (dropped[0] > 0) gaps.add("Đã bỏ " + dropped[0] + " nhận định AI không dẫn được bằng chứng cụ thể.");

        ProgressAnalysis analysis = new ProgressAnalysis(summary, highlights, difficulties,
                AiJson.textList(root, "recommendations", 8, 500), skills, gaps);
        return new Parsed(analysis, parentReport);
    }

    private static List<ProgressAnalysis.Finding> findings(JsonNode array, Set<String> refs, int[] dropped) {
        List<ProgressAnalysis.Finding> result = new ArrayList<>();
        for (JsonNode node : array) {
            if (result.size() >= 8) break;
            String text = AiJson.text(node, "text", 600);
            if (text.isBlank()) continue;
            List<String> evidence = validRefs(node, refs);
            if (evidence.isEmpty()) { dropped[0]++; continue; }
            result.add(new ProgressAnalysis.Finding(text, evidence));
        }
        return result;
    }

    private static List<String> validRefs(JsonNode node, Set<String> refs) {
        List<String> result = new ArrayList<>();
        for (JsonNode ref : node.path("evidence")) {
            String value = ref.asString("").trim().toUpperCase();
            if (refs.contains(value) && !result.contains(value)) result.add(value);
        }
        return result;
    }

    private ProgressReport findOwned(Long reportId, Long teacherId) {
        return reportRepository.findByIdAndStudentTeacherId(reportId, teacherId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy báo cáo"));
    }

    private ProgressReportResponse toResponse(ProgressReport r) {
        return new ProgressReportResponse(r.getId(), r.getSubjectId(), r.getSubjectName(), r.getFromDate(), r.getToDate(),
                objectMapper.readValue(r.getStatsJson(), ProgressStatsResponse.class),
                objectMapper.readValue(r.getAnalysisJson(), ProgressAnalysis.class),
                r.getParentReport(), r.getModel(), r.getVersion(), r.getCreatedAt(), r.getUpdatedAt());
    }
}
