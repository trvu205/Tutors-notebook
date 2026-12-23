/**
 * ============================================================
 * FILE: frontend/src/components/Submission.jsx (Hiển thị & nộp bài)
 * ============================================================
 * 🎯 CHỨC NĂNG:
 *    - SubmissionItem: 1 bài nộp — người nộp, thời gian, file (xem trước / tải về), ghi chú,
 *      điểm + nhận xét; vùng children để trang giáo viên gắn GradeForm.
 *    - SubmissionUploadForm: form chọn file + ghi chú rồi gọi submissionApi.submit (backend
 *      tự phân biệt giáo viên/học sinh qua JWT).
 *    - Trước đây cả hai khối này bị chép lặp ở AssignmentDetail.jsx và StudentAssignmentDetail.jsx.
 *
 * 🔗 MỐI QUAN HỆ & LUỒNG DỮ LIỆU:
 *    - Nhận vào từ: submissionApi.js, ToastContext, components/ui.jsx, utils/format.js.
 *    - Cung cấp cho: pages/teacher/AssignmentDetail.jsx, pages/student/StudentAssignmentDetail.jsx.
 * ============================================================
 */
import { formatScore } from "../utils/score";
import { useState } from "react";
import { submissionApi } from "../api/submissionApi";
import { useToast } from "../context/ToastContext";
import { IconDownload, IconEye, IconFile, IconUpload } from "./icons";
import { Alert, ButtonSpinner } from "./ui";
import { formatDateTime } from "../utils/format";
import AttachmentInput from "./AttachmentInput";

const ROLE_LABEL = { STUDENT: "Học sinh nộp", TEACHER: "Giáo viên đính kèm" };
const PREVIEWABLE = /\.(pdf|jpe?g|png|gif|webp)$/i;

function scoreTone(score) {
  if (score >= 8) return "success";
  if (score < 5) return "danger";
  return "";
}

// deadline (tùy chọn): đánh dấu "Nộp muộn" cho bài học sinh nộp sau hạn. label (tùy chọn): VD "Mới nhất".
export function SubmissionItem({ submission: s, showRole, deadline, label, material = false, onPreview, onDownload, children }) {
  const graded = s.score != null;
  const extension = s.fileOriginalName?.match(/\.(pdf|docx?|jpe?g|png)$/i)?.[1].toLowerCase();
  const late = deadline && s.submittedByRole === "STUDENT" && new Date(s.submittedAt) > new Date(deadline);
  return (
    <article className="submission">
      {!material && <header className="submission-head">
        <div className="submission-who">
          {showRole && (
            <span className={`tag ${s.submittedByRole === "STUDENT" ? "tag-brand" : ""}`}>{ROLE_LABEL[s.submittedByRole]}</span>
          )}
          {label && <span className="tag tag-brand">{label}</span>}
          <span className="text-sm text-muted num">{formatDateTime(s.submittedAt)}</span>
          {late && <span className="tag tag-warning">Nộp muộn</span>}
        </div>
        {graded ? (
          <span className={`score score-${scoreTone(s.score) || "neutral"}`} aria-label={`Điểm ${formatScore(s.score)} trên 10`}>
            <strong className="num">{formatScore(s.score)}</strong>/10
          </span>
        ) : (
          s.submittedByRole === "STUDENT" && <span className="status status-warning">Chưa chấm</span>
        )}
      </header>}

      <div className="file-row">
        {material && extension ? (
          <span className="material-format" data-extension={extension} aria-hidden="true">
            {extension.toUpperCase()}
          </span>
        ) : <IconFile />}
        {material ? (
          <div className="material-caption">
            <span className="file-name">{s.fileOriginalName}</span>
            <time dateTime={s.submittedAt}>{formatDateTime(s.submittedAt)}</time>
          </div>
        ) : (
          <span className="file-name" title={s.fileOriginalName}>{s.fileOriginalName}</span>
        )}
        <div className="file-actions">
          {PREVIEWABLE.test(s.fileOriginalName) && (
            <button type="button" className="btn btn-sm" onClick={() => onPreview(s)}>
              <IconEye />
              Xem
            </button>
          )}
          <button type="button" className="btn btn-sm" onClick={() => onDownload(s)}>
            <IconDownload />
            Tải về
          </button>
        </div>
      </div>

      {s.content && <p className="submission-note">{s.content}</p>}

      {graded && s.feedback && (
        <div className="feedback">
          <span className="feedback-label">Nhận xét của giáo viên</span>
          <p>{s.feedback}</p>
        </div>
      )}

      {children}
    </article>
  );
}

export function SubmissionUploadForm({ assignmentId, material = false, submitLabel, notePlaceholder, successMessage, onUploaded, onUploadingChange }) {
  const toast = useToast();
  const [content, setContent] = useState("");
  const [file, setFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    const formElement = e.currentTarget;
    if (uploading) return;
    if (!file) {
      setError("Vui lòng chọn file");
      return;
    }
    setUploading(true);
    onUploadingChange?.(true);
    setError("");
    try {
      const formData = new FormData();
      formData.append("file", file);
      if (content) formData.append("content", content);
      await submissionApi.submit(assignmentId, formData);
      setContent("");
      setFile(null);
      formElement.reset();
      toast.success(successMessage);
      await onUploaded();
    } catch (err) {
      setError(err.response?.data?.message || "Nộp file thất bại");
    } finally {
      setUploading(false);
      onUploadingChange?.(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="form">
      {error && <Alert>{error}</Alert>}
      <AttachmentInput id={`upload-file-${assignmentId}`} material={material} file={file} onChange={setFile} required disabled={uploading} />
      <div className="field">
        <label className="field-label" htmlFor={`upload-note-${assignmentId}`}>
          Ghi chú <span className="opt">(không bắt buộc)</span>
        </label>
        <textarea
          id={`upload-note-${assignmentId}`}
          rows={2}
          className="textarea"
          maxLength={2000}
          disabled={uploading}
          value={content}
          placeholder={notePlaceholder}
          onChange={(e) => setContent(e.target.value)}
        />
      </div>
      <button type="submit" className="btn btn-primary" disabled={uploading}>
        {uploading ? <ButtonSpinner /> : <IconUpload />}
        {uploading ? "Đang tải lên..." : submitLabel}
      </button>
    </form>
  );
}
