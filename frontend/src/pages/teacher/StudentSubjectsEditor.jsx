import { useState } from "react";
import { studentApi } from "../../api/studentApi";
import Modal from "../../components/Modal";
import SubjectPicker from "../../components/SubjectPicker";
import { Alert, ButtonSpinner } from "../../components/ui";

// Danh mục môn và danh sách môn của học sinh dùng các API hiện có.
export default function StudentSubjectsEditor({ studentId, currentSubjects, onClose, onSaved }) {
  const [selectedIds, setSelectedIds] = useState(currentSubjects.map((s) => s.id));
  const [colors, setColors] = useState(() => Object.fromEntries(currentSubjects.filter((s) => s.color).map((s) => [s.id, s.color])));
  const [ready, setReady] = useState(false);
  const [subjectBusy, setSubjectBusy] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const save = async () => {
    if (!ready || saving || subjectBusy) return;
    setSaving(true); setError("");
    try {
      const selectedColors = Object.fromEntries(selectedIds.filter((id) => colors[id]).map((id) => [id, colors[id]]));
      const { data } = await studentApi.updateSubjects(studentId, selectedIds, selectedColors);
      onSaved(data.subjects);
    } catch (err) { setError(err.response?.data?.message || "Không lưu được môn của học sinh."); }
    finally { setSaving(false); }
  };
  return <Modal title="Môn học của học sinh" busy={saving || subjectBusy} onClose={onClose}>
    <div className="form">
      <p className="field-hint">Chọn môn rồi bấm Lưu để gán cho học sinh. Đổi tên và xóa môn áp dụng ngay cho toàn bộ danh mục của bạn.</p>
      <p className="field-hint">Bấm ô màu cạnh môn đã chọn để tự chọn màu. Màu chỉ áp dụng cho học sinh này, trên lịch và ngày học trong phiếu học phí; bấm Lưu để xác nhận.</p>
      {error && <Alert>{error}</Alert>}
      <SubjectPicker manage value={selectedIds} onChange={setSelectedIds} disabled={saving}
        onReady={setReady} onBusyChange={setSubjectBusy} colors={colors}
        onColorChange={(id, color) => setColors((old) => ({ ...old, [id]: color }))} />
    </div>
    <div className="modal-actions">
      <button type="button" className="btn" disabled={saving || subjectBusy} onClick={onClose}>Hủy</button>
      <button type="button" className="btn btn-primary" disabled={!ready || saving || subjectBusy} onClick={save}>
        {saving && <ButtonSpinner />}{saving ? "Đang lưu…" : "Lưu"}
      </button>
    </div>
  </Modal>;
}
