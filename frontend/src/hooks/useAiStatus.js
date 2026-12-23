import { useEffect, useState } from "react";
import { aiApi } from "../api/aiApi";
import { useAuth } from "../context/AuthContext";

// Dùng chung 1 request cho mọi component trong phiên (trạng thái cấu hình AI hiếm khi đổi).
const statusBySession = new WeakMap();
const CACHE_MS = 60_000;

/**
 * Trạng thái AI phía backend: { enabled, model, dailyLimit, usedToday } | null khi đang tải.
 * Lỗi mạng -> coi như chưa bật để nút AI hiện trạng thái khóa kèm giải thích thay vì báo lỗi khó hiểu.
 */
export function useAiStatus() {
  const { auth } = useAuth();
  const [status, setStatus] = useState(null);
  useEffect(() => {
    if (!auth) return;
    let active = true;
    let cached = statusBySession.get(auth);
    if (!cached || Date.now() >= cached.expiresAt) {
      const request = aiApi.status().then(({ data }) => data).catch((err) => {
        if (statusBySession.get(auth)?.request === request) statusBySession.delete(auth);
        return { enabled: false, model: null, dailyLimit: 0, usedToday: 0, unavailable: true, httpStatus: err?.response?.status ?? null };
      });
      cached = { request, expiresAt: Date.now() + CACHE_MS };
      statusBySession.set(auth, cached);
    }
    cached.request.then((data) => { if (active) setStatus(data); });
    return () => { active = false; };
  }, [auth]);
  return status;
}

export const AI_DISABLED_HINT = "Chưa cấu hình GEMINI_API_KEY ở backend nên chưa dùng được AI.";

/**
 * Lý do AI bị khóa, phân biệt 2 trường hợp hay nhầm:
 * - Backend trả enabled=false -> thật sự thiếu GEMINI_API_KEY trong biến môi trường của backend.
 * - Không gọi được /api/ai/status (404: backend chưa deploy bản có AI; lỗi mạng: backend đang khởi động/ngủ).
 */
export function aiDisabledHint(status) {
  if (!status?.unavailable) return AI_DISABLED_HINT;
  if (status.httpStatus === 404) return "Backend đang chạy bản cũ chưa có tính năng AI — hãy deploy lại backend.";
  return `Không kiểm tra được trạng thái AI${status.httpStatus ? ` (HTTP ${status.httpStatus})` : ""}. Backend có thể đang khởi động — tải lại trang sau ít phút.`;
}
