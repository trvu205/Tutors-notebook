/**
 * ============================================================
 * FILE: frontend/src/components/ChangePasswordForm.jsx (Khối "Tài khoản đăng nhập")
 * ============================================================
 * 🎯 CHỨC NĂNG:
 *    - Hiện tên đăng nhập của chính người dùng và form đổi mật khẩu
 *      (mật khẩu hiện tại, mật khẩu mới, nhập lại).
 *    - Dùng chung cho học sinh (trang Hồ sơ) và giáo viên (trang Tài khoản).
 *    - Học sinh đăng nhập bằng mật khẩu ngẫu nhiên giáo viên cấp — đây là nơi để tự đổi.
 *
 * 🔗 MỐI QUAN HỆ & LUỒNG DỮ LIỆU:
 *    - Nhận vào từ: accountApi.js, AuthLayout.PasswordField (ô mật khẩu có nút Hiện/Ẩn), ToastContext.
 *    - Cung cấp cho: pages/student/StudentProfile.jsx, pages/teacher/TeacherAccount.jsx.
 *    - Luồng: Form ➔ kiểm tra tại chỗ (khớp, ≥ 8 ký tự) ➔ accountApi.changePassword ➔ BE xác minh mật khẩu cũ ➔ lưu accessToken mới BE trả về.
 * ============================================================
 */
import { useEffect, useState } from "react";
import { accountApi } from "../api/accountApi";
import { useToast } from "../context/ToastContext";
import { useAuth } from "../context/AuthContext";
import { PasswordField } from "./AuthLayout";
import { Alert, ButtonSpinner } from "./ui";

const EMPTY = { currentPassword: "", newPassword: "", confirmPassword: "" };

export default function ChangePasswordForm() {
  const toast = useToast();
  const { auth, login } = useAuth();
  const [username, setUsername] = useState("");
  const [form, setForm] = useState(EMPTY);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;
    accountApi
      .get()
      .then(({ data }) => !cancelled && setUsername(data.username))
      .catch(() => {}); // chỉ để hiển thị — lỗi không chặn việc đổi mật khẩu
    return () => { cancelled = true; };
  }, []);

  const handleChange = (e) => setForm((f) => ({ ...f, [e.target.name]: e.target.value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    if (form.newPassword.length < 8) {
      setError("Mật khẩu mới tối thiểu 8 ký tự");
      return;
    }
    if (form.newPassword !== form.confirmPassword) {
      setError("Mật khẩu nhập lại không khớp");
      return;
    }
    setSaving(true);
    try {
      const { data } = await accountApi.changePassword(form.currentPassword, form.newPassword);
      // Backend thu hồi mọi token cũ -> lưu token mới để phiên này không bị đăng xuất
      if (data?.accessToken && auth) login({ ...auth, accessToken: data.accessToken });
      setForm(EMPTY);
      toast.success("Đã đổi mật khẩu. Các thiết bị khác đã được đăng xuất.");
    } catch (err) {
      const fieldErrors = err.response?.data?.errors;
      setError((fieldErrors && Object.values(fieldErrors)[0]) || err.response?.data?.message || "Đổi mật khẩu thất bại");
    } finally {
      setSaving(false);
    }
  };

  return (
    <form className="form" onSubmit={handleSubmit}>
      {username && (
        <div className="field">
          <span className="field-label">Tên đăng nhập</span>
          <code className="account-username">{username}</code>
        </div>
      )}
      {error && <Alert>{error}</Alert>}
      <PasswordField
        id="account-current-password"
        label="Mật khẩu hiện tại"
        name="currentPassword"
        autoComplete="current-password"
        value={form.currentPassword}
        onChange={handleChange}
        required
      />
      <div className="form-grid">
        <PasswordField
          id="account-new-password"
          label="Mật khẩu mới"
          name="newPassword"
          autoComplete="new-password"
          minLength={8}
          maxLength={100}
          hint="Tối thiểu 8 ký tự."
          value={form.newPassword}
          onChange={handleChange}
          required
        />
        <PasswordField
          id="account-confirm-password"
          label="Nhập lại mật khẩu mới"
          name="confirmPassword"
          autoComplete="new-password"
          value={form.confirmPassword}
          onChange={handleChange}
          required
        />
      </div>
      <div className="form-actions">
        <button type="submit" className="btn btn-primary" disabled={saving}>
          {saving && <ButtonSpinner />}
          {saving ? "Đang lưu..." : "Đổi mật khẩu"}
        </button>
      </div>
    </form>
  );
}
