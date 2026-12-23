/**
 * ============================================================
 * FILE: frontend/src/pages/teacher/AssignmentDetail.jsx (Assignment Detail & Grading)
 * ============================================================
 * 🎯 CHỨC NĂNG:
 *    - Chi tiết bài tập và phòng chấm bài dành cho Giáo viên:
 *      + Hiển thị thông tin đề bài: Tiêu đề, học sinh được giao, hạn nộp, mô tả và file đính kèm.
 *      + Sửa / xóa bài tập ngay tại trang (trước đây chỉ làm được trong tab Bài tập của hồ sơ học sinh).
 *      + Danh sách các lần nộp bài của học sinh (Submissions).
 *      + Xem trước file bài nộp (Ảnh / PDF) ngay trên web thông qua FilePreviewModal.
 *      + Chấm điểm thủ công (GradeForm): Nhập điểm 0-10 và nhận xét.
 *
 * 🔗 MỐI QUAN HỆ & LUỒNG DỮ LIỆU:
 *    - Nhận vào từ: assignmentApi.js (getById, update, delete), AssignmentForm.jsx, Modal.jsx, ConfirmDialog.jsx, components/Submission.jsx (SubmissionItem, SubmissionUploadForm), hooks/useSubmissionFiles.js, FilePreviewModal.jsx, GradeForm.jsx.
 *    - Cung cấp cho: Route `/teacher/assignments/:id` trong App.jsx.
 *    - Luồng dữ liệu: Lấy chi tiết bài tập ➔ Xem bài nộp của học sinh ➔ Giáo viên chấm điểm ➔ Cập nhật điểm vào DB và gửi thông báo cho học sinh.
 * ============================================================
 */
import { useEffect, useRef, useState } from "react";
import { Link, useParams, useNavigate } from "react-router-dom";
import { assignmentApi } from "../../api/assignmentApi";
import AssignmentForm, { AssignmentModal } from "./AssignmentForm";
import GradeForm from "./GradeForm";
import QuestionList from "../../components/QuestionList";
import ConfirmDialog from "../../components/ConfirmDialog";
import Modal from "../../components/Modal";
import { useToast } from "../../context/ToastContext";
import FilePreviewModal from "../../components/FilePreviewModal";
import { SubmissionItem, SubmissionUploadForm } from "../../components/Submission";
import { useSubmissionFiles } from "../../hooks/useSubmissionFiles";
import {
  IconArrowLeft, IconBook, IconCalendar, IconChevronDown, IconClock,
  IconEdit, IconEye, IconFile, IconInbox, IconPlus, IconTrash,
} from "../../components/icons";
import { Alert, Avatar, EmptyState, LoadingState, PageHeader } from "../../components/ui";
import { describeDeadline, formatDate, formatDateTime } from "../../utils/format";

import "../../styles/AssignmentDetail.css";

export default function AssignmentDetail() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [assignment, setAssignment] = useState(null);
  const requestRef = useRef(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState("all");
  const [addingMaterial, setAddingMaterial] = useState(false);
  const [uploading, setUploading] = useState(false);
  const { previewData, openPreview, closePreview, download } = useSubmissionFiles();
  const toast = useToast();
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const load = async () => {
    const request = ++requestRef.current;
    setLoading(true);
    setError("");
    try {
      const { data } = await assignmentApi.getById(id);
      if (request !== requestRef.current) return;
      // Bài nộp mới nhất lên trước, dễ theo dõi resubmit
      data.submissions = [...data.submissions].sort((a, b) =>
        b.submittedAt.localeCompare(a.submittedAt) || b.id - a.id
      );
      setAssignment(data);
    } catch (err) {
      if (request !== requestRef.current) return;
      setError(err.response?.data?.message || "Không tải được bài tập");
    } finally {
      if (request === requestRef.current) setLoading(false);
    }
  };

  useEffect(() => {
    setFilter("all");
    load();
    const invalidate = () => { requestRef.current++; };
    return invalidate;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const back = {
    label: "Quay lại",
    onClick: () => window.history.state?.idx > 0 ? navigate(-1) : navigate("/teacher/assignments"),
  };

  const handleUpdate = async (values) => {
    setSaving(true);
    try {
      await assignmentApi.update(id, values);
      setEditing(false);
      toast.success("Đã cập nhật bài tập");
      await load();
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    setDeleting(true);
    try {
      await assignmentApi.delete(id);
      toast.success("Đã xóa bài tập");
      navigate("/teacher/assignments", { replace: true });
    } catch (err) {
      toast.error(err.response?.data?.message || "Xóa thất bại");
      setDeleting(false);
      setConfirmDelete(false);
    }
  };

  if (loading) return <LoadingState />;
  if (error)
    return (
      <>
        <PageHeader title="Chi tiết bài tập" back={back} />
        <Alert>{error}</Alert>
      </>
    );
  if (!assignment) return null;

  const materials = assignment.submissions.filter((s) => s.submittedByRole === "TEACHER");
  const studentSubs = assignment.submissions.filter((s) => s.submittedByRole === "STUDENT");
  const pending = studentSubs.filter((s) => s.score == null);
  const graded = studentSubs.filter((s) => s.score != null);
  const visible = { all: studentSubs, pending, graded }[filter];
  const due = describeDeadline(assignment.deadline);
  const fileActions = { onPreview: openPreview, onDownload: download };

  return (
    <>
      <div className="assignment-detail">
        <section className="panel task-summary" aria-labelledby="task-title">
          <header className="task-heading">
            <button type="button" className="btn btn-icon" onClick={back.onClick} aria-label={back.label} title={back.label}>
              <IconArrowLeft />
            </button>
            <div className="task-title">
              <h1 id="task-title">{assignment.title}</h1>
              {assignment.subjectName && <span className="tag tag-brand"><IconBook />{assignment.subjectName}</span>}
            </div>
            <div className="task-actions">
              <button type="button" className="btn" onClick={() => setEditing(true)}>
                <IconEdit /> Sửa bài tập
              </button>
              <button type="button" className="btn btn-icon btn-danger-text" aria-label="Xóa bài tập" title="Xóa bài tập"
                onClick={() => setConfirmDelete(true)}>
                <IconTrash />
              </button>
            </div>
          </header>
          <dl className="task-facts">
            <div>
              <dt>Học sinh</dt>
              <dd>
                <Avatar name={assignment.studentName} />
                <Link to={`/teacher/students/${assignment.studentId}`}>{assignment.studentName}</Link>
              </dd>
            </div>
            <div>
              <dt>Ngày giao</dt>
              <dd><IconCalendar />{formatDate(assignment.createdAt)}</dd>
            </div>
            <div>
              <dt>Hạn nộp</dt>
              <dd>
                <IconClock />
                <time dateTime={assignment.deadline}>{formatDateTime(assignment.deadline)}</time>
                {assignment.deadline && <span className={`tag tag-${due.tone || "success"}`}>{due.label}</span>}
              </dd>
            </div>
          </dl>
          {assignment.description?.trim() && (
            <div className="task-brief">
              <h2>Yêu cầu</h2>
              <p className="prose">{assignment.description}</p>
            </div>
          )}
          {assignment.questions?.length > 0 && (
            <details className="task-questions">
              <summary><IconBook /> Câu hỏi và đáp án ({assignment.questions.length}) <IconChevronDown /></summary>
              <p className="text-muted">Học sinh chỉ thấy câu hỏi và số điểm.</p>
              <QuestionList questions={assignment.questions} showAnswers />
            </details>
          )}
        </section>

        <div className="task-columns">
          <section className="panel task-materials" aria-labelledby="materials-title">
            <header className="task-section-heading">
              <h2 id="materials-title"><IconFile /> Tài liệu <span>{materials.length}</span></h2>
              <button type="button" className="btn btn-primary" onClick={() => setAddingMaterial(true)}>
                <IconPlus /> Thêm tài liệu
              </button>
            </header>
            {materials.length ? (
              <>
                <div className="submission-list">
                  {materials.map((s) => <SubmissionItem key={s.id} submission={s} material {...fileActions} />)}
                </div>
                <p className="task-visibility"><IconEye /> Học sinh có thể xem và tải tài liệu.</p>
              </>
            ) : (
              <EmptyState compact icon={IconFile} title="Chưa có tài liệu"
                description="Bạn có thể thêm đề bài, bài mẫu hoặc tài liệu tham khảo." />
            )}
          </section>

          <section className="panel task-work" aria-labelledby="student-work-title">
            <header className="task-section-heading">
              <h2 id="student-work-title"><IconInbox /> Bài nộp của học sinh <span>{studentSubs.length}</span></h2>
              {studentSubs.length > 0 && (
                <select className="select" aria-label="Lọc bài nộp" value={filter} onChange={(e) => setFilter(e.target.value)}>
                  <option value="all">Tất cả ({studentSubs.length})</option>
                  <option value="pending">Chờ chấm ({pending.length})</option>
                  <option value="graded">Đã chấm ({graded.length})</option>
                </select>
              )}
            </header>
            {visible.length ? (
              <div className="submission-list">
                {visible.map((s) => (
                  <SubmissionItem key={s.id} submission={s} deadline={assignment.deadline} {...fileActions}
                    label={s.id === studentSubs[0].id && studentSubs.length > 1 ? "Mới nhất" : undefined}>
                    <GradeForm submission={s} onGraded={load} />
                  </SubmissionItem>
                ))}
              </div>
            ) : studentSubs.length ? (
              <EmptyState compact icon={IconInbox}
                title={filter === "pending" ? "Không còn bài chờ chấm" : "Chưa có bài đã chấm"}
                action={<button type="button" className="btn" onClick={() => setFilter("all")}>Xem tất cả bài nộp</button>} />
            ) : (
              <EmptyState compact icon={IconInbox} title="Chưa có bài nộp"
                description="Bạn sẽ nhận được thông báo khi học sinh nộp bài." />
            )}
          </section>
        </div>
      </div>

      {addingMaterial && (
        <Modal title="Thêm tài liệu" busy={uploading} onClose={() => setAddingMaterial(false)}>
          <p className="task-upload-note">Học sinh có thể xem và tải tài liệu này.</p>
          <SubmissionUploadForm
            assignmentId={id}
            material
            submitLabel="Tải lên"
            notePlaceholder="Ví dụ: Đáp án tham khảo phần 1"
            successMessage="Đã thêm tài liệu"
            onUploadingChange={setUploading}
            onUploaded={() => {
              setAddingMaterial(false);
              return load();
            }}
          />
        </Modal>
      )}

      {editing && (
        <AssignmentModal editing busy={saving} onClose={() => setEditing(false)}>
          <AssignmentForm
            initialValue={assignment}
            submitLabel="Lưu thay đổi"
            loading={saving}
            onCancel={() => setEditing(false)}
            onSubmit={handleUpdate}
          />
        </AssignmentModal>
      )}

      {confirmDelete && (
        <ConfirmDialog
          title="Xóa bài tập"
          message={`Xóa bài tập "${assignment.title}"? Toàn bộ bài nộp và file đính kèm của bài này sẽ bị xóa vĩnh viễn.`}
          confirmLabel="Xóa bài tập"
          danger
          loading={deleting}
          onCancel={() => setConfirmDelete(false)}
          onConfirm={handleDelete}
        />
      )}

      {previewData && <FilePreviewModal url={previewData.url} fileName={previewData.fileName} onClose={closePreview} />}
    </>
  );
}
