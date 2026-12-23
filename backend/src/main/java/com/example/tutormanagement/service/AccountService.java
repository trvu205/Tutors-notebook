/**
 * ============================================================
 * FILE: backend/src/main/java/com/example/tutormanagement/service/AccountService.java
 * ============================================================
 * 🎯 CHỨC NĂNG:
 *    - Tài khoản đăng nhập của chính người đang gọi API (dùng chung TEACHER và STUDENT):
 *      + Xem tên đăng nhập.
 *      + Đổi mật khẩu: phải nhập đúng mật khẩu hiện tại; mật khẩu mới phải khác mật khẩu cũ.
 *    - Trước đây học sinh chỉ dùng được mật khẩu ngẫu nhiên giáo viên cấp, không tự đổi được.
 *
 * 🔗 MỐI QUAN HỆ & LUỒNG DỮ LIỆU:
 *    - Nhận vào từ: AccountController (userId lấy từ CurrentUserProvider.getCurrentUserId()).
 *    - Gọi: UserRepository, PasswordEncoder (BCrypt — cùng bean với AuthService).
 *    - Đổi mật khẩu tăng User.tokenVersion (TokenVersionService) -> token cũ trên mọi thiết bị hết hiệu lực;
 *      AccountController phát token mới cho phiên hiện tại để người dùng không bị đăng xuất.
 * ============================================================
 */
package com.example.tutormanagement.service;

import com.example.tutormanagement.dto.account.AccountResponse;
import com.example.tutormanagement.dto.account.ChangePasswordRequest;
import com.example.tutormanagement.entity.User;
import com.example.tutormanagement.exception.BadRequestException;
import com.example.tutormanagement.exception.ResourceNotFoundException;
import com.example.tutormanagement.repository.UserRepository;
import com.example.tutormanagement.security.TokenVersionService;
import lombok.RequiredArgsConstructor;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;

@Service
@RequiredArgsConstructor
@Transactional
public class AccountService {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final TokenVersionService tokenVersionService;

    @Transactional(readOnly = true)
    public AccountResponse get(Long userId) {
        User user = findUser(userId);
        return AccountResponse.builder().username(user.getEmail()).role(user.getRole()).build();
    }

    /**
     * Đổi mật khẩu và thu hồi mọi token cũ của tài khoản (thiết bị khác bị đăng xuất).
     * Trả về tokenVersion mới để controller phát token mới cho chính phiên đang đổi mật khẩu.
     */
    public int changePassword(Long userId, ChangePasswordRequest req) {
        // BCrypt chỉ nhận tối đa 72 byte (tiếng Việt có dấu dễ vượt dù < 72 ký tự) -> báo 400 thay vì lỗi 500
        if (exceedsBcryptLimit(req.getNewPassword())) {
            throw new BadRequestException("Mật khẩu mới vượt quá độ dài cho phép.");
        }
        User user = userRepository.findForPasswordChange(userId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy tài khoản"));
        if (exceedsBcryptLimit(req.getCurrentPassword())
                || !passwordEncoder.matches(req.getCurrentPassword(), user.getPassword())) {
            throw new BadRequestException("Mật khẩu hiện tại không đúng");
        }
        if (req.getNewPassword().equals(req.getCurrentPassword())) {
            throw new BadRequestException("Mật khẩu mới phải khác mật khẩu hiện tại");
        }
        user.setPassword(passwordEncoder.encode(req.getNewPassword()));
        return tokenVersionService.revokeAll(user);
    }

    private static boolean exceedsBcryptLimit(String password) {
        return password.getBytes(StandardCharsets.UTF_8).length > 72;
    }

    private User findUser(Long userId) {
        return userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy tài khoản"));
    }
}
