/**
 * ============================================================
 * FILE: frontend/src/components/NotificationBell.jsx (Notification Bell)
 * ============================================================
 * 🎯 CHỨC NĂNG:
 *    - Chuông thông báo hiển thị trên thanh Topbar (cả giao diện Giáo viên và Học sinh):
 *      + Hiển thị badge số lượng thông báo chưa đọc màu đỏ.
 *      + Cơ chế Polling tự động làm mới số lượng chưa đọc mỗi 30 giây (`POLL_INTERVAL_MS = 30000`).
 *      + Dropdown danh sách thông báo: Cho phép đánh dấu đã đọc từng thông báo hoặc "Đọc tất cả".
 *      + Click vào thông báo sẽ tự động chuyển hướng đến màn hình liên quan (ví dụ: bài nộp mới, bài tập mới giao).
 *
 * 🔗 MỐI QUAN HỆ & LUỒNG DỮ LIỆU:
 *    - Nhận vào từ: notificationApi.js, icons.jsx.
 *    - Cung cấp cho: TeacherLayout.jsx và StudentLayout.jsx trên thanh Topbar.
 *    - Luồng dữ liệu: Backend sinh thông báo (học sinh nộp bài, giáo viên chấm xong) ➔ notificationApi polling ➔ Badge cập nhật ➔ Click mở xem chi tiết.
 * ============================================================
 */
import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { notificationApi } from "../api/notificationApi";
import { IconBell } from "./icons";
import { formatDateTime } from "../utils/format";
import { useToast } from "../context/ToastContext";

const POLL_INTERVAL_MS = 30000;

export default function NotificationBell() {
  const [open, setOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [marking, setMarking] = useState(false);
  const markingRef = useRef(false);
  const countRequestRef = useRef(0);
  const listRequestRef = useRef(0);
  const wrapperRef = useRef(null);
  const navigate = useNavigate();
  const toast = useToast();

  const refreshUnreadCount = async () => {
    const request = ++countRequestRef.current;
    try {
      const { data } = await notificationApi.getUnreadCount();
      if (request === countRequestRef.current) setUnreadCount(data.count);
    } catch {
      // Bỏ qua lỗi polling nền — không cần làm phiền người dùng vì 1 lần fetch count lỗi
    }
  };

  useEffect(() => {
    let timer;
    let active = true;
    let pending = false;
    const poll = async () => {
      clearTimeout(timer);
      if (!active || document.hidden || pending) return;
      pending = true;
      await refreshUnreadCount();
      pending = false;
      if (active && !document.hidden) timer = setTimeout(poll, POLL_INTERVAL_MS);
    };
    poll();
    document.addEventListener("visibilitychange", poll);
    return () => {
      active = false;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", poll);
    };
  }, []);

  // Đóng dropdown khi bấm ra ngoài hoặc nhấn Esc
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    const handleKey = (e) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKey);
    };
  }, []);

  const handleToggle = async () => {
    const request = ++listRequestRef.current;
    const next = !open;
    setOpen(next);
    if (next) {
      setLoading(true);
      setError("");
      try {
        const { data } = await notificationApi.getAll();
        if (request === listRequestRef.current) setNotifications(data);
      } catch {
        if (request === listRequestRef.current) setError("Không tải được thông báo. Vui lòng mở lại để thử.");
      } finally {
        if (request === listRequestRef.current) setLoading(false);
      }
    }
  };

  const handleClickNotification = async (n) => {
    if (markingRef.current) return;
    if (!n.read) {
      markingRef.current = true;
      setMarking(true);
      ++countRequestRef.current;
      try {
        await notificationApi.markAsRead(n.id);
        setNotifications((prev) => prev.map((x) => (x.id === n.id ? { ...x, read: true } : x)));
        await refreshUnreadCount();
      } catch {
        // vẫn điều hướng dù đánh dấu đọc thất bại, không chặn thao tác chính của người dùng
      } finally { markingRef.current = false; setMarking(false); }
    }
    setOpen(false);
    if (n.link) navigate(n.link);
  };

  const handleMarkAllRead = async () => {
    if (markingRef.current) return;
    markingRef.current = true;
    setMarking(true);
    ++countRequestRef.current;
    try {
      await notificationApi.markAllAsRead();
      setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
      await refreshUnreadCount();
    } catch {
      toast.error("Không đánh dấu được thông báo đã đọc. Vui lòng thử lại.");
    } finally { markingRef.current = false; setMarking(false); }
  };

  return (
    <div className="notification-bell" ref={wrapperRef}>
      <button
        type="button"
        className="btn btn-ghost btn-icon"
        onClick={handleToggle}
        aria-label={unreadCount > 0 ? `Thông báo, ${unreadCount} chưa đọc` : "Thông báo"}
        aria-expanded={open}
        title="Thông báo"
      >
        <IconBell />
        {unreadCount > 0 && <span className="notification-count">{unreadCount > 9 ? "9+" : unreadCount}</span>}
      </button>

      {open && (
        <div className="dropdown notification-panel">
          <div className="notification-panel-header">
            <span>Thông báo</span>
            {unreadCount > 0 && (
              <button type="button" className="link-btn" onClick={handleMarkAllRead} disabled={marking}>
                Đánh dấu tất cả đã đọc
              </button>
            )}
          </div>

          {error && <p role="alert" className="form-error">{error}</p>}
          {loading ? (
            <div className="loading-state">
              <span className="spinner" />
              Đang tải...
            </div>
          ) : error ? null : notifications.length === 0 ? (
            <div className="empty-state compact">
              <p className="empty-state-title">Chưa có thông báo</p>
              <p className="empty-state-desc">Thông báo về bài nộp, điểm số và nhận xét sẽ hiện ở đây.</p>
            </div>
          ) : (
            <div className="notification-list">
              {notifications.map((n) => (
                <button
                  type="button"
                  key={n.id}
                  disabled={marking}
                  className={`notification-item ${n.read ? "" : "unread"}`}
                  onClick={() => handleClickNotification(n)}
                >
                  <p>{n.message}</p>
                  <span className="notification-time">{formatDateTime(n.createdAt)}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
