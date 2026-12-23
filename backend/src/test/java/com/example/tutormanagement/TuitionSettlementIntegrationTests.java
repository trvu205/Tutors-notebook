package com.example.tutormanagement;

import com.example.tutormanagement.dto.tuition.TuitionPaymentUpdateRequest;
import com.example.tutormanagement.dto.tuition.TuitionResponse;
import com.example.tutormanagement.entity.*;
import com.example.tutormanagement.exception.ResourceNotFoundException;
import com.example.tutormanagement.repository.*;
import com.example.tutormanagement.service.TuitionService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;

import java.time.LocalDate;
import java.time.YearMonth;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Executors;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/** Khoản đã thu phải được chốt; buổi chưa dạy không tính tiền; bấm thu đồng thời không lỗi. */
@SpringBootTest
@ActiveProfiles("test")
class TuitionSettlementIntegrationTests {
    @Autowired UserRepository users;
    @Autowired TeacherRepository teachers;
    @Autowired StudentRepository students;
    @Autowired ClassSessionRepository sessions;
    @Autowired TuitionPaymentRepository payments;
    @Autowired TuitionService tuition;

    // Tháng trước: mọi ngày đều đã qua, không phụ thuộc hôm nay là ngày mấy
    final YearMonth past = YearMonth.now().minusMonths(1);
    final YearMonth future = YearMonth.now().plusMonths(1);
    Long teacherId;
    Student student;

    @BeforeEach void setup() {
        var user = users.saveAndFlush(User.builder().email(UUID.randomUUID() + "@test.local")
                .password("unused").role(Role.TEACHER).build());
        var teacher = teachers.saveAndFlush(Teacher.builder().name("Teacher").user(user).build());
        teacherId = teacher.getId();
        student = students.saveAndFlush(Student.builder().name("Student").teacher(teacher).pricePerSession(200_000).build());
        addSession(past.atDay(3));
        addSession(past.atDay(10));
    }

    ClassSession addSession(LocalDate date) {
        return sessions.saveAndFlush(ClassSession.builder().student(student).sessionDate(date).duration(90).build());
    }

    void setPrice(int price) {
        var s = students.findById(student.getId()).orElseThrow();
        s.setPricePerSession(price);
        students.saveAndFlush(s);
    }

    TuitionResponse mark(YearMonth ym, boolean paid) {
        var req = new TuitionPaymentUpdateRequest();
        req.setPaid(paid);
        return tuition.markPaid(student.getId(), teacherId, ym.getYear(), ym.getMonthValue(), req);
    }

    /** Trang hồ sơ và trang tổng hợp phải luôn ra cùng số liệu. */
    TuitionResponse view(YearMonth ym) {
        var one = tuition.getForStudent(student.getId(), teacherId, ym.getYear(), ym.getMonthValue());
        var row = tuition.getSummaryForTeacher(teacherId, ym.getYear(), ym.getMonthValue()).get(0);
        assertThat(row).usingRecursiveComparison().isEqualTo(one);
        return one;
    }

    @Test void paidAmountSurvivesPriceChangeAndDeletedSession() {
        assertThat(mark(past, true).getTotalAmount()).isEqualTo(400_000);
        setPrice(350_000);
        sessions.deleteAll(sessions.findAllByStudentId(student.getId()).subList(0, 1));

        var after = view(past);
        assertThat(after.getTotalAmount()).isEqualTo(400_000);
        assertThat(after.getSessionCount()).isEqualTo(2);
        assertThat(after.getPricePerSession()).isEqualTo(200_000);
        assertThat(after.getUnbilledSessionCount()).isZero();
        // Bấm thu lần nữa cũng không tính lại
        assertThat(mark(past, true).getTotalAmount()).isEqualTo(400_000);
    }

    @Test void unpaidTuitionFollowsCurrentPriceAndCancelReturnsToIt() {
        mark(past, true);
        setPrice(300_000);
        var cancelled = mark(past, false);
        assertThat(cancelled.isPaid()).isFalse();
        assertThat(cancelled.getTotalAmount()).isEqualTo(600_000);
        assertThat(view(past).getTotalAmount()).isEqualTo(600_000);
    }

    @Test void futureSessionsAreReportedButNotCharged() {
        addSession(future.atDay(5));
        var next = view(future);
        assertThat(next.getSessionCount()).isZero();
        assertThat(next.getTotalAmount()).isZero();
        assertThat(next.getUpcomingSessionCount()).isEqualTo(1);

        addSession(LocalDate.now()); // buổi hôm nay được tính
        assertThat(view(YearMonth.now()).getSessionCount()).isEqualTo(1);
    }

    @Test void sessionsAddedAfterPaymentAreCollectedOnceAtCurrentPrice() {
        mark(past, true);
        setPrice(300_000);
        addSession(past.atDay(20));
        var pending = view(past);
        assertThat(pending.getTotalAmount()).isEqualTo(400_000);
        assertThat(pending.getUnbilledSessionCount()).isEqualTo(1);
        assertThat(pending.getUnbilledAmount()).isEqualTo(300_000);

        var collected = mark(past, true);
        assertThat(collected.getTotalAmount()).isEqualTo(700_000);
        assertThat(collected.getSessionCount()).isEqualTo(3);
        assertThat(collected.getPricePerSession()).isNull(); // nhiều mức giá
        assertThat(collected.getUnbilledSessionCount()).isZero();
        assertThat(mark(past, true).getTotalAmount()).isEqualTo(700_000);
    }

    @Test void legacyPaidRecordIsSettledOnceWithDisplayedAmount() {
        payments.saveAndFlush(TuitionPayment.builder().student(student).year(past.getYear())
                .month(past.getMonthValue()).paid(true).build());
        assertThat(view(past).getTotalAmount()).isEqualTo(400_000);
        assertThat(tuition.settleLegacyPayments()).isEqualTo(1);
        setPrice(500_000);
        assertThat(tuition.settleLegacyPayments()).isZero();
        assertThat(view(past).getTotalAmount()).isEqualTo(400_000);
    }

    @Test void concurrentConfirmationsCreateOnePayment() throws Exception {
        try (var pool = new AutoCloseablePool(4)) {
            var start = new CountDownLatch(1);
            var results = java.util.stream.IntStream.range(0, 4).mapToObj(i -> pool.executor.submit(() -> {
                start.await();
                return mark(past, true).getTotalAmount();
            })).toList();
            start.countDown();
            for (var result : results) assertThat(result.get()).isEqualTo(400_000);
        }
        assertThat(payments.findAllByStudentTeacherIdAndYearAndMonth(teacherId, past.getYear(), past.getMonthValue())).hasSize(1);
    }

    @Test void otherTeacherCannotConfirm() {
        var req = new TuitionPaymentUpdateRequest();
        req.setPaid(true);
        assertThatThrownBy(() -> tuition.markPaid(student.getId(), -1L, past.getYear(), past.getMonthValue(), req))
                .isInstanceOf(ResourceNotFoundException.class);
    }

    // ExecutorService chỉ AutoCloseable từ Java 19; dự án nhắm Java 17
    private record AutoCloseablePool(java.util.concurrent.ExecutorService executor) implements AutoCloseable {
        AutoCloseablePool(int size) { this(Executors.newFixedThreadPool(size)); }
        @Override public void close() { executor.shutdownNow(); }
    }
}
