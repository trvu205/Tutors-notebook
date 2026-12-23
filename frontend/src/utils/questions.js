/**
 * Tiện ích cho đề có cấu trúc (dùng chung giữa QuestionsEditor và AssignmentForm).
 * Điểm lưu dạng chuỗi khi đang nhập ("2,5") và chuyển về số khi gửi lên backend.
 */
import { formatScore, parseScore } from "./score.js";

let keySeed = 0;
export const newQuestion = (values = {}) => ({
  key: `q-${++keySeed}`,
  content: values.content ?? "",
  points: values.points != null ? formatScore(values.points) : "",
  skill: values.skill ?? "",
  answer: values.answer ?? "",
  explanation: values.explanation ?? "",
});

/** Tổng điểm hiện tại (bỏ qua ô nhập sai). */
export function totalPoints(questions) {
  return questions.reduce((sum, q) => sum + (parseScore(q.points) ?? 0), 0);
}

/** Thông báo lỗi đầu tiên, hoặc "" nếu đề hợp lệ (không có câu hỏi cũng hợp lệ). */
export function validateQuestions(questions) {
  for (let i = 0; i < questions.length; i++) {
    const q = questions[i];
    if (!q.content.trim()) return `Câu ${i + 1} chưa có nội dung.`;
    const p = parseScore(q.points);
    if (p == null || p < 0.25) return `Điểm câu ${i + 1} phải từ 0,25 đến 10 (VD 2,5).`;
  }
  if (questions.length > 0 && Math.abs(totalPoints(questions) - 10) > 0.001) {
    return `Tổng điểm các câu phải bằng 10 (hiện là ${formatScore(totalPoints(questions))}).`;
  }
  return "";
}

export function toQuestionPayload(questions) {
  return questions.map((q) => ({
    content: q.content.trim(),
    points: parseScore(q.points),
    skill: q.skill.trim() || null,
    answer: q.answer.trim() || null,
    explanation: q.explanation.trim() || null,
  }));
}

/** Nhận xét gửi học sinh từ bản nháp AI = nhận xét tổng hợp + gợi ý cải thiện, gói trong 2000 ký tự. */
export function composeFeedback(draft) {
  let text = draft.feedback || "";
  if (draft.suggestions?.length) text += `\nGợi ý cải thiện:\n${draft.suggestions.map((s) => `- ${s}`).join("\n")}`;
  return text.length <= 2000 ? text : `${text.slice(0, 1997)}...`;
}
