/**
 * ============================================================
 * FILE: frontend/src/components/AiGradingPanel.jsx
 * ============================================================
 * 🎯 CHỨC NĂNG:
 *    - Khối "AI hỗ trợ chấm" bên trong GradeForm: chạy AI, xem điểm đề xuất từng câu, phần đúng/sai, lý do trừ điểm,
 *      gợi ý cải thiện, phần không đọc được, mức tin cậy; cảnh báo khi đề/đáp án đã đổi sau lúc AI chấm.
 *    - Bổ sung tiêu chí chấm (cho bài cũ chưa có đáp án) trước khi chạy AI.
 *    - "Đưa vào form" chỉ điền điểm + nhận xét vào form đang mở; KHÔNG lưu. Giáo viên bấm "Lưu điểm" mới công bố.
 *      Chạy lại AI chỉ thay bản nháp, không đụng vào nội dung giáo viên đang gõ trong form.
 *
 * 🔗 MỐI QUAN HỆ & LUỒNG DỮ LIỆU:
 *    - Nhận vào từ: GradeForm.jsx (submission, onApply), aiApi (getGradingDraft/createGradingDraft), useAiStatus.
 *    - Cung cấp cho: GradeForm.jsx qua onApply({ score, feedback }).
 * ============================================================
 */
import { useEffect, useState } from "react";
import { aiApi, aiErrorMessage } from "../api/aiApi";
import { aiDisabledHint, useAiStatus } from "../hooks/useAiStatus";
import { IconSparkle } from "./icons";
import { Alert, ButtonSpinner } from "./ui";
import { formatScore } from "../utils/score";
import { formatDateTime } from "../utils/format";
import { composeFeedback } from "../utils/questions";

const CONFIDENCE = {
  HIGH: { label: "Tin cậy cao", tone: "success" },
  MEDIUM: { label: "Tin cậy trung bình", tone: "warning" },
  LOW: { label: "Tin cậy thấp — kiểm tra kỹ", tone: "danger" },
};

function BulletList({ title, items }) {
  if (!items?.length) return null;
  return (
    <div>
      <h4 className="section-label">{title}</h4>
      <ul className="ai-bullets">{items.map((x, i) => <li key={i}>{x}</li>)}</ul>
    </div>
  );
}

export default function AiGradingPanel({ submission, onApply, disabled }) {
  const status = useAiStatus();
  const [draft, setDraft] = useState(null);
  const [loadingDraft, setLoadingDraft] = useState(true);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState("");
  const [showCriteria, setShowCriteria] = useState(false);
  const [criteria, setCriteria] = useState("");

  useEffect(() => {
    let active = true;
    aiApi.getGradingDraft(submission.id)
      .then(({ data, status: code }) => {
        if (!active || code === 204 || !data) return;
        setDraft(data);
        if (data.criteria) setCriteria(data.criteria);
      })
      .catch(() => {}) // không tải được bản nháp cũ thì vẫn cho chạy mới
      .finally(() => { if (active) setLoadingDraft(false); });
    return () => { active = false; };
  }, [submission.id]);

  const run = async () => {
    if (running) return;
    setRunning(true);
    setError("");
    try {
      const { data } = await aiApi.createGradingDraft(submission.id, criteria.trim());
      setDraft(data);
    } catch (err) {
      setError(aiErrorMessage(err, "AI hỗ trợ chấm thất bại. Bản nháp cũ (nếu có) được giữ nguyên."));
    } finally {
      setRunning(false);
    }
  };

  const enabled = status?.enabled;
  const confidence = draft ? CONFIDENCE[draft.confidence] ?? CONFIDENCE.MEDIUM : null;

  return (
    <section className="ai-grading" aria-label="AI hỗ trợ chấm">
      <div className="ai-grading-bar">
        <button type="button" className="btn btn-sm btn-ai" onClick={run} disabled={disabled || running || !enabled}
          title={enabled ? "AI đọc đề, đáp án và bài làm để đề xuất điểm — bạn duyệt trước khi lưu" : aiDisabledHint(status)}>
          {running ? <ButtonSpinner /> : <IconSparkle />}
          {running ? "AI đang đọc bài..." : draft ? "Chấm lại bằng AI" : "AI hỗ trợ chấm"}
        </button>
        <button type="button" className="link-btn text-sm" onClick={() => setShowCriteria((v) => !v)} aria-expanded={showCriteria}>
          {showCriteria ? "Ẩn tiêu chí chấm" : "Bổ sung tiêu chí chấm"}
        </button>
        {loadingDraft && <span className="text-sm text-muted">Đang tải bản nháp…</span>}
      </div>

      {status && !enabled && <p className="field-hint">{aiDisabledHint(status)}</p>}

      {showCriteria && (
        <div className="field">
          <label className="field-label" htmlFor={`criteria-${submission.id}`}>
            Tiêu chí chấm cho AI <span className="opt">(dùng khi bài chưa có đáp án, hoặc muốn nhấn mạnh cách trừ điểm)</span>
          </label>
          <textarea id={`criteria-${submission.id}`} className="textarea" rows={3} maxLength={2000} value={criteria}
            onChange={(e) => setCriteria(e.target.value)} disabled={running}
            placeholder="VD: Câu 1: 4 điểm, sai dấu trừ 1 điểm. Câu 2: trình bày đầy đủ các bước mới cho điểm tối đa." />
        </div>
      )}

      {error && <Alert>{error}</Alert>}

      {draft && (
        <div className="ai-grading-result">
          <div className="ai-grading-head">
            <div className="ai-score">
              <span className="ai-score-value num">{formatScore(draft.suggestedScore)}</span>
              <span className="ai-score-max">/10 đề xuất</span>
            </div>
            <span className={`tag tag-${confidence.tone}`}>{confidence.label}</span>
            <span className="text-sm text-muted">
              Bản nháp AI · {formatDateTime(draft.createdAt)} · chưa công bố cho học sinh
            </span>
          </div>

          {draft.stale && (
            <Alert tone="warning">Đề hoặc đáp án đã được sửa sau lần AI chấm này. Nên chạy lại AI trước khi dùng.</Alert>
          )}
          {draft.unreadable && (
            <Alert tone="warning"><strong>Chưa đủ căn cứ / không đọc được:</strong> {draft.unreadable}</Alert>
          )}
          {draft.warnings?.map((w) => <p key={w} className="ai-warning">{w}</p>)}

          {draft.items?.length > 0 && (
            <div className="table-scroll">
              <table className="table ai-items">
                <thead>
                  <tr>
                    <th>Câu</th>
                    <th className="nowrap">Điểm</th>
                    <th>Đúng</th>
                    <th>Sai / lý do trừ điểm</th>
                  </tr>
                </thead>
                <tbody>
                  {draft.items.map((item, i) => (
                    <tr key={i}>
                      <td className="nowrap">{item.label || `Câu ${i + 1}`}</td>
                      <td className="num nowrap">{formatScore(item.score)}{item.maxScore != null ? `/${formatScore(item.maxScore)}` : ""}</td>
                      <td>{item.correct || "—"}</td>
                      <td>{[item.mistakes, item.deduction].filter(Boolean).join(" — ") || "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className="ai-columns">
            <BulletList title="Điểm mạnh" items={draft.strengths} />
            <BulletList title="Lỗi cần sửa" items={draft.mistakes} />
            <BulletList title="Gợi ý cải thiện" items={draft.suggestions} />
          </div>

          <div>
            <h4 className="section-label">Nhận xét đề xuất</h4>
            <p className="prose ai-feedback">{draft.feedback}</p>
          </div>

          <div className="ai-box-actions">
            <button type="button" className="btn btn-sm" disabled={disabled}
              onClick={() => onApply({ score: draft.suggestedScore, feedback: composeFeedback(draft) })}>
              Đưa điểm và nhận xét vào form
            </button>
            <span className="field-hint">Chỉ điền vào ô bên dưới — học sinh chưa thấy cho tới khi bạn bấm “Lưu điểm”.</span>
          </div>
        </div>
      )}
    </section>
  );
}
