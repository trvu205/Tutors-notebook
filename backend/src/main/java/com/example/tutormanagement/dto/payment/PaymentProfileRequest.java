package com.example.tutormanagement.dto.payment;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import lombok.Getter;
import lombok.Setter;

// Thông tin giáo viên in trên phiếu học phí. Ảnh QR tải lên qua endpoint riêng (multipart).
@Getter
@Setter
public class PaymentProfileRequest {

    @NotBlank(message = "Tên hiển thị trên phiếu không được để trống")
    @Size(max = 100, message = "Tên hiển thị tối đa 100 ký tự")
    private String displayName;

    @NotBlank(message = "Số điện thoại không được để trống")
    @Pattern(regexp = "^[0-9+\\-\\s]{8,15}$", message = "Số điện thoại không hợp lệ")
    private String phone;

    @Size(max = 100, message = "Tên ngân hàng tối đa 100 ký tự")
    private String bankName;

    @Pattern(regexp = "^$|^[0-9A-Za-z\\-\\s]{4,30}$", message = "Số tài khoản không hợp lệ")
    private String bankAccountNo;

    @Size(max = 100, message = "Tên chủ tài khoản tối đa 100 ký tự")
    private String bankAccountName;

    @Size(max = 500, message = "Câu kết tối đa 500 ký tự")
    private String closingNote;
}
