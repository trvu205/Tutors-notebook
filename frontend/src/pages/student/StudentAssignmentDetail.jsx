import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { assignmentApi } from "../../api/assignmentApi";
import FilePreviewModal from "../../components/FilePreviewModal";
import QuestionList from "../../components/QuestionList";
import { SubmissionItem } from "../../components/Submission";
import { useSubmissionFiles } from "../../hooks/useSubmissionFiles";
import { useCurrentTime } from "../../hooks/useCurrentTime";
import {
  IconArrowLeft, IconBook, IconCalendar, IconChevronDown, IconClock, IconFile, IconInbox, IconUpload,
} from "../../components/icons";
import { Alert, EmptyState, LoadingState, PageHeader } from "../../components/ui";
import { describeDeadline, formatDate, formatDateTime } from "../../utils/format";
import { StudentStatus, StudentSubmissionDialog } from "./StudentSubmission";
import "../../styles/AssignmentDetail.css";

export default function StudentAssignmentDetail() {
  const { id } = useParams();
  const { state } = useLocation();
  const navigate = useNavigate();
  // Mở từ thông báo vẫn quay về danh sách. Chỉ giữ phần bộ lọc, không nhận đường dẫn ngoài.
  const back = { to: { pathname: "/student/assignments", search: state?.listSearch || "" }, label: "Bài tập" };
  const goBack = (event) => {
    if (state?.listSearch == null || !window.history.state?.idx) return;
    if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey || event.button !== 0) return;
    event.preventDefault();
    navigate(-1);
  };
  return <AssignmentContent key={id} id={id} back={back} goBack={goBack} />;
}

function AssignmentContent({ id, back, goBack }) {
  const [submitting, setSubmitting] = useState(false);
  const now = useCurrentTime();

  const [assignment, setAssignment] = useState(null);
  const requestRef = useRef(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const { previewData, openPreview, closePreview, download } = useSubmissionFiles();

  const load = async () => {
    const request = ++requestRef.current;
    setLoading(true);
    setError("");
    try {
      const { data } = await assignmentApi.getByIdForCurrentStudent(id);
      if (request !== requestRef.current) return;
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
    load();
    const invalidate = () => { requestRef.current++; };
    return invalidate;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  // Chỉ hiện vòng tải ở lần đầu; tải lại sau khi nộp bài thì giữ nguyên trang (không nháy, không mất vị trí cuộn)
  if (loading && !assignment) return <LoadingState />;
  if (error)
    return (
      <>
        <PageHeader title="Chi tiết bài tập" back={back} />
        <Alert>{error}</Alert>
      </>
    );
  if (!assignment) return null;

  const due = describeDeadline(assignment.deadline, now);

  const materials = assignment.submissions.filter((s) => s.submittedByRole === "TEACHER");
  const mySubmissions = assignment.submissions.filter((s) => s.submittedByRole === "STUDENT");
  const latest = mySubmissions[0];
  const fileActions = { onPreview: openPreview, onDownload: download };

  return (
    <>
      <div className="assignment-detail">
        <section className="panel task-summary" aria-labelledby="task-title">
          <header className="task-heading">
            <Link className="btn btn-icon" to={back.to} onClick={goBack} replace aria-label="Quay lại danh sách bài tập" title="Bài tập">
              <IconArrowLeft />
            </Link>
            <div className="task-title">
              <h1 id="task-title">{assignment.title}</h1>
              {assignment.subjectName && <span className="tag tag-brand"><IconBook />{assignment.subjectName}</span>}
            </div>
            <div className="task-actions">
              <button type="button" className="btn btn-primary" onClick={() => setSubmitting(true)}>
                <IconUpload /> {latest ? "Nộp lại" : "Nộp bài"}
              </button>
            </div>
          </header>
          <dl className="task-facts">
            <div>
              <dt>Trạng thái</dt>
              <dd><StudentStatus submitted={!!latest} score={latest?.score} /></dd>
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
                {!latest && assignment.deadline && <span className={`tag tag-${due.tone || "success"}`}>{due.label}</span>}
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
            <details className="task-questions" open>
              <summary><IconBook /> Câu hỏi ({assignment.questions.length}) <IconChevronDown /></summary>
              <QuestionList questions={assignment.questions} />
            </details>
          )}
        </section>

        <div className="task-columns">
          {materials.length > 0 && (
            <section className="panel task-materials" aria-labelledby="materials-title">
              <header className="task-section-heading">
                <h2 id="materials-title"><IconFile /> Tài liệu giáo viên <span>{materials.length}</span></h2>
              </header>
              <div className="submission-list">
                {materials.map((s) => <SubmissionItem key={s.id} submission={s} material {...fileActions} />)}
              </div>
            </section>
          )}
          <section className="panel task-work" aria-labelledby="student-work-title">
            <header className="task-section-heading">
              <h2 id="student-work-title"><IconInbox /> Bài nộp của tôi <span>{mySubmissions.length}</span></h2>
            </header>
            {latest ? (
              <div className="submission-list">
                {mySubmissions.map((s, i) => (
                  <SubmissionItem key={s.id} submission={s} deadline={assignment.deadline} {...fileActions}
                    label={i === 0 && mySubmissions.length > 1 ? "Mới nhất" : undefined} />
                ))}
              </div>
            ) : (
              <EmptyState compact icon={IconInbox} title="Bạn chưa nộp bài"
                description="Bạn có thể nộp nhiều lần. Giáo viên sẽ xem được tất cả các lần nộp."
                action={<button type="button" className="btn" onClick={() => setSubmitting(true)}>
                  <IconUpload /> Chọn tệp bài làm
                </button>} />
            )}
          </section>
        </div>
      </div>

      {submitting && (
        <StudentSubmissionDialog assignment={assignment} latest={latest} now={now} onClose={() => setSubmitting(false)}
          onUploaded={() => { setSubmitting(false); return load(); }} />
      )}
      {previewData && <FilePreviewModal url={previewData.url} fileName={previewData.fileName} onClose={closePreview} />}
    </>
  );
}
