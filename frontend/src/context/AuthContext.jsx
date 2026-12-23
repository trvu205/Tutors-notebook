/**
 * ============================================================
 * FILE: frontend/src/context/AuthContext.jsx (Authentication Context)
 * ============================================================
 * 🎯 CHỨC NĂNG:
 *    - Quản trị toàn bộ trạng thái xác thực và phiên làm việc của người dùng.
 *    - Lưu trữ thông tin đăng nhập (JWT accessToken, userId, role, name, teacherId, studentId) vào localStorage.
 *    - Cung cấp hook tiện ích `useAuth()` cho các component lấy:
 *      + `auth`: Đối tượng chứa thông tin tài khoản hiện tại.
 *      + `isAuthenticated`: boolean kiểm tra đã đăng nhập hay chưa.
 *      + `role`: Vai trò người dùng ("TEACHER" hoặc "STUDENT").
 *      + `login(data)`: Hàm lưu token và kích hoạt phiên đăng nhập mới.
 *      + `logout()`: Xóa token và hủy phiên làm việc.
 *
 * 🔗 MỐI QUAN HỆ & LUỒNG DỮ LIỆU:
 *    - Nhận vào từ: localStorage (khi khởi động hoặc F5) và authApi (khi gọi Login/Register thành công).
 *    - Cung cấp cho: ProtectedRoute, App.jsx, TeacherLayout, StudentLayout, Login.jsx, Register.jsx.
 *    - Luồng dữ liệu: Đăng nhập thành công ➔ Gọi login(data) ➔ Lưu localStorage & cập nhật State ➔ App tự động chuyển sang trang Dashboard tương ứng.
 * ============================================================
 */
import { createContext, useContext, useEffect, useState } from "react";
import { readStoredAuth, tokenExpiresAt } from "../utils/authStorage";

const AuthContext = createContext(null);


export function AuthProvider({ children }) {
  const [auth, setAuth] = useState(readStoredAuth);

  useEffect(() => {
    const sync = (event) => { if (event.key === "auth" || event.key === null) setAuth(readStoredAuth()); };
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, []);

  // Tự đăng xuất đúng lúc JWT hết hạn (tab để mở qua đêm) thay vì đợi request kế tiếp bị 401.
  useEffect(() => {
    const expiresAt = auth ? tokenExpiresAt(auth.accessToken) : null;
    if (expiresAt === null) return undefined;
    const timer = setTimeout(() => {
      // readStoredAuth() bỏ qua token đã hết hạn; nếu tab khác vừa đăng nhập lại thì giữ phiên mới đó
      const current = readStoredAuth();
      if (!current) localStorage.removeItem("auth");
      setAuth(current);
    }, Math.min(Math.max(expiresAt - Date.now() + 1000, 0), 2_147_000_000));
    return () => clearTimeout(timer);
  }, [auth]);

  // data = LoginResponse trả về từ backend (accessToken, userId, role, name, teacherId, studentId)
  const login = (data) => {
    localStorage.setItem("auth", JSON.stringify(data));
    setAuth(data);
  };

  const logout = () => {
    localStorage.removeItem("auth");
    setAuth(null);
  };

  const value = {
    auth,
    isAuthenticated: !!auth,
    role: auth?.role ?? null,
    login,
    logout,
  };

  return <AuthContext.Provider key={auth?.userId ?? "guest"} value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth phải được dùng bên trong AuthProvider");
  return ctx;
}
