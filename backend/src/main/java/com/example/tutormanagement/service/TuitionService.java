/**
 * ============================================================
 * FILE: backend/src/main/java/com/example/tutormanagement/service/TuitionService.java
 * ============================================================
 * 🎯 CHỨC NĂNG:
 *    - Service tính toán học phí tự động theo tháng cho gia sư:
 *      + Xác định khoảng ngày đầu tháng đến cuối tháng (`startDate` -> `endDate`).
 *      + Chỉ tính tiền các buổi có ngày học đến hết hôm nay; buổi sau hôm nay báo riêng.
 *      + Công thức tính: `totalAmount = sessionCount * pricePerSession`.
 *      + Truy vấn trạng thái nộp tiền từ bảng `tuition_payments` (paid: true/false, paymentDate).
 *      + Khi xác nhận thu: chốt số buổi, đơn giá, số tiền vào TuitionPayment (đổi giá sau đó không ảnh hưởng).
 *      + Báo cáo tổng hợp: Tính tổng dự thu, đã thu và còn nợ của toàn bộ học sinh để hiển thị Dashboard và trang Học phí.
 *
 * 🔗 MỐI QUAN HỆ & LUỒNG DỮ LIỆU:
 *    - Nhận vào từ: TuitionController, DashboardService.
 *    - Gọi các Repository: ClassSessionRepository, TuitionPaymentRepository, StudentRepository.
 *    - Luồng dữ liệu: Nhận yêu cầu tháng/năm ➔ Đếm số buổi từ DB ➔ Nhân đơn giá ➔ Ghép với trạng thái thanh toán ➔ Trả về TuitionResponse DTO.
 * ============================================================
 */
package com.example.tutormanagement.service;

import com.example.tutormanagement.dto.tuition.TuitionPaymentUpdateRequest;
import com.example.tutormanagement.dto.tuition.TuitionResponse;
import com.example.tutormanagement.entity.ClassSession;
import com.example.tutormanagement.entity.Student;
import com.example.tutormanagement.entity.TuitionPayment;
import com.example.tutormanagement.exception.DuplicateResourceException;
import com.example.tutormanagement.exception.ResourceNotFoundException;
import com.example.tutormanagement.repository.ClassSessionRepository;
import com.example.tutormanagement.repository.StudentRepository;
import com.example.tutormanagement.repository.TuitionPaymentRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.YearMonth;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@Transactional
public class TuitionService {

    private final StudentService studentService;       // dùng lại findOwnedOrThrow -> check quyền sở hữu
    private final StudentRepository studentRepository;  // chỉ dùng để lấy list Student entity cho trang tổng hợp
    private final ClassSessionRepository classSessionRepository;
    private final TuitionPaymentRepository tuitionPaymentRepository;

    /** Số buổi trong tháng: tất cả đã ghi lịch, và phần đã dạy (ngày học đến hết hôm nay). */
    private record MonthSessions(long scheduled, long taught) {
        static final MonthSessions NONE = new MonthSessions(0, 0);
    }

    /** TEACHER xem học phí 1 học sinh trong 1 tháng cụ thể. */
    @Transactional(readOnly = true)
    public TuitionResponse getForStudent(Long studentId, Long teacherId, int year, int month) {
        Student student = studentService.findOwnedOrThrow(studentId, teacherId); // check quyền sở hữu
        TuitionPayment payment = tuitionPaymentRepository
                .findByStudentIdAndYearAndMonth(studentId, year, month)
                .orElse(null);
        return toResponse(student, year, month, countSessions(studentId, year, month), payment);
    }

    /** TEACHER xem học phí TẤT CẢ học sinh của mình trong 1 tháng — trang tổng hợp. */
    @Transactional(readOnly = true)
    public List<TuitionResponse> getSummaryForTeacher(Long teacherId, int year, int month) {
        List<Student> students = studentRepository.findAllByTeacherId(teacherId);
        if (students.isEmpty()) return List.of();

        YearMonth period = YearMonth.of(year, month);
        Map<Long, MonthSessions> sessionCounts = classSessionRepository.countMonthlySessionsByStudent(
                        teacherId, period.atDay(1), period.atEndOfMonth(), LocalDate.now()).stream()
                .collect(Collectors.toMap(ClassSessionRepository.StudentSessionCount::getStudentId,
                        c -> new MonthSessions(c.getSessionCount(), c.getTaughtCount())));

        Map<Long, TuitionPayment> paymentsByStudentId = tuitionPaymentRepository
                .findAllByStudentTeacherIdAndYearAndMonth(teacherId, year, month).stream()
                .collect(Collectors.toMap(p -> p.getStudent().getId(), p -> p));

        return students.stream()
                .map(s -> toResponse(s, year, month, sessionCounts.getOrDefault(s.getId(), MonthSessions.NONE),
                        paymentsByStudentId.get(s.getId())))
                .toList();
    }

    /**
     * TEACHER đánh dấu đã thu / chưa thu học phí tháng X của 1 học sinh.
     * - Thu lần đầu: chốt số buổi đã dạy, đơn giá và số tiền.
     * - Đã thu rồi mà gọi lại: chỉ cộng các buổi dạy thêm sau lần chốt (theo giá hiện tại); không có thì giữ nguyên,
     *   nên bấm 2 lần không làm đổi khoản đã thu.
     * - Hủy: xóa số liệu chốt, quay về tính live.
     */
    public TuitionResponse markPaid(Long studentId, Long teacherId, int year, int month,
                                     TuitionPaymentUpdateRequest req) {
        // Khóa dòng học sinh để 2 lần bấm đồng thời chạy lần lượt, không cùng tạo bản ghi của 1 tháng
        Student student = studentRepository.findOwnedForAccountCreation(studentId, teacherId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy học sinh"));

        TuitionPayment payment = tuitionPaymentRepository
                .findByStudentIdAndYearAndMonth(studentId, year, month)
                .orElseGet(() -> TuitionPayment.builder()
                        .student(student)
                        .year(year)
                        .month(month)
                        .build());
        MonthSessions sessions = countSessions(studentId, year, month);
        Integer price = student.getPricePerSession();

        if (!req.getPaid()) {
            payment.setPaid(false);
            payment.setPaidAt(null);
            payment.settle(null, null, null);
        } else if (!payment.isPaid()) {
            payment.setPaid(true);
            payment.setPaidAt(LocalDateTime.now());
            payment.settle(sessions.taught(), price, amount(sessions.taught(), price));
        } else {
            settleLegacy(payment, sessions.scheduled());
            long extra = sessions.taught() - payment.getPaidSessionCount();
            if (extra > 0) {
                boolean samePrice = payment.getPaidSessionCount() == 0
                        || Objects.equals(payment.getPaidPricePerSession(), price);
                payment.setPaidAt(LocalDateTime.now());
                payment.settle(sessions.taught(), samePrice ? price : null,
                        payment.getPaidAmount() + amount(extra, price));
            }
        }

        try {
            payment = tuitionPaymentRepository.saveAndFlush(payment);
        } catch (DataIntegrityViolationException e) {
            throw new DuplicateResourceException("Học phí tháng này vừa được cập nhật. Hãy tải lại trang.");
        }
        return toResponse(student, year, month, sessions, payment);
    }

    /**
     * Chốt các khoản đã thu từ trước khi có số liệu chốt. Không còn biết giá lúc thu, nên giữ đúng số tiền
     * đang hiển thị: mọi buổi trong tháng × giá hiện tại. Trả về số bản ghi đã chốt.
     */
    public int settleLegacyPayments() {
        List<TuitionPayment> legacy = tuitionPaymentRepository.findAllByPaidTrueAndPaidAmountIsNull();
        legacy.forEach(p -> settleLegacy(p,
                countSessions(p.getStudent().getId(), p.getYear(), p.getMonth()).scheduled()));
        return legacy.size();
    }

    private static void settleLegacy(TuitionPayment payment, long scheduled) {
        if (payment.getPaidAmount() != null) return;
        Integer price = payment.getStudent().getPricePerSession();
        payment.settle(scheduled, price, amount(scheduled, price));
    }

    private MonthSessions countSessions(Long studentId, int year, int month) {
        YearMonth ym = YearMonth.of(year, month);
        LocalDate today = LocalDate.now();
        List<LocalDate> dates = classSessionRepository
                .findAllByStudentIdAndSessionDateBetween(studentId, ym.atDay(1), ym.atEndOfMonth()).stream()
                .map(ClassSession::getSessionDate)
                .toList();
        return new MonthSessions(dates.size(), dates.stream().filter(d -> !d.isAfter(today)).count());
    }

    private static long amount(long sessionCount, Integer price) {
        return price == null ? 0 : sessionCount * price;
    }

    private TuitionResponse toResponse(Student student, int year, int month, MonthSessions sessions, TuitionPayment payment) {
        boolean paid = payment != null && payment.isPaid();
        boolean settled = paid && payment.getPaidAmount() != null;
        Integer currentPrice = student.getPricePerSession();
        // Khoản đã thu nhưng chưa kịp chốt (migration lỗi) hiển thị như trước: mọi buổi trong tháng
        long count = settled ? payment.getPaidSessionCount() : paid ? sessions.scheduled() : sessions.taught();
        long unbilled = paid ? Math.max(0, sessions.taught() - count) : 0;
        long upcoming = sessions.scheduled() - Math.max(sessions.taught(), paid ? count : 0);

        return TuitionResponse.builder()
                .studentId(student.getId())
                .studentName(student.getName())
                .year(year)
                .month(month)
                .sessionCount(count)
                .pricePerSession(settled ? payment.getPaidPricePerSession() : currentPrice)
                .totalAmount(settled ? payment.getPaidAmount() : amount(count, currentPrice))
                .upcomingSessionCount(Math.max(0, upcoming))
                .unbilledSessionCount(unbilled)
                .unbilledAmount(amount(unbilled, currentPrice))
                .paid(paid)
                .paidAt(payment == null ? null : payment.getPaidAt())
                .build();
    }
}
