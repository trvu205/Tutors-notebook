// Bảng điểm dùng chung cho giáo viên, học sinh và tab điểm trong hồ sơ.
import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import ScoreTrendChart from "./ScoreTrendChart";
import {
  IconBook, IconCap, IconChart, IconChevronDown, IconEdit, IconInfo, IconList, IconNote, IconPlus, IconTrash,
} from "../icons";
import { EmptyState, Pagination, SearchInput } from "../ui";
import Modal from "../Modal";
import { usePagination } from "../../hooks/usePagination";
import { formatDate, matchesSearch } from "../../utils/format";
import {
  PERIODS, SCORE_SOURCES, average, formatAverage, formatScore, isSchool, periodStart, scoreTone,
} from "../../utils/score";
import "../../styles/AssignmentsOverview.css";
import "./ScoreBoard.css";

const NO_SUBJECT = "none";
const SOURCES = [
  { value: "", label: "Tất cả", icon: IconList },
  { value: "ASSIGNMENT", label: "Bài tập", icon: IconNote },
  { value: "SESSION_TEST", label: "Buổi học", icon: IconBook },
  { value: "SCHOOL_TEST", label: "Ở trường", icon: IconCap },
];

function ScoreSummary({ entries }) {
  const [explaining, setExplaining] = useState(false);
  const graded = entries.filter((e) => e.score != null);
  const tutor = graded.filter((e) => !isSchool(e));
  const school = graded.filter(isSchool);
  const pending = entries.length - graded.length;
  const latest = graded[0]; // API trả điểm mới nhất trước.
  return (
    <>
      <dl className="score-metrics" aria-label="Thống kê điểm">
        {[
          { label: "TB điểm gia sư", items: tutor },
          { label: "TB điểm ở trường", items: school },
        ].map(({ label, items }) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{formatAverage(average(items))}{items.length > 0 && <small>/10</small>}</dd>
            <dd>{items.length} bài có điểm</dd>
          </div>
        ))}
        <div>
          <dt>Bài có điểm</dt>
          <dd>{graded.length}<small>/{entries.length}</small></dd>
          <dd>{pending > 0 ? `${pending} bài chưa có điểm` : "Đã có đủ điểm"}</dd>
        </div>
        <div>
          <dt>Điểm gần nhất</dt>
          <dd>{formatScore(latest?.score)}{latest && <small>/10</small>}</dd>
          <dd title={latest?.title}>{latest ? `${formatDate(latest.date).slice(0, 5)} · ${latest.title}` : "Chưa có"}</dd>
        </div>
      </dl>
      <div className="score-insights">
        {graded.length > 0 && (
          <details className="scores-trend">
            <summary><IconChart /> Xu hướng điểm <IconChevronDown /></summary>
            <ScoreTrendChart entries={graded} />
          </details>
        )}
        <button type="button" className="link-btn" onClick={() => setExplaining(true)} aria-haspopup="dialog">
          <IconInfo /> Cách tính điểm
        </button>
      </div>
      {explaining && (
        <Modal title="Cách tính điểm trung bình" onClose={() => setExplaining(false)}>
          <div className="stack-sm">
            <p><strong>Điểm gia sư</strong> gồm điểm bài tập và bài kiểm tra tại buổi học.</p>
            <p><strong>Điểm ở trường</strong> chỉ gồm các bài kiểm tra ở trường.</p>
            <p>Hai nhóm được tính riêng theo bộ lọc. Điểm 0 vẫn được tính. Mỗi bài tập chỉ lấy lần nộp mới nhất đã chấm.</p>
          </div>
        </Modal>
      )}
    </>
  );
}

export default function ScoreBoard({
  entries, role = "teacher", subjectOptions = [], selectedSubject, onSubjectChange,
  actions, studentPicker, onAdd, onEdit, onDelete,
}) {
  const isTeacher = role === "teacher";
  const [period, setPeriod] = useState("all");
  const [localSubject, setLocalSubject] = useState("");
  const [source, setSource] = useState("");
  const [query, setQuery] = useState("");

  // Giữ cả môn từng có điểm và môn hiện đang học dù chưa nhập điểm.
  const subjects = useMemo(() => {
    const map = new Map(subjectOptions.map((s) => [String(s.id), s.name]));
    for (const entry of entries) {
      const id = String(entry.subjectId ?? NO_SUBJECT);
      if (!map.has(id)) map.set(id, entry.subjectName || "Chưa gắn môn");
    }
    return [...map].sort((a, b) => a[1].localeCompare(b[1], "vi"));
  }, [entries, subjectOptions]);
  const subjectId = selectedSubject ?? (subjects.some(([id]) => id === localSubject) ? localSubject : "");

  const { filtered, counts } = useMemo(() => {
    const from = periodStart(period);
    const counts = new Map();
    const filtered = entries.filter((e) => {
      if (from && e.date < from) return false;
      if (subjectId && String(e.subjectId ?? NO_SUBJECT) !== subjectId) return false;
      if (!matchesSearch(query, e.title, e.subjectName, e.comment)) return false;
      counts.set("", (counts.get("") || 0) + 1);
      counts.set(e.source, (counts.get(e.source) || 0) + 1);
      return !source || e.source === source;
    });
    return { filtered, counts };
  }, [entries, period, subjectId, source, query]);

  const pager = usePagination(filtered, 12);
  const change = (setter, value) => {
    setter(value);
    pager.setPage(1);
  };
  const reset = () => {
    setPeriod("all");
    setSource("");
    setQuery("");
    change(onSubjectChange ?? setLocalSubject, "");
  };

  return (
    <div className="assignments-overview score-board">
      <section className="panel" aria-label="Nguồn điểm">
        {(actions || !isTeacher) && (
          <header className="assignment-list-heading">
            <h1><IconChart /> Điểm số</h1>
            {actions && <div className="scores-actions">{actions}</div>}
          </header>
        )}
        <div className="assignment-filters" role="group" aria-label="Lọc theo nguồn điểm">
          {SOURCES.map(({ value, label, icon: Icon }) => (
            <button key={value} type="button" aria-pressed={source === value} onClick={() => change(setSource, value)}>
              <Icon /> {label}<span className="num">{counts.get(value) || 0}</span>
            </button>
          ))}
        </div>
      </section>

      <section className="panel assignment-results" aria-label="Bảng điểm">
        <div className="score-tools">
          {studentPicker}
          <SearchInput value={query} placeholder="Tìm bài, môn, nhận xét" onChange={(q) => change(setQuery, q)} />
          <select className="select" aria-label="Lọc theo môn" value={subjectId}
            onChange={(e) => change(onSubjectChange ?? setLocalSubject, e.target.value)}>
            <option value="">Tất cả môn học</option>
            {subjects.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
          </select>
          <select className="select" aria-label="Khoảng thời gian" value={period}
            onChange={(e) => change(setPeriod, e.target.value)}>
            {PERIODS.map((p) => <option key={p.value} value={p.value}>{p.value === "all" ? "Mọi thời gian" : p.label}</option>)}
          </select>
        </div>
        {!entries.length ? (
          <EmptyState icon={IconChart} title="Chưa có điểm nào"
            description={isTeacher
              ? "Nhập điểm kiểm tra tại buổi học hoặc ở trường. Điểm bài tập sẽ tự cập nhật sau khi chấm."
              : "Điểm bài tập và các bài kiểm tra giáo viên nhập sẽ hiện ở đây."}
            action={isTeacher && onAdd && (
              <button type="button" className="btn" onClick={onAdd}><IconPlus /> Nhập điểm đầu tiên</button>
            )} />
        ) : !filtered.length ? (
          <EmptyState icon={IconChart} title="Không có bài phù hợp"
            action={<button type="button" className="btn" onClick={reset}>Xóa bộ lọc</button>} />
        ) : (
          <>
            <ScoreSummary entries={filtered} />
            <table className="score-table" aria-label="Kết quả từng bài">
              <thead>
                <tr>
                  <th scope="col">Tên bài và môn học</th>
                  <th scope="col">Ngày</th>
                  <th scope="col">Nguồn</th>
                  <th scope="col">Điểm</th>
                  <th scope="col">Nhận xét</th>
                  {isTeacher && <th scope="col" className="col-actions">Thao tác</th>}
                </tr>
              </thead>
              <tbody>
                {pager.pageItems.map((e) => (
                  <ScoreRow key={e.key} entry={e} isTeacher={isTeacher} onEdit={onEdit} onDelete={onDelete} />
                ))}
              </tbody>
            </table>
            <Pagination {...pager} onChange={pager.setPage} />
          </>
        )}
      </section>
    </div>
  );
}

function ScoreRow({ entry: e, isTeacher, onEdit, onDelete }) {
  const src = SCORE_SOURCES[e.source] ?? SCORE_SOURCES.ASSIGNMENT;
  const assignmentLink = e.assignmentId && `/${isTeacher ? "teacher" : "student"}/assignments/${e.assignmentId}`;
  return (
    <tr>
      <td className="score-title">
        {assignmentLink ? <Link to={assignmentLink}>{e.title}</Link> : <span className="text-strong">{e.title}</span>}
        <span className="score-subject">{e.subjectName || "Chưa gắn môn"}</span>
      </td>
      <td className="score-date num">{formatDate(e.date)}</td>
      <td className="score-source">
        <span className={`tag ${src.tag}`}>{src.short}</span>
      </td>
      <td className="score-result">
        {e.score != null ? (
          <span className={`score score-${scoreTone(e.score)}`} aria-label={`Điểm ${formatScore(e.score)} trên 10`}>
            <strong className="num">{formatScore(e.score)}</strong>/10
          </span>
        ) : null}
        {e.status === "PENDING" && <span className="status status-warning score-status">Chờ chấm</span>}
        {e.status === "REGRADE_PENDING" && <span className="status status-warning score-status">Chờ chấm lại</span>}
      </td>
      <td className="score-feedback">
        {e.comment ? (
          <span className="score-comment" title={e.comment}>
            {e.comment}
          </span>
        ) : (
          <span className="text-faint">—</span>
        )}
      </td>
      {isTeacher && (
        <td className="col-actions">
          <div className="row-actions">
            {e.recordId ? (
              <>
                <button
                  type="button"
                  className="btn btn-ghost btn-icon btn-sm"
                  onClick={() => onEdit?.(e)}
                  aria-label={`Sửa điểm ${e.title}`}
                  title="Sửa điểm"
                >
                  <IconEdit />
                </button>
                <button
                  type="button"
                  className="btn btn-ghost btn-icon btn-sm btn-danger-text"
                  onClick={() => onDelete?.(e)}
                  aria-label={`Xóa điểm ${e.title}`}
                  title="Xóa điểm"
                >
                  <IconTrash />
                </button>
              </>
            ) : (
              <Link to={assignmentLink} className="btn btn-sm" title="Điểm bài tập sửa ở màn hình chấm bài">
                {e.status === "GRADED" ? "Xem bài" : "Chấm bài"}
              </Link>
            )}
          </div>
        </td>
      )}
    </tr>
  );
}
