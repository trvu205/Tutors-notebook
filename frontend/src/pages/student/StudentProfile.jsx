/**
 * ============================================================
 * FILE: frontend/src/pages/student/StudentProfile.jsx (Hồ sơ học sinh)
 * ============================================================
 * 🎯 CHỨC NĂNG:
 *    - Học sinh xem thông tin cá nhân do giáo viên quản lý (chỉ đọc) và các môn đang học.
 *    - Khối "Tài khoản đăng nhập": xem tên đăng nhập, tự đổi mật khẩu giáo viên đã cấp.
 *
 * 🔗 MỐI QUAN HỆ & LUỒNG DỮ LIỆU:
 *    - Nhận vào từ: studentApi.getProfile(), components/ChangePasswordForm.jsx.
 *    - Cung cấp cho: Route `/student/profile` (App.jsx).
 * ============================================================
 */
import { useEffect, useState } from "react";
import { studentApi } from "../../api/studentApi";
import ChangePasswordForm from "../../components/ChangePasswordForm";
import { Alert, Avatar, LoadingState, PageHeader } from "../../components/ui";
import { formatDate } from "../../utils/format";

export default function StudentProfile() {
  const [student, setStudent] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    studentApi
      .getProfile()
      .then(({ data }) => setStudent(data))
      .catch((err) => setError(err.response?.data?.message || "Không tải được hồ sơ"));
  }, []);

  if (error) return <Alert>{error}</Alert>;
  if (!student) return <LoadingState />;

  return (
    <>
      <PageHeader title="Hồ sơ" description="Thông tin do giáo viên quản lý. Liên hệ giáo viên nếu cần chỉnh sửa." />
      <div className="grid-2">
        <section className="panel profile-panel">
          <h2 className="panel-title">Thông tin cá nhân</h2>
          <div className="profile-main">
            <Avatar name={student.name} size="lg" />
            <dl className="desc-list profile-facts">
              <div>
                <dt>Họ và tên</dt>
                <dd>{student.name}</dd>
              </div>
              <div>
                <dt>Ngày sinh</dt>
                <dd className="num">{formatDate(student.dateOfBirth)}</dd>
              </div>
              <div>
                <dt>Số điện thoại</dt>
                <dd className="num">{student.phone || "—"}</dd>
              </div>
              <div>
                <dt>Địa chỉ</dt>
                <dd>{student.address || "—"}</dd>
              </div>
            </dl>
          </div>
          {student.subjects?.length > 0 && (
            <div className="profile-subjects">
              <span className="profile-subjects-label">Môn học</span>
              <div className="tag-list">
                {student.subjects.map((sub) => (
                  <span key={sub.id} className="tag tag-brand">
                    {sub.name}
                  </span>
                ))}
              </div>
            </div>
          )}
        </section>

        <section className="panel account-panel">
          <div className="panel-header">
            <div>
              <h2 className="panel-title">Tài khoản đăng nhập</h2>
              <p className="panel-subtitle">Nên đổi mật khẩu giáo viên đã cấp sang mật khẩu của riêng bạn.</p>
            </div>
          </div>
          <div className="panel-body">
            <ChangePasswordForm />
          </div>
        </section>
      </div>
    </>
  );
}
