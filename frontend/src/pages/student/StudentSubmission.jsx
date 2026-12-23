import { useState } from "react";
import { IconCheckCircle, IconClock, IconInbox, IconUpload } from "../../components/icons";
import Modal from "../../components/Modal";
import { SubmissionUploadForm } from "../../components/Submission";
import { Alert } from "../../components/ui";
import { formatDateTime } from "../../utils/format";
import { formatScore } from "../../utils/score";
import "./StudentSubmission.css";

export function StudentStatus({ submitted, score }) {
  if (!submitted) return <span className="tag"><IconInbox />Chưa nộp</span>;
  if (score == null) return <span className="tag tag-warning"><IconClock />Chờ chấm</span>;
  return <span className="tag tag-success num"><IconCheckCircle />Điểm {formatScore(score)}/10</span>;
}

// Dùng cùng một hộp thoại khi nộp nhanh từ danh sách và nộp lại từ chi tiết.
export function StudentSubmissionDialog({ assignment, latest, now, onClose, onUploaded }) {
  const [uploading, setUploading] = useState(false);
  const label = latest ? "Nộp lại" : "Nộp bài";
  const overdue = assignment.deadline && new Date(assignment.deadline) < now;

  return (
    <Modal title={<span className="student-upload-title"><IconUpload />{label}</span>}
      busy={uploading} onClose={onClose}>
      <div className="stack-sm student-upload">
        <div>
          <h3>{assignment.title}</h3>
          <p className="text-muted num">Hạn nộp {formatDateTime(assignment.deadline)}</p>
        </div>
        {latest?.score != null && (
          <Alert tone="info">Bài trước đã được chấm. Giáo viên sẽ nhận thêm một bài mới để chấm.</Alert>
        )}
        {overdue && <Alert tone="warning">Đã quá hạn. Bạn vẫn có thể gửi bài nhưng bài sẽ được đánh dấu nộp muộn.</Alert>}
        <SubmissionUploadForm
          assignmentId={assignment.id}
          submitLabel={label}
          notePlaceholder="Lời nhắn cho giáo viên"
          successMessage="Đã nộp bài. Giáo viên sẽ nhận được thông báo."
          onUploadingChange={setUploading}
          onUploaded={onUploaded}
        />
      </div>
    </Modal>
  );
}
