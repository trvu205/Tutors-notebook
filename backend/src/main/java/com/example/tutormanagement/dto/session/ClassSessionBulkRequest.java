package com.example.tutormanagement.dto.session;

import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;
import lombok.Getter;
import lombok.Setter;

import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;

// Ghi nhiều buổi học một lần cho 1 học sinh: cùng giờ, thời lượng, môn, ghi chú — khác nhau ở ngày.
@Getter
@Setter
public class ClassSessionBulkRequest {

    @NotEmpty(message = "Chọn ít nhất 1 ngày học")
    @Size(max = 100, message = "Tối đa 100 buổi mỗi lần")
    private List<@NotNull LocalDate> sessionDates;

    private LocalTime startTime;

    @NotNull(message = "Thời lượng buổi học không được để trống")
    @Positive(message = "Thời lượng buổi học phải lớn hơn 0 phút")
    private Integer duration;

    @Size(max = 1000, message = "Ghi chú tối đa 1000 ký tự")
    private String note;

    private Long subjectId;
}
