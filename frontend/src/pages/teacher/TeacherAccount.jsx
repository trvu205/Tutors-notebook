/**
 * ============================================================
 * FILE: frontend/src/pages/teacher/TeacherAccount.jsx (Tài khoản giáo viên)
 * ============================================================
 * 🎯 CHỨC NĂNG:
 *    - Trang "Tài khoản": xem email đăng nhập và đổi mật khẩu của giáo viên.
 *
 * 🔗 MỐI QUAN HỆ & LUỒNG DỮ LIỆU:
 *    - Nhận vào từ: components/ChangePasswordForm.jsx.
 *    - Cung cấp cho: Route `/teacher/account` (App.jsx), mở từ menu tài khoản trên topbar.
 * ============================================================
 */
import ChangePasswordForm from "../../components/ChangePasswordForm";
import { PageHeader } from "../../components/ui";

export default function TeacherAccount() {
  return (
    <>
      <PageHeader title="Tài khoản" description="Thông tin đăng nhập của bạn." />
      <section className="panel account-panel">
        <div className="panel-header">
          <h2 className="panel-title">Đổi mật khẩu</h2>
        </div>
        <div className="panel-body">
          <ChangePasswordForm />
        </div>
      </section>
    </>
  );
}
