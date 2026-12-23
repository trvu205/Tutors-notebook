/**
 * ============================================================
 * FILE: frontend/src/api/assignmentApi.js (Assignment API Client)
 * ============================================================
 * 🎯 CHỨC NĂNG:
 *    - Quản lý vòng đời bài tập về nhà giữa Giáo viên và Học sinh:
 *      + `create(studentId, data)`: Giáo viên giao bài tập mới (tiêu đề, hạn nộp, đính kèm file đề bài PDF/ảnh).
 *      + `getAllForTeacher(pendingOnly)`: Lấy toàn bộ bài tập (hoặc chỉ lọc bài đang chờ chấm).
 *      + `getById(id)` / `update(id, data)` / `delete(id)`: Xem chi tiết, chỉnh sửa hoặc xóa bài tập.
 *      + `getAllForCurrentStudent()`: Học sinh xem danh sách bài được giao.
 *      + `getByIdForCurrentStudent(id)`: Học sinh xem đề bài và nộp bài làm.
 *
 * 🔗 MỐI QUAN HỆ & LUỒNG DỮ LIỆU:
 *    - Nhận vào từ: axiosClient.js (gửi request đến /api/assignments hoặc /api/student/assignments).
 *    - Cung cấp cho: AssignmentsOverview.jsx, AssignmentDetail.jsx, AssignmentsTab.jsx, StudentAssignmentsList.jsx, StudentAssignmentDetail.jsx.
 *    - Luồng dữ liệu: Giao bài tập ➔ assignmentApi ➔ AssignmentController (BE) ➔ Gửi thông báo đến học sinh.
 * ============================================================
 */
import axiosClient from "./axiosClient.js";

export const assignmentApi = {
  getAllForStudent: (studentId) => axiosClient.get(`/students/${studentId}/assignments`),
  create: (studentId, { file, ...data }) => {
    if (!file) return axiosClient.post(`/students/${studentId}/assignments`, data);
    const form = new FormData();
    form.append("assignment", new Blob([JSON.stringify(data)], { type: "application/json" }));
    form.append("file", file);
    return axiosClient.post(`/students/${studentId}/assignments`, form, {
      headers: { "Content-Type": undefined },
    });
  },
  getById: (id) => axiosClient.get(`/assignments/${id}`),
  update: (id, data) => axiosClient.put(`/assignments/${id}`, data),
  delete: (id) => axiosClient.delete(`/assignments/${id}`),
  getAllForTeacher: (pendingOnly = false) =>
    axiosClient.get("/assignments", { params: { pendingOnly } }),

  // STUDENT tự xem bài tập của mình — studentId lấy từ JWT ở backend
  getAllForCurrentStudent: () => axiosClient.get("/student/assignments"),
  getByIdForCurrentStudent: (id) => axiosClient.get(`/student/assignments/${id}`),
};
