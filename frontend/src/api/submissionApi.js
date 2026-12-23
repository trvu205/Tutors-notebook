/**
 * ============================================================
 * FILE: frontend/src/api/submissionApi.js (Submission & Grading API)
 * ============================================================
 * 🎯 CHỨC NĂNG:
 *    - Quản lý việc nộp bài của học sinh và chấm điểm của giáo viên:
 *      + `submit(assignmentId, formData)`: Học sinh tải lên file bài làm (PDF/Ảnh) dưới dạng Multipart FormData.
 *      + `download(id)`: Tải file bài làm về máy dưới dạng nhị phân (Blob).
 *      + `grade(id, data)`: Giáo viên chấm điểm (0-10) và để lại nhận xét nhận xét.
 *
 * 🔗 MỐI QUAN HỆ & LUỒNG DỮ LIỆU:
 *    - Nhận vào từ: axiosClient.js (gửi request đến /api/assignments/{id}/submissions hoặc /api/submissions/{id}/grade).
 *    - Cung cấp cho: StudentAssignmentDetail.jsx (học sinh nộp bài), AssignmentDetail.jsx (giáo viên xem bài, chấm điểm).
 *    - Luồng dữ liệu: Nộp bài ➔ File lưu vào thư mục `uploads/` ➔ Giáo viên xem trước qua FilePreviewModal rồi chấm điểm qua grade().
 * ============================================================
 */
import axiosClient from "./axiosClient";

export const submissionApi = {
  // Content-Type để undefined -> trình duyệt tự set "multipart/form-data; boundary=..." đúng chuẩn.
  // Nếu tự gán cứng "multipart/form-data" sẽ thiếu boundary, backend parse file sẽ lỗi.
  submit: (assignmentId, formData) =>
    axiosClient.post(`/assignments/${assignmentId}/submissions`, formData, {
      headers: { "Content-Type": undefined },
    }),
  download: (id) => axiosClient.get(`/submissions/${id}/download`, { responseType: "blob" }),
  grade: (id, data) => axiosClient.patch(`/submissions/${id}/grade`, data),
};