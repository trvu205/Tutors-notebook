/**
 * ============================================================
 * FILE: frontend/src/api/paymentProfileApi.js (Payment Profile API Client)
 * ============================================================
 * 🎯 CHỨC NĂNG:
 *    - Thông tin giáo viên in trên phiếu học phí (chỉ TEACHER):
 *      + `get()` / `update(data)`: Tên hiển thị, SĐT, ngân hàng, số tài khoản, chủ tài khoản, câu kết.
 *      + `uploadQr(file)`: Tải ảnh QR chuyển khoản do giáo viên tự lưu từ app ngân hàng (PNG/JPG ≤ 2MB).
 *      + `getQr()`: Lấy ảnh QR dạng blob (endpoint cần JWT nên không dùng thẳng <img src>).
 *      + `deleteQr()`: Gỡ ảnh QR.
 *
 * 🔗 MỐI QUAN HỆ & LUỒNG DỮ LIỆU:
 *    - Nhận vào từ: axiosClient.js (gửi request đến /api/teacher/payment-profile).
 *    - Cung cấp cho: pages/teacher/TeacherSettings.jsx, pages/teacher/TuitionSlipModal.jsx.
 *    - Luồng dữ liệu: Trang Cài đặt ➔ paymentProfileApi ➔ PaymentProfileController (BE) ➔ bảng teachers + thư mục uploads.
 * ============================================================
 */
import axiosClient from "./axiosClient";

export const paymentProfileApi = {
  get: () => axiosClient.get("/teacher/payment-profile"),
  update: (data) => axiosClient.put("/teacher/payment-profile", data),

  uploadQr: (file) => {
    const formData = new FormData();
    formData.append("file", file);
    // Content-Type undefined -> trình duyệt tự thêm boundary (giống submissionApi.submit).
    return axiosClient.post("/teacher/payment-profile/qr", formData, {
      headers: { "Content-Type": undefined },
    });
  },
  getQr: () => axiosClient.get("/teacher/payment-profile/qr", { responseType: "blob" }),
  deleteQr: () => axiosClient.delete("/teacher/payment-profile/qr"),
};
