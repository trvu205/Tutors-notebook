// Trang Điểm số giáo viên. URL lưu học sinh và môn để có thể mở lại đúng bảng điểm.
import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { scoreApi } from "../../api/scoreApi";
import { studentApi } from "../../api/studentApi";
import { subjectApi } from "../../api/subjectApi";
import Modal from "../../components/Modal";
import ConfirmDialog from "../../components/ConfirmDialog";
import ScoreBoard from "../../components/scores/ScoreBoard";
import ScoreFormModal from "../../components/scores/ScoreFormModal";
import { useToast } from "../../context/ToastContext";
import { IconChevronDown, IconChevronRight, IconPlus, IconUser, IconUsers } from "../../components/icons";
import { Alert, Avatar, EmptyState, LoadingState, SearchInput } from "../../components/ui";
import { matchesSearch } from "../../utils/format";
import { formatScore, scoreTone } from "../../utils/score";

const NO_SUBJECT = "none";

function StudentRoster({ students, latest, selected, onSelect }) {
  const [query, setQuery] = useState("");
  const results = students.filter((s) => matchesSearch(query, s.name, ...s.subjects.map((sub) => sub.name)));

  return (
    <div className="scores-roster">
      <div className="scores-roster-head">
        <SearchInput value={query} onChange={setQuery} placeholder="Tìm theo tên học sinh hoặc môn" />
        <div className="scores-roster-label text-muted text-sm">
          <span aria-live="polite">{results.length} học sinh</span>
          <span>Điểm gần nhất</span>
        </div>
      </div>
      {results.length === 0 ? (
        <div className="scores-missing">
          <p>Không tìm thấy học sinh.</p>
          <button type="button" className="link-btn" onClick={() => setQuery("")}>Xóa tìm kiếm</button>
        </div>
      ) : (
        <ul>
          {results.map((s) => {
            const last = latest.get(s.id);
            const names = s.subjects.map((sub) => sub.name).join(", ") || "Chưa gắn môn";
            return (
              <li key={s.id}>
                <button type="button" className="scores-nav-item" aria-current={s.id === selected ? "true" : undefined}
                  onClick={() => onSelect(s.id)}>
                  <Avatar name={s.name} />
                  <span className="scores-nav-student">
                    <strong title={s.name}>{s.name}</strong>
                    <span title={names}>{names}</span>
                  </span>
                  {last && (
                    <span className={`score score-${scoreTone(last.score)}`} title={`Điểm gần nhất · ${last.title}`}>
                      <span className="visually-hidden">Điểm gần nhất </span>
                      <strong className="num">{formatScore(last.score)}</strong>
                    </span>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

export default function ScoresPage() {
  const [params, setParams] = useSearchParams();
  const [students, setStudents] = useState(null);
  const [subjects, setSubjects] = useState([]);
  const [entries, setEntries] = useState([]);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [error, setError] = useState("");
  const [form, setForm] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const toast = useToast();

  const loadScores = () => scoreApi.getAll()
    .then(({ data }) => setEntries(data))
    .catch(() => toast.error("Không tải lại được bảng điểm. Vui lòng tải lại trang."));

  useEffect(() => {
    let active = true;
    let request = 0;
    const refreshCatalog = async () => {
      const current = ++request;
      try {
        const [st, sub] = await Promise.all([studentApi.getAll(), subjectApi.getAll()]);
        if (active && current === request) { setStudents(st.data); setSubjects(sub.data); }
      } catch { if (active) toast.error("Không tải lại được danh mục môn học."); }
    };
    window.addEventListener("tutor:subjects-changed", refreshCatalog);
    return () => { active = false; window.removeEventListener("tutor:subjects-changed", refreshCatalog); };
  }, [toast]);

  useEffect(() => {
    Promise.all([studentApi.getAll(), subjectApi.getAll(), scoreApi.getAll()])
      .then(([st, sub, sc]) => {
        setStudents(st.data);
        setSubjects(sub.data);
        setEntries(sc.data);
      })
      .catch((err) => setError(err.response?.data?.message || "Không tải được bảng điểm"));
  }, []);

  const roster = useMemo(() => [...(students ?? [])].sort((a, b) => a.name.localeCompare(b.name, "vi")), [students]);
  const requestedId = Number(params.get("studentId"));
  const student = roster.find((s) => s.id === requestedId) ?? roster[0];
  const studentId = student?.id;
  const latest = useMemo(() => {
    const byStudent = new Map();
    for (const entry of entries) {
      if (entry.score != null && !byStudent.has(entry.studentId)) byStudent.set(entry.studentId, entry);
    }
    return byStudent;
  }, [entries]);
  const studentEntries = useMemo(() => entries.filter((e) => e.studentId === studentId), [entries, studentId]);

  // Bao gồm cả điểm cũ nếu học sinh đã ngừng học một môn.
  const requested = params.get("subjectId");
  const hasSubject = student?.subjects.some((s) => String(s.id) === requested)
    || studentEntries.some((e) => String(e.subjectId ?? NO_SUBJECT) === requested);
  const subjectId = hasSubject ? requested : "";
  const select = (sid, subId = "") => {
    setParams({ studentId: String(sid), ...(subId && { subjectId: subId }) }, { replace: true });
    setPickerOpen(false);
  };
  const add = () => setForm({});
  const pending = entries.filter((e) => e.assignmentId && e.status !== "GRADED").length;

  const handleDelete = async () => {
    setDeleting(true);
    try {
      await scoreApi.remove(deleteTarget.recordId);
      toast.success("Đã xóa điểm");
      setDeleteTarget(null);
      await loadScores();
    } catch (err) {
      toast.error(err.response?.data?.message || "Không xóa được điểm");
    } finally {
      setDeleting(false);
    }
  };

  if (!students && !error) return <LoadingState />;

  if (error) return <Alert>{error}</Alert>;
  if (!student) return (
    <section className="panel">
      <EmptyState icon={IconUsers} title="Chưa có học sinh nào"
        description="Thêm học sinh trước rồi quay lại nhập điểm."
        action={<Link to="/teacher/students?new=1" className="btn btn-primary">Thêm học sinh</Link>} />
    </section>
  );

  return (
    <>
      <ScoreBoard
        key={studentId}
        entries={studentEntries}
        subjectOptions={student.subjects}
        selectedSubject={subjectId}
        onSubjectChange={(value) => select(studentId, value)}
        onAdd={add}
        onEdit={(initial) => setForm({ initial })}
        onDelete={setDeleteTarget}
        actions={
          <>
            {pending > 0 && (
              <Link to="/teacher/assignments?pending=1" className="btn" title="Bài chờ chấm của tất cả học sinh">
                {pending} bài chờ chấm <IconChevronRight />
              </Link>
            )}
            <button type="button" className="btn btn-primary" onClick={add}><IconPlus /> Nhập điểm</button>
          </>
        }
        studentPicker={
          <div className="scores-student">
            <button type="button" className="btn scores-picker" aria-haspopup="dialog"
              aria-label={`Đổi học sinh, đang chọn ${student.name}`} onClick={() => setPickerOpen(true)}>
              <Avatar name={student.name} size="sm" />
              <span>{student.name}</span>
              <IconChevronDown />
            </button>
            <Link to={`/teacher/students/${student.id}`} className="btn btn-icon" title="Hồ sơ học sinh"
              aria-label={`Hồ sơ học sinh ${student.name}`}><IconUser /></Link>
          </div>
        }
      />
      {pickerOpen && (
        <Modal title="Chọn học sinh" onClose={() => setPickerOpen(false)}>
          <StudentRoster students={roster} latest={latest} selected={studentId} onSelect={select} />
        </Modal>
      )}

      {form && (
        <ScoreFormModal
          students={students}
          subjects={subjects}
          initial={form.initial}
          defaults={{ studentId, subjectId }}
          onClose={() => setForm(null)}
          onSaved={(saved) => {
            setForm(null);
            select(saved.studentId, subjectId ? String(saved.subjectId ?? NO_SUBJECT) : "");
            loadScores();
          }}
        />
      )}

      {deleteTarget && (
        <ConfirmDialog
          title="Xóa điểm"
          message={`Xóa điểm "${deleteTarget.title}" (${formatScore(deleteTarget.score)}/10)? Không thể hoàn tác.`}
          confirmLabel="Xóa điểm"
          danger
          loading={deleting}
          onConfirm={handleDelete}
          onCancel={() => setDeleteTarget(null)}
        />
      )}
    </>
  );
}
