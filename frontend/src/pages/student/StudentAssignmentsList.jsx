import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { assignmentApi } from "../../api/assignmentApi";
import {
  IconAlertCircle, IconCheckCircle, IconChevronRight, IconInbox, IconList, IconNote, IconUpload,
} from "../../components/icons";
import { Alert, EmptyState, LoadingState, Pagination, SearchInput } from "../../components/ui";
import { useCurrentTime } from "../../hooks/useCurrentTime";
import { paginate } from "../../hooks/usePagination";
import { describeDeadline, formatDateTime, matchesSearch } from "../../utils/format";
import { StudentStatus, StudentSubmissionDialog } from "./StudentSubmission";
import "../../styles/AssignmentsOverview.css";

const FILTERS = [
  { value: "todo", label: "Cần làm", icon: IconInbox },
  { value: "late", label: "Quá hạn", icon: IconAlertCircle },
  { value: "done", label: "Đã nộp", icon: IconCheckCircle },
  { value: "all", label: "Tất cả", icon: IconList },
];

function AssignmentRow({ assignment, now, search, onSubmit }) {
  const { id, title, subjectName, deadline, submitted, score } = assignment;
  const due = describeDeadline(deadline, now);
  const to = `/student/assignments/${id}`;
  const state = { listSearch: search };

  return (
    <tr>
      <td className="assignment-name">
        <Link to={to} state={state}>{title}</Link>
      </td>
      <td className="assignment-subject">{subjectName || "Chưa gắn môn"}</td>
      <td className="assignment-due">
        <span className="assignment-mobile-label">Hạn nộp</span>
        <time dateTime={deadline} className="num">{formatDateTime(deadline)}</time>
        {!submitted && deadline && <span className={`tag tag-${due.tone || "success"}`}>{due.label}</span>}
      </td>
      <td className="assignment-status"><StudentStatus submitted={submitted} score={score} /></td>
      <td className="assignment-action">
        {submitted ? (
          <Link to={to} state={state} className="btn btn-sm">Xem bài <IconChevronRight /></Link>
        ) : (
          <button type="button" className="btn btn-sm btn-primary" onClick={() => onSubmit(assignment)}>
            <IconUpload /> Nộp bài
          </button>
        )}
      </td>
    </tr>
  );
}

export default function StudentAssignmentsList() {
  const [assignments, setAssignments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [submittingFor, setSubmittingFor] = useState(null);
  const [searchParams, setSearchParams] = useSearchParams();
  const now = useCurrentTime();
  const active = FILTERS.find((f) => f.value === searchParams.get("status"))?.value || "todo";
  const query = searchParams.get("q") || "";
  const subjectId = searchParams.get("subject") || "";
  const sort = searchParams.get("sort");
  const descending = sort ? sort === "desc" : active === "done" || active === "all";

  const load = async () => {
    setLoading(true);
    setError("");
    try {
      const { data } = await assignmentApi.getAllForCurrentStudent();
      setAssignments(data);
    } catch (err) {
      setError(err.response?.data?.message || "Không tải được danh sách bài tập");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const subjectOptions = useMemo(() => {
    const names = new Map();
    for (const a of assignments) {
      if (a.subjectId != null && a.subjectName) names.set(String(a.subjectId), a.subjectName);
    }
    return [...names].sort((a, b) => a[1].localeCompare(b[1], "vi"));
  }, [assignments]);

  const { counts, filtered } = useMemo(() => {
    const counts = { all: 0, todo: 0, late: 0, done: 0 };
    const filtered = assignments.filter((a) => {
      if (subjectId && String(a.subjectId) !== subjectId) return false;
      if (!matchesSearch(query, a.title, a.subjectName)) return false;
      const status = a.submitted ? "done" : "todo";
      // Quá hạn là một phần của Cần làm, không tính những bài đã nộp muộn.
      const late = !a.submitted && a.deadline && new Date(a.deadline) < now;
      counts.all++;
      counts[status]++;
      if (late) counts.late++;
      return active === "all" || active === status || (active === "late" && late);
    });
    filtered.sort((a, b) => (descending ? -1 : 1) * (new Date(a.deadline) - new Date(b.deadline)));
    return { counts, filtered };
  }, [assignments, active, query, subjectId, descending, now]);

  const allDone = active === "todo" && !query && !subjectId;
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
      <div className="assignments-overview student-assignments">
        <section className="panel" aria-labelledby="assignment-list-title">
          <header className="assignment-list-heading">
            <h1 id="assignment-list-title"><IconNote /> Bài tập</h1>
          </header>
          <div className="assignment-filters" role="group" aria-label="Lọc theo trạng thái bài tập">
            {FILTERS.map(({ value, label, icon: Icon }) => (
              <button
                key={value}
                type="button"
                aria-pressed={active === value}
                disabled={loading || !!error}
                onClick={() => changeFilters({ status: value === "todo" ? "" : value })}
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
              placeholder="Tìm bài tập hoặc môn học"
            />
            <select className="select" aria-label="Lọc theo môn học" value={subjectId}
              onChange={(e) => changeFilters({ subject: e.target.value })}>
              <option value="">Tất cả môn học</option>
              {subjectId && !subjectOptions.some(([id]) => id === subjectId) && (
                <option value={subjectId}>Môn đã chọn</option>
              )}
              {subjectOptions.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
            </select>
            <select className="select" aria-label="Sắp xếp theo hạn nộp" value={descending ? "desc" : "asc"}
              onChange={(e) => changeFilters({ sort: e.target.value })}>
              <option value="asc">Hạn sớm trước</option>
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
            <EmptyState icon={IconNote} title="Chưa có bài tập" description="Bài tập giáo viên giao sẽ xuất hiện ở đây." />
          ) : filtered.length === 0 ? (
            <EmptyState icon={allDone ? IconCheckCircle : IconInbox}
              title={allDone ? "Bạn đã nộp hết bài tập" : "Không có bài tập phù hợp"}
              action={<button type="button" className="btn" onClick={() => setSearchParams({ status: allDone ? "done" : "all" }, { replace: true })}>
                {allDone ? "Xem bài đã nộp" : "Xem tất cả bài tập"}
              </button>} />
          ) : (
            <table className="assignment-table" aria-label="Bài tập của tôi">
              <thead>
                <tr>
                  <th scope="col">Bài tập</th>
                  <th scope="col">Môn học</th>
                  <th scope="col" aria-sort={descending ? "descending" : "ascending"}>Hạn nộp</th>
                  <th scope="col">Trạng thái</th>
                  <th scope="col"><span className="visually-hidden">Thao tác</span></th>
                </tr>
              </thead>
              <tbody>
                {pager.pageItems.map((a) => <AssignmentRow key={a.id} assignment={a} now={now}
                  search={searchParams.toString()} onSubmit={setSubmittingFor} />)}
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

      {submittingFor && (
        <StudentSubmissionDialog assignment={submittingFor} now={now} onClose={() => setSubmittingFor(null)}
          onUploaded={() => { setSubmittingFor(null); return load(); }} />
      )}
    </>
  );
}
