/**
 * Hàm định dạng dùng chung — trước đây mỗi trang tự khai báo lại formatDate/formatMoney...
 * (lặp ở hơn 15 file). Chỉ xử lý hiển thị, không đổi dữ liệu gửi/nhận với backend.
 */

// Dùng ngày địa phương để đối chiếu với sessionDate, tránh lệch ngày khi đổi sang UTC.
export function toIsoDate(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

// "2026-10-11" hoặc "2026-10-11T19:00:00" -> "11/10/2026"
export function formatDate(iso) {
  if (!iso) return "—";
  const [y, m, d] = String(iso).slice(0, 10).split("-");
  return `${d}/${m}/${y}`;
}

// Ngày trước, giờ sau ("13/10/2026 19:30") — dễ quét theo cột hơn định dạng mặc định của vi-VN
export function formatDateTime(iso) {
  if (!iso) return "—";
  const d = new Date(iso);
  const pad = (n) => String(n).padStart(2, "0");
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function formatTime(iso) {
  if (!iso) return "";
  return new Date(iso).toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" });
}

// Giờ buổi học từ backend dạng "14:30" hoặc "14:30:00" -> số phút tính từ 0h (null nếu chưa đặt giờ)
export function timeToMinutes(time) {
  if (!time) return null;
  const [h, m] = String(time).split(":").map(Number);
  return h * 60 + (m || 0);
}

export function minutesToTime(total) {
  const t = ((total % 1440) + 1440) % 1440;
  return `${String(Math.floor(t / 60)).padStart(2, "0")}:${String(t % 60).padStart(2, "0")}`;
}

// "14:00–15:30" từ giờ bắt đầu + thời lượng (phút); "" nếu buổi học chưa có giờ
export function formatTimeRange(startTime, duration) {
  const start = timeToMinutes(startTime);
  if (start == null) return "";
  return `${minutesToTime(start)}–${minutesToTime(start + (duration || 0))}`;
}

export function formatHours(minutes) {
  return `${(Math.round((minutes / 60) * 10) / 10).toLocaleString("vi-VN")} giờ`;
}

export function formatMoney(n) {
  return `${(n || 0).toLocaleString("vi-VN")} đ`;
}

// Tên người Việt: chữ cái đầu của TÊN (từ cuối) dễ phân biệt hơn họ (đa số là "N" của Nguyễn)
export function getInitial(name) {
  const parts = name?.trim().split(/\s+/) ?? [];
  return parts.at(-1)?.[0]?.toUpperCase() || "?";
}

// So khớp tìm kiếm không phân biệt hoa thường và dấu tiếng Việt ("nguyen" khớp "Nguyễn")
export function normalizeText(value) {
  return String(value ?? "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase()
    .trim();
}

// Nội dung chuyển khoản: bỏ dấu trước rồi mới lọc ký tự lạ ("Nguyễn Đức" -> "Nguyen Duc", không thành "Nguyn")
export function toTransferText(value) {
  return String(value ?? "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .replace(/[^a-zA-Z0-9 ]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function matchesSearch(query, ...fields) {
  const q = normalizeText(query);
  if (!q) return true;
  return fields.some((f) => normalizeText(f).includes(q));
}

/**
 * Trạng thái hạn nộp tính tại client để hiển thị: quá hạn / sắp hết hạn / còn thời gian.
 * tone dùng cho class CSS status-* / tag-*.
 */
export function describeDeadline(iso, now = new Date()) {
  if (!iso) return { label: "—", tone: "" };
  const diffMs = new Date(iso) - now;
  const hours = diffMs / 36e5;
  if (hours < 0) {
    const days = Math.floor(-hours / 24);
    return { label: days >= 1 ? `Quá hạn ${days} ngày` : "Quá hạn", tone: "danger" };
  }
  if (hours < 24) return { label: `Còn ${Math.max(1, Math.round(hours))} giờ`, tone: "warning" };
  const days = Math.round(hours / 24);
  return { label: `Còn ${days} ngày`, tone: days <= 2 ? "warning" : "" };
}
