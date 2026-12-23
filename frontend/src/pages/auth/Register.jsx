import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { authApi, authError } from "../../api/authApi";
import { useAuth } from "../../context/AuthContext";
import AuthLayout, { PasswordField } from "../../components/AuthLayout";
import GoogleAuth from "../../components/GoogleAuth";
import { IconArrowLeft, IconAt, IconMail, IconPhone, IconUser } from "../../components/icons";
import { Alert, ButtonSpinner } from "../../components/ui";
import useSlowHint from "../../hooks/useSlowHint";

export default function Register() {
  const [form, setForm] = useState({ name: "", email: "", username: "", password: "", phone: "" });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const slow = useSlowHint(loading);
  const { login } = useAuth();
  const navigate = useNavigate();

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const finish = (account) => {
    login(account);
    navigate("/teacher/dashboard", { replace: true });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const { data } = await authApi.register({
        ...form,
        email: form.email.trim(),
        username: form.username.trim(),
        phone: form.phone.trim() || null,
      });
      finish(data);
    } catch (err) {
      setError(authError(err, "Đăng ký thất bại."));
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout
      registration
      title="Tạo tài khoản giáo viên"
      subtitle="Quản lý lớp học cùng Tutor’s Notebook."
      footer={
        <>
          Đã có tài khoản? <Link to="/login">Đăng nhập</Link>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="form register-form">
        {error && <Alert>{error}</Alert>}

        <div className="register-row">
          <div className="field">
            <label className="field-label" htmlFor="reg-name">
              Họ và tên
            </label>
            <div className="login-input">
              <IconUser />
              <input
                id="reg-name"
                name="name"
                className="input"
                autoComplete="name"
                placeholder="Nguyễn Văn A"
                value={form.name}
                onChange={handleChange}
                maxLength={100}
                required
              />
            </div>
          </div>
          <div className="field">
            <label className="field-label" htmlFor="reg-phone">
              Số điện thoại <span className="opt">(không bắt buộc)</span>
            </label>
            <div className="login-input">
              <IconPhone />
              <input
                id="reg-phone"
                name="phone"
                type="tel"
                className="input"
                autoComplete="tel"
                placeholder="0912 345 678"
                value={form.phone}
                onChange={handleChange}
                maxLength={30}
              />
            </div>
          </div>
        </div>

        <div className="field">
          <label className="field-label" htmlFor="reg-email">
            Email
          </label>
          <div className="login-input">
            <IconMail />
            <input
              id="reg-email"
              name="email"
              type="email"
              className="input"
              autoComplete="email"
              placeholder="ban@email.com"
              value={form.email}
              onChange={handleChange}
              maxLength={254}
              required
            />
          </div>
        </div>

        <div className="register-row">
          <div className="field">
            <label className="field-label" htmlFor="reg-username">
              Tên đăng nhập
            </label>
            <div className="login-input">
              <IconAt />
              <input
                id="reg-username"
                name="username"
                className="input"
                autoComplete="username"
                autoCapitalize="none"
                spellCheck={false}
                placeholder="nguyenvana"
                value={form.username}
                onChange={handleChange}
                minLength={3}
                maxLength={30}
                pattern="[A-Za-z0-9._]{3,30}"
                title="3–30 ký tự gồm chữ không dấu, số, dấu chấm hoặc gạch dưới"
                aria-describedby="reg-username-hint"
                required
              />
            </div>
            <span className="field-hint" id="reg-username-hint">
              3–30 ký tự gồm chữ không dấu, số, dấu chấm hoặc gạch dưới.
            </span>
          </div>
          <PasswordField
            id="reg-password"
            withIcons
            label="Mật khẩu"
            name="password"
            autoComplete="new-password"
            hint="Tối thiểu 8 ký tự."
            minLength={8}
            maxLength={72}
            value={form.password}
            onChange={handleChange}
            required
          />
        </div>

        <button type="submit" className="btn btn-primary btn-block auth-submit" disabled={loading}>
          {loading && <ButtonSpinner />}
          {loading ? "Đang tạo tài khoản..." : "Tạo tài khoản"}
          {!loading && <IconArrowLeft className="login-arrow" />}
        </button>
        {slow && (
          <Alert tone="info">
            Máy chủ đang phản hồi chậm hơn bình thường. Vui lòng chờ thêm một chút.
          </Alert>
        )}
      </form>
      <GoogleAuth onAuthenticated={finish} disabled={loading} />
    </AuthLayout>
  );
}
