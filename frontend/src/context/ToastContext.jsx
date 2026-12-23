/**
 * ============================================================
 * FILE: frontend/src/context/ToastContext.jsx (Toast Notification System)
 * ============================================================
 * 🎯 CHỨC NĂNG:
 *    - Hệ thống thông báo phản hồi người dùng (Toast Popup) toàn ứng dụng thay thế alert() mặc định.
 *    - Cung cấp hook `useToast()` với các hàm tiện ích:
 *      + `toast.success("Nội dung")`: Thông báo thành công (màu xanh lục).
 *      + `toast.error("Nội dung")`: Thông báo lỗi (màu đỏ).
 *      + `toast.info("Nội dung")`: Thông báo thông tin (màu xanh dương).
 *    - Tự động biến mất sau 3.5 giây hoặc click để đóng ngay.
 *
 * 🔗 MỐI QUAN HỆ & LUỒNG DỮ LIỆU:
 *    - Nhận vào từ: main.jsx (bọc toàn bộ App bằng ToastProvider).
 *    - Cung cấp cho: Mọi form, nút bấm, hành động Thêm/Sửa/Xóa dữ liệu (StudentsList, TeacherSessionsOverview, AssignmentDetail...).
 *    - Luồng dữ liệu: Gọi API thành công/thất bại ➔ toast.success()/toast.error() ➔ Thêm vào state toasts ➔ Render popup ở góc màn hình.
 * ============================================================
 */
import { createContext, useContext, useState, useCallback } from "react";
import { IconAlertCircle, IconCheckCircle, IconInfo, IconX } from "../components/icons";

const ToastContext = createContext(null);

const TOAST_ICONS = { success: IconCheckCircle, error: IconAlertCircle, info: IconInfo };

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const addToast = useCallback((message, type = "info", duration = 3500) => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, duration);
  }, []);

  const removeToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const success = useCallback((msg) => addToast(msg, "success"), [addToast]);
  const error = useCallback((msg) => addToast(msg, "error", 5000), [addToast]);
  const info = useCallback((msg) => addToast(msg, "info"), [addToast]);

  return (
    <ToastContext.Provider value={{ addToast, success, error, info, removeToast }}>
      {children}
      <div className="toast-container" aria-live="polite">
        {toasts.map((t) => {
          const Icon = TOAST_ICONS[t.type] ?? IconInfo;
          return (
            <div key={t.id} className={`toast toast-${t.type}`} role={t.type === "error" ? "alert" : "status"}>
              <span className="toast-icon">
                <Icon />
              </span>
              <span className="toast-message">{t.message}</span>
              <button type="button" className="toast-close" onClick={() => removeToast(t.id)} aria-label="Đóng thông báo">
                <IconX />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast must be used within ToastProvider");
  return ctx;
}
