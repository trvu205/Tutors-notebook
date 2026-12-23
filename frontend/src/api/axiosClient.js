/**
 * ============================================================
 * FILE: frontend/src/api/axiosClient.js (HTTP API Gateway)
 * ============================================================
 * 🎯 CHỨC NĂNG:
 *    - Cấu hình Axios instance gốc để giao tiếp HTTP Request với Backend Spring Boot (`http://localhost:8080/api`).
 *    - Request Interceptor: Tự động trích xuất JWT `accessToken` từ localStorage và đính kèm vào Header `Authorization: Bearer <token>`.
 *    - Response Interceptor: Bắt lỗi HTTP 401 Unauthorized (khi token hết hạn hoặc không hợp lệ), tự động xóa phiên đăng nhập và đưa người dùng về trang `/login`.
 *    - Cung cấp hàm `getAccessToken()` để đọc JWT đang lưu.
 *
 * 🔗 MỐI QUAN HỆ & LUỒNG DỮ LIỆU:
 *    - Nhận vào từ: localStorage ("auth").
 *    - Cung cấp cho: Tất cả các file API con (authApi, studentApi, sessionApi, assignmentApi, tuitionApi...).
 *    - Luồng dữ liệu: UI Component ➔ File API cụ thể ➔ axiosClient (tự gắn JWT) ➔ Gửi HTTP sang Backend ➔ Nhận dữ liệu hoặc bắt lỗi 401.
 * ============================================================
 */
import axios from "axios";
import { readStoredAuth } from "../utils/authStorage.js";

const DEFAULT_TIMEOUT_MS = 60_000;

const axiosClient = axios.create({
  baseURL: import.meta.env?.VITE_API_BASE_URL || "http://localhost:8080/api",
  headers: { "Content-Type": "application/json" },
  // Giới hạn chung cho API JSON. Các luồng xác thực, AI và truyền file có thời gian chờ riêng.
  timeout: DEFAULT_TIMEOUT_MS,
});

// Upload/tải file (tối đa ~5 MB) trên mạng chậm cần lâu hơn request JSON thường.
const FILE_TIMEOUT_MS = 180_000;

// Đọc access token từ localStorage.
export function getAccessToken() {
  return readStoredAuth()?.accessToken ?? null;
}

// Gắn JWT vào mọi request (trừ auth) — đọc trực tiếp từ localStorage
// thay vì qua Context, vì axiosClient là module thuần, không phải React component.
axiosClient.interceptors.request.use((config) => {
  const isFile = (typeof FormData !== "undefined" && config.data instanceof FormData) || config.responseType === "blob";
  if (isFile && (config.timeout ?? 0) < FILE_TIMEOUT_MS) config.timeout = FILE_TIMEOUT_MS;
  if (config.url?.startsWith("/auth/")) return config;
  const accessToken = getAccessToken();
  if (accessToken) {
    config.headers.Authorization = `Bearer ${accessToken}`;
  }
  return config;
});

// Token hết hạn / không hợp lệ -> backend trả 401 -> tự xóa auth và về /login
axiosClient.interceptors.response.use(
  (response) => response,
  (error) => {
    const token = error.response?.status === 401 && getAccessToken();
    if (token && error.config?.headers?.Authorization === `Bearer ${token}`) {
      localStorage.removeItem("auth");
      if (window.location.pathname !== "/login") {
        window.location.href = "/login";
      }
    }
    return Promise.reject(error);
  }
);

export default axiosClient;
