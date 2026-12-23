package com.example.tutormanagement.dto.tuition;

import lombok.Builder;
import lombok.Getter;

import java.time.LocalDateTime;

@Getter
@Builder
public class TuitionResponse {
    private Long studentId;
    private String studentName;
    private Integer year;
    private Integer month;
    // Chưa thu: tính theo các buổi đến hết hôm nay và giá hiện tại. Đã thu: số liệu chốt lúc thu.
    private long sessionCount;
    private Integer pricePerSession; // null nếu chưa đặt giá, hoặc đã thu theo nhiều mức giá
    private long totalAmount;
    private long upcomingSessionCount; // buổi sau hôm nay trong tháng, chưa tính tiền (0 nếu đã thu đủ)
    private long unbilledSessionCount; // buổi dạy thêm sau khi đã chốt thu, chưa thu tiền
    private long unbilledAmount;
    private boolean paid;
    private LocalDateTime paidAt;
}