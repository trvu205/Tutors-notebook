/**
 * ============================================================
 * FILE: frontend/src/components/QuestionsEditor.jsx
 * ============================================================
 * 🎯 CHỨC NĂNG:
 *    - Trình soạn đề có cấu trúc: danh sách câu hỏi (nội dung, điểm, kỹ năng, đáp án, lời giải).
 *    - Hiển thị tổng điểm và cảnh báo khi tổng khác 10 (backend cũng chặn).
 *    - Đáp án/lời giải chỉ giáo viên thấy — ghi chú rõ ngay trên form.
 *
 * 🔗 MỐI QUAN HỆ & LUỒNG DỮ LIỆU:
 *    - Nhận vào từ: AssignmentForm.jsx (state questions, onChange). Dùng utils/questions.js (tổng điểm, tạo câu mới).
 *    - Cung cấp cho: AssignmentForm.jsx -> payload `questions` của assignmentApi.create/update.
 * ============================================================
 */
import { useState } from "react";
import { IconBook, IconChevronDown, IconPlus, IconTrash } from "./icons";
import { formatScore } from "../utils/score";
import { newQuestion, totalPoints } from "../utils/questions";

function QuestionCard({ question, number, onChange, onRemove, disabled }) {
  const [expanded, setExpanded] = useState(!question.content);
  const field = (key) => ({
    value: question[key],
    onChange: (event) => onChange({ ...question, [key]: event.target.value }),
  });

  return (
    <fieldset className="question-card" disabled={disabled}>
      <legend className="visually-hidden">Câu {number}</legend>
      <div className="question-card-head">
        <button type="button" className="question-toggle" aria-expanded={expanded}
          onClick={() => setExpanded((open) => !open)}>
          <IconChevronDown />
          <span className="question-number">Câu {number}</span>
          {!expanded && <span className="question-summary">{question.content || "Chưa nhập nội dung"}</span>}
        </button>
        <div className="input-affix question-points">
          <input className="input num" inputMode="decimal" aria-label={`Điểm câu ${number}`}
            placeholder="0" {...field("points")} />
          <span className="input-affix-suffix">điểm</span>
        </div>
        <button type="button" className="btn btn-ghost btn-icon btn-sm btn-danger-ghost"
          onClick={onRemove} aria-label={`Xóa câu ${number}`} title="Xóa câu">
          <IconTrash />
        </button>
      </div>
      {expanded && (
        <>
          <label className="field">
            <span className="field-label">Nội dung câu hỏi <span className="req">*</span></span>
            <textarea className="textarea" rows={2} maxLength={2000} autoFocus={!question.content}
              aria-label={`Nội dung câu ${number}`} placeholder="Nhập đề bài và các lựa chọn nếu có" {...field("content")} />
          </label>
          <div className="question-card-grid">
            <label className="field">
              <span className="field-label">Kỹ năng / chủ đề</span>
              <input className="input" maxLength={160} aria-label={`Kỹ năng câu ${number}`} {...field("skill")} />
            </label>
            <label className="field">
              <span className="field-label">Đáp án</span>
              <input className="input" maxLength={2000} aria-label={`Đáp án câu ${number}`} {...field("answer")} />
            </label>
          </div>
          <label className="field">
            <span className="field-label">Lời giải / hướng dẫn chấm</span>
            <textarea className="textarea" rows={2} maxLength={2000}
              aria-label={`Lời giải câu ${number}`} {...field("explanation")} />
          </label>
        </>
      )}
    </fieldset>
  );
}

export default function QuestionsEditor({ questions, onChange, disabled }) {
  const total = totalPoints(questions);
  const totalOk = Math.abs(total - 10) < 0.001;

  return (
    <section className="questions-editor">
      <div className="questions-editor-head">
        <div>
          <h3><IconBook /> Câu hỏi và đáp án
            {questions.length > 0 && <span className="tag tag-brand">{questions.length}</span>}
          </h3>
          <p className="field-hint">Chỉ giáo viên thấy đáp án và lời giải.</p>
        </div>
        {questions.length > 0 && (
          <span className={`tag ${totalOk ? "tag-success" : "tag-warning"} num`}>Tổng {formatScore(total)}/10 điểm</span>
        )}
        <button type="button" className="btn" onClick={() => onChange([...questions, newQuestion()])}
          disabled={disabled || questions.length >= 30}>
          <IconPlus /> Thêm câu hỏi
        </button>
      </div>
      {questions.map((q, index) => (
        <QuestionCard key={q.key} question={q} number={index + 1} disabled={disabled}
          onChange={(next) => onChange(questions.map((item) => item.key === q.key ? next : item))}
          onRemove={() => onChange(questions.filter((item) => item.key !== q.key))}
        />
      ))}
    </section>
  );
}
