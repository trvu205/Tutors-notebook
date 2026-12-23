import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { studentApi } from "../../api/studentApi";
import Modal from "../../components/Modal";
import { Alert, ButtonSpinner, LoadingState } from "../../components/ui";
import { DEFAULT_SUBJECT_COLOR, subjectColorStyle } from "../../utils/subjectColor";

// Mở ngay từ lịch; lấy hồ sơ mới nhất để lưu màu cùng danh sách môn hiện tại.
export default function SessionColorsEditor({ students, initialStudentId, onClose, onSaved }) {
  const [studentId, setStudentId] = useState(String(initialStudentId || students[0]?.id || ""));
  const [student, setStudent] = useState(null);
  const [colors, setColors] = useState({});
  const [allColor, setAllColor] = useState(DEFAULT_SUBJECT_COLOR);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true); setError(""); setStudent(null);
    studentApi.getById(studentId).then(({ data }) => {
      if (!active) return;
      setStudent(data);
      setColors(Object.fromEntries(data.subjects.map((s) => [s.id, s.color || DEFAULT_SUBJECT_COLOR])));
      setAllColor(data.subjects[0]?.color || DEFAULT_SUBJECT_COLOR);
    }).catch((err) => {
      if (active) setError(err.response?.data?.message || "Không tải được môn học. Vui lòng thử lại.");
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [studentId, retry]);

  const save = async () => {
    if (!student || loading || saving) return;
    setSaving(true); setError("");
    try {
      await studentApi.updateSubjects(student.id, student.subjects.map((s) => s.id), colors);
      onSaved();
    } catch (err) {
      setError(err.response?.data?.message || "Không lưu được màu. Vui lòng thử lại.");
    } finally { setSaving(false); }
  };

  return <Modal title="Chọn màu buổi học" busy={saving} onClose={onClose}>
    <div className="form">
      <label className="field">
        <span className="field-label">Học sinh</span>
        <select className="select" value={studentId} disabled={saving} onChange={(e) => {
          setStudent(null); setStudentId(e.target.value);
        }}>
          {students.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
      </label>
      <p className="field-hint">Chọn màu riêng cho từng môn, hoặc chọn một màu cho tất cả môn của học sinh này. Bấm Lưu màu để cập nhật lịch và phiếu học phí.</p>
      {error && <Alert>{error}{!student && <button type="button" className="link-btn" onClick={() => setRetry((n) => n + 1)}>Thử lại</button>}</Alert>}
      {loading ? <LoadingState /> : student && (student.subjects.length ? <>
        <label className="session-color-row">
          <span>Đặt cùng một màu cho tất cả môn của {student.name}</span>
          <input type="color" aria-label={`Màu tất cả môn của ${student.name}`} value={allColor} disabled={saving}
            onChange={(e) => {
              setAllColor(e.target.value);
              setColors(Object.fromEntries(student.subjects.map((s) => [s.id, e.target.value])));
            }} />
        </label>
        <button type="button" className="btn btn-sm" disabled={saving}
          onClick={() => setColors(Object.fromEntries(student.subjects.map((s) => [s.id, allColor])))}>
          Áp dụng màu trên cho tất cả môn
        </button>
        <div className="session-color-list">
          {student.subjects.map((s) => <label key={s.id} className="session-color-row">
            <span className="subject-color-chip" style={subjectColorStyle(colors[s.id])}>{s.name}</span>
            <span className="subject-color-control">Chọn màu
              <input type="color" aria-label={`Màu môn ${s.name} của ${student.name}`} value={colors[s.id]} disabled={saving}
                onChange={(e) => setColors((old) => ({ ...old, [s.id]: e.target.value }))} />
            </span>
          </label>)}
        </div>
      </> : <p>Học sinh chưa có môn học. <Link to={`/teacher/students/${student.id}`}>Mở hồ sơ để thêm môn</Link>.</p>)}
    </div>
    <div className="modal-actions">
      <button type="button" className="btn" disabled={saving} onClick={onClose}>Hủy</button>
      <button type="button" className="btn btn-primary" disabled={loading || saving || !student?.subjects.length} onClick={save}>
        {saving && <ButtonSpinner />}{saving ? "Đang lưu…" : "Lưu màu"}
      </button>
    </div>
  </Modal>;
}
