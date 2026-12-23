/**
 * ============================================================
 * FILE: frontend/src/pages/teacher/StudentsList.jsx (Student Management List)
 * ============================================================
 * 🎯 CHỨC NĂNG:
 *    - Quản lý danh sách học sinh của gia sư:
 *      + Bảng học sinh có tìm kiếm (không dấu), lọc theo tài khoản/môn học, phân trang phía client.
 *      + Mở sẵn form thêm mới khi URL có `?new=1` (từ nút "Thêm học sinh" ở Tổng quan).
 *      + Thêm học sinh mới: Mở modal chứa StudentForm.
 *      + Cấp tài khoản đăng nhập (Tự động sinh username + password ngẫu nhiên và hiển thị popup cho giáo viên sao chép gửi học sinh).
 *      + Xóa học sinh: Mở ConfirmDialog xác nhận an toàn trước khi xóa khỏi CSDL.
 *
 * 🔗 MỐI QUAN HỆ & LUỒNG DỮ LIỆU:
 *    - Nhận vào từ: studentApi.js (getAll, create, delete, createAccount, resetAccountPassword), Modal.jsx, ConfirmDialog.jsx, StudentForm.jsx, ToastContext.
 *    - Cung cấp cho: Route `/teacher/students` trong App.jsx.
 *    - Luồng dữ liệu: studentApi.getAll() ➔ Render danh sách học sinh ➔ Click tên học sinh chuyển sang trang chi tiết StudentDetail.jsx.
 * ============================================================
 */
import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { studentApi } from "../../api/studentApi";
import Modal from "../../components/Modal";
import ConfirmDialog from "../../components/ConfirmDialog";
import StudentForm from "./StudentForm";
import { useToast } from "../../context/ToastContext";
import { usePagination } from "../../hooks/usePagination";
import { IconCopy, IconEdit, IconKey, IconPlus, IconTrash, IconUsers } from "../../components/icons";
import {
  Alert,
  Avatar,
  EmptyState,
  LoadingState,
  PageHeader,
  Pagination,
  SearchInput,
  SegmentedControl,
} from "../../components/ui";
import { formatDate, formatMoney, matchesSearch } from "../../utils/format";

const MAX_VISIBLE_SUBJECTS = 2;

export default function StudentsList() {
  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const toast = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  // ?new=1 (VD từ nút "Thêm học sinh" ở Tổng quan) -> mở sẵn form thêm mới
  const [formState, setFormState] = useState(() => (searchParams.get("new") ? { mode: "create" } : null));
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const [creatingAccountId, setCreatingAccountId] = useState(null);
  const [accountResult, setAccountResult] = useState(null); // { name, username, password, reset? }
  const [resetTarget, setResetTarget] = useState(null); // học sinh cần cấp lại mật khẩu
  const [resetting, setResetting] = useState(false);

  const [query, setQuery] = useState("");
  const [accountFilter, setAccountFilter] = useState("all"); // all | with | without
  const [subjectFilter, setSubjectFilter] = useState("");

  const loadStudents = async () => {
    setLoading(true);
    setError("");
    try {
      const { data } = await studentApi.getAll();
      setStudents(data);
    } catch (err) {
      setError(err.response?.data?.message || "Không tải được danh sách học sinh");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadStudents();
  }, []);

  const closeForm = () => {
    setFormState(null);
    if (searchParams.has("new")) setSearchParams({}, { replace: true });
  };

  const handleSubmitForm = async (values) => {
    setSaving(true);
    try {
      if (formState.mode === "edit") {
        await studentApi.update(formState.student.id, values);
        toast.success("Cập nhật thông tin học sinh thành công!");
      } else {
        await studentApi.create(values);
        toast.success("Thêm học sinh mới thành công!");
      }
      closeForm();
      await loadStudents();
    } catch (err) {
      toast.error(err.response?.data?.message || "Lưu thông tin thất bại");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    setDeleting(true);
    try {
      await studentApi.delete(deleteTarget.id);
      toast.success(`Đã xóa học sinh "${deleteTarget.name}"`);
      setDeleteTarget(null);
      await loadStudents();
    } catch (err) {
      toast.error(err.response?.data?.message || "Xóa thất bại");
    } finally {
      setDeleting(false);
    }
  };

  const handleCreateAccount = async (student) => {
    setCreatingAccountId(student.id);
    try {
      const { data } = await studentApi.createAccount(student.id);
      setAccountResult({ name: student.name, username: data.username, password: data.password });
      toast.success(`Đã tạo tài khoản cho ${student.name}`);
      await loadStudents();
    } catch (err) {
      toast.error(err.response?.data?.message || "Tạo tài khoản thất bại");
    } finally {
      setCreatingAccountId(null);
    }
  };

  const handleResetPassword = async () => {
    setResetting(true);
    try {
      const { data } = await studentApi.resetAccountPassword(resetTarget.id);
      setAccountResult({ name: resetTarget.name, username: data.username, password: data.password, reset: true });
      setResetTarget(null);
    } catch (err) {
      toast.error(err.response?.data?.message || "Cấp lại mật khẩu thất bại");
    } finally {
      setResetting(false);
    }
  };

  const handleCopy = async (text, label) => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success(`Đã sao chép ${label}`);
    } catch {
      toast.error("Không sao chép được, hãy chọn và sao chép thủ công");
    }
  };

  // Danh sách môn học xuất hiện trong dữ liệu -> dùng cho bộ lọc
  const subjectOptions = useMemo(() => {
    const map = new Map();
    students.forEach((s) => s.subjects.forEach((sub) => map.set(sub.id, sub.name)));
    return [...map.entries()].sort((a, b) => a[1].localeCompare(b[1], "vi"));
  }, [students]);

  const withAccountCount = students.filter((s) => s.hasAccount).length;

  const filtered = useMemo(
    () =>
      students.filter(
        (s) =>
          matchesSearch(query, s.name, s.phone, s.address) &&
          (accountFilter === "all" || (accountFilter === "with") === s.hasAccount) &&
          (!subjectFilter || s.subjects.some((sub) => String(sub.id) === subjectFilter))
      ),
    [students, query, accountFilter, subjectFilter]
  );

  const pager = usePagination(filtered, 10);
  const resetPage = () => pager.setPage(1);
  const hasFilter = query || accountFilter !== "all" || subjectFilter;

  return (
    <>
      <PageHeader
        title="Học sinh"
        description="Hồ sơ, môn học, tài khoản đăng nhập và học phí của từng học sinh."
        actions={
          <button type="button" className="btn btn-primary" onClick={() => setFormState({ mode: "create" })}>
            <IconPlus />
            Thêm học sinh
          </button>
        }
      />

      {error && <Alert>{error}</Alert>}

      <section className="panel">
        {loading ? (
          <LoadingState />
        ) : students.length === 0 ? (
          <EmptyState
            icon={IconUsers}
            title="Chưa có học sinh nào"
            description="Thêm học sinh để bắt đầu ghi buổi học, giao bài tập và tính học phí."
            action={
              <button type="button" className="btn btn-primary" onClick={() => setFormState({ mode: "create" })}>
                <IconPlus />
                Thêm học sinh
              </button>
            }
          />
        ) : (
          <>
            <div className="toolbar">
              <SearchInput
                value={query}
                onChange={(v) => {
                  setQuery(v);
                  resetPage();
                }}
                placeholder="Tìm theo tên, SĐT, địa chỉ"
              />
              <SegmentedControl
                label="Lọc theo tài khoản"
                value={accountFilter}
                onChange={(v) => {
                  setAccountFilter(v);
                  resetPage();
                }}
                options={[
                  { value: "all", label: "Tất cả", count: students.length },
                  { value: "with", label: "Có tài khoản", count: withAccountCount },
                  { value: "without", label: "Chưa có", count: students.length - withAccountCount },
                ]}
              />
              {subjectOptions.length > 0 && (
                <select
                  className="select select-sm toolbar-select"
                  value={subjectFilter}
                  aria-label="Lọc theo môn học"
                  onChange={(e) => {
                    setSubjectFilter(e.target.value);
                    resetPage();
                  }}
                >
                  <option value="">Tất cả môn học</option>
                  {subjectOptions.map(([id, name]) => (
                    <option key={id} value={id}>
                      {name}
                    </option>
                  ))}
                </select>
              )}
              <span className="toolbar-spacer" />
              <span className="toolbar-count">{filtered.length} học sinh</span>
            </div>

            {filtered.length === 0 ? (
              <EmptyState
                compact
                title="Không tìm thấy học sinh phù hợp"
                description="Thử từ khóa khác hoặc bỏ bớt bộ lọc."
                action={
                  hasFilter && (
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() => {
                        setQuery("");
                        setAccountFilter("all");
                        setSubjectFilter("");
                      }}
                    >
                      Xóa bộ lọc
                    </button>
                  )
                }
              />
            ) : (
              <div className="table-scroll">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Học sinh</th>
                      <th>Môn học</th>
                      <th className="col-optional col-xl">Ngày sinh</th>
                      <th className="col-optional col-lg">Địa chỉ</th>
                      <th className="col-num col-optional">Học phí/buổi</th>
                      <th>Tài khoản</th>
                      <th className="col-actions">
                        <span className="visually-hidden">Thao tác</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {pager.pageItems.map((s) => {
                      const extraSubjects = s.subjects.length - MAX_VISIBLE_SUBJECTS;
                      return (
                        <tr key={s.id}>
                          <td>
                            <div className="person">
                              <Avatar name={s.name} />
                              <div className="person-meta">
                                <Link to={`/teacher/students/${s.id}`} className="person-name">
                                  {s.name}
                                </Link>
                                <span className="person-sub num">{s.phone || "Chưa có SĐT"}</span>
                              </div>
                            </div>
                          </td>
                          <td>
                            {s.subjects.length === 0 ? (
                              <span className="text-muted">—</span>
                            ) : (
                              <div className="tag-list">
                                {s.subjects.slice(0, MAX_VISIBLE_SUBJECTS).map((sub) => (
                                  <span key={sub.id} className="tag">
                                    {sub.name}
                                  </span>
                                ))}
                                {extraSubjects > 0 && (
                                  <span
                                    className="tag"
                                    title={s.subjects
                                      .slice(MAX_VISIBLE_SUBJECTS)
                                      .map((sub) => sub.name)
                                      .join(", ")}
                                  >
                                    +{extraSubjects}
                                  </span>
                                )}
                              </div>
                            )}
                          </td>
                          <td className="col-optional col-xl num nowrap">{formatDate(s.dateOfBirth)}</td>
                          <td className="col-optional col-lg">
                            <span className="cell-truncate" title={s.address || undefined}>
                              {s.address || "—"}
                            </span>
                          </td>
                          <td className="col-num col-optional">
                            {s.pricePerSession != null ? formatMoney(s.pricePerSession) : <span className="text-muted">Chưa đặt</span>}
                          </td>
                          <td className="nowrap">
                            {s.hasAccount ? (
                              <span className="account-cell">
                                <span className="status status-success">Đã cấp</span>
                                <button
                                  type="button"
                                  className="link-btn text-sm"
                                  onClick={() => setResetTarget(s)}
                                  title="Học sinh quên mật khẩu? Cấp mật khẩu mới"
                                >
                                  Cấp lại MK
                                </button>
                              </span>
                            ) : (
                              <button
                                type="button"
                                className="link-btn text-sm"
                                disabled={creatingAccountId === s.id}
                                onClick={() => handleCreateAccount(s)}
                              >
                                <IconKey />
                                {creatingAccountId === s.id ? "Đang tạo..." : "Cấp tài khoản"}
                              </button>
                            )}
                          </td>
                          <td className="col-actions">
                            <div className="row-actions">
                              <button
                                type="button"
                                className="btn btn-ghost btn-icon btn-sm"
                                onClick={() => setFormState({ mode: "edit", student: s })}
                                aria-label={`Sửa thông tin ${s.name}`}
                                title="Sửa thông tin"
                              >
                                <IconEdit />
                              </button>
                              <button
                                type="button"
                                className="btn btn-ghost btn-icon btn-sm btn-danger-ghost"
                                onClick={() => setDeleteTarget(s)}
                                aria-label={`Xóa ${s.name}`}
                                title="Xóa học sinh"
                              >
                                <IconTrash />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
            <Pagination {...pager} onChange={pager.setPage} />
          </>
        )}
      </section>

      {formState && (
        <Modal title={formState.mode === "edit" ? "Sửa thông tin học sinh" : "Thêm học sinh"} busy={saving} onClose={closeForm} size="lg">
          <StudentForm
            initialValue={formState.mode === "edit" ? formState.student : undefined}
            submitLabel={formState.mode === "edit" ? "Lưu thay đổi" : "Thêm học sinh"}
            loading={saving}
            onCancel={closeForm}
            onSubmit={handleSubmitForm}
          />
        </Modal>
      )}

      {deleteTarget && (
        <ConfirmDialog
          title="Xóa học sinh"
          message={`Xóa học sinh "${deleteTarget.name}"? Toàn bộ buổi học, bài tập, bài nộp, học phí và tài khoản đăng nhập của học sinh này sẽ bị xóa vĩnh viễn.`}
          confirmLabel="Xóa học sinh"
          danger
          loading={deleting}
          onConfirm={handleDelete}
          onCancel={() => setDeleteTarget(null)}
        />
      )}

      {resetTarget && (
        <ConfirmDialog
          title="Cấp lại mật khẩu"
          message={`Tạo mật khẩu mới cho ${resetTarget.name}? Mật khẩu cũ sẽ không dùng được nữa; tên đăng nhập giữ nguyên.`}
          confirmLabel="Cấp mật khẩu mới"
          loading={resetting}
          onConfirm={handleResetPassword}
          onCancel={() => setResetTarget(null)}
        />
      )}

      {accountResult && (
        <Modal title={accountResult.reset ? "Đã cấp mật khẩu mới" : "Đã cấp tài khoản"} onClose={() => setAccountResult(null)}>
          <p>
            Gửi thông tin đăng nhập dưới đây cho <strong>{accountResult.name}</strong>.
          </p>
          <dl className="credentials">
            <div>
              <dt>Tên đăng nhập</dt>
              <dd>
                <code>{accountResult.username}</code>
                <button
                  type="button"
                  className="btn btn-ghost btn-icon btn-sm"
                  onClick={() => handleCopy(accountResult.username, "tên đăng nhập")}
                  aria-label="Sao chép tên đăng nhập"
                  title="Sao chép"
                >
                  <IconCopy />
                </button>
              </dd>
            </div>
            <div>
              <dt>Mật khẩu</dt>
              <dd>
                <code>{accountResult.password}</code>
                <button
                  type="button"
                  className="btn btn-ghost btn-icon btn-sm"
                  onClick={() => handleCopy(accountResult.password, "mật khẩu")}
                  aria-label="Sao chép mật khẩu"
                  title="Sao chép"
                >
                  <IconCopy />
                </button>
              </dd>
            </div>
          </dl>
          <Alert tone="warning">
            Mật khẩu chỉ hiển thị <strong>một lần duy nhất</strong> — hệ thống chỉ lưu bản mã hóa nên không thể xem lại.
            Học sinh có thể tự đổi mật khẩu trong trang Hồ sơ sau khi đăng nhập.
          </Alert>
          <div className="modal-actions">
            <button type="button" className="btn btn-primary" onClick={() => setAccountResult(null)}>
              Đã ghi lại
            </button>
          </div>
        </Modal>
      )}
    </>
  );
}
