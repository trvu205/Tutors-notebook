/**
 * ============================================================
 * FILE: frontend/src/components/QuestionList.jsx
 * ============================================================
 * 🎯 CHỨC NĂNG:
 *    - Hiển thị đề có cấu trúc (câu hỏi + điểm + kỹ năng). showAnswers = true thì kèm đáp án/lời giải.
 *    - Phía học sinh API không trả đáp án, nên dù có lỡ bật showAnswers cũng không có dữ liệu để lộ.
 *
 * 🔗 MỐI QUAN HỆ & LUỒNG DỮ LIỆU:
 *    - Nhận vào từ: assignment.questions (AssignmentResponse.questions).
 *    - Cung cấp cho: AssignmentDetail.jsx (giáo viên, có đáp án), StudentAssignmentDetail.jsx (học sinh, chỉ đề).
 * ============================================================
 */
import { formatScore } from "../utils/score";

export default function QuestionList({ questions, showAnswers }) {
  if (!questions?.length) return null;
  return (
    <ol className="question-list">
      {questions.map((q, i) => (
        <li key={i} className="question-item">
          <div className="question-item-head">
            <span className="question-number">Câu {i + 1}</span>
            <span className="text-sm text-muted num">{formatScore(q.points)} điểm{q.skill ? ` · ${q.skill}` : ""}</span>
          </div>
          <p className="prose">{q.content}</p>
          {showAnswers && (q.answer || q.explanation) && (
            <div className="question-answer">
              {q.answer && <p><strong>Đáp án:</strong> {q.answer}</p>}
              {q.explanation && <p className="prose"><strong>Lời giải / hướng dẫn chấm:</strong> {q.explanation}</p>}
            </div>
          )}
        </li>
      ))}
    </ol>
  );
}
