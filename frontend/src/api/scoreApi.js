/**
 * ============================================================
 * FILE: frontend/src/api/scoreApi.js (Điểm số API)
 * ============================================================
 * 🎯 CHỨC NĂNG:
 *    - Bảng điểm gộp: điểm bài tập đã chấm (tự lấy) + điểm giáo viên nhập tay
 *      (kiểm tra tại buổi học / kiểm tra ở trường).
 *      + `getAll(studentId?)`: TEACHER — bỏ trống studentId để lấy toàn bộ học sinh.
 *      + `create / update / remove`: TEACHER nhập, sửa, xóa điểm tay.
 *      + `getMine()`: STUDENT xem điểm của chính mình.
 *
 * 🔗 MỐI QUAN HỆ & LUỒNG DỮ LIỆU:
 *    - Nhận vào từ: axiosClient.js ➔ ScoreController (BE) `/api/scores`, `/api/student/scores`.
 *    - Cung cấp cho: pages/teacher/ScoresPage.jsx, pages/teacher/ScoresTab.jsx, pages/student/StudentScores.jsx.
 * ============================================================
 */
import axiosClient from "./axiosClient";

export const scoreApi = {
  getAll: (studentId) => axiosClient.get("/scores", { params: studentId ? { studentId } : {} }),
  create: (data) => axiosClient.post("/scores", data),
  update: (id, data) => axiosClient.put(`/scores/${id}`, data),
  remove: (id) => axiosClient.delete(`/scores/${id}`),
  getMine: () => axiosClient.get("/student/scores"),
};
