/**
 * Quy tắc điểm dùng chung (trang Điểm số GV, tab Điểm số trong hồ sơ, trang Điểm số HS, form chấm bài).
 *  - Thang 10, cho phép điểm lẻ tối đa 2 chữ số thập phân (7,5 — 8,25). Nhập được cả dấu phẩy.
 *  - Bài chưa chấm (score = null) hiện "—" và KHÔNG tính vào trung bình; điểm 0 thật vẫn được tính.
 *  - Điểm gia sư (bài tập + kiểm tra tại buổi) và điểm ở trường thống kê riêng.
 */

export const SCORE_SOURCES = {
  ASSIGNMENT: { label: "Bài tập", short: "Bài tập", tag: "" },
  SESSION_TEST: { label: "Kiểm tra tại buổi học", short: "KT tại buổi", tag: "tag-brand" },
  SCHOOL_TEST: { label: "Kiểm tra ở trường", short: "KT ở trường", tag: "tag-warning" },
};

export const isSchool = (entry) => entry.source === "SCHOOL_TEST";

// 8.5 -> "8,5"; 8 -> "8"; 8.25 -> "8,25"
export function formatScore(score) {
  if (score == null || score === "") return "—";
  return Number(score).toLocaleString("vi-VN", { maximumFractionDigits: 2 });
}

// "7,5" | "7.5" -> 7.5; trả về null nếu không hợp lệ (ngoài 0–10 hoặc quá 2 chữ số thập phân)
export function parseScore(text) {
  const value = String(text ?? "").trim().replace(",", ".");
  if (!/^\d{1,2}(\.\d{1,2})?$/.test(value)) return null;
  const n = Number(value);
  return n >= 0 && n <= 10 ? n : null;
}

export function scoreTone(score) {
  if (score == null) return "neutral";
  if (score >= 8) return "success";
  if (score < 5) return "danger";
  return "neutral";
}

export function average(entries) {
  const graded = entries.filter((e) => e.score != null);
  if (graded.length === 0) return null;
  return graded.reduce((sum, e) => sum + Number(e.score), 0) / graded.length;
}

// Hiển thị trung bình: 1 chữ số thập phân ("7,8")
export function formatAverage(avg) {
  return avg == null ? "—" : avg.toLocaleString("vi-VN", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
}

function isoDate(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function todayIso() {
  return isoDate(new Date());
}

// Năm học bắt đầu 1/9: tháng 1–8 thuộc năm học bắt đầu từ năm trước
function schoolYearStart(now) {
  const year = now.getMonth() >= 8 ? now.getFullYear() : now.getFullYear() - 1;
  return `${year}-09-01`;
}

export const PERIODS = [
  { value: "30d", label: "30 ngày" },
  { value: "3m", label: "3 tháng" },
  { value: "year", label: "Năm học" },
  { value: "all", label: "Tất cả" },
];

// Ngày bắt đầu (ISO) của khoảng thời gian; null = không giới hạn
export function periodStart(period, now = new Date()) {
  if (period === "30d") return isoDate(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 30));
  if (period === "3m") return isoDate(new Date(now.getFullYear(), now.getMonth() - 3, now.getDate()));
  if (period === "year") return schoolYearStart(now);
  return null;
}
