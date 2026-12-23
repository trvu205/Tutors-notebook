package com.example.tutormanagement.dto.student;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Past;
import jakarta.validation.constraints.Size;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import lombok.Getter;
import lombok.Setter;

import java.time.LocalDate;
import java.util.List;

@Getter
@Setter
public class StudentRequest {

    @NotBlank(message = "Tên học sinh không được để trống")
    @Size(max = 100, message = "Tên học sinh tối đa 100 ký tự")
    private String name;

    @Past(message = "Ngày sinh phải là một ngày trong quá khứ")
    private LocalDate dateOfBirth;

    @Pattern(regexp = "^$|^[0-9+\\-\\s]{8,15}$", message = "Số điện thoại không hợp lệ")
    private String phone;

    @Size(max = 255, message = "Địa chỉ tối đa 255 ký tự")
    private String address;

    // Không @NotNull -> cho phép để trống lúc mới tạo học sinh, đặt giá sau cũng được.
    @Min(value = 0, message = "Giá tiền không được âm")
    private Integer pricePerSession;

    @Size(max = 100, message = "Chọn tối đa 100 môn học")
    private List<@NotNull @Positive Long> subjectIds;
}
