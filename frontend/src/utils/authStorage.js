/**
 * Thời điểm hết hạn (ms) đọc từ claim "exp" của JWT, hoặc null nếu token không phải JWT đọc được.
 * Chỉ giải mã phần payload để biết hạn dùng phía trình duyệt — KHÔNG thay cho kiểm tra chữ ký ở backend.
 */
export function tokenExpiresAt(token) {
  try {
    const payload = token.split(".")[1];
    if (!payload) return null;
    const base64 = payload.replace(/-/g, "+").replace(/_/g, "/");
    const exp = JSON.parse(atob(base64.padEnd(Math.ceil(base64.length / 4) * 4, "="))).exp;
    return Number.isFinite(exp) ? exp * 1000 : null;
  } catch { return null; }
}

export function parseStoredAuth(raw) {
  try {
    const auth = JSON.parse(raw);
    if (!auth || typeof auth.accessToken !== "string" || !auth.accessToken.trim()
      || !["TEACHER", "STUDENT"].includes(auth.role) || !Number.isSafeInteger(auth.userId) || auth.userId <= 0) return null;
    // Token đã hết hạn -> coi như chưa đăng nhập ngay, khỏi tải dashboard rồi mới bị 401 đá ra
    const expiresAt = tokenExpiresAt(auth.accessToken);
    if (expiresAt !== null && expiresAt <= Date.now()) return null;
    const ownerId = auth.role === "TEACHER" ? auth.teacherId : auth.studentId;
    return Number.isSafeInteger(ownerId) && ownerId > 0 ? auth : null;
  } catch { return null; }
}

export function readStoredAuth() {
  try { return parseStoredAuth(localStorage.getItem("auth")); }
  catch { return null; }
}
