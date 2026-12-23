/**
 * ============================================================
 * FILE: frontend/src/components/AiAssignmentGenerator.jsx
 * ============================================================
 * 🎯 CHỨC NĂNG:
 *    - Khối "Tạo bằng AI" trong form giao bài: nhập chủ đề, trình độ, độ khó, số câu, dạng câu hỏi,
 *      yêu cầu thêm, kỹ năng cần luyện, tùy chọn dùng lịch sử học tập -> AI trả bản NHÁP.
 *    - Xem trước bản nháp (số câu, tổng điểm, cảnh báo) rồi giáo viên bấm "Đưa vào form" mới thay nội dung form.
 *      Tạo lại bản nháp không bao giờ tự giao bài.
 *
 * 🔗 MỐI QUAN HỆ & LUỒNG DỮ LIỆU:
 *    - Nhận vào từ: AssignmentForm.jsx (studentId, subjectId, preset từ báo cáo tiến bộ), aiApi.draftAssignment, useAiStatus.
 *    - Cung cấp cho: AssignmentForm.jsx qua onApply(draft) -> điền tiêu đề, hướng dẫn, danh sách câu hỏi.
 * ============================================================
 */
import { useState } from "react";
import { aiApi, aiErrorMessage } from "../api/aiApi";
import { aiDisabledHint, useAiStatus } from "../hooks/useAiStatus";
import { IconChevronDown, IconSparkle } from "./icons";
import { Alert, ButtonSpinner } from "./ui";
import { formatScore } from "../utils/score";

const DIFFICULTIES = [
  { value: "EASY", label: "Dễ" },
  { value: "MEDIUM", label: "Trung bình" },
  { value: "HARD", label: "Khó" },
  { value: "MIXED", label: "Trộn dễ → khó" },
];

export default function AiAssignmentGenerator({ studentId, subjectId, preset, onApply, disabled }) {
  const status = useAiStatus();
  const [open, setOpen] = useState(Boolean(preset));
  const [form, setForm] = useState({
    topic: preset?.topic ?? "",
    level: "",
    difficulty: "MEDIUM",
    questionCount: 5,
    questionTypes: "",
    requirements: "",
    focusSkills: preset?.focusSkills ?? "",
    useHistory: Boolean(preset),
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [draft, setDraft] = useState(null);

  const set = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.type === "checkbox" ? e.target.checked : e.target.value }));
  const enabled = status?.enabled;
  const busy = disabled || loading;

  const generate = async () => {
    if (loading) return;
    if (!studentId) { setError("Hãy chọn học sinh trước."); return; }
    if (!form.topic.trim()) { setError("Hãy nhập chủ đề bài tập."); return; }
    const count = Number(form.questionCount);
    if (!Number.isInteger(count) || count < 1 || count > 20) { setError("Số câu từ 1 đến 20."); return; }
    setLoading(true);
    setError("");
    try {
      const { data } = await aiApi.draftAssignment(studentId, {
        ...form,
        questionCount: count,
        subjectId: subjectId ? Number(subjectId) : null,
      });
      setDraft(data);
    } catch (err) {
      setError(aiErrorMessage(err, "AI tạo bài thất bại, vui lòng thử lại."));
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className={`ai-box ${open ? "is-open" : ""}`}>
      <button type="button" className="ai-box-toggle" onClick={() => setOpen((v) => !v)} aria-expanded={open}>
        <IconSparkle />
        <span className="ai-box-title">Tạo bằng AI</span>
        <span className="ai-box-sub">Soạn nháp đề, đáp án và thang điểm — bạn duyệt trước khi giao</span>
        <IconChevronDown className="ai-box-chevron" />
      </button>

      {open && (
        <div className="ai-box-body">
          {status && !enabled && <Alert tone="info">{aiDisabledHint(status)}</Alert>}
          {error && <Alert>{error}</Alert>}
          <div className="ai-grid">
            <div className="field ai-span-2">
              <label className="field-label" htmlFor="ai-topic">Chủ đề <span className="req">*</span></label>
              <input id="ai-topic" className="input" maxLength={300} value={form.topic} onChange={set("topic")}
                placeholder="VD: Phương trình bậc hai, hệ thức Vi-ét" disabled={busy} />
            </div>
            <div className="field">
              <label className="field-label" htmlFor="ai-level">Trình độ / lớp</label>
              <input id="ai-level" className="input" maxLength={100} value={form.level} onChange={set("level")}
                placeholder="VD: Lớp 9, ôn thi vào 10" disabled={busy} />
            </div>
            <div className="field">
              <label className="field-label" htmlFor="ai-difficulty">Độ khó</label>
              <select id="ai-difficulty" className="select" value={form.difficulty} onChange={set("difficulty")} disabled={busy}>
                {DIFFICULTIES.map((d) => <option key={d.value} value={d.value}>{d.label}</option>)}
              </select>
            </div>
            <div className="field">
              <label className="field-label" htmlFor="ai-count">Số câu</label>
              <input id="ai-count" className="input num" type="number" min={1} max={20} value={form.questionCount}
                onChange={set("questionCount")} disabled={busy} />
            </div>
            <div className="field">
              <label className="field-label" htmlFor="ai-types">Dạng câu hỏi</label>
              <input id="ai-types" className="input" maxLength={200} value={form.questionTypes} onChange={set("questionTypes")}
                placeholder="VD: 3 trắc nghiệm, 2 tự luận" disabled={busy} />
            </div>
            <div className="field ai-span-2">
              <label className="field-label" htmlFor="ai-skills">Kỹ năng cần luyện</label>
              <input id="ai-skills" className="input" maxLength={1000} value={form.focusSkills} onChange={set("focusSkills")}
                placeholder="VD: Quy tắc chuyển vế, đổi dấu" disabled={busy} />
            </div>
            <div className="field ai-span-2">
              <label className="field-label" htmlFor="ai-req">Yêu cầu thêm</label>
              <textarea id="ai-req" className="textarea" rows={2} maxLength={2000} value={form.requirements} onChange={set("requirements")}
                placeholder="VD: Có 1 bài toán thực tế, tránh số quá lớn" disabled={busy} />
            </div>
          </div>
          <label className="checkbox">
            <input type="checkbox" checked={form.useHistory} onChange={set("useHistory")} disabled={busy} />
            Dùng điểm và nhận xét đã chấm gần đây để cá nhân hóa (không gửi tên, số điện thoại học sinh)
          </label>

          <div className="ai-box-actions">
            <button type="button" className="btn btn-sm btn-ai" onClick={generate} disabled={busy || !enabled}
              title={enabled ? undefined : aiDisabledHint(status)}>
              {loading ? <ButtonSpinner /> : <IconSparkle />}
              {loading ? "AI đang soạn đề..." : draft ? "Tạo lại bản nháp" : "Tạo bản nháp"}
            </button>
          </div>

          {draft && (
            <div className="ai-draft-preview">
              <div className="ai-draft-head">
                <strong>{draft.title}</strong>
                <span className="tag tag-brand num">
                  {draft.questions.length} câu · {formatScore(draft.questions.reduce((s, q) => s + Number(q.points), 0))}/10 điểm
                </span>
              </div>
              {draft.warnings.map((w) => <p key={w} className="ai-warning">{w}</p>)}
              <ol className="ai-draft-questions">
                {draft.questions.map((q, i) => (
                  <li key={i}>
                    <span className="ai-draft-q">{q.content}</span>
                    <span className="text-muted text-sm num"> ({formatScore(q.points)} điểm{q.skill ? ` · ${q.skill}` : ""})</span>
                  </li>
                ))}
              </ol>
              <div className="ai-box-actions">
                <button type="button" className="btn btn-primary btn-sm" onClick={() => { onApply(draft); setOpen(false); }} disabled={disabled}>
                  Đưa vào form để chỉnh sửa
                </button>
              </div>
              <p className="field-hint">Nội dung form hiện tại (tiêu đề, mô tả, câu hỏi) sẽ được thay bằng bản nháp. Bài chỉ được giao khi bạn bấm “Giao bài”.</p>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
