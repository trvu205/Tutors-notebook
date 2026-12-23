/**
 * ============================================================
 * FILE: backend/src/main/java/com/example/tutormanagement/controller/AccountController.java
 * ============================================================
 * 🎯 CHỨC NĂNG (cần đăng nhập, cả TEACHER và STUDENT):
 *    + `GET /api/account`: Tên đăng nhập + vai trò của chính mình.
 *    + `PUT /api/account/password`: Đổi mật khẩu (nhập mật khẩu hiện tại + mật khẩu mới).
 *      Trả `{accessToken}` mới: mọi token cũ bị thu hồi, phiên hiện tại dùng token mới để không bị đăng xuất.
 *    - Không đặt dưới /api/auth/** vì nhánh đó permitAll trong SecurityConfig.
 *
 * 🔗 MỐI QUAN HỆ & LUỒNG DỮ LIỆU:
 *    - Nhận vào từ: accountApi.js (Frontend: ChangePasswordForm trong Hồ sơ học sinh / Tài khoản giáo viên).
 *    - Gọi: AccountService.
 * ============================================================
 */
package com.example.tutormanagement.controller;

import com.example.tutormanagement.dto.account.AccountResponse;
import com.example.tutormanagement.dto.account.ChangePasswordRequest;
import com.example.tutormanagement.dto.account.ChangePasswordResponse;
import com.example.tutormanagement.security.AppUserPrincipal;
import com.example.tutormanagement.security.CurrentUserProvider;
import com.example.tutormanagement.security.JwtService;
import com.example.tutormanagement.service.AccountService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/account")
@RequiredArgsConstructor
public class AccountController {

    private final AccountService accountService;
    private final CurrentUserProvider currentUserProvider;
    private final JwtService jwtService;

    @GetMapping
    public ResponseEntity<AccountResponse> get() {
        return ResponseEntity.ok(accountService.get(currentUserProvider.getCurrentUserId()));
    }

    @PutMapping("/password")
    public ResponseEntity<ChangePasswordResponse> changePassword(@Valid @RequestBody ChangePasswordRequest request,
                                                                 @AuthenticationPrincipal AppUserPrincipal principal) {
        int newVersion = accountService.changePassword(principal.userId(), request);
        // Token cũ (kể cả của phiên này) đã bị thu hồi -> cấp token mới cùng quyền cho phiên hiện tại
        String token = jwtService.generateToken(principal.userId(), principal.role(),
                principal.teacherId(), principal.studentId(), newVersion);
        return ResponseEntity.ok(new ChangePasswordResponse(token));
    }
}
