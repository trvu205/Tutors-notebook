package com.example.tutormanagement.dto.session;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;
import lombok.Getter;
import lombok.Setter;

import java.time.LocalDate;
import java.time.LocalTime;

@Getter
@Setter
public class ClassSessionRequest {

    @NotNull(message = "Ngày học không được để trống")
    private LocalDate sessionDate;

    // Không bắt buộc, định dạng "HH:mm"
    private LocalTime startTime;

    @NotNull(message = "Thời lượng buổi học không được để trống")
    @Positive(message = "Thời lượng buổi học phải lớn hơn 0 phút")
    private Integer duration;

    @Size(max = 1000, message = "Ghi chú tối đa 1000 ký tự")
    private String note;

    // Không bắt buộc — id môn học (phải thuộc giáo viên hiện tại)
    private Long subjectId;
}
