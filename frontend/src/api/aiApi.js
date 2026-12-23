/**
 * ============================================================
 * FILE: frontend/src/api/aiApi.js (AI API Client — chỉ dành cho TEACHER)
 * ============================================================
 * 🎯 CHỨC NĂNG:
 *    - `status()`: AI đã cấu hình ở backend chưa + hạn mức lượt gọi hôm nay (để khóa nút AI khi chưa có key).
 *    - `getGradingDraft(submissionId)` / `createGradingDraft(submissionId, criteria)`: bản NHÁP "AI hỗ trợ chấm".
 *      Không đổi điểm chính thức — giáo viên duyệt rồi lưu qua submissionApi.grade().
 *    - `draftAssignment(studentId, data)`: AI tạo bản nháp bài tập (không lưu, không giao).
 *    - `chat(messages, studentId)`: khung chat trợ lý AI — backend tự gom dữ liệu lớp của giáo viên làm ngữ cảnh.
 *
 * 🔗 MỐI QUAN HỆ & LUỒNG DỮ LIỆU:
 *    - Nhận vào từ: axiosClient.js -> AiController (BE).
 *    - Cung cấp cho: hooks/useAiStatus.js, components/AiGradingPanel.jsx, components/AiAssignmentGenerator.jsx,
 *      components/AiChatWidget.jsx.
 *    - Lời gọi AI có thể mất vài chục giây -> timeout riêng 120 giây (backend tự cắt ở 90 giây).
 * ============================================================
 */
import axiosClient from "./axiosClient.js";

const AI_TIMEOUT = 120_000;

export const aiApi = {
  status: () => axiosClient.get("/ai/status"),
  getGradingDraft: (submissionId) => axiosClient.get(`/submissions/${submissionId}/ai-grading`),
  createGradingDraft: (submissionId, criteria) =>
    axiosClient.post(`/submissions/${submissionId}/ai-grading`, { criteria: criteria || null }, { timeout: AI_TIMEOUT }),
  draftAssignment: (studentId, data) =>
    axiosClient.post(`/students/${studentId}/assignments/ai-draft`, data, { timeout: AI_TIMEOUT }),
  // messages: [{ role: "user" | "model", content }], lượt cuối là câu hỏi mới. studentId: học sinh đang mở (hoặc null).
  chat: (messages, studentId) =>
    axiosClient.post("/ai/chat", { messages, studentId: studentId ?? null }, { timeout: AI_TIMEOUT }),
};

/** Thông báo lỗi dễ hiểu cho các lời gọi AI (timeout phía trình duyệt, 429 hết lượt, 502 lỗi AI...). */
export function aiErrorMessage(err, fallback = "AI xử lý thất bại, vui lòng thử lại.") {
  if (err?.code === "ECONNABORTED") return "AI phản hồi quá lâu. Vui lòng thử lại.";
  return err?.response?.data?.message || fallback;
}
