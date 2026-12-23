/**
 * ============================================================
 * FILE: frontend/src/routes/ProtectedRoute.jsx (Route Guard)
 * ============================================================
 * 🎯 CHỨC NĂNG:
 *    - Bảo vệ các đường dẫn nhạy cảm (Private Routes) khỏi truy cập trái phép.
 *    - Thực hiện 2 lớp bảo vệ:
 *      1. Chưa đăng nhập (!isAuthenticated): Chuyển hướng ngay về trang /login.
 *      2. Sai phân quyền (!allowedRoles.includes(role)): Chuyển hướng về đúng Dashboard tương ứng (tránh trường hợp Student cố tình gõ URL của Teacher).
 *
 * 🔗 MỐI QUAN HỆ & LUỒNG DỮ LIỆU:
 *    - Nhận vào từ: AuthContext (lấy isAuthenticated, role), props (children, allowedRoles).
 *    - Cung cấp cho: App.jsx (bọc lấy TeacherLayout và StudentLayout).
 *    - Luồng dữ liệu: Yêu cầu truy cập URL ➔ ProtectedRoute thẩm định Token & Role ➔ Cho phép render (children) hoặc đá ra ngoài (Navigate).
 * ============================================================
 */
import { Navigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

const HOME_BY_ROLE = {
  TEACHER: "/teacher/dashboard",
  STUDENT: "/student/dashboard",
};

// allowedRoles không truyền -> chỉ cần đăng nhập (không phân biệt role)
export default function ProtectedRoute({ children, allowedRoles }) {
  const { isAuthenticated, role } = useAuth();

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  if (allowedRoles && !allowedRoles.includes(role)) {
    // Đăng nhập rồi nhưng sai role (VD: student vào trang teacher) -> đá về đúng trang của họ
    return <Navigate to={HOME_BY_ROLE[role]} replace />;
  }

  return children;
}