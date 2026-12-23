/**
 * ============================================================
 * FILE: frontend/src/api/sessionApi.js (Class Session API Client)
 * ============================================================
 * 🎯 CHỨC NĂNG:
 *    - Quản lý nhật ký và lịch dạy các buổi học:
 *      + `getAllForTeacher()`: Lấy toàn bộ buổi học của giáo viên (dùng để vẽ Thời khóa biểu tuần).
 *      + `getAllForStudent(studentId)`: Lấy các buổi học của một học sinh cụ thể (hiển thị trong tab Buổi học).
 *      + `create(studentId, data)`: Điểm danh / ghi nhận buổi học mới (ngày học, thời lượng, ghi chú bài giảng).
 *      + `createBulk(studentId, data)`: Ghi nhiều ngày một lần (cùng giờ, thời lượng, môn học).
 *      + `update(id, data)`: Sửa thông tin buổi học đã ghi nhận.
 *      + `delete(id)`: Hủy / xóa buổi học.
 *      + `getAllForCurrentStudent()`: Học sinh tự xem lịch sử học của mình.
 *
 * 🔗 MỐI QUAN HỆ & LUỒNG DỮ LIỆU:
 *    - Nhận vào từ: axiosClient.js (gửi request đến /api/sessions hoặc /api/students/{id}/sessions).
 *    - Cung cấp cho: TeacherSessionsOverview.jsx, SessionsTab.jsx, ClassSessionForm.jsx, StudentSessionsHistory.jsx.
 *    - Luồng dữ liệu: Giáo viên thêm buổi học ➔ sessionApi ➔ SessionController (BE) ➔ Lưu DB & Tự động cộng dồn số buổi vào học phí tháng.
 * ============================================================
 */
import axiosClient from "./axiosClient";

export const sessionApi = {
  getAllForStudent: (studentId) => axiosClient.get(`/students/${studentId}/sessions`),
  create: (studentId, data) => axiosClient.post(`/students/${studentId}/sessions`, data),
  // Ghi nhiều buổi một lần: data.sessionDates = ["2026-11-03", ...] -> { created: [...], skippedDates: [...] }
  createBulk: (studentId, data) => axiosClient.post(`/students/${studentId}/sessions/bulk`, data),
  update: (id, data) => axiosClient.put(`/sessions/${id}`, data),

  // STUDENT tự xem lịch sử buổi học của mình
  getAllForCurrentStudent: () => axiosClient.get("/student/sessions"),

  // TEACHER xem tất cả buổi học của mọi học sinh mình phụ trách
  getAllForTeacher: () => axiosClient.get("/sessions"),

  delete: (id) => axiosClient.delete(`/sessions/${id}`),
};
