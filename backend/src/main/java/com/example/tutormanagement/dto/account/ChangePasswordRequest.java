package com.example.tutormanagement.dto.account;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.Getter;
import lombok.Setter;

// Đổi mật khẩu của chính người đang đăng nhập (TEACHER hoặc STUDENT)
@Getter
@Setter
public class ChangePasswordRequest {

    @NotBlank(message = "Vui lòng nhập mật khẩu hiện tại")
    private String currentPassword;

    // Cùng quy tắc với lúc đăng ký (RegisterRequest): tối thiểu 8 ký tự (chỉ áp dụng mật khẩu MỚI)
    @NotBlank(message = "Vui lòng nhập mật khẩu mới")
    @Size(min = 8, max = 100, message = "Mật khẩu mới từ 8 đến 100 ký tự")
    private String newPassword;
}
