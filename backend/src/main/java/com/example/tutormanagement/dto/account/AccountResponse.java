package com.example.tutormanagement.dto.account;

import com.example.tutormanagement.entity.Role;
import lombok.Builder;
import lombok.Getter;

// Thông tin đăng nhập hiển thị cho chính chủ: học sinh thường quên tên đăng nhập giáo viên cấp
@Getter
@Builder
public class AccountResponse {
    private String username; // cột users.email (giáo viên: email; học sinh: tên đăng nhập tự sinh)
    private Role role;
}
