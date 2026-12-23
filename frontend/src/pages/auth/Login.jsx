import { useEffect, useRef, useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { authApi, authError } from "../../api/authApi";
import { useAuth } from "../../context/AuthContext";
import AuthLayout, { PasswordField } from "../../components/AuthLayout";
import GoogleAuth from "../../components/GoogleAuth";
import { IconArrowLeft, IconUser } from "../../components/icons";
import { Alert, ButtonSpinner } from "../../components/ui";
import useSlowHint from "../../hooks/useSlowHint";

const HOME_BY_ROLE = {
  TEACHER: "/teacher/dashboard",
  STUDENT: "/student/dashboard",
};

const WAIT_MESSAGE = {
  connecting: "Đang chờ máy chủ sẵn sàng. Trang sẽ tự tiếp tục đăng nhập.",
  reconnecting: "Máy chủ vẫn đang khởi động, có thể mất 1–3 phút. Trang sẽ tự thử đăng nhập lại.",
  authenticating: "Máy chủ đang xác thực tài khoản.",
};

export default function Login() {
  const [form, setForm] = useState({ email: "", password: "" });
  const [error, setError] = useState("");
  const [phase, setPhase] = useState(null);
  const loading = phase !== null;
  const pendingLogin = useRef(null);
  const slow = useSlowHint(loading);
  const { login } = useAuth();
  const navigate = useNavigate();

  useEffect(() => () => pendingLogin.current?.abort(), []);

  const cancelLogin = () => {
    pendingLogin.current?.abort();
    pendingLogin.current = null;
    setPhase(null);
  };

  const finish = (account) => {
    login(account);
    navigate(HOME_BY_ROLE[account.role], { replace: true });
  };

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (pendingLogin.current) return;
    const controller = new AbortController();
    pendingLogin.current = controller;
    setError("");
    try {
      const { data } = await authApi.login({ ...form, email: form.email.trim() }, controller.signal, setPhase);
      if (controller.signal.aborted) return;
      finish(data);
    } catch (err) {
      if (!controller.signal.aborted) setError(authError(err, "Đăng nhập thất bại"));
    } finally {
      if (pendingLogin.current === controller) {
        pendingLogin.current = null;
        setPhase(null);
      }
    }
  };

  return (
    <AuthLayout
      title="Chào mừng trở lại"
      subtitle="Đăng nhập để tiếp tục với Tutor’s Notebook."
      footer={
        <>
          Giáo viên chưa có tài khoản? <Link to="/register">Đăng ký</Link>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="form">
        {error && <Alert>{error}</Alert>}

        <div className="field">
          <label className="field-label" htmlFor="login-email">
            Email hoặc tên đăng nhập
          </label>
          <div className="login-input">
            <IconUser />
            <input
              id="login-email"
              name="email"
              type="text"
              className="input"
              autoComplete="username"
              readOnly={loading}
              autoCapitalize="none"
              spellCheck={false}
              placeholder="Nhập email hoặc tên đăng nhập"
              value={form.email}
              onChange={handleChange}
              required
            />
          </div>
        </div>

        <PasswordField
          id="login-password"
          withIcons
          placeholder="Nhập mật khẩu"
          label="Mật khẩu"
          name="password"
          autoComplete="current-password"
          readOnly={loading}
          value={form.password}
          onChange={handleChange}
          required
        />

        <button type="submit" className="btn btn-primary btn-block auth-submit" disabled={loading}>
          {loading && <ButtonSpinner />}
          {loading ? "Đang đăng nhập..." : "Đăng nhập"}
          {!loading && <IconArrowLeft className="login-arrow" />}
        </button>
        {loading && (slow || phase === "reconnecting") && (
          <Alert tone="info">
            {WAIT_MESSAGE[phase]}{" "}
            <button type="button" className="link-btn" onClick={cancelLogin}>Hủy yêu cầu</button>
          </Alert>
        )}
      </form>
      <GoogleAuth onAuthenticated={finish} disabled={loading} />
    </AuthLayout>
  );
}
