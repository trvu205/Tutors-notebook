import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { IconCalendar } from "./icons";
import { Avatar, EmptyState, Pagination, SearchInput } from "./ui";
import { usePagination } from "../hooks/usePagination";
import { formatDate, formatTimeRange, timeToMinutes } from "../utils/format";
import { subjectColorStyle } from "../utils/subjectColor";

// Trùng ngày thì xếp theo giờ. Buổi chưa có giờ luôn ở cuối ngày đó.
function compareSessions(a, b, order) {
  if (a.sessionDate !== b.sessionDate) return order * a.sessionDate.localeCompare(b.sessionDate);
  const start = timeToMinutes(a.startTime);
  const other = timeToMinutes(b.startTime);
  if (start == null || other == null) return Number(start == null) - Number(other == null);
  return order * (start - other);
}

export default function SessionList({ sessions, filters, query, onQueryChange, today, showStudents, renderRowActions }) {
  const [sort, setSort] = useState("desc");
  const sorted = useMemo(() => [...sessions].sort((a, b) =>
    compareSessions(a, b, sort === "asc" ? 1 : -1)), [sessions, sort]);
  const pager = usePagination(sorted, 15);

  return (
    <>
      <div className="session-tools list-tools">
        <SearchInput value={query} placeholder={showStudents ? "Tìm học sinh, môn, ghi chú" : "Tìm môn hoặc nội dung"}
          onChange={(value) => { onQueryChange(value); pager.setPage(1); }} />
        {filters}
        <select className="select" aria-label="Sắp xếp ngày học" value={sort}
          onChange={(e) => { setSort(e.target.value); pager.setPage(1); }}>
          <option value="desc">Mới nhất trước</option>
          <option value="asc">Cũ nhất trước</option>
        </select>
      </div>
      {!sessions.length ? (
        <EmptyState icon={IconCalendar} title={query ? "Không tìm thấy buổi học" : "Chưa có buổi học nào"}
          description={!query && (showStudents ? "Chọn Ghi buổi học để thêm buổi mới." : "Lịch sẽ hiện khi giáo viên ghi buổi học.")}
          action={query && <button type="button" className="btn" onClick={() => onQueryChange("")}>Xóa tìm kiếm</button>} />
      ) : (
        <table className="session-table" aria-label="Danh sách buổi học">
          <thead>
            <tr>
              <th scope="col" aria-sort={sort === "asc" ? "ascending" : "descending"}>Ngày học</th>
              <th scope="col">Giờ học</th>
              {showStudents && <th scope="col">Học sinh</th>}
              <th scope="col">Môn học</th>
              <th scope="col">Nội dung</th>
              {renderRowActions && <th scope="col">Thao tác</th>}
            </tr>
          </thead>
          <tbody>
            {pager.pageItems.map((s) => (
              <tr key={s.id}>
                <td className="session-day">
                  <time dateTime={s.sessionDate} className="num">{formatDate(s.sessionDate)}</time>
                  {s.sessionDate === today ? <span className="tag tag-brand">Hôm nay</span>
                    : s.sessionDate > today && <span className="tag">Sắp tới</span>}
                </td>
                <td className="session-hours num">
                  <strong>{formatTimeRange(s.startTime, s.duration) || "Chưa có giờ"}</strong>
                  <span className="text-muted">{s.duration} phút</span>
                </td>
                {showStudents && (
                  <td className="session-person">
                    <Link to={`/teacher/students/${s.studentId}`}><Avatar name={s.studentName} size="sm" />{s.studentName}</Link>
                  </td>
                )}
                <td className="session-subject">
                  {s.subjectName ? <span className="subject-color-chip" style={subjectColorStyle(s.subjectColor)}>{s.subjectName}</span>
                    : <span className="text-muted">Chưa gắn môn</span>}
                </td>
                <td className="session-note">{s.note || <span className="text-faint">—</span>}</td>
                {renderRowActions && <td className="session-buttons"><div className="row-actions">{renderRowActions(s)}</div></td>}
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <Pagination {...pager} onChange={pager.setPage} />
    </>
  );
}
