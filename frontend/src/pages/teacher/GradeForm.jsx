import { useState } from "react";
import { submissionApi } from "../../api/submissionApi";
import { useToast } from "../../context/ToastContext";
import { IconEdit } from "../../components/icons";
import { Alert, ButtonSpinner } from "../../components/ui";
import AiGradingPanel from "../../components/AiGradingPanel";
import { formatScore, parseScore } from "../../utils/score";

// Ẩn/hiện form chấm điểm cho từng bài nộp -> đỡ rối khi có nhiều bài nộp cùng lúc.
export default function GradeForm({ submission, onGraded }) {
  const [editing, setEditing] = useState(false);
  // Điểm lẻ hiển thị kiểu Việt Nam ("8,5"); nhập dấu phẩy hay dấu chấm đều được
  const [score, setScore] = useState(submission.score != null ? formatScore(submission.score) : "");
  const [feedback, setFeedback] = useState(submission.feedback ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const toast = useToast();

  const handleSubmit = async (e) => {
    e.preventDefault();
    const value = parseScore(score);
    if (value == null) {
      setError("Điểm phải từ 0 đến 10, tối đa 2 chữ số thập phân (VD 7,5 hoặc 8,25).");
      return;
    }
    setSaving(true);
    setError("");
    try {
      await submissionApi.grade(submission.id, { score: value, feedback });
      setEditing(false);
      toast.success("Đã lưu điểm");
      onGraded();
    } catch (err) {
      setError(err.response?.data?.message || "Chấm điểm thất bại");
    } finally {
      setSaving(false);
    }
  };

  const busy = saving;

  if (!editing) {
    return (
      <div className="grade-trigger">
        <button type="button" className="btn btn-sm" onClick={() => setEditing(true)}>
          <IconEdit />
          {submission.score != null ? "Sửa điểm" : "Chấm điểm"}
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="grade-form">
      <AiGradingPanel
        submission={submission}
        disabled={busy}
        onApply={({ score: suggested, feedback: text }) => {
          setScore(formatScore(suggested));
          setFeedback(text);
          toast.info("Đã điền đề xuất của AI — kiểm tra rồi bấm Lưu điểm để công bố");
        }}
      />
      {error && <Alert>{error}</Alert>}
      <div className="grade-fields">
        <div className="field grade-score">
          <label className="field-label" htmlFor={`score-${submission.id}`}>
            Điểm <span className="req">*</span>
          </label>
          <div className="input-affix">
            <input
              id={`score-${submission.id}`}
              inputMode="decimal"
              placeholder="VD 8,5"
              className="input num"
              value={score}
              onChange={(e) => setScore(e.target.value)}
              autoFocus
              required
            />
            <span className="input-affix-suffix">/10</span>
          </div>
        </div>
        <div className="field grade-feedback-field">
          <label className="field-label" htmlFor={`feedback-${submission.id}`}>
            Nhận xét
          </label>
          <textarea
            id={`feedback-${submission.id}`}
            rows={3}
            className="textarea"
            maxLength={2000}
            value={feedback}
            onChange={(e) => setFeedback(e.target.value)}
            placeholder="Điểm mạnh, lỗi cần sửa, gợi ý luyện tập..."
          />
        </div>
      </div>
      <div className="grade-actions">
        <span className="toolbar-spacer" />
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => setEditing(false)} disabled={busy}>
          Hủy
        </button>
        <button type="submit" className="btn btn-primary btn-sm" disabled={busy}>
          {saving && <ButtonSpinner />}
          {saving ? "Đang lưu..." : "Lưu điểm"}
        </button>
      </div>
    </form>
  );
}
