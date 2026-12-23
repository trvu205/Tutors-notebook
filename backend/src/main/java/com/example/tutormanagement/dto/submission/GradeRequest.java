package com.example.tutormanagement.dto.submission;

import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.Getter;
import lombok.Setter;

import java.math.BigDecimal;

@Getter
@Setter
public class GradeRequest {

    @NotNull(message = "Điểm không được để trống")
    @DecimalMin(value = "0", message = "Điểm tối thiểu là 0")
    @DecimalMax(value = "10", message = "Điểm tối đa là 10")
    @Digits(integer = 2, fraction = 2, message = "Điểm có tối đa 2 chữ số thập phân (VD 8.25)")
    private BigDecimal score;

    @Size(max = 2000, message = "Nhận xét tối đa 2000 ký tự")
    private String feedback;
}
