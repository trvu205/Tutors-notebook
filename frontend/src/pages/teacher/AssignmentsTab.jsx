import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { assignmentApi } from "../../api/assignmentApi";
import ConfirmDialog from "../../components/ConfirmDialog";
import AssignmentForm, { AssignmentModal } from "./AssignmentForm";
import { useToast } from "../../context/ToastContext";
import { usePagination } from "../../hooks/usePagination";
import { IconEdit, IconNote, IconPlus, IconTrash } from "../../components/icons";
import { Alert, EmptyState, LoadingState, Pagination } from "../../components/ui";
import { describeDeadline, formatDate, formatDateTime } from "../../utils/format";

export default function AssignmentsTab({ studentId, studentName, studentSubjects }) {
  const [assignments, setAssignments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const toast = useToast();

  const [formState, setFormState] = useState(null); // { mode: "create" } | { mode: "edit", assignment }
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const load = async () => {
    setLoading(true);
    setError("");
    try {
      const { data } = await assignmentApi.getAllForStudent(studentId);
      setAssignments([...data].sort((a, b) => (a.deadline < b.deadline ? 1 : -1)));
    } catch (err) {
      setError(err.response?.data?.message || "Không tải được danh sách bài tập");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [studentId]);

  // Dữ liệu danh sách không có câu hỏi và tài liệu. Chỉ tải chi tiết khi bấm sửa.
  const openEdit = async (id) => {
    const pending = { mode: "edit", fetching: true };
    setFormState(pending);
    try {
      const { data } = await assignmentApi.getById(id);
      setFormState((current) => current === pending ? { mode: "edit", assignment: data } : current);
    } catch (err) {
      setFormState((current) => current === pending ? null : current);
      toast.error(err.response?.data?.message || "Không tải được chi tiết bài tập");
    }
  };

  const handleSubmitForm = async (values) => {
    setSaving(true);
    try {
      if (formState.mode === "edit") {
        await assignmentApi.update(formState.assignment.id, values);
        toast.success("Đã cập nhật bài tập");
      } else {
        await assignmentApi.create(studentId, values);
        toast.success("Đã giao bài tập mới");
      }
      setFormState(null);
      await load();
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    setDeleting(true);
    try {
      await assignmentApi.delete(deleteTarget.id);
      setDeleteTarget(null);
      toast.success("Đã xóa bài tập");
      await load();
    } catch (err) {
      toast.error(err.response?.data?.message || "Xóa thất bại");
    } finally {
      setDeleting(false);
    }
  };

  const pager = usePagination(assignments, 10);

  return (
    <section className="panel">
      <div className="panel-header">
        <div>
          <h2 className="panel-title">Bài tập đã giao</h2>
          {assignments.length > 0 && <p className="panel-subtitle num">{assignments.length} bài tập</p>}
        </div>
        <button type="button" className="btn btn-primary btn-sm" onClick={() => setFormState({ mode: "create" })}>
          <IconPlus />
          Giao bài tập
        </button>
      </div>

      {error && (
        <div className="panel-body">
          <Alert>{error}</Alert>
        </div>
      )}

      {loading ? (
        <LoadingState />
      ) : assignments.length === 0 ? (
        <EmptyState compact icon={IconNote} title="Chưa giao bài tập nào" description="Bài tập giao ở đây sẽ hiện ngay cho học sinh nếu đã có tài khoản." />
      ) : (
        <>
          <div className="table-scroll">
            <table className="table">
              <thead>
                <tr>
                  <th>Tiêu đề</th>
                  <th>Hạn nộp</th>
                  <th className="col-optional">Ngày giao</th>
                  <th className="col-actions">
                    <span className="visually-hidden">Thao tác</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {pager.pageItems.map((a) => {
                  const due = describeDeadline(a.deadline);
                  return (
                    <tr key={a.id}>
                      <td>
                        <Link to={`/teacher/assignments/${a.id}`}>{a.title}</Link>
                      </td>
                      <td className="nowrap">
                        <span className="num">{formatDateTime(a.deadline)}</span>
                        <span className={`tag ${due.tone ? `tag-${due.tone}` : ""} deadline-tag`}>{due.label}</span>
                      </td>
                      <td className="col-optional num nowrap">{formatDate(a.createdAt)}</td>
                      <td className="col-actions">
                        <div className="row-actions">
                          <Link to={`/teacher/assignments/${a.id}`} className="btn btn-sm">
                            Xem bài nộp
                          </Link>
                          <button
                            type="button"
                            className="btn btn-ghost btn-icon btn-sm"
                            onClick={() => openEdit(a.id)}
                            aria-label={`Sửa bài tập ${a.title}`}
                            title="Sửa bài tập"
                          >
                            <IconEdit />
                          </button>
                          <button
                            type="button"
                            className="btn btn-ghost btn-icon btn-sm btn-danger-ghost"
                            onClick={() => setDeleteTarget(a)}
                            aria-label={`Xóa bài tập ${a.title}`}
                            title="Xóa bài tập"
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
          <Pagination {...pager} onChange={pager.setPage} />
        </>
      )}

      {formState && (
        <AssignmentModal editing={formState.mode === "edit"} busy={saving} onClose={() => setFormState(null)}>
          {formState.fetching ? <LoadingState /> : (
            <AssignmentForm
              studentId={studentId}
              studentName={studentName}
              studentSubjects={studentSubjects}
              initialValue={formState.assignment}
              submitLabel={formState.mode === "edit" ? "Lưu thay đổi" : "Giao bài"}
              loading={saving}
              onCancel={() => setFormState(null)}
              onSubmit={handleSubmitForm}
            />
          )}
        </AssignmentModal>
      )}

      {deleteTarget && (
        <ConfirmDialog
          title="Xóa bài tập"
          message={`Xóa bài tập "${deleteTarget.title}"? Toàn bộ bài nộp và file đính kèm của bài tập này cũng sẽ bị xóa.`}
          confirmLabel="Xóa bài tập"
          danger
          loading={deleting}
          onConfirm={handleDelete}
          onCancel={() => setDeleteTarget(null)}
        />
      )}
    </section>
  );
}
