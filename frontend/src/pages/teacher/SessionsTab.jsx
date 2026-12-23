import { useEffect, useState } from "react";
import { sessionApi } from "../../api/sessionApi";
import Modal from "../../components/Modal";
import ConfirmDialog from "../../components/ConfirmDialog";
import ClassSessionForm from "./ClassSessionForm";
import { useToast } from "../../context/ToastContext";
import { usePagination } from "../../hooks/usePagination";
import { IconCalendar, IconEdit, IconPlus, IconTrash } from "../../components/icons";
import { Alert, EmptyState, LoadingState, Pagination } from "../../components/ui";
import { formatDate, formatTimeRange, timeToMinutes } from "../../utils/format";

const WEEKDAYS = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"];

function weekdayOf(isoDate) {
  const [y, m, d] = isoDate.split("-").map(Number);
  return WEEKDAYS[new Date(y, m - 1, d).getDay()];
}

// subjects / pricePerSession: lấy từ hồ sơ học sinh (StudentDetail) để form chọn môn và tính tổng học phí khi ghi nhiều buổi
export default function SessionsTab({ studentId, subjects, pricePerSession }) {
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const toast = useToast();

  const [formOpen, setFormOpen] = useState(false);
  const [editTarget, setEditTarget] = useState(null);
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const load = async () => {
    setLoading(true);
    setError("");
    try {
      const { data } = await sessionApi.getAllForStudent(studentId);
      setSessions(
        [...data].sort((a, b) =>
          a.sessionDate === b.sessionDate
            ? (timeToMinutes(b.startTime) ?? -1) - (timeToMinutes(a.startTime) ?? -1)
            : a.sessionDate < b.sessionDate ? 1 : -1
        )
      );
    } catch (err) {
      setError(err.response?.data?.message || "Không tải được lịch sử buổi học");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [studentId]);

  const handleSubmit = async (values) => {
    setSaving(true);
    try {
      let message = editTarget ? "Đã cập nhật buổi học" : "Đã ghi nhận buổi học";
      if (editTarget) await sessionApi.update(editTarget.id, values);
      else if (values.sessionDates) {
        const { data } = await sessionApi.createBulk(studentId, values);
        const skipped = data.skippedDates.length;
        message = `Đã ghi ${data.created.length} buổi học${skipped ? `, bỏ qua ${skipped} ngày đã có` : ""}`;
      } else await sessionApi.create(studentId, values);
      setFormOpen(false);
      setEditTarget(null);
      toast.success(message);
      await load();
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    setDeleting(true);
    try {
      await sessionApi.delete(deleteTarget.id);
      setDeleteTarget(null);
      toast.success("Đã xóa buổi học");
      await load();
    } catch (err) {
      toast.error(err.response?.data?.message || "Xóa buổi học thất bại");
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  const pager = usePagination(sessions, 10);
  const totalMinutes = sessions.reduce((sum, s) => sum + (s.duration || 0), 0);
  const closeForm = () => { setFormOpen(false); setEditTarget(null); };

  return (
    <section className="panel">
      <div className="panel-header">
        <div>
          <h2 className="panel-title">Lịch sử buổi học</h2>
          {sessions.length > 0 && (
            <p className="panel-subtitle num">
              {sessions.length} buổi · {Math.round((totalMinutes / 60) * 10) / 10} giờ
            </p>
          )}
        </div>
        <button type="button" className="btn btn-primary btn-sm" onClick={() => setFormOpen(true)}>
          <IconPlus />
          Ghi buổi học
        </button>
      </div>

      {error && (
        <div className="panel-body">
          <Alert>{error}</Alert>
        </div>
      )}

      {loading ? (
        <LoadingState />
      ) : sessions.length === 0 ? (
        <EmptyState
          compact
          icon={IconCalendar}
          title="Chưa có buổi học nào"
          description="Ghi lại mỗi buổi dạy để theo dõi tiến độ và tự tính học phí theo tháng."
        />
      ) : (
        <>
          <div className="table-scroll">
            <table className="table">
              <thead>
                <tr>
                  <th>Ngày học</th>
                  <th>Giờ</th>
                  <th>Môn</th>
                  <th className="col-num">Thời lượng</th>
                  <th>Ghi chú</th>
                  <th className="col-actions">
                    <span className="visually-hidden">Thao tác</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {pager.pageItems.map((s) => (
                  <tr key={s.id}>
                    <td className="nowrap num">
                      <span className="weekday">{weekdayOf(s.sessionDate)}</span>
                      {formatDate(s.sessionDate)}
                    </td>
                    <td className="num nowrap" data-label="Giờ">
                      {formatTimeRange(s.startTime, s.duration) || <span className="text-muted">—</span>}
                    </td>
                    <td className="nowrap" data-label="Môn">{s.subjectName || <span className="text-muted">—</span>}</td>
                    <td className="col-num" data-label="Thời lượng">{s.duration} phút</td>
                    <td>{s.note || <span className="text-muted">—</span>}</td>
                    <td className="col-actions">
                      <div className="row-actions">
                        <button type="button" className="btn btn-ghost btn-sm"
                          onClick={() => { setEditTarget(s); setFormOpen(true); }}
                          aria-label={`Sửa buổi học ngày ${formatDate(s.sessionDate)}`} title="Sửa buổi học">
                          <IconEdit />
                          Sửa
                        </button>
                        <button
                          type="button"
                          className="btn btn-ghost btn-icon btn-sm btn-danger-ghost"
                          onClick={() => setDeleteTarget(s)}
                          aria-label={`Xóa buổi học ngày ${formatDate(s.sessionDate)}`}
                          title="Xóa buổi học"
                        >
                          <IconTrash />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination {...pager} onChange={pager.setPage} />
        </>
      )}

      {formOpen && (
        <Modal title={editTarget ? "Sửa buổi học" : "Ghi buổi học"} busy={saving} onClose={closeForm}>
          <ClassSessionForm key={editTarget?.id ?? "new"} initialValues={editTarget} loading={saving} studentId={studentId}
            subjects={subjects} pricePerSession={pricePerSession} allowBulk={!editTarget}
            submitLabel={editTarget ? "Lưu thay đổi" : "Lưu buổi học"} onCancel={closeForm} onSubmit={handleSubmit} />
        </Modal>
      )}

      {deleteTarget && (
        <ConfirmDialog
          title="Xóa buổi học"
          message={`Xóa buổi học ngày ${formatDate(deleteTarget.sessionDate)}? Học phí tháng đó sẽ được tính lại nếu chưa thu. Hành động này không thể hoàn tác.`}
          confirmLabel="Xóa buổi học"
          danger
          loading={deleting}
          onCancel={() => setDeleteTarget(null)}
          onConfirm={handleDelete}
        />
      )}
    </section>
  );
}
