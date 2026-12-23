/**
 * ============================================================
 * FILE: frontend/src/api/accountApi.js (Account API Client)
 * ============================================================
 * 🎯 CHỨC NĂNG:
 *    - Tài khoản đăng nhập của chính người dùng (cả giáo viên và học sinh):
 *      + `get()`: Tên đăng nhập + vai trò.
 *      + `changePassword(currentPassword, newPassword)`: Đổi mật khẩu.
 *
 * 🔗 MỐI QUAN HỆ & LUỒNG DỮ LIỆU:
 *    - Nhận vào từ: axiosClient.js (gửi request đến /api/account).
 *    - Cung cấp cho: components/ChangePasswordForm.jsx.
 *    - Luồng: Form đổi mật khẩu ➔ accountApi ➔ AccountController (BE) ➔ cập nhật users.password (BCrypt).
 * ============================================================
 */
import axiosClient from "./axiosClient";

export const accountApi = {
  get: () => axiosClient.get("/account"),
  changePassword: (currentPassword, newPassword) =>
    axiosClient.put("/account/password", { currentPassword, newPassword }),
};
