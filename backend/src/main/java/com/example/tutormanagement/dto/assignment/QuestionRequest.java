package com.example.tutormanagement.dto.assignment;

import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.Getter;
import lombok.Setter;

import java.math.BigDecimal;

/** Một câu hỏi trong đề có cấu trúc gửi lên khi giao/sửa bài (giáo viên đã duyệt bản nháp AI hoặc tự nhập). */
@Getter
@Setter
public class QuestionRequest {

    @NotBlank(message = "Nội dung câu hỏi không được để trống")
    @Size(max = 2000, message = "Nội dung câu hỏi tối đa 2000 ký tự")
    private String content;

    @NotNull(message = "Điểm của câu hỏi không được để trống")
    @DecimalMin(value = "0.25", message = "Điểm mỗi câu tối thiểu 0,25")
    @DecimalMax(value = "10", message = "Điểm mỗi câu tối đa 10")
    @Digits(integer = 2, fraction = 2, message = "Điểm có tối đa 2 chữ số thập phân")
    private BigDecimal points;

    @Size(max = 160, message = "Kỹ năng tối đa 160 ký tự")
    private String skill;

    @Size(max = 2000, message = "Đáp án tối đa 2000 ký tự")
    private String answer;

    @Size(max = 2000, message = "Lời giải/hướng dẫn chấm tối đa 2000 ký tự")
    private String explanation;
}
