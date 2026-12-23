/**
 * ============================================================
 * FILE: frontend/src/App.jsx (Routing Central)
 * ============================================================
 * 🎯 CHỨC NĂNG:
 *    - Trung tâm định tuyến (Router Hub) của toàn bộ ứng dụng web.
 *    - Phân chia 3 khu vực truy cập chính:
 *      1. Public Routes: /login, /register (Đăng nhập, Đăng ký).
 *      2. Teacher Routes (/teacher/*): Bọc trong ProtectedRoute role="TEACHER" & TeacherLayout.
 *      3. Student Routes (/student/*): Bọc trong ProtectedRoute role="STUDENT" & StudentLayout.
 *    - Xử lý RootRedirect (/): Tự động chuyển hướng người dùng vào Dashboard tương ứng theo vai trò (TEACHER hay STUDENT).
 *
 * 🔗 MỐI QUAN HỆ & LUỒNG DỮ LIỆU:
 *    - Nhận vào từ: AuthContext (lấy isAuthenticated, role), ProtectedRoute, các Layouts và Pages.
 *    - Cung cấp cho: main.jsx render ra màn hình ứng dụng.
 *    - Luồng dữ liệu: URL trên trình duyệt ➔ App.jsx khớp Route ➔ Kiểm tra quyền qua ProtectedRoute ➔ Render Layout + Page con.
 * ============================================================
 */
import { Routes, Route, Navigate } from "react-router-dom";
import { lazy, Suspense } from "react";
import { LoadingState } from "./components/ui";
import { useAuth } from "./context/AuthContext";
import ProtectedRoute from "./routes/ProtectedRoute";
import Login from "./pages/auth/Login";
import Register from "./pages/auth/Register";

const HOME_BY_ROLE = {
  TEACHER: "/teacher/dashboard",
  STUDENT: "/student/dashboard",
};
const HelpCenter = lazy(() => import("./pages/HelpCenter"));
const TeacherLayout = lazy(() => import("./layouts/TeacherLayout"));
const StudentLayout = lazy(() => import("./layouts/StudentLayout"));
const TeacherDashboard = lazy(() => import("./pages/teacher/TeacherDashboard"));
const StudentsList = lazy(() => import("./pages/teacher/StudentsList"));
const StudentDetail = lazy(() => import("./pages/teacher/StudentDetail"));
const AssignmentsOverview = lazy(() => import("./pages/teacher/AssignmentsOverview"));
const TeacherSessionsOverview = lazy(() => import("./pages/teacher/TeacherSessionsOverview"));
const TuitionSummary = lazy(() => import("./pages/teacher/TuitionSummary"));
const TeacherSettings = lazy(() => import("./pages/teacher/TeacherSettings"));
const TeacherAccount = lazy(() => import("./pages/teacher/TeacherAccount"));
const AssignmentDetail = lazy(() => import("./pages/teacher/AssignmentDetail"));
const ScoresPage = lazy(() => import("./pages/teacher/ScoresPage"));
const StudentDashboard = lazy(() => import("./pages/student/StudentDashboard"));
const StudentProfile = lazy(() => import("./pages/student/StudentProfile"));
const StudentAssignmentsList = lazy(() => import("./pages/student/StudentAssignmentsList"));
const StudentAssignmentDetail = lazy(() => import("./pages/student/StudentAssignmentDetail"));
const StudentSessionsHistory = lazy(() => import("./pages/student/StudentSessionsHistory"));
const StudentCommentsList = lazy(() => import("./pages/student/StudentCommentsList"));
const StudentScores = lazy(() => import("./pages/student/StudentScores"));

function RootRedirect() {
  const { isAuthenticated, role } = useAuth();
  return <Navigate to={isAuthenticated ? HOME_BY_ROLE[role] : "/login"} replace />;
}

// Phiên còn hạn: mở lại /login hoặc /register không cần gửi đăng nhập lần nữa.
// Các API vẫn kiểm tra JWT ở backend; phiên bị thu hồi sẽ được xử lý như trước.
function GuestRoute({ children }) {
  const { isAuthenticated, role } = useAuth();
  return isAuthenticated ? <Navigate to={HOME_BY_ROLE[role]} replace /> : children;
}

function App() {
  return (
    <Routes>
      <Route path="/" element={<RootRedirect />} />
      <Route path="/login" element={<GuestRoute><Login /></GuestRoute>} />
      <Route path="/register" element={<GuestRoute><Register /></GuestRoute>} />

      <Route
        path="/teacher"
        element={
          <ProtectedRoute allowedRoles={["TEACHER"]}>
            <Suspense fallback={<LoadingState />}><TeacherLayout /></Suspense>
          </ProtectedRoute>
        }
      >
        <Route index element={<Navigate to="dashboard" replace />} />
        <Route path="dashboard" element={<TeacherDashboard />} />
        <Route path="students" element={<StudentsList />} />
        <Route path="students/:id" element={<StudentDetail />} />
        <Route path="subjects" element={<Navigate to="/teacher/students" replace />} />
        <Route path="help" element={<HelpCenter />} />
        <Route path="assignments" element={<AssignmentsOverview />} />
        <Route path="sessions" element={<TeacherSessionsOverview />} />
        <Route path="tuition" element={<TuitionSummary />} />
        <Route path="settings" element={<TeacherSettings />} />
        <Route path="account" element={<TeacherAccount />} />
        <Route path="assignments/:id" element={<AssignmentDetail />} />
        <Route path="scores" element={<ScoresPage />} />
      </Route>

      <Route
        path="/student"
        element={
          <ProtectedRoute allowedRoles={["STUDENT"]}>
            <Suspense fallback={<LoadingState />}><StudentLayout /></Suspense>
          </ProtectedRoute>
        }
      >
        <Route index element={<Navigate to="dashboard" replace />} />
        <Route path="dashboard" element={<StudentDashboard />} />
        <Route path="profile" element={<StudentProfile />} />
        <Route path="assignments" element={<StudentAssignmentsList />} />
        <Route path="assignments/:id" element={<StudentAssignmentDetail />} />
        <Route path="sessions" element={<StudentSessionsHistory />} />
        <Route path="comments" element={<StudentCommentsList />} />
        <Route path="scores" element={<StudentScores />} />
      </Route>

      <Route path="*" element={<RootRedirect />} />
    </Routes>
  );
}

export default App;
