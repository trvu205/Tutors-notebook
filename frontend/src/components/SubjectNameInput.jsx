import { useState } from "react";
import { notifySubjectChange, subjectApi } from "../api/subjectApi";
import { ButtonSpinner } from "./ui";

// Không tạo form lồng nhau: Enter chỉ lưu tên môn, không gửi form buổi học/bài tập.
export default function SubjectNameInput({ id, initial, studentId, onSaved, onCancel, disabled, onBusyChange }) {
  const [name, setName] = useState(initial?.name || "");
  const [created, setCreated] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const save = async () => {
    if (saving || disabled) return;
    if (!name.trim()) { setError("Vui lòng nhập tên môn học."); return; }
    setSaving(true); onBusyChange?.(true); setError("");
    try {
      const subject = initial
        ? (await subjectApi.update(initial.id, { name: name.trim() })).data
        : created || await subjectApi.findOrCreate(name);
      if (!initial) setCreated(subject);
      if (studentId && !initial) await subjectApi.addToStudent(studentId, subject.id);
      notifySubjectChange();
      onSaved(subject);
    } catch (err) {
      setError(err.response?.data?.message || "Không lưu được môn học. Bạn có thể thử lại.");
    } finally { setSaving(false); onBusyChange?.(false); }
  };
  return <div className="subject-name-editor">
    <label className="field-label" htmlFor={id}>{initial ? "Tên môn học mới" : "Tên môn học"}</label>
    <div className="subject-name-actions">
      <input id={id} className="input" autoFocus maxLength={100} value={name}
        disabled={disabled || saving || Boolean(created)} onChange={(e) => setName(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.nativeEvent.isComposing) { e.preventDefault(); e.stopPropagation(); save(); }
          if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); if (!saving) onCancel(); }
        }} />
      <button type="button" className="btn btn-primary btn-sm" onClick={save} disabled={disabled || saving || !name.trim()}>
        {saving && <ButtonSpinner />}{created && error ? "Thử gán lại" : initial ? "Lưu tên" : "Thêm và chọn"}
      </button>
      <button type="button" className="btn btn-sm" onClick={onCancel} disabled={saving || disabled}>Hủy</button>
    </div>
    {studentId && !initial && <p className="field-hint">Môn được thêm sẽ tự gán cho học sinh đang chọn.</p>}
    {error && <p className="field-hint" role="alert">{created ? "Môn đã tạo; chưa gán được cho học sinh. " : ""}{error}</p>}
  </div>;
}
