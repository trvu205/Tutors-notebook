package com.example.tutormanagement.dto.session;

import lombok.Builder;
import lombok.Getter;

import java.time.LocalDate;
import java.util.List;

// created: các buổi vừa tạo; skippedDates: ngày bị bỏ qua vì đã có buổi cùng ngày + cùng giờ bắt đầu
@Getter
@Builder
public class ClassSessionBulkResponse {
    private List<ClassSessionResponse> created;
    private List<LocalDate> skippedDates;
}
