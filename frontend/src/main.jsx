/**
 * ============================================================
 * FILE: frontend/src/main.jsx (Entry Point)
 * ============================================================
 * 🎯 CHỨC NĂNG:
 *    - Điểm khởi chạy đầu tiên của ứng dụng React (Root rendering).
 *    - Khởi tạo cây component và bọc các Provider toàn cục:
 *      + BrowserRouter: Quản lý routing và điều hướng URL trên trình duyệt.
 *      + AuthProvider: Quản lý trạng thái phiên đăng nhập (JWT token, user info).
 *      + ToastProvider: Cung cấp hệ thống thông báo popup (Toast message).
 *
 * 🔗 MỐI QUAN HỆ & LUỒNG DỮ LIỆU:
 *    - Nhận vào từ: index.html (gắn vào thẻ div id="root"), styles/index.css (design system).
 *    - Cung cấp cho: Component App.jsx và toàn bộ cây component con bên trong.
 *    - Luồng khởi tạo: index.html ➔ main.jsx (nạp CSS & Context) ➔ App.jsx (Routes).
 * ============================================================
 */
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import "./styles/index.css";
import App from "./App.jsx";
import { AuthProvider } from "./context/AuthContext.jsx";
import { ToastProvider } from "./context/ToastContext.jsx";

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <ToastProvider>
          <App />
        </ToastProvider>
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>
);