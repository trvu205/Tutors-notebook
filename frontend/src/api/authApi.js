/**
 * ============================================================
 * FILE: frontend/src/api/authApi.js (Auth API Client)
 * ============================================================
 * 🎯 CHỨC NĂNG:
 *    - Gửi request xác thực người dùng đến Backend (`/api/auth`):
 *      + `login(data)`: Gửi email/username + password, nhận về JWT accessToken và thông tin User.
 *      + `register(data)`: Đăng ký tài khoản giáo viên mới.
 *
 * 🔗 MỐI QUAN HỆ & LUỒNG DỮ LIỆU:
 *    - Nhận vào từ: axiosClient.js.
 *    - Cung cấp cho: Login.jsx và Register.jsx.
 *    - Luồng dữ liệu: Form submit ➔ authApi ➔ AuthController (BE xác thực qua BCrypt & JwtTokenProvider) ➔ Trả về Token.
 * ============================================================
 */
import axiosClient from "./axiosClient.js";
import { waitForServer } from "./serverWake.js";

// Gói Free của Render tắt backend sau ~15 phút không dùng. Bật lại (container + Spring Boot
// + MySQL) có thể mất 2-3 phút, và lần đăng nhập đầu sau đó còn chậm thêm vì JVM chưa "nóng".
const AUTH_TIMEOUT_MS = 240_000;
// Máy chủ đã báo UP thì để request đăng nhập chạy đủ lâu; cắt sớm chỉ làm phí công khởi động.
const LOGIN_ATTEMPT_MS = 90_000;

function transientFailure(error) {
  if (error.response) return [502, 503, 504].includes(error.response.status);
  return ["ECONNABORTED", "ETIMEDOUT", "ERR_NETWORK"].includes(error.code);
}

// Chỉ thử lại đăng nhập bằng mật khẩu. Không gửi lại đăng ký hay mã Google dùng một lần.
async function login(data, signal, onPhase) {
  const deadline = Date.now() + AUTH_TIMEOUT_MS;
  for (let attempt = 0; ; attempt++) {
    onPhase?.(attempt ? "reconnecting" : "connecting");
    await waitForServer(signal, deadline, attempt > 0);
    signal?.throwIfAborted();
    const remaining = deadline - Date.now();
    if (remaining <= 0) throw Object.assign(new Error("Login timeout"), { code: "ETIMEDOUT" });
    onPhase?.("authenticating");
    try {
      const response = await axiosClient.post("/auth/login", data, {
        signal, timeout: Math.min(LOGIN_ATTEMPT_MS, remaining),
      });
      // Không cho phép trang HTML của proxy đi vào AuthContext như một phiên đăng nhập.
      if (typeof response.data === "string" && /^\s*<(?:!doctype html|html)/i.test(response.data)) {
        throw Object.assign(new Error("Proxy loading page"), { code: "ERR_NETWORK" });
      }
      if (!response.data?.accessToken) {
        throw Object.assign(new Error("Invalid login response"), { code: "ERR_BAD_RESPONSE" });
      }
      return response;
    } catch (error) {
      // Lỗi tạm thời (hết giờ, 502/503/504, mất kết nối) thì chờ máy chủ rồi thử lại cho tới hạn chót.
      if (signal?.aborted || !transientFailure(error) || deadline - Date.now() <= 0) throw error;
    }
  }
}

export const authApi = {
  register: (data) => axiosClient.post("/auth/register", data, { timeout: AUTH_TIMEOUT_MS }),
  startGoogle: (authorizationCode) => axiosClient.post("/auth/google", { authorizationCode }, {
    timeout: AUTH_TIMEOUT_MS,
    headers: { "X-Requested-With": "XMLHttpRequest" },
  }),
  login,
};

export function authError(error, fallback) {
  const data = error.response?.data;
  if (error.code === "ECONNABORTED" || error.code === "ETIMEDOUT") {
    return "Máy chủ chưa phản hồi kịp. Vui lòng thử lại sau ít phút.";
  }
  if (error.code === "ERR_NETWORK") {
    return "Chưa kết nối được với máy chủ. Hãy kiểm tra mạng rồi thử lại.";
  }
  if (error.response?.status === 429 && !data?.message) {
    return "Có quá nhiều yêu cầu. Vui lòng chờ ít phút rồi thử lại.";
  }
  if ([502, 503, 504].includes(error.response?.status) && !data?.message) {
    return "Dịch vụ đăng nhập tạm thời chưa sẵn sàng. Vui lòng thử lại sau ít phút.";
  }
  return Object.values(data?.errors || {})[0] || data?.message || fallback;
}
