package com.example.tutormanagement.dto.score;

import com.example.tutormanagement.entity.ScoreSource;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.Getter;
import lombok.Setter;

import java.math.BigDecimal;
import java.time.LocalDate;

/** Tạo/sửa điểm nhập tay. Ngày kiểm tra không được ở tương lai (kiểm tra ở ScoreService). */
@Getter
@Setter
public class ScoreRecordRequest {

    @NotNull(message = "Chưa chọn học sinh")
    private Long studentId;

    // Không bắt buộc — môn phải thuộc giáo viên đang đăng nhập
    private Long subjectId;

    @NotBlank(message = "Tên bài kiểm tra không được để trống")
    @Size(max = 255, message = "Tên bài tối đa 255 ký tự")
    private String title;

    @NotNull(message = "Chưa chọn ngày kiểm tra")
    private LocalDate testDate;

    @NotNull(message = "Chưa chọn loại bài")
    private ScoreSource source;

    @NotNull(message = "Điểm không được để trống")
    @DecimalMin(value = "0", message = "Điểm tối thiểu là 0")
    @DecimalMax(value = "10", message = "Điểm tối đa là 10")
    @Digits(integer = 2, fraction = 2, message = "Điểm có tối đa 2 chữ số thập phân (VD 8.25)")
    private BigDecimal score;

    @Size(max = 1000, message = "Nhận xét tối đa 1000 ký tự")
    private String comment;
}
