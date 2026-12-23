/**
 * ============================================================
 * FILE: frontend/src/api/tuitionApi.js (Tuition & Billing API Client)
 * ============================================================
 * 🎯 CHỨC NĂNG:
 *    - Quản lý học phí và trạng thái thanh toán của học sinh:
 *      + `getForStudent(studentId, year, month)`: Lấy chi tiết học phí của 1 học sinh theo tháng (tổng số buổi đã học, đơn giá, tổng tiền).
 *      + `setPaid(studentId, year, month, paid)`: Đánh dấu đã đóng tiền hoặc hủy trạng thái đã đóng.
 *      + `getSummary(year, month)`: Bảng tổng hợp học phí toàn bộ học sinh trong tháng (tổng dự thu, đã thu, còn nợ).
 *
 * 🔗 MỐI QUAN HỆ & LUỒNG DỮ LIỆU:
 *    - Nhận vào từ: axiosClient.js (gửi request đến /api/tuition/summary và /api/students/{id}/tuition).
 *    - Cung cấp cho: TuitionSummary.jsx (trang tổng hợp), TuitionTab.jsx (trong trang chi tiết học sinh), TuitionSlipModal.jsx (phiếu học phí gửi phụ huynh).
 *    - Luồng dữ liệu: Chọn tháng/năm ➔ tuitionApi ➔ TuitionService (BE tính: số buổi trong tháng * học phí/buổi) ➔ Trả về DTO hiển thị hoặc xuất phiếu học phí.
 * ============================================================
 */
import axiosClient from "./axiosClient";

export const tuitionApi = {
  // Học phí của 1 học sinh trong 1 tháng cụ thể. year/month bỏ trống -> BE mặc định tháng hiện tại.
  getForStudent: (studentId, year, month) =>
    axiosClient.get(`/students/${studentId}/tuition`, { params: { year, month } }),

  // Đánh dấu đã thu / chưa thu tiền học phí tháng đó của 1 học sinh.
  setPaid: (studentId, year, month, paid) =>
    axiosClient.put(`/students/${studentId}/tuition`, { paid }, { params: { year, month } }),

  // Học phí TẤT CẢ học sinh của teacher trong 1 tháng — trang tổng hợp.
  getSummary: (year, month) =>
    axiosClient.get("/tuition/summary", { params: { year, month } }),
};
