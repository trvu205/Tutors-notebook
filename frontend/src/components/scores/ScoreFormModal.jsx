/**
 * ============================================================
 * FILE: frontend/src/components/scores/ScoreFormModal.jsx (Nhập / sửa điểm tay)
 * ============================================================
 * 🎯 CHỨC NĂNG:
 *    - Form: học sinh, môn, tên bài, ngày kiểm tra, loại bài (tại buổi học / ở trường), điểm, nhận xét.
 *    - Điểm thang 10, nhận điểm lẻ "7,5" hoặc "8.25" (tối đa 2 chữ số thập phân).
 *    - Môn mặc định: môn đang lọc, hoặc môn duy nhất của học sinh.
 *
 * 🔗 MỐI QUAN HỆ & LUỒNG DỮ LIỆU:
 *    - Nhận vào từ: props students (kèm subjects), subjects (môn của giáo viên), initial (dòng đang sửa),
 *      defaults ({ studentId, subjectId }); scoreApi.create/update; Modal.jsx; utils/score.js.
 *    - Cung cấp cho: pages/teacher/ScoresPage.jsx, pages/teacher/ScoresTab.jsx.
 *    - Luồng: Giáo viên nhập ➔ scoreApi ➔ ScoreController (BE) ➔ onSaved(payload) để trang cha tải lại bảng điểm.
 * ============================================================
 */
import { useState } from "react";
import Modal from "../Modal";
import { IconChart, IconEdit } from "../icons";
import { Alert, ButtonSpinner, SegmentedControl } from "../ui";
import { scoreApi } from "../../api/scoreApi";
import { useToast } from "../../context/ToastContext";
import { formatScore, parseScore, todayIso } from "../../utils/score";
import SubjectSelect from "../SubjectSelect";

const SOURCE_OPTIONS = [
  { value: "SESSION_TEST", label: "Kiểm tra tại buổi học" },
  { value: "SCHOOL_TEST", label: "Kiểm tra ở trường" },
];

function defaultSubjectFor(student, preferred) {
  if (preferred && preferred !== "none") return String(preferred);
  return student?.subjects?.length === 1 ? String(student.subjects[0].id) : "";
}

export default function ScoreFormModal({ students, subjects, initial, defaults = {}, onClose, onSaved }) {
  const lockStudent = students.length === 1;
  const firstStudentId = initial?.studentId ?? defaults.studentId ?? (lockStudent ? students[0].id : "");
  const [form, setForm] = useState(() => ({
    studentId: firstStudentId ? String(firstStudentId) : "",
    subjectId: initial
      ? initial.subjectId != null ? String(initial.subjectId) : ""
      : defaultSubjectFor(students.find((s) => s.id === Number(firstStudentId)), defaults.subjectId),
    title: initial?.title ?? "",
    testDate: initial?.date ?? todayIso(),
    source: initial?.source ?? "SESSION_TEST",
    score: initial ? formatScore(initial.score) : "",
    comment: initial?.comment ?? "",
  }));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [subjectBusy, setSubjectBusy] = useState(false);
  const toast = useToast();

  const set = (field) => (value) => setForm((f) => ({ ...f, [field]: value }));
  const scoreValue = parseScore(form.score);
  const scoreInvalid = form.score.trim() !== "" && scoreValue == null;

  const changeStudent = (value) => {
    const student = students.find((s) => s.id === Number(value));
    // Chỉ tự đổi môn khi chưa chọn môn, hoặc môn đang chọn không thuộc học sinh mới
    setForm((f) => ({
      ...f,
      studentId: value,
      subjectId:
        f.subjectId && student?.subjects?.some((s) => String(s.id) === f.subjectId) ? f.subjectId : defaultSubjectFor(student),
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (saving || subjectBusy) return;
    if (scoreValue == null) {
      setError("Điểm phải từ 0 đến 10, tối đa 2 chữ số thập phân (VD 7,5 hoặc 8,25).");
      return;
    }
    setSaving(true);
    setError("");
    const payload = {
      studentId: Number(form.studentId),
      subjectId: form.subjectId ? Number(form.subjectId) : null,
      title: form.title.trim(),
      testDate: form.testDate,
      source: form.source,
      score: scoreValue,
      comment: form.comment.trim() || null,
    };
    try {
      if (initial) await scoreApi.update(initial.recordId, payload);
      else await scoreApi.create(payload);
      toast.success(initial ? "Đã cập nhật điểm" : "Đã nhập điểm");
      onSaved(payload);
    } catch (err) {
      setError(err.response?.data?.message || "Không lưu được điểm, vui lòng thử lại");
      setSaving(false);
    }
  };

  return (
    <Modal size="lg" busy={saving || subjectBusy} onClose={onClose}
      title={<span className="score-form-title">{initial ? <IconEdit /> : <IconChart />}{initial ? "Sửa điểm" : "Nhập điểm"}</span>}>
      <form onSubmit={handleSubmit} className="form score-form">
        <div className="form-grid">
          <div className="field">
            <label className="field-label" htmlFor="score-student">
              Học sinh <span className="req">*</span>
            </label>
            <select
              id="score-student"
              className="select"
              value={form.studentId}
              onChange={(e) => changeStudent(e.target.value)}
              disabled={saving || subjectBusy || lockStudent}
              required
            >
              <option value="">Chọn học sinh</option>
              {students.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label className="field-label" htmlFor="score-subject">
              Môn học
            </label>
            <SubjectSelect
              key={form.studentId}
              id="score-subject"
              value={form.subjectId}
              onChange={set("subjectId")} options={subjects} studentId={Number(form.studentId) || null}
              disabled={saving || !form.studentId} onBusyChange={setSubjectBusy}
            />
          </div>
        </div>

        <div className="field">
          <span className="field-label">
            Loại bài <span className="req">*</span>
          </span>
          <SegmentedControl label="Loại bài" value={form.source} onChange={set("source")} options={SOURCE_OPTIONS} />
        </div>

        <div className="field">
          <label className="field-label" htmlFor="score-title">
            Tên bài <span className="req">*</span>
          </label>
          <input
            id="score-title"
            className="input"
            value={form.title}
            onChange={(e) => set("title")(e.target.value)}
            placeholder={form.source === "SCHOOL_TEST" ? "VD: Kiểm tra giữa kỳ I" : "VD: Kiểm tra 15 phút — Hàm số"}
            maxLength={255}
            disabled={saving}
            autoFocus
            required
          />
        </div>

        <div className="form-grid">
          <div className="field">
            <label className="field-label" htmlFor="score-date">
              Ngày kiểm tra <span className="req">*</span>
            </label>
            <input
              id="score-date"
              type="date"
              className="input"
              value={form.testDate}
              max={todayIso()}
              onChange={(e) => set("testDate")(e.target.value)}
              disabled={saving}
              required
            />
          </div>
          <div className="field">
            <label className="field-label" htmlFor="score-value">
              Điểm <span className="req">*</span>
            </label>
            <div className="input-affix">
              <input
                id="score-value"
                className="input num"
                inputMode="decimal"
                value={form.score}
                onChange={(e) => set("score")(e.target.value)}
                placeholder="VD 7,5"
                aria-invalid={scoreInvalid}
                disabled={saving}
                required
              />
              <span className="input-affix-suffix">/10</span>
            </div>
            {scoreInvalid && <span className="field-hint score-error">Từ 0 đến 10, tối đa 2 chữ số thập phân.</span>}
          </div>
        </div>

        <div className="field">
          <label className="field-label" htmlFor="score-comment">
            Nhận xét <span className="opt">(không bắt buộc)</span>
          </label>
          <textarea
            id="score-comment"
            rows={2}
            className="textarea"
            maxLength={1000}
            value={form.comment}
            onChange={(e) => set("comment")(e.target.value)}
            placeholder="Điểm mạnh, phần cần ôn thêm..."
            disabled={saving}
          />
        </div>

        {error && <Alert>{error}</Alert>}
        <div className="modal-actions">
          <button type="button" className="btn" onClick={onClose} disabled={saving}>
            Hủy
          </button>
          <button type="submit" className="btn btn-primary" disabled={saving || subjectBusy || scoreInvalid}>
            {saving && <ButtonSpinner />}
            {saving ? "Đang lưu..." : initial ? "Lưu thay đổi" : "Lưu điểm"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
