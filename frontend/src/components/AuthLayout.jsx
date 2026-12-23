// Khung đăng nhập và đăng ký dùng chung ảnh lớp học, logo và thẻ biểu mẫu.
import { useEffect, useState } from "react";
import { IconEye, IconLock } from "./icons";
import { wakeServer } from "../api/serverWake";

export const APP_NAME = "Tutor’s Notebook";

export default function AuthLayout({ title, subtitle, children, footer, registration = false }) {
  // Đánh thức backend (Render Free ngủ khi không dùng) trong lúc người dùng đang nhập form
  useEffect(() => {
    const wakeWhenVisible = () => { if (!document.hidden) wakeServer(); };
    wakeWhenVisible();
    document.addEventListener("visibilitychange", wakeWhenVisible);
    return () => document.removeEventListener("visibilitychange", wakeWhenVisible);
  }, []);

  return (
    <main className="login-page">
      <img className="login-photo" src="/images/tutoring-session.jpg?v=3" alt="" fetchPriority="high" />
      <section className={registration ? "login-content register-content" : "login-content"} aria-labelledby="login-title">
        <div className="login-wordmark">
          <svg width="38" height="36" viewBox="0 0 38 36" fill="none" aria-hidden="true">
            <path d="M1 7.5c6 0 11.6 2.1 16.7 6.1V34C12.6 30 7 28 1 28Z" fill="var(--brand-600)"/>
            <path d="M37 7.5c-6 0-11.6 2.1-16.7 6.1V34C25.4 30 31 28 37 28Z" fill="var(--brand-800)"/>
            <path d="M19 11C16.1 8.1 12.1 6.2 8 5.4V1.8c4.3.4 8.9 2.6 11 5.2 2.1-2.6 6.7-4.8 11-5.2v3.6C25.9 6.2 21.9 8.1 19 11Z" fill="var(--brand-500)"/>
          </svg>
          {APP_NAME}
        </div>
        <h1 id="login-title">{title}</h1>
        <p className="auth-subtitle">{subtitle}</p>
        {children}
        <p className="auth-footer">{footer}</p>
      </section>
    </main>
  );
}

export function PasswordField({ id, label, hint, withIcons = false, ...inputProps }) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="field">
      <label className="field-label" htmlFor={id}>
        {label}
      </label>
      <div className={withIcons ? "password-input login-input" : "password-input"}>
        {withIcons && <IconLock />}
        <input
          id={id}
          className="input"
          type={visible ? "text" : "password"}
          aria-describedby={hint ? `${id}-hint` : undefined}
          {...inputProps}
        />
        <button
          type="button"
          className="password-toggle"
          onClick={() => setVisible((v) => !v)}
          aria-label={visible ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
        >
          {withIcons ? <IconEye /> : visible ? "Ẩn" : "Hiện"}
        </button>
      </div>
      {hint && <span className="field-hint" id={`${id}-hint`}>{hint}</span>}
    </div>
  );
}
