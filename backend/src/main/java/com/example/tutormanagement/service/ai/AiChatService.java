package com.example.tutormanagement.service.ai;

import com.example.tutormanagement.dto.ai.AiChatRequest;
import com.example.tutormanagement.dto.ai.AiChatResponse;
import com.example.tutormanagement.dto.progress.ProgressStatsResponse;
import com.example.tutormanagement.entity.ClassSession;
import com.example.tutormanagement.entity.Student;
import com.example.tutormanagement.entity.Subject;
import com.example.tutormanagement.exception.BadRequestException;
import com.example.tutormanagement.repository.ClassSessionRepository;
import com.example.tutormanagement.repository.StudentRepository;
import com.example.tutormanagement.service.ProgressService;
import com.example.tutormanagement.service.StudentService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;
import tools.jackson.databind.ObjectMapper;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Trợ lý AI dạng khung chat cho GIÁO VIÊN.
 * Mỗi lượt hỏi: backend tự gom dữ liệu thật của đúng giáo viên đang đăng nhập (teacherId lấy từ JWT, không lấy từ AI)
 * thành 1 bản tóm tắt JSON, gửi kèm lịch sử hội thoại cho AI. AI chỉ đọc, không sửa được dữ liệu nào.
 * - Tổng quan cả lớp: mỗi học sinh có số liệu 30 ngày gần nhất + lịch 7 ngày tới.
 * - Học sinh đang mở (studentId): thêm số liệu 90 ngày kèm bằng chứng (điểm, nhận xét) để trả lời chi tiết.
 * Đọc DB trong transaction ngắn, gọi AI NGOÀI transaction (giống các tính năng AI khác).
 */
@Service
@RequiredArgsConstructor
public class AiChatService {

    static final int MAX_STUDENTS_IN_CONTEXT = 80;

    private static final String SYSTEM_PROMPT = """
            Bạn là trợ lý AI của một gia sư ở Việt Nam, hiện trong khung chat của ứng dụng quản lý lớp "Tutor’s Notebook".
            Bạn có DỮ LIỆU LỚP HỌC (JSON) ở cuối hướng dẫn này, do hệ thống tính từ dữ liệu thật của giáo viên.
            Quy tắc:
            - Trả lời bằng tiếng Việt, ngắn gọn, thân thiện, đi thẳng vào câu hỏi. Dùng gạch đầu dòng "- " khi liệt kê, **in đậm** khi cần nhấn mạnh.
              Không dùng bảng markdown, không dùng tiêu đề "#".
            - Mọi con số, tên học sinh, điểm, lịch học phải lấy từ dữ liệu. Không có trong dữ liệu thì nói rõ là chưa có, không đoán.
            - "sessions" là số buổi được ghi lịch, không phải điểm danh. Bài "notYetDue" là chưa tới hạn, không phải thiếu bài.
            - Điểm thang 10. "tutorAverage" là điểm bài tập/kiểm tra với gia sư, "schoolAverage" là điểm ở trường.
            - Bạn có thể: tóm tắt tình hình học sinh, so sánh, chỉ ra ai cần chú ý, soạn tin nhắn/báo cáo gửi phụ huynh,
              gợi ý bài luyện tập, kế hoạch buổi học, cách giảng một kiến thức, trả lời câu hỏi chuyên môn.
            - Bạn KHÔNG tự thay đổi được dữ liệu. Nếu giáo viên muốn giao bài, chấm bài, xếp lịch... hãy chỉ cách làm trong ứng dụng:
              giao bài: Học sinh → mở hồ sơ → tab Bài tập → Giao bài tập (có mục "Tạo bằng AI");
              chấm bài: Bài tập → mở bài → Chấm điểm (có nút "AI hỗ trợ chấm"); xếp lịch: menu Buổi học.
            - Nếu câu hỏi nói "em này", "học sinh này" thì hiểu là học sinh trong "focusStudent" (nếu có).
            """;

    private final StudentRepository studentRepository;
    private final StudentService studentService;
    private final ClassSessionRepository classSessionRepository;
    private final ProgressService progressService;
    private final AiClient aiClient;
    private final AiUsageGuard usageGuard;
    private final TransactionTemplate transactionTemplate;
    private final ObjectMapper objectMapper;

    record Context(String json, String focusName) {}

    public AiChatResponse chat(Long teacherId, AiChatRequest request) {
        List<AiChatRequest.Message> messages = request.getMessages();
        if (!"user".equals(messages.get(messages.size() - 1).getRole())) {
            throw new BadRequestException("Tin nhắn cuối phải là câu hỏi của giáo viên");
        }
        Context context = transactionTemplate.execute(status -> buildContext(teacherId, request.getStudentId()));

        List<AiTurn> turns = new ArrayList<>();
        for (AiChatRequest.Message m : messages) {
            turns.add(new AiTurn(m.getRole(), m.getContent().trim()));
        }
        String system = SYSTEM_PROMPT + "\nDỮ LIỆU LỚP HỌC (JSON):\n" + context.json();
        String reply = usageGuard.run(teacherId, "chat", () -> aiClient.generateText(system, turns));
        return new AiChatResponse(reply.trim(), context.focusName());
    }

    private Context buildContext(Long teacherId, Long focusStudentId) {
        LocalDate today = LocalDate.now();
        List<Student> students = new ArrayList<>(studentRepository.findAllByTeacherId(teacherId));
        students.sort(Comparator.comparing(Student::getName, String.CASE_INSENSITIVE_ORDER));

        Map<String, Object> root = new LinkedHashMap<>();
        root.put("today", today.toString());
        root.put("studentCount", students.size());
        if (students.size() > MAX_STUDENTS_IN_CONTEXT) {
            root.put("note", "Chỉ liệt kê " + MAX_STUDENTS_IN_CONTEXT + " học sinh đầu tiên theo tên.");
        }

        List<Map<String, Object>> list = new ArrayList<>();
        for (Student s : students.subList(0, Math.min(students.size(), MAX_STUDENTS_IN_CONTEXT))) {
            ProgressStatsResponse stats = progressService.computeStats(s.getId(), teacherId, today.minusDays(29), today, null);
            Map<String, Object> item = new LinkedHashMap<>();
            item.put("id", s.getId());
            item.put("name", s.getName());
            item.put("subjects", s.getSubjects().stream().map(Subject::getName).sorted().toList());
            item.put("last30Days", Map.of(
                    "sessions", stats.sessions(),
                    "assignments", stats.assignments(),
                    "scores", stats.subjects()));
            item.put("upcomingSessions", upcoming(s.getId(), today));
            list.add(item);
        }
        root.put("students", list);

        String focusName = null;
        if (focusStudentId != null) {
            Student focus = studentService.findOwnedOrThrow(focusStudentId, teacherId);
            focusName = focus.getName();
            Map<String, Object> detail = new LinkedHashMap<>();
            detail.put("id", focus.getId());
            detail.put("name", focus.getName());
            detail.put("dateOfBirth", focus.getDateOfBirth());
            detail.put("last90Days", progressService.computeStats(focus.getId(), teacherId, today.minusDays(89), today, null));
            root.put("focusStudent", detail);
        }
        return new Context(objectMapper.writeValueAsString(root), focusName);
    }

    private List<String> upcoming(Long studentId, LocalDate today) {
        return classSessionRepository.findAllByStudentIdAndSessionDateBetween(studentId, today, today.plusDays(7)).stream()
                .sorted(Comparator.comparing(ClassSession::getSessionDate)
                        .thenComparing(cs -> cs.getStartTime() == null ? "" : cs.getStartTime().toString()))
                .map(cs -> cs.getSessionDate() + (cs.getStartTime() == null ? "" : " " + cs.getStartTime())
                        + (cs.getSubject() == null ? "" : " " + cs.getSubject().getName()))
                .toList();
    }
}
