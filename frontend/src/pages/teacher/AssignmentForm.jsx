import { useState } from "react";
import SubjectSelect from "../../components/SubjectSelect";
import { Alert, Avatar, ButtonSpinner } from "../../components/ui";
import AttachmentInput from "../../components/AttachmentInput";
import QuestionsEditor from "../../components/QuestionsEditor";
import { newQuestion, toQuestionPayload, validateQuestions } from "../../utils/questions";
import AiAssignmentGenerator from "../../components/AiAssignmentGenerator";
import Modal from "../../components/Modal";
import { IconBook, IconCalendar, IconCheck, IconEdit, IconFile, IconNote } from "../../components/icons";
import "./AssignmentForm.css";

export function AssignmentModal({ editing = false, busy, onClose, children }) {
  return (
    <Modal
      size="assignment"
      title={editing ? <><IconEdit /> Sửa bài tập</> : <><IconNote /> Giao bài tập</>}
      busy={busy}
      onClose={onClose}
    >
      {children}
    </Modal>
  );
}

// datetime-local input cần format "yyyy-MM-ddTHH:mm" (không có giây),
// trong khi backend trả về LocalDateTime dạng ISO đầy đủ -> cắt bớt.
function toDateTimeLocal(iso) {
  if (!iso) return "";
  return iso.slice(0, 16);
}

const emptyForm = () => ({ title: "", description: "", deadline: "", subjectId: "" });

// Học sinh chỉ học 1 môn -> chọn sẵn môn đó
const onlySubjectId = (subjects) => (subjects?.length === 1 ? String(subjects[0].id) : "");

// students: truyền vào khi giao bài từ trang Bài tập tổng hợp -> hiện ô chọn học sinh, giá trị submit có thêm studentId.
// studentSubjects: môn của học sinh (khi giao từ hồ sơ) để chọn sẵn môn. Môn dùng cho trang Điểm số.
// aiPreset: { subjectId, focusSkills, topic } — mở sẵn khối "Tạo bằng AI" (nút "Tạo bài luyện tập" ở báo cáo tiến bộ).
export default function AssignmentForm({ initialValue, onSubmit, onCancel, loading, submitLabel, students, studentName, studentSubjects, studentId: fixedStudentId, aiPreset }) {
  const [form, setForm] = useState(
    initialValue
      ? {
          title: initialValue.title,
          description: initialValue.description ?? "",
          deadline: toDateTimeLocal(initialValue.deadline),
          subjectId: initialValue.subjectId != null ? String(initialValue.subjectId) : "",
        }
      : { ...emptyForm(), subjectId: aiPreset?.subjectId ? String(aiPreset.subjectId) : onlySubjectId(studentSubjects) }
  );
  // Không gửi mảng rỗng thay cho đề nếu API không trả về câu hỏi.
  const questionsEditable = !initialValue || Array.isArray(initialValue.questions);
  const [questions, setQuestions] = useState(() => (initialValue?.questions ?? []).map((q) => newQuestion(q)));
  const [subjectBusy, setSubjectBusy] = useState(false);
  const [studentId, setStudentId] = useState("");
  const [error, setError] = useState("");
  const [file, setFile] = useState(null);

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });
  const targetStudentId = students ? Number(studentId) || null : fixedStudentId || initialValue?.studentId;

  const materials = initialValue?.submissions?.filter((s) => s.submittedByRole === "TEACHER") ?? [];

  const applyDraft = (draft) => {
    setError("");
    setForm((f) => ({ ...f, title: draft.title, description: draft.instructions || f.description }));
    setQuestions(draft.questions.map((q) => newQuestion(q)));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (loading || subjectBusy) return;
    setError("");
    const questionError = questionsEditable ? validateQuestions(questions) : "";
    if (questionError) {
      setError(questionError);
      return;
    }
    try {
      const base = { ...form, subjectId: form.subjectId ? Number(form.subjectId) : null };
      if (questionsEditable) base.questions = toQuestionPayload(questions);
      const values = initialValue ? base : { ...base, file };
      await onSubmit(students ? { ...values, studentId: Number(studentId) } : values);
    } catch (err) {
      setError(err.response?.data?.message || "Có lỗi xảy ra, vui lòng thử lại");
    }
  };

  return (
    <form onSubmit={handleSubmit} className="assignment-form">
      <div className="assignment-form-scroll">
        <div className="assignment-fields">
          <section className="assignment-info">
            <h3><IconCalendar /> Thông tin giao bài</h3>
            {students ? (
              <div className="field">
                <label className="field-label" htmlFor="assignment-student">
                  Học sinh <span className="req">*</span>
                </label>
                <select
                  id="assignment-student"
                  className="select"
                  value={studentId}
                  onChange={(e) => {
                    setStudentId(e.target.value);
                    const picked = students.find((s) => s.id === Number(e.target.value));
                    setForm((f) => ({ ...f, subjectId: onlySubjectId(picked?.subjects) }));
                  }}
                  required
                  disabled={loading || subjectBusy}
                  autoFocus
                >
                  <option value="">Chọn học sinh</option>
                  {students.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
              </div>
            ) : (
              <div className="field">
                <span className="field-label">Học sinh</span>
                <div className="assignment-recipient">
                  <Avatar name={studentName || initialValue?.studentName} size="sm" />
                  {studentName || initialValue?.studentName}
                </div>
              </div>
            )}
            <div className="field">
              <label className="field-label" htmlFor="assignment-subject">Môn học</label>
              <SubjectSelect
                key={targetStudentId}
                id="assignment-subject"
                value={form.subjectId}
                onChange={(value) => setForm((f) => ({ ...f, subjectId: value }))}
                studentId={targetStudentId}
                disabled={loading || Boolean(students && !studentId)}
                emptyLabel={students && !studentId ? "Chọn học sinh trước" : "Chưa gắn môn"}
                onBusyChange={setSubjectBusy}
              />
            </div>
            <div className="field">
              <label className="field-label" htmlFor="assignment-deadline">
                Hạn nộp <span className="req">*</span>
              </label>
              <input
                id="assignment-deadline"
                type="datetime-local"
                name="deadline"
                className="input"
                value={form.deadline}
                onChange={handleChange}
                required
                disabled={loading}
              />
              {!initialValue && <span className="field-hint">Chọn thời điểm sau hiện tại.</span>}
            </div>
          </section>

          <section className="assignment-content">
            <h3><IconBook /> Nội dung bài tập</h3>
            <div className="field">
              <label className="field-label" htmlFor="assignment-title">
                Tiêu đề <span className="req">*</span>
              </label>
              <input
                id="assignment-title"
                name="title"
                className="input"
                value={form.title}
                onChange={handleChange}
                placeholder="Ví dụ: Ôn tập phương trình bậc nhất"
                maxLength={255}
                disabled={loading}
                autoFocus={!students}
                required
              />
            </div>
            <div className="field">
              <label className="field-label" htmlFor="assignment-desc">Yêu cầu</label>
              <textarea
                id="assignment-desc"
                name="description"
                rows={3}
                className="textarea"
                maxLength={2000}
                disabled={loading}
                value={form.description}
                onChange={handleChange}
                placeholder="Nội dung cần làm, cách trình bày và định dạng bài nộp…"
              />
            </div>
            {initialValue ? (
              <div className="field">
                <span className="field-label">Tài liệu đính kèm</span>
                {materials.map((s) => (
                  <div className="assignment-material" key={s.id}><IconFile /> {s.fileOriginalName}</div>
                ))}
                <p className="field-hint">Bạn có thể thêm tài liệu ở trang chi tiết bài tập.</p>
              </div>
            ) : (
              <AttachmentInput id="assignment-file" material file={file} onChange={setFile} disabled={loading} />
            )}
          </section>
        </div>

        {!initialValue && (
          <AiAssignmentGenerator
            studentId={targetStudentId}
            subjectId={form.subjectId}
            preset={aiPreset}
            onApply={applyDraft}
            disabled={loading}
          />
        )}
        {questionsEditable && (
          <QuestionsEditor
            questions={questions}
            onChange={(next) => {
              setError("");
              setQuestions(next);
            }}
            disabled={loading}
          />
        )}
      </div>

      <div className="assignment-form-footer">
        {error && <Alert>{error}</Alert>}
        <div className="assignment-form-actions">
          <span className="field-hint"><span className="req">*</span> Bắt buộc</span>
          <button type="button" className="btn" onClick={onCancel} disabled={loading}>Hủy</button>
          <button type="submit" className="btn btn-primary" disabled={loading || subjectBusy}>
            {loading ? <ButtonSpinner /> : <IconCheck />}
            {loading ? "Đang lưu..." : submitLabel}
          </button>
        </div>
      </div>
    </form>
  );
}
