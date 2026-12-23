import { useEffect, useMemo, useState } from "react";
import { subjectApi } from "../api/subjectApi";
import { studentApi } from "../api/studentApi";
import SubjectNameInput from "./SubjectNameInput";

export default function SubjectSelect({ id, value, onChange, options, studentId, assignedOnly = false,
  disabled = false, emptyLabel = "Chưa gắn môn", onBusyChange }) {
  const [loaded, setLoaded] = useState(null);
  const [added, setAdded] = useState([]);
  const [adding, setAdding] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    let active = true;
    setError("");
    if (!assignedOnly || studentId || !options) {
      setLoading(true);
      const request = assignedOnly && studentId ? studentApi.getById(studentId) : subjectApi.getAll();
      request.then(({ data }) => { if (active) setLoaded(assignedOnly && studentId ? data.subjects : data); })
        .catch(() => { if (active) setError("Không tải được danh sách môn học."); })
        .finally(() => { if (active) setLoading(false); });
    }
    return () => { active = false; };
  }, [studentId, assignedOnly, options, retry]);
  useEffect(() => {
    onBusyChange?.(adding);
    return () => onBusyChange?.(false);
  }, [adding, onBusyChange]);
  const subjects = useMemo(() => {
    const map = new Map();
    const current = loaded || options || [];
    const retainedSelection = assignedOnly ? (options || []).filter((s) => String(s.id) === String(value)) : [];
    [...current, ...retainedSelection, ...added].forEach((subject) => map.set(String(subject.id), subject));
    return [...map.values()].sort((a, b) => a.name.localeCompare(b.name, "vi"));
  }, [options, loaded, added, assignedOnly, value]);
  return <div className="subject-select">
    <select id={id} className="select" value={value ?? ""} disabled={disabled || loading || adding}
      onChange={(e) => e.target.value === "__new__" ? setAdding(true) : onChange(e.target.value)}>
      <option value="">{loading ? "Đang tải môn học…" : emptyLabel}</option>
      {subjects.map((subject) => <option key={subject.id} value={subject.id}>{subject.name}</option>)}
      <option value="__new__">+ Thêm môn mới…</option>
    </select>
    {error && <div className="field-hint" role="alert">{error} <button type="button" className="link-btn" onClick={() => setRetry((n) => n + 1)}>Thử lại</button></div>}
    {adding && <SubjectNameInput id={`${id}-new`} studentId={studentId} disabled={disabled}
      onCancel={() => setAdding(false)} onSaved={(subject) => {
        setAdded((old) => [...old.filter((s) => s.id !== subject.id), subject]);
        onChange(String(subject.id)); setAdding(false);
      }} />}
  </div>;
}
