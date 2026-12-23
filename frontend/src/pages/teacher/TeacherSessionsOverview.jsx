// Trang buổi học giáo viên quản lý dữ liệu và thao tác ghi, sửa, xóa, chọn màu.
import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { sessionApi } from "../../api/sessionApi";
import { studentApi } from "../../api/studentApi";
import ConfirmDialog from "../../components/ConfirmDialog";
import Modal from "../../components/Modal";
import ScheduleCalendar from "../../components/ScheduleCalendar";
import ClassSessionForm from "./ClassSessionForm";
import SessionColorsEditor from "./SessionColorsEditor";
import { useToast } from "../../context/ToastContext";
import { IconCalendar, IconEdit, IconTrash } from "../../components/icons";
import { Alert, LoadingState } from "../../components/ui";
import { formatDate } from "../../utils/format";

export default function TeacherSessionsOverview() {
  const [sessions, setSessions] = useState([]);
  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [studentFilter, setStudentFilter] = useState("");
  const [editingColors, setEditingColors] = useState(false);

  // null = đóng form; {} hoặc { sessionDate, startTime }. ?new=1 (nút "Ghi buổi học" ở Tổng quan) mở sẵn form
  const [searchParams, setSearchParams] = useSearchParams();
  const [createSlot, setCreateSlot] = useState(() => (searchParams.get("new") === "1" ? {} : null));
  const [saving, setSaving] = useState(false);
  const [editTarget, setEditTarget] = useState(null);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const toast = useToast();

  const load = async () => {
    setLoading(true);
    setError("");
    try {
      const [sessionRes, studentRes] = await Promise.all([sessionApi.getAllForTeacher(), studentApi.getAll()]);
      setSessions(sessionRes.data);
      setStudents(studentRes.data);
    } catch (err) {
      setError(err.response?.data?.message || "Không tải được danh sách buổi học");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    if (searchParams.has("new")) setSearchParams({}, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleCreate = async ({ studentId, ...values }) => {
    setSaving(true);
    try {
      if (values.sessionDates) {
        const { data } = await sessionApi.createBulk(studentId, values);
        const skipped = data.skippedDates.length;
        toast.success(`Đã ghi ${data.created.length} buổi học${skipped ? `, bỏ qua ${skipped} ngày đã có` : ""}`);
      } else {
        await sessionApi.create(studentId, values);
        toast.success("Đã ghi nhận buổi học");
      }
      setCreateSlot(null);
      await load();
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    setDeleting(true);
    try {
      await sessionApi.delete(deleteTarget.id);
      toast.success("Đã xóa buổi học thành công!");
      setDeleteTarget(null);
      await load();
    } catch (err) {
      toast.error(err.response?.data?.message || "Xóa buổi học thất bại");
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  const handleUpdate = async (values) => {
    setSaving(true);
    try {
      await sessionApi.update(editTarget.id, values);
      setEditTarget(null);
      toast.success("Đã cập nhật buổi học");
      await load();
    } finally {
      setSaving(false);
    }
  };

  const priceByStudent = useMemo(() => new Map(students.map((s) => [s.id, s.pricePerSession || 0])), [students]);
  const sortedStudents = useMemo(() => [...students].sort((a, b) => a.name.localeCompare(b.name, "vi")), [students]);
  const studentSessions = useMemo(
    () => studentFilter ? sessions.filter((s) => String(s.studentId) === studentFilter) : sessions,
    [sessions, studentFilter]
  );

  const deleteButton = (s, size = "btn-sm") => (
    <button
      type="button"
      className={`btn btn-ghost btn-icon ${size} btn-danger-text`}
      onClick={() => setDeleteTarget(s)}
      aria-label={`Xóa buổi học ngày ${formatDate(s.sessionDate)} của ${s.studentName}`}
      title="Xóa buổi học"
    >
      <IconTrash />
    </button>
  );

  const editButton = (s, size = "btn-sm") => (
    <button type="button" className={`btn btn-ghost ${size === "btn-xs" ? "btn-icon" : ""} ${size}`}
      onClick={() => setEditTarget(s)}
      aria-label={`Sửa buổi học ngày ${formatDate(s.sessionDate)} của ${s.studentName}`} title="Sửa buổi học">
      <IconEdit />
      {size !== "btn-xs" && "Sửa"}
    </button>
  );

  return (
    <>
      {error && <Alert>{error}</Alert>}
      {loading && <section className="panel"><LoadingState /></section>}
      {/* Giữ nguyên ngày và chế độ xem khi tải lại sau thao tác ghi, sửa, xóa. */}
      <div hidden={loading || !!error}>
        <ScheduleCalendar
          sessions={studentSessions}
          showStudents
          students={sortedStudents}
          studentId={studentFilter}
          onStudentChange={setStudentFilter}
          actions={
            <button type="button" className="btn" onClick={() => setEditingColors(true)} disabled={!students.length}>
              <IconEdit /> Chọn màu
            </button>
          }
          sessionLabel={(s) => s.studentName}
          getPrice={(s) => priceByStudent.get(s.studentId) || 0}
          onCreate={setCreateSlot}
          renderRowActions={(s) => <>{editButton(s)}{deleteButton(s)}</>}
          renderSession={(s) => (
            <>
              <Link to={`/teacher/students/${s.studentId}`} className="cal-event-title">{s.studentName}</Link>
              {s.subjectName && <p className="cal-event-subject">{s.subjectName}</p>}
              {s.note && <p className="cal-event-note">{s.note}</p>}
              <div className="cal-event-actions">
                {editButton(s, "btn-xs")}
                {deleteButton(s, "btn-xs")}
              </div>
            </>
          )}
        />
      </div>

      {editingColors && <SessionColorsEditor students={sortedStudents} initialStudentId={studentFilter}
        onClose={() => setEditingColors(false)} onSaved={() => {
          setEditingColors(false);
          toast.success("Đã lưu màu buổi học");
          load();
        }} />}

      {createSlot && !loading && (
        <Modal title={<span className="session-dialog-title"><IconCalendar /> Ghi buổi học</span>} onClose={() => setCreateSlot(null)} busy={saving}>
          <ClassSessionForm
            students={sortedStudents}
            allowBulk
            initialValues={createSlot}
            loading={saving}
            onSubmit={handleCreate}
            onCancel={() => setCreateSlot(null)}
          />
        </Modal>
      )}

      {editTarget && (
        <Modal title={<span className="session-dialog-title"><IconEdit /> Sửa buổi học · {editTarget.studentName}</span>} busy={saving} onClose={() => setEditTarget(null)}>
          <ClassSessionForm initialValues={editTarget} loading={saving} submitLabel="Lưu thay đổi" studentId={editTarget.studentId}
            subjects={students.find((st) => st.id === editTarget.studentId)?.subjects}
            onSubmit={handleUpdate} onCancel={() => setEditTarget(null)} />
        </Modal>
      )}

      {deleteTarget && (
        <ConfirmDialog
          title="Xóa buổi học"
          message={`Xóa buổi học ngày ${formatDate(deleteTarget.sessionDate)} của "${deleteTarget.studentName}"? Học phí tháng đó sẽ được tính lại nếu chưa thu.`}
          confirmLabel="Xóa buổi học"
          danger
          loading={deleting}
          onCancel={() => setDeleteTarget(null)}
          onConfirm={handleDelete}
        />
      )}
    </>
  );
}
