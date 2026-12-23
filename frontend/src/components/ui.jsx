/**
 * ============================================================
 * FILE: frontend/src/components/ui.jsx (Bộ component giao diện dùng chung)
 * ============================================================
 * 🎯 CHỨC NĂNG:
 *    - Các khối UI nhỏ, thuần hiển thị, dùng lại ở mọi trang để giao diện đồng nhất:
 *      PageHeader, EmptyState, LoadingState, Alert, SearchInput, Pagination,
 *      SegmentedControl, Avatar, MonthPicker, ButtonSpinner.
 *    - Không gọi API, không giữ state nghiệp vụ — chỉ nhận props và render.
 *
 * 🔗 MỐI QUAN HỆ:
 *    - Nhận vào từ: styles/components.css + styles/layout.css (class), components/icons.jsx, utils/format.js.
 *    - Cung cấp cho: toàn bộ pages/teacher/*, pages/student/* và các component dùng chung.
 * ============================================================
 */
import { Link } from "react-router-dom";
import {
  IconAlertCircle,
  IconArrowLeft,
  IconCheckCircle,
  IconChevronLeft,
  IconChevronRight,
  IconInbox,
  IconInfo,
  IconSearch,
} from "./icons";
import { getInitial } from "../utils/format";

export function PageHeader({ title, description, back, actions }) {
  return (
    <header className="page-header">
      <div className="page-header-main">
        {/* back: { to, label } -> link cố định | { onClick, label } -> VD navigate(-1) */}
        {back &&
          (back.to ? (
            <Link to={back.to} className="page-back">
              <IconArrowLeft />
              {back.label}
            </Link>
          ) : (
            <button type="button" className="page-back link-reset" onClick={back.onClick}>
              <IconArrowLeft />
              {back.label}
            </button>
          ))}
        <h1 className="page-title">{title}</h1>
        {description && <p className="page-description">{description}</p>}
      </div>
      {actions && <div className="page-actions">{actions}</div>}
    </header>
  );
}

export function EmptyState({ icon: Icon = IconInbox, title, description, action, compact }) {
  return (
    <div className={`empty-state ${compact ? "compact" : ""}`}>
      <span className="empty-state-icon">
        <Icon />
      </span>
      <p className="empty-state-title">{title}</p>
      {description && <p className="empty-state-desc">{description}</p>}
      {action && <div className="empty-state-action">{action}</div>}
    </div>
  );
}

export function LoadingState({ label = "Đang tải dữ liệu..." }) {
  return (
    <div className="loading-state" role="status">
      <span className="spinner" />
      {label}
    </div>
  );
}

const ALERT_ICONS = {
  danger: IconAlertCircle,
  warning: IconAlertCircle,
  info: IconInfo,
  success: IconCheckCircle,
};

export function Alert({ tone = "danger", children }) {
  const Icon = ALERT_ICONS[tone];
  return (
    <div className={`alert alert-${tone}`} role={tone === "danger" ? "alert" : "status"}>
      <Icon />
      <div>{children}</div>
    </div>
  );
}

export function SearchInput({ value, onChange, placeholder = "Tìm kiếm...", label }) {
  return (
    <div className="search-input">
      <IconSearch />
      <input
        type="search"
        className="input"
        value={value}
        placeholder={placeholder}
        aria-label={label || placeholder}
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  );
}

// Dãy số trang rút gọn: 1 … 4 5 6 … 12
function buildPageList(page, totalPages) {
  if (totalPages <= 7) return Array.from({ length: totalPages }, (_, i) => i + 1);
  const pages = new Set([1, totalPages, page - 1, page, page + 1]);
  const sorted = [...pages].filter((p) => p >= 1 && p <= totalPages).sort((a, b) => a - b);
  const result = [];
  sorted.forEach((p, i) => {
    if (i > 0 && p - sorted[i - 1] > 1) result.push("…" + p);
    result.push(p);
  });
  return result;
}

export function Pagination({ page, totalPages, total, pageSize, onChange }) {
  if (total <= pageSize) return null;
  const from = (page - 1) * pageSize + 1;
  const to = Math.min(page * pageSize, total);

  return (
    <nav className="pagination" aria-label="Phân trang">
      <span className="num">
        {from}–{to} trên {total}
      </span>
      <div className="pagination-pages">
        <button type="button" onClick={() => onChange(page - 1)} disabled={page === 1} aria-label="Trang trước">
          <IconChevronLeft />
        </button>
        {buildPageList(page, totalPages).map((p) =>
          typeof p === "string" ? (
            <span key={p} aria-hidden="true">
              …
            </span>
          ) : (
            <button
              key={p}
              type="button"
              onClick={() => onChange(p)}
              aria-current={p === page ? "page" : undefined}
            >
              {p}
            </button>
          )
        )}
        <button
          type="button"
          onClick={() => onChange(page + 1)}
          disabled={page === totalPages}
          aria-label="Trang sau"
        >
          <IconChevronRight />
        </button>
      </div>
    </nav>
  );
}

/** options: [{ value, label, count?, icon? }] */
export function SegmentedControl({ options, value, onChange, label }) {
  return (
    <div className="segmented" role="group" aria-label={label}>
      {options.map((opt) => {
        const Icon = opt.icon;
        return (
          <button
            key={opt.value}
            type="button"
            aria-pressed={value === opt.value}
            onClick={() => onChange(opt.value)}
          >
            {Icon && <Icon />}
            {opt.label}
            {opt.count != null && <span className="count">{opt.count}</span>}
          </button>
        );
      })}
    </div>
  );
}

export function Avatar({ name, size }) {
  return (
    <span className={`avatar ${size ? `avatar-${size}` : ""}`} aria-hidden="true">
      {getInitial(name)}
    </span>
  );
}

const MONTHS = Array.from({ length: 12 }, (_, i) => i + 1);

/** Chọn tháng/năm kèm nút lùi/tiến 1 tháng — dùng cho các màn hình học phí. */
export function MonthPicker({ year, month, onChange }) {
  const shift = (delta) => {
    const d = new Date(year, month - 1 + delta, 1);
    onChange({ year: d.getFullYear(), month: d.getMonth() + 1 });
  };

  return (
    <div className="month-picker" role="group" aria-label="Chọn kỳ học phí">
      <button type="button" className="btn btn-icon btn-sm" onClick={() => shift(-1)} aria-label="Tháng trước" title="Tháng trước">
        <IconChevronLeft />
      </button>
      <select
        className="select select-sm"
        value={month}
        aria-label="Tháng"
        onChange={(e) => onChange({ year, month: Number(e.target.value) })}
      >
        {MONTHS.map((m) => (
          <option key={m} value={m}>
            Tháng {m}
          </option>
        ))}
      </select>
      <input
        type="number"
        className="input input-sm month-picker-year"
        value={year}
        aria-label="Năm"
        onChange={(e) => onChange({ year: Number(e.target.value), month })}
      />
      <button type="button" className="btn btn-icon btn-sm" onClick={() => shift(1)} aria-label="Tháng sau" title="Tháng sau">
        <IconChevronRight />
      </button>
    </div>
  );
}

export function ButtonSpinner() {
  return <span className="btn-spinner" aria-hidden="true" />;
}
