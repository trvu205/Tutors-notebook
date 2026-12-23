import { useEffect, useState } from "react";
import { notifySubjectChange, subjectApi } from "../api/subjectApi";
import ConfirmDialog from "./ConfirmDialog";
import SubjectNameInput from "./SubjectNameInput";
import { IconEdit, IconPlus, IconTrash } from "./icons";
import { Alert, LoadingState } from "./ui";
import { DEFAULT_SUBJECT_COLOR, subjectColorStyle } from "../utils/subjectColor";

// Chọn nhiều môn khi thêm học sinh; chế độ manage thêm đổi tên/xóa trong hồ sơ.
export default function SubjectPicker({ value, onChange, disabled, manage = false, onBusyChange, onReady, colors, onColorChange }) {
  const [subjects, setSubjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editor, setEditor] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [mutating, setMutating] = useState(false);
  const [error, setError] = useState("");
  const [deleteError, setDeleteError] = useState("");
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    let active = true; setLoading(true); setError("");
    subjectApi.getAll().then(({ data }) => {
      if (active) { setSubjects(data); onReady?.(true); }
    }).catch(() => { if (active) setError("Không tải được môn học."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [retry, onReady]);
  useEffect(() => {
    onBusyChange?.(Boolean(editor) || mutating);
    return () => onBusyChange?.(false);
  }, [editor, mutating, onBusyChange]);
  const toggle = (id) => onChange(value.includes(id) ? value.filter((v) => v !== id) : [...value, id]);
  const remove = async () => {
    if (mutating) return;
    setMutating(true); setDeleteError("");
    try {
      await subjectApi.delete(deleteTarget.id);
      notifySubjectChange();
      setSubjects((old) => old.filter((s) => s.id !== deleteTarget.id));
      onChange(value.filter((id) => id !== deleteTarget.id)); setDeleteTarget(null);
    } catch (err) { setDeleteError(err.response?.data?.message || "Không xóa được môn học."); }
    finally { setMutating(false); }
  };
  return <div className="subject-picker">
    {error && <Alert>{error} <button type="button" className="link-btn" onClick={() => setRetry((n) => n + 1)}>Thử lại</button></Alert>}
    {editor ? <SubjectNameInput id="subject-picker-name" initial={editor.subject} disabled={disabled}
      onBusyChange={setMutating} onCancel={() => setEditor(null)} onSaved={(subject) => {
        setSubjects((old) => [...old.filter((s) => s.id !== subject.id), subject].sort((a, b) => a.name.localeCompare(b.name, "vi")));
        if (!editor.subject && !value.includes(subject.id)) onChange([...value, subject.id]);
        setEditor(null);
      }} /> : <button type="button" className="btn btn-sm" disabled={disabled || loading || mutating} onClick={() => setEditor({})}>
      <IconPlus /> Thêm môn mới
    </button>}
    {loading ? <LoadingState label="Đang tải môn học…" /> : <>
      <p className="field-hint">{subjects.length ? `Đã chọn ${value.length} môn.` : "Chưa có môn học. Bấm “Thêm môn mới” để bắt đầu."}</p>
      <div className="subject-picker-list">{subjects.map((subject) => <div className="subject-picker-row" key={subject.id}>
        <label className="checkbox"><input type="checkbox" checked={value.includes(subject.id)}
          disabled={disabled || mutating} onChange={() => toggle(subject.id)} /><span
            className={onColorChange && value.includes(subject.id) ? "subject-color-chip" : undefined}
            style={onColorChange && value.includes(subject.id) ? subjectColorStyle(colors?.[subject.id]) : undefined}>{subject.name}</span></label>
        {onColorChange && value.includes(subject.id) && <label className="subject-color-control">
          <span>Màu</span>
          <input type="color" aria-label={`Màu môn ${subject.name} của học sinh này`}
            value={colors?.[subject.id] || DEFAULT_SUBJECT_COLOR} disabled={disabled || mutating}
            onChange={(e) => onColorChange(subject.id, e.target.value)} />
        </label>}
        {manage && <div className="row-actions">
          <button type="button" className="btn btn-ghost btn-icon btn-sm" aria-label={`Đổi tên môn ${subject.name}`}
            disabled={disabled || mutating || Boolean(editor)} onClick={() => setEditor({ subject })}><IconEdit /></button>
          <button type="button" className="btn btn-ghost btn-icon btn-sm btn-danger-ghost" aria-label={`Xóa môn ${subject.name}`}
            disabled={disabled || mutating || Boolean(editor)} onClick={() => { setDeleteError(""); setDeleteTarget(subject); }}><IconTrash /></button>
        </div>}
      </div>)}</div>
    </>}
    {deleteTarget && <ConfirmDialog title="Xóa môn học" confirmLabel="Xóa môn học" danger loading={mutating}
      message={<>{`Xóa môn “${deleteTarget.name}” khỏi danh mục và mọi học sinh? Các buổi học, bài tập và điểm đang dùng môn này sẽ chuyển sang chưa gắn môn; dữ liệu học và điểm vẫn được giữ.`}
        {deleteError && <span role="alert" className="subject-delete-error">{deleteError}</span>}</>}
      onConfirm={remove} onCancel={() => setDeleteTarget(null)} />}
  </div>;
}
