/**
 * ============================================================
 * FILE: frontend/src/pages/teacher/ScoresTab.jsx (Tab "Điểm số" trong hồ sơ học sinh)
 * ============================================================
 * 🎯 CHỨC NĂNG:
 *    - Thay tab "Hồ sơ lỗi sai" cũ: bảng điểm của đúng 1 học sinh (ScoreBoard) + nhập/sửa/xóa điểm tay.
 *    - Dùng chung dữ liệu và cách tính với trang Điểm số; có lối tắt mở trang đó với học sinh này.
 *
 * 🔗 MỐI QUAN HỆ & LUỒNG DỮ LIỆU:
 *    - Nhận vào từ: props student (từ StudentDetail, kèm subjects); scoreApi, subjectApi; ScoreBoard,
 *      ScoreFormModal, ConfirmDialog, ToastContext.
 *    - Cung cấp cho: pages/teacher/StudentDetail.jsx (tab "Điểm số").
 *    - Luồng: scoreApi.getAll(studentId) ➔ ScoreBoard; lưu/xóa ➔ tải lại.
 * ============================================================
 */
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { scoreApi } from "../../api/scoreApi";
import { subjectApi } from "../../api/subjectApi";
import ConfirmDialog from "../../components/ConfirmDialog";
import ScoreBoard from "../../components/scores/ScoreBoard";
import ScoreFormModal from "../../components/scores/ScoreFormModal";
import { useToast } from "../../context/ToastContext";
import { IconPlus } from "../../components/icons";
import { Alert, LoadingState } from "../../components/ui";
import { formatScore } from "../../utils/score";

export default function ScoresTab({ student }) {
  const [entries, setEntries] = useState(null);
  const [subjects, setSubjects] = useState([]);
  const [error, setError] = useState("");
  const [form, setForm] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const toast = useToast();

  const load = () =>
    scoreApi
      .getAll(student.id)
      .then(({ data }) => setEntries(data))
      .catch((err) => setError(err.response?.data?.message || "Không tải được bảng điểm"));

  useEffect(() => {
    load();
    subjectApi.getAll().then(({ data }) => setSubjects(data)).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [student.id]);

  const handleDelete = async () => {
    setDeleting(true);
    try {
      await scoreApi.remove(deleteTarget.recordId);
      toast.success("Đã xóa điểm");
      setDeleteTarget(null);
      await load();
    } catch (err) {
      toast.error(err.response?.data?.message || "Không xóa được điểm");
    } finally {
      setDeleting(false);
    }
  };

  if (error) return <Alert>{error}</Alert>;
  if (!entries) return <LoadingState />;

  return (
    <div className="stack">
      <div className="tab-toolbar">
        <Link to={`/teacher/scores?studentId=${student.id}`} className="link-btn text-sm">
          Mở trang Điểm số
        </Link>
        <span className="toolbar-spacer" />
        <button type="button" className="btn btn-primary btn-sm" onClick={() => setForm({})}>
          <IconPlus />
          Nhập điểm
        </button>
      </div>

      <ScoreBoard
        entries={entries}
        subjectOptions={student.subjects}
        onAdd={() => setForm({})}
        onEdit={(entry) => setForm({ initial: entry })}
        onDelete={setDeleteTarget}
      />

      {form && (
        <ScoreFormModal
          students={[student]}
          subjects={subjects}
          initial={form.initial}
          onClose={() => setForm(null)}
          onSaved={() => {
            setForm(null);
            load();
          }}
        />
      )}

      {deleteTarget && (
        <ConfirmDialog
          title="Xóa điểm"
          message={`Xóa điểm "${deleteTarget.title}" (${formatScore(deleteTarget.score)}/10)? Không thể hoàn tác.`}
          confirmLabel="Xóa điểm"
          danger
          loading={deleting}
          onConfirm={handleDelete}
          onCancel={() => setDeleteTarget(null)}
        />
      )}
    </div>
  );
}
