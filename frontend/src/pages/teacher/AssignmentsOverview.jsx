import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { assignmentApi } from "../../api/assignmentApi";
import { studentApi } from "../../api/studentApi";
import AssignmentForm, { AssignmentModal } from "./AssignmentForm";
import { useToast } from "../../context/ToastContext";
import { paginate } from "../../hooks/usePagination";
import {
  IconCheckCircle, IconChevronRight, IconClock, IconInbox, IconList, IconNote, IconPlus,
} from "../../components/icons";
import { Alert, Avatar, EmptyState, LoadingState, Pagination, SearchInput } from "../../components/ui";
import { describeDeadline, formatDateTime, matchesSearch } from "../../utils/format";
import "../../styles/AssignmentsOverview.css";

const FILTERS = [
  { value: "all", label: "Tất cả", icon: IconList },
  { value: "missing", label: "Chưa nộp", icon: IconInbox },
  { value: "pending", label: "Chờ chấm", icon: IconClock },
  { value: "graded", label: "Đã chấm", icon: IconCheckCircle },
];

function assignmentStatus(assignment) {
  if (assignment.pendingCount > 0) return "pending";
  return assignment.submissionCount > 0 ? "graded" : "missing";
}

function AssignmentRow({ assignment }) {
  const { id, title, studentId, studentName, deadline, submissionCount, pendingCount } = assignment;
  const status = assignmentStatus(assignment);
  const due = describeDeadline(deadline);

  return (
    <tr>
      <td className="assignment-name">
        <Link to={`/teacher/assignments/${id}`}>
          {title}
          <IconChevronRight />
        </Link>
      </td>
      <td className="assignment-person">
        <Link to={`/teacher/students/${studentId}`}>
          <Avatar name={studentName} size="sm" />
          {studentName}
        </Link>
      </td>
      <td className="assignment-due">
        <span className="assignment-mobile-label">Hạn nộp</span>
        <time dateTime={deadline} className="num">{formatDateTime(deadline)}</time>
        {deadline && status === "missing" && (
          <span className={`tag tag-${due.tone || "success"}`}>{due.label}</span>
        )}
      </td>
      <td className="assignment-count num">
        {submissionCount}<span className="assignment-mobile-label"> bài nộp</span>
      </td>
      <td className="assignment-status">
        {status === "pending" ? (
          <span className="tag tag-warning"><IconClock />{pendingCount} chờ chấm</span>
        ) : status === "graded" ? (
          <span className="tag tag-success"><IconCheckCircle />Đã chấm</span>
        ) : (
          <span className="tag"><IconInbox />Chưa nộp</span>
        )}
      </td>
    </tr>
  );
}

export default function AssignmentsOverview() {
  const [assignments, setAssignments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [searchParams, setSearchParams] = useSearchParams();
  // Giữ liên kết ?pending=1 từ trang Tổng quan và Điểm số.
  const status = searchParams.get("pending") === "1" ? "pending" : searchParams.get("status");
  const active = FILTERS.some((item) => item.value === status) ? status : "all";
  const query = searchParams.get("q") || "";
  const studentId = searchParams.get("student") || "";
  const descending = searchParams.get("sort") === "desc";
  const [students, setStudents] = useState(null); // tải khi mở form giao bài
  const [creating, setCreating] = useState(false);
  const [saving, setSaving] = useState(false);
  const toast = useToast();
  const navigate = useNavigate();

  const openCreate = async () => {
    setCreating(true);
    if (students) return;
    try {
      const { data } = await studentApi.getAll();
      setStudents([...data].sort((a, b) => a.name.localeCompare(b.name, "vi")));
    } catch (err) {
      setCreating(false);
      toast.error(err.response?.data?.message || "Không tải được danh sách học sinh");
    }
  };

  const handleCreate = async ({ studentId, ...values }) => {
    setSaving(true);
    try {
      const { data } = await assignmentApi.create(studentId, values);
      setCreating(false);
      toast.success("Đã giao bài tập");
      navigate(`/teacher/assignments/${data.id}`);
    } finally {
      setSaving(false);
    }
  };

  const load = async () => {
    setLoading(true);
    setError("");
    try {
      const { data } = await assignmentApi.getAllForTeacher();
      setAssignments(data);
    } catch (err) {
      setError(err.response?.data?.message || "Không tải được danh sách bài tập");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const studentOptions = useMemo(() => {
    const names = new Map(assignments.map((a) => [String(a.studentId), a.studentName]));
    return [...names].sort((a, b) => a[1].localeCompare(b[1], "vi"));
  }, [assignments]);

  const { counts, filtered } = useMemo(() => {
    const counts = { all: 0, missing: 0, pending: 0, graded: 0 };
    const filtered = assignments.filter((a) => {
      if (studentId && String(a.studentId) !== studentId) return false;
      if (!matchesSearch(query, a.title, a.studentName)) return false;
      const key = assignmentStatus(a);
      counts.all++;
      counts[key]++;
      return active === "all" || key === active;
    });
    // API sắp theo hạn tăng dần, đảo riêng mảng kết quả khi cần.
    return { counts, filtered: descending ? filtered.reverse() : filtered };
  }, [assignments, studentId, query, active, descending]);

  const pager = paginate(filtered, 15, Number(searchParams.get("page")));
  const changeFilters = (changes) => {
    const next = new URLSearchParams(searchParams);
    next.delete("page");
    for (const [key, value] of Object.entries(changes)) {
      if (value) next.set(key, value);
      else next.delete(key);
    }
    setSearchParams(next, { replace: true });
  };

  return (
    <>
      <div className="assignments-overview">
        <section className="panel" aria-labelledby="assignment-list-title">
          <header className="assignment-list-heading">
            <h1 id="assignment-list-title"><IconNote /> Bài tập</h1>
            <button type="button" className="btn btn-primary" onClick={openCreate}>
              <IconPlus /> Giao bài tập
            </button>
          </header>
          <div className="assignment-filters" role="group" aria-label="Lọc theo trạng thái bài tập">
            {FILTERS.map(({ value, label, icon: Icon }) => (
              <button
                key={value}
                type="button"
                aria-pressed={active === value}
                disabled={loading || !!error}
                onClick={() => changeFilters({
                  pending: value === "pending" ? "1" : "",
                  status: value === "all" || value === "pending" ? "" : value,
                })}
              >
                <Icon /> {label}
                <span className="num">{loading || error ? "–" : counts[value]}</span>
              </button>
            ))}
          </div>
        </section>

        <section className="panel assignment-results" aria-label="Danh sách bài tập" aria-busy={loading}>
          <div className="assignment-tools">
            <SearchInput
              value={query}
              onChange={(q) => changeFilters({ q })}
              placeholder="Tìm bài tập hoặc học sinh"
            />
            <select className="select" aria-label="Lọc theo học sinh" value={studentId}
              onChange={(e) => changeFilters({ student: e.target.value })}>
              <option value="">Tất cả học sinh</option>
              {studentId && !studentOptions.some(([id]) => id === studentId) && (
                <option value={studentId}>Học sinh đã chọn</option>
              )}
              {studentOptions.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
            </select>
            <select className="select" aria-label="Sắp xếp theo hạn nộp" value={descending ? "desc" : ""}
              onChange={(e) => changeFilters({ sort: e.target.value })}>
              <option value="">Hạn sớm trước</option>
              <option value="desc">Hạn muộn trước</option>
            </select>
          </div>

          {loading ? (
            <LoadingState />
          ) : error ? (
            <div className="assignment-error">
              <Alert>{error}</Alert>
              <button type="button" className="btn" onClick={load}>Thử lại</button>
            </div>
          ) : assignments.length === 0 ? (
            <EmptyState icon={IconNote} title="Chưa có bài tập"
              description="Giao bài cho học sinh để theo dõi bài nộp và chấm điểm."
              action={<button type="button" className="btn" onClick={openCreate}><IconPlus /> Giao bài tập</button>} />
          ) : filtered.length === 0 ? (
            <EmptyState icon={IconInbox} title={active === "pending" && counts.all > 0 ? "Không có bài chờ chấm" : "Không có bài tập phù hợp"}
              action={<button type="button" className="btn" onClick={() => setSearchParams({}, { replace: true })}>Xóa bộ lọc</button>} />
          ) : (
            <table className="assignment-table" aria-label="Bài tập đã giao">
              <thead>
                <tr>
                  <th scope="col">Bài tập</th>
                  <th scope="col">Học sinh</th>
                  <th scope="col" aria-sort={descending ? "descending" : "ascending"}>Hạn nộp</th>
                  <th scope="col" className="assignment-count">Bài nộp</th>
                  <th scope="col">Trạng thái</th>
                </tr>
              </thead>
              <tbody>
                {pager.pageItems.map((a) => <AssignmentRow key={a.id} assignment={a} />)}
              </tbody>
            </table>
          )}
          {!loading && !error && (
            <Pagination {...pager} onChange={(page) => {
              changeFilters({ page: page > 1 ? String(page) : "" });
              window.scrollTo(0, 0);
            }} />
          )}
        </section>
      </div>

      {creating && (
        <AssignmentModal busy={saving} onClose={() => setCreating(false)}>
          {!students ? (
            <LoadingState />
          ) : students.length === 0 ? (
            <div className="form">
              <Alert tone="info">Chưa có học sinh nào. Thêm học sinh trước rồi quay lại giao bài.</Alert>
              <div className="modal-actions">
                <button type="button" className="btn" onClick={() => setCreating(false)}>
                  Đóng
                </button>
                <Link to="/teacher/students?new=1" className="btn btn-primary">
                  Thêm học sinh
                </Link>
              </div>
            </div>
          ) : (
            <AssignmentForm
              students={students}
              submitLabel="Giao bài"
              loading={saving}
              onCancel={() => setCreating(false)}
              onSubmit={handleCreate}
            />
          )}
        </AssignmentModal>
      )}
    </>
  );
}
