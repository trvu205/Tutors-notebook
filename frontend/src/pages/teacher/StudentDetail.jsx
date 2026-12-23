import { useEffect, useState, useId } from "react";
import { useParams } from "react-router-dom";
import { studentApi } from "../../api/studentApi";
import Modal from "../../components/Modal";
import { useToast } from "../../context/ToastContext";
import SessionsTab from "./SessionsTab";
import StudentForm from "./StudentForm";
import AssignmentsTab from "./AssignmentsTab";
import CommentsTab from "./CommentsTab";
import TuitionTab from "./TuitionTab";
import ScoresTab from "./ScoresTab";
import StudentSubjectsEditor from "./StudentSubjectsEditor";
import { subjectColorStyle } from "../../utils/subjectColor";
import { IconCalendar, IconChart, IconChatBubble, IconEdit, IconMoney, IconNote } from "../../components/icons";
import { Alert, Avatar, LoadingState, PageHeader } from "../../components/ui";
import { formatDate, formatMoney } from "../../utils/format";

// Tab mặc định (Buổi học) đứng đầu; "Điểm số" đặt sau Bài tập vì điểm bài tập lấy từ bài đã chấm
const TABS = [
  { key: "sessions", label: "Buổi học", icon: IconCalendar },
  { key: "assignments", label: "Bài tập", icon: IconNote },
  { key: "scores", label: "Điểm số", icon: IconChart },
  { key: "comments", label: "Nhận xét", icon: IconChatBubble },
  { key: "tuition", label: "Học phí", icon: IconMoney },
];

export default function StudentDetail() {
  const { id } = useParams();
  const studentId = Number(id);
  const tabGroupId = useId();

  const [student, setStudent] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [activeTab, setActiveTab] = useState("sessions");
  const [editingSubjects, setEditingSubjects] = useState(false);
  const [editingInfo, setEditingInfo] = useState(false);
  const [savingInfo, setSavingInfo] = useState(false);
  const toast = useToast();

  const handleSaveInfo = async (values) => {
    setSavingInfo(true);
    try {
      const { data } = await studentApi.update(studentId, values);
      setStudent(data);
      setEditingInfo(false);
      toast.success("Đã cập nhật thông tin học sinh");
    } finally {
      setSavingInfo(false);
    }
  };

  useEffect(() => {
    let active = true;
    let request = 0;
    const refreshSubjects = async () => {
      const current = ++request;
      try {
        const { data } = await studentApi.getById(studentId);
        if (active && current === request) setStudent(data);
      } catch { if (active) toast.error("Không tải lại được môn học. Vui lòng tải lại trang."); }
    };
    window.addEventListener("tutor:subjects-changed", refreshSubjects);
    return () => { active = false; window.removeEventListener("tutor:subjects-changed", refreshSubjects); };
  }, [studentId, toast]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    studentApi
      .getById(studentId)
      .then(({ data }) => { if (active) setStudent(data); })
      .catch((err) => { if (active) setError(err.response?.data?.message || "Không tải được thông tin học sinh"); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [studentId]);

  if (loading) return <LoadingState />;
  if (error)
    return (
      <>
        <PageHeader title="Hồ sơ học sinh" back={{ to: "/teacher/students", label: "Học sinh" }} />
        <Alert>{error}</Alert>
      </>
    );
  if (!student) return null;

  return (
    <>
      <PageHeader
        title={student.name}
        back={{ to: "/teacher/students", label: "Học sinh" }}
        actions={
          <button type="button" className="btn" onClick={() => setEditingInfo(true)}>
            <IconEdit />
            Sửa thông tin
          </button>
        }
      />

      {editingInfo && (
        <Modal title="Sửa thông tin học sinh" busy={savingInfo} onClose={() => setEditingInfo(false)} size="lg">
          <StudentForm
            initialValue={student}
            submitLabel="Lưu thay đổi"
            loading={savingInfo}
            onCancel={() => setEditingInfo(false)}
            onSubmit={handleSaveInfo}
          />
        </Modal>
      )}

      <div className="stack">
        <section className="panel profile-panel">
          <div className="profile-main">
            <Avatar name={student.name} size="lg" />
            <dl className="desc-list profile-facts">
              <div>
                <dt>Ngày sinh</dt>
                <dd className="num">{formatDate(student.dateOfBirth)}</dd>
              </div>
              <div>
                <dt>Số điện thoại</dt>
                <dd className="num">{student.phone || "—"}</dd>
              </div>
              <div>
                <dt>Địa chỉ</dt>
                <dd>{student.address || "—"}</dd>
              </div>
              <div>
                <dt>Học phí mỗi buổi</dt>
                <dd className="num">{student.pricePerSession != null ? formatMoney(student.pricePerSession) : "Chưa đặt"}</dd>
              </div>
              <div>
                <dt>Tài khoản học sinh</dt>
                <dd>
                  <span className={`status ${student.hasAccount ? "status-success" : ""}`}>
                    {student.hasAccount ? "Đã cấp" : "Chưa cấp"}
                  </span>
                </dd>
              </div>
            </dl>
          </div>
          <div className="profile-subjects">
            <span className="profile-subjects-label">Môn học</span>
            <div className="tag-list">
              {student.subjects.length === 0 ? (
                <span className="text-muted text-sm">Chưa gắn môn học nào</span>
              ) : (
                student.subjects.map((sub) => (
                  <span key={sub.id} className="subject-color-chip" style={subjectColorStyle(sub.color)}>
                    {sub.name}
                  </span>
                ))
              )}
            </div>
            <button type="button" className="link-btn text-sm" onClick={() => setEditingSubjects(true)}>
              <IconEdit />
              Sửa môn học
            </button>
          </div>
        </section>

        {editingSubjects && (
          <StudentSubjectsEditor
            studentId={studentId}
            currentSubjects={student.subjects}
            onClose={() => {
              setEditingSubjects(false);
              studentApi.getById(studentId).then(({ data }) => setStudent(data))
                .catch(() => toast.error("Không tải lại được thông tin môn học. Vui lòng tải lại trang."));
            }}
            onSaved={(subjects) => {
              setStudent({ ...student, subjects });
              setEditingSubjects(false);
            }}
          />
        )}

        <div>
          <div className="tabs" role="tablist" aria-label="Thông tin học sinh">
            {TABS.map((t, index) => {
              const Icon = t.icon;
              return (
                <button
                  key={t.key}
                  type="button"
                  role="tab"
                  id={`${tabGroupId}-${t.key}`}
                  aria-controls={`${tabGroupId}-panel`}
                  tabIndex={activeTab === t.key ? 0 : -1}
                  className="tab"
                  aria-selected={activeTab === t.key}
                  onClick={() => setActiveTab(t.key)}
                  onKeyDown={(event) => {
                    const next = event.key === "ArrowRight" ? (index + 1) % TABS.length
                      : event.key === "ArrowLeft" ? (index + TABS.length - 1) % TABS.length
                      : event.key === "Home" ? 0 : event.key === "End" ? TABS.length - 1 : null;
                    if (next === null) return;
                    event.preventDefault();
                    setActiveTab(TABS[next].key);
                    document.getElementById(`${tabGroupId}-${TABS[next].key}`)?.focus();
                  }}
                >
                  <Icon />
                  {t.label}
                </button>
              );
            })}
          </div>

          <div key={studentId} className="tab-panel" role="tabpanel" id={`${tabGroupId}-panel`} aria-labelledby={`${tabGroupId}-${activeTab}`} tabIndex={0}>
            {activeTab === "scores" && <ScoresTab student={student} />}
            {activeTab === "sessions" && <SessionsTab studentId={studentId} subjects={student.subjects} pricePerSession={student.pricePerSession} />}
            {activeTab === "assignments" && <AssignmentsTab studentId={studentId} studentName={student.name} studentSubjects={student.subjects} />}
            {activeTab === "comments" && <CommentsTab studentId={studentId} />}
            {activeTab === "tuition" && <TuitionTab studentId={studentId} />}
          </div>
        </div>
      </div>
    </>
  );
}
