/**
 * ============================================================
 * FILE: frontend/src/api/studentApi.js (Student Data API Client)
 * ============================================================
 * 🎯 CHỨC NĂNG:
 *    - Tập hợp tất cả các lời gọi HTTP liên quan đến quản lý học sinh:
 *      + `getAll()`: Lấy danh sách học sinh của giáo viên hiện tại.
 *      + `getById(id)`: Lấy thông tin chi tiết một học sinh.
 *      + `create(data)`: Thêm học sinh mới (tên, SĐT phụ huynh, học phí...).
 *      + `update(id, data)` / `delete(id)`: Chỉnh sửa / Xóa học sinh.
 *      + `createAccount(id)`: Tự động cấp tài khoản đăng nhập cho học sinh.
 *      + `resetAccountPassword(id)`: Cấp lại mật khẩu khi học sinh quên.
 *      + `updateSubjects(id, subjectIds)`: Cập nhật danh sách môn học sinh theo học.
 *      + `getProfile()`: Học sinh tự lấy thông tin hồ sơ của chính mình.
 *
 * 🔗 MỐI QUAN HỆ & LUỒNG DỮ LIỆU:
 *    - Nhận vào từ: axiosClient.js (gửi request đến /api/students và /api/student/profile).
 *    - Cung cấp cho: StudentsList.jsx, StudentDetail.jsx, StudentForm.jsx, StudentProfile.jsx.
 *    - Luồng dữ liệu: Trang quản lý học sinh ➔ studentApi ➔ axiosClient ➔ StudentController (Backend) ➔ MySQL.
 * ============================================================
 */
import axiosClient from "./axiosClient";

export const studentApi = {
  getAll: () => axiosClient.get("/students"),
  getById: (id) => axiosClient.get(`/students/${id}`),
  create: (data) => axiosClient.post("/students", data),
  update: (id, data) => axiosClient.put(`/students/${id}`, data),
  delete: (id) => axiosClient.delete(`/students/${id}`),
  createAccount: (id) => axiosClient.post(`/students/${id}/account`),
  // Học sinh quên mật khẩu -> cấp mật khẩu ngẫu nhiên mới (tên đăng nhập giữ nguyên)
  resetAccountPassword: (id) => axiosClient.post(`/students/${id}/account/reset-password`),
  updateSubjects: (id, subjectIds, subjectColors) => axiosClient.put(`/students/${id}/subjects`, { subjectIds, subjectColors }),

  // STUDENT tự xem hồ sơ của mình — studentId lấy từ JWT ở backend, không cần truyền id
  getProfile: () => axiosClient.get("/student/profile"),
};
