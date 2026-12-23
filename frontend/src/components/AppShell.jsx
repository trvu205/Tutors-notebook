/**
 * ============================================================
 * FILE: frontend/src/components/AppShell.jsx (Khung ứng dụng dùng chung)
 * ============================================================
 * 🎯 CHỨC NĂNG:
 *    - Khung giao diện sau đăng nhập: Sidebar (điều hướng theo nhóm) + Topbar (breadcrumb,
 *      chuông thông báo, menu người dùng) + vùng nội dung <Outlet/>.
 *    - Trên màn hình < 900px, sidebar chuyển thành ngăn kéo mở bằng nút menu trên topbar.
 *    - Trước đây TeacherLayout và StudentLayout lặp lại gần như toàn bộ markup này;
 *      giờ cả hai chỉ khai báo danh sách menu rồi dùng chung AppShell.
 *
 * 🔗 MỐI QUAN HỆ & LUỒNG DỮ LIỆU:
 *    - Nhận vào từ: AuthContext (tên người dùng, logout), props navGroups/roleLabel/tagline/homePath,
 *      menuItems (mục thêm trong menu tài khoản, VD "Cài đặt" của giáo viên — cũng dùng cho breadcrumb).
 *    - Cung cấp cho: layouts/TeacherLayout.jsx, layouts/StudentLayout.jsx.
 *    - Luồng: URL hiện tại ➔ tìm mục menu khớp ➔ tô sáng menu + dựng breadcrumb.
 * ============================================================
 */
import { Fragment, Suspense, useEffect, useRef, useState } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import NotificationBell from "./NotificationBell";
import { Avatar, LoadingState } from "./ui";
import { IconCap, IconChevronDown, IconChevronRight, IconLogout, IconMenu } from "./icons";

// Breadcrumb suy ra từ menu: /teacher/students/5 -> "Học sinh › Chi tiết"
function useBreadcrumbs(navGroups, menuItems) {
  const { pathname } = useLocation();
  const items = [...navGroups.flatMap((g) => g.items), ...menuItems];
  const match = items
    .filter((item) => pathname === item.to || pathname.startsWith(item.to + "/"))
    .sort((a, b) => b.to.length - a.to.length)[0];
  if (!match) return [];
  if (pathname === match.to) return [{ label: match.label }];
  return [{ label: match.label, to: match.to }, { label: match.detailLabel || "Chi tiết" }];
}

function UserMenu({ name, roleLabel, menuItems, onLogout, winter, onToggleWinter }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    if (!open) return;
    const onClick = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    };
    const onKey = (e) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div className="user-menu" ref={ref}>
      <button
        type="button"
        className="user-menu-trigger"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Tài khoản ${name || roleLabel}`}
        onClick={() => setOpen((v) => !v)}
      >
        <Avatar name={name} size="sm" />
        <span className="user-menu-text">
          <span className="user-menu-name" title={name}>{name}</span>
          <span className="user-menu-role">{roleLabel}</span>
        </span>
        <IconChevronDown />
      </button>
      {open && (
        <div className="dropdown" role="menu">
          <div className="dropdown-header">
            <strong title={name}>{name}</strong>
            <span className="user-menu-role">{roleLabel}</span>
          </div>
          <div className="dropdown-divider" />
          {menuItems.map((item) => {
            const Icon = item.icon;
            return (
              <Link key={item.to} to={item.to} className="dropdown-item" role="menuitem" onClick={() => setOpen(false)}>
                <Icon />
                {item.label}
              </Link>
            );
          })}
          <button type="button" className="dropdown-item winter-toggle" role="menuitemcheckbox"
            aria-checked={winter} onClick={onToggleWinter}>
            <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 2v20M9 4l3 3 3-3M9 20l3-3 3 3M3.34 7l17.32 10M3.6 10.6l4.1-1.1-1.1-4.1M17.4 18.6l-1.1-4.1 4.1-1.1M3.34 17 20.66 7M3.6 13.4l4.1 1.1-1.1 4.1M17.4 5.4l-1.1 4.1 4.1 1.1" />
            </svg>
            Nền mùa đông
            <span className="winter-switch" aria-hidden="true" />
          </button>
          <div className="dropdown-divider" />
          <button type="button" className="dropdown-item" role="menuitem" onClick={onLogout}>
            <IconLogout />
            Đăng xuất
          </button>
        </div>
      )}
    </div>
  );
}

export default function AppShell({ navGroups, menuItems = [], roleLabel, tagline, homePath, children, pageHelp }) {
  const { auth, logout } = useAuth();
  const winterKey = `tutor.winter.${auth.userId}`;
  const [winter, setWinter] = useState(() => {
    try {
      return localStorage.getItem(winterKey) !== "off";
    } catch {
      return true;
    }
  });
  const toggleWinter = () => {
    setWinter(!winter);
    try {
      localStorage.setItem(winterKey, winter ? "off" : "on");
    } catch {
      // Khi trình duyệt chặn lưu trữ, vẫn cho phép đổi nền trong phiên này.
    }
  };

  const [navOpen, setNavOpen] = useState(false);
  const sidebarRef = useRef(null);
  const menuRef = useRef(null);
  const crumbs = useBreadcrumbs(navGroups, menuItems);
  const closeNav = () => setNavOpen(false);

  useEffect(() => {
    if (!navOpen) return;
    const sidebar = sidebarRef.current;
    const opener = menuRef.current;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const links = () => [...sidebar.querySelectorAll("a[href],button")];
    links()[0]?.focus();
    const keydown = (event) => {
      if (event.key === "Escape") { event.preventDefault(); setNavOpen(false); }
      if (event.key !== "Tab") return;
      const items = links();
      const index = items.indexOf(document.activeElement);
      if (event.shiftKey && index <= 0) { event.preventDefault(); items.at(-1)?.focus(); }
      else if (!event.shiftKey && (index < 0 || index === items.length - 1)) { event.preventDefault(); items[0]?.focus(); }
    };
    const media = window.matchMedia("(max-width: 900px)");
    const resized = () => { if (!media.matches) setNavOpen(false); };
    document.addEventListener("keydown", keydown);
    media.addEventListener("change", resized);
    return () => {
      document.removeEventListener("keydown", keydown);
      media.removeEventListener("change", resized);
      document.body.style.overflow = overflow;
      if (opener?.isConnected) opener.focus();
    };
  }, [navOpen]);

  return (
    <div className={`app-shell ${navOpen ? "nav-open" : ""}`} data-winter={winter || undefined}>
      <aside ref={sidebarRef} id="app-sidebar" className="sidebar" aria-label="Điều hướng chính">
        <Link to={homePath} className="sidebar-brand" onClick={closeNav}>
          <span className="brand-mark">
            <IconCap />
          </span>
          <span className="brand-text">
            <span className="brand-name">Tutor’s Notebook</span>
            <span className="brand-tagline">{tagline}</span>
          </span>
        </Link>
        <nav className="sidebar-nav">
          {navGroups.map((group, gi) => (
            <div className="nav-group" key={group.label || gi}>
              {group.label && <div className="nav-group-label">{group.label}</div>}
              {group.items.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink key={item.to} to={item.to} end={item.end} className="nav-link" onClick={closeNav}>
                    <Icon />
                    <span>{item.label}</span>
                  </NavLink>
                );
              })}
            </div>
          ))}
        </nav>
      </aside>
      <div className="sidebar-backdrop" onClick={closeNav} />

      <div className="main">
        <header className="topbar">
          <button
            type="button"
            className="btn btn-ghost btn-icon topbar-menu-btn"
            ref={menuRef}
            aria-expanded={navOpen}
            aria-controls="app-sidebar"
            onClick={() => setNavOpen(true)}
            aria-label="Mở menu"
          >
            <IconMenu />
          </button>
          <nav className="breadcrumbs" aria-label="Vị trí hiện tại">
            {crumbs.map((c, i) => {
              const isLast = i === crumbs.length - 1;
              return (
                <Fragment key={c.label}>
                  {i > 0 && (
                    <span className="crumb-sep">
                      <IconChevronRight />
                    </span>
                  )}
                  {c.to && !isLast ? (
                    <Link to={c.to} className="crumb-parent">
                      {c.label}
                    </Link>
                  ) : (
                    <span aria-current={isLast ? "page" : undefined}>{c.label}</span>
                  )}
                </Fragment>
              );
            })}
          </nav>
          <div className="topbar-actions">
            {pageHelp}
            <NotificationBell />
            <span className="topbar-divider" />
            <UserMenu name={auth.name} roleLabel={roleLabel} menuItems={menuItems} onLogout={logout}
              winter={winter} onToggleWinter={toggleWinter} />
          </div>
        </header>
        <main className="page">
          <Suspense fallback={<LoadingState />}><Outlet /></Suspense>
        </main>
      </div>
      {children}
    </div>
  );
}
