package com.example.tutormanagement.dto.account;

// Đổi mật khẩu xong mọi token cũ bị thu hồi -> trả token mới để phiên đang dùng không bị đăng xuất
public record ChangePasswordResponse(String accessToken) {
}
