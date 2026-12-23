/**
 * ============================================================
 * FILE: frontend/src/components/ScheduleCalendar.jsx (Lịch dạy/học dùng chung)
 * ============================================================
 * 🎯 CHỨC NĂNG:
 *    - Hiển thị buổi học theo Tuần hoặc Tháng, chuyển kỳ trước / hôm nay / kỳ sau.
 *    - Dải thống kê của kỳ đang xem: tổng buổi, tổng giờ, số học sinh, học phí (nếu có getPrice).
 *    - Tuần: lưới theo giờ, buổi học đặt đúng giờ bắt đầu và cao theo thời lượng;
 *      các buổi trùng giờ chia cột; buổi chưa có giờ nằm ở
 *      hàng "Chưa có giờ" phía trên. Bấm vào khung giờ trống gọi onCreate({ sessionDate, startTime }).
 *    - Tháng: chỉ hiển thị ngày và buổi thuộc tháng đang xem, mỗi ngày tối đa 3 buổi; bấm ngày để mở tuần tương ứng.
 *    - Lịch tuần chuyển sang danh sách ngày dưới 760px cho giáo viên, hoặc ≤ 1120px cho học sinh.
 *    - Không biết gì về nghiệp vụ: nội dung mỗi buổi do trang cha render qua renderSession.
 *
 * 🔗 MỐI QUAN HỆ & LUỒNG DỮ LIỆU:
 *    - Nhận vào từ: props sessions ([{ id, sessionDate: "yyyy-MM-dd", startTime: "HH:mm" | null, duration, studentId? }]),
 *      renderSession(s), sessionLabel(s), getPrice(s), onCreate(slot); hooks useCurrentTime, useMediaQuery.
 *    - Cung cấp cho: pages/teacher/TeacherSessionsOverview.jsx, pages/student/StudentSessionsHistory.jsx.
 * ============================================================
 */
import { useMemo, useState } from "react";
import { subjectColorStyle } from "../utils/subjectColor";
import { useCurrentTime } from "../hooks/useCurrentTime";
import { useMediaQuery } from "../hooks/useMediaQuery";
import SessionList from "./SessionList";
import { PageHeader, SegmentedControl } from "./ui";
import { IconCalendar, IconChevronLeft, IconChevronRight, IconGrid, IconList, IconPlus } from "./icons";
import { formatHours, formatMoney, formatTimeRange, matchesSearch, minutesToTime, timeToMinutes } from "../utils/format";

import "../styles/AssignmentsOverview.css";
import "./ScheduleCalendar.css";

const DAY_SHORT = ["T2", "T3", "T4", "T5", "T6", "T7", "CN"];
const DAY_LABELS = ["Thứ 2", "Thứ 3", "Thứ 4", "Thứ 5", "Thứ 6", "Thứ 7", "Chủ nhật"];
const SLOT_MINUTES = 30;
const DEFAULT_HOURS = [7, 21]; // khung giờ mặc định, tự nới ra nếu có buổi học sớm/muộn hơn
const MONTH_VISIBLE = 3;

function getMonday(d) {
  const date = new Date(d);
  const day = date.getDay();
  date.setDate(date.getDate() - day + (day === 0 ? -6 : 1));
  date.setHours(0, 0, 0, 0);
  return date;
}

function addDays(d, n) {
  const date = new Date(d);
  date.setDate(date.getDate() + n);
  return date;
}

function toIsoDate(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function shortDate(d) {
  return `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}`;
}

function byStartTime(a, b) {
  return (timeToMinutes(a.startTime) ?? -1) - (timeToMinutes(b.startTime) ?? -1);
}

function summarize(list, getPrice) {
  return {
    count: list.length,
    minutes: list.reduce((sum, s) => sum + (s.duration || 0), 0),
    money: getPrice ? list.reduce((sum, s) => sum + (getPrice(s) || 0), 0) : 0,
    students: new Set(list.map((s) => s.studentId).filter(Boolean)).size,
    subjects: new Set(list.map((s) => s.subjectId).filter(Boolean)).size,
    days: new Set(list.map((s) => s.sessionDate)).size,
  };
}

// Chia cột cho các buổi trùng giờ trong cùng 1 ngày: mỗi cụm buổi chồng lấn dùng chung số cột
function layoutDay(items) {
  const sorted = items
    .map((s) => {
      const start = timeToMinutes(s.startTime);
      return { session: s, start, end: start + Math.max(s.duration || 0, 15) };
    })
    .sort((a, b) => a.start - b.start || b.end - a.end);

  let cluster = [];
  let laneEnds = [];
  let clusterEnd = -1;
  const flush = () => {
    cluster.forEach((item) => (item.lanes = laneEnds.length));
    cluster = [];
    laneEnds = [];
  };

  sorted.forEach((item) => {
    if (item.start >= clusterEnd) flush();
    let lane = laneEnds.findIndex((end) => end <= item.start);
    if (lane === -1) lane = laneEnds.push(0) - 1;
    laneEnds[lane] = item.end;
    item.lane = lane;
    cluster.push(item);
    clusterEnd = Math.max(clusterEnd, item.end);
  });
  flush();
  return sorted;
}

function Stats({ summary, showStudents, showMoney }) {
  return (
    <dl className="cal-stats">
      <div>
        <dt>Tổng buổi</dt>
        <dd className="num">{summary.count}</dd>
      </div>
      <div>
        <dt>Tổng giờ</dt>
        <dd className="num">{formatHours(summary.minutes)}</dd>
      </div>
      {showStudents && (
        <div>
          <dt>Học sinh</dt>
          <dd className="num">{summary.students}</dd>
        </div>
      )}
      {!showStudents && (
        <>
          <div><dt>Môn học</dt><dd className="num">{summary.subjects}</dd></div>
          <div><dt>Ngày học</dt><dd className="num">{summary.days}</dd></div>
        </>
      )}
      {showMoney && (
        <div>
          <dt>Học phí dự kiến</dt>
          <dd className="num">{formatMoney(summary.money)}</dd>
        </div>
      )}
    </dl>
  );
}

// Bố cục thẻ trên lưới giờ theo chiều cao thật, để tên học sinh luôn hiện đủ và ghi chú
// chỉ chiếm số dòng còn vừa (không bị cắt ngang chữ):
//  - < 45 phút: giờ bắt đầu + tên 1 dòng, không ghi chú
//  - khi chưa đủ chỗ cho hai dòng: giờ bắt đầu và tên nằm cùng dòng
//  - khi đủ chỗ: khoảng giờ, tên, môn và ghi chú xếp dọc
// Khớp với .cal-event trong pages.css: đệm 7px, mỗi dòng tiêu đề 20px,
// khoảng cách 1px giữa các phần và mỗi dòng ghi chú cao 22px.
function eventLayout(minutes, height, narrow, hasSubject) {
  if (minutes < 45 || (narrow && height < 48)) return { className: "is-short", noteLines: 0 };
  const compact = height < 48 && !narrow;
  const header = compact ? 20 : 41;
  const available = height - 7 - header;
  const showSubject = hasSubject && available >= 21;
  const noteLines = narrow ? 0 : Math.max(0, Math.floor((available - (showSubject ? 21 : 0) - 1) / 22));
  return { className: compact ? "is-compact" : "", showSubject, noteLines };
}

// compactTime: chỉ hiện giờ bắt đầu — dùng khi thẻ hẹp (nhiều buổi trùng giờ chia cột) hoặc giờ chung dòng với tên
function SessionBlock({ session, renderSession, sessionLabel, style, className = "", compactTime = false }) {
  const time = formatTimeRange(session.startTime, session.duration);
  const shownTime = compactTime && time ? time.split("–")[0] : time;
  return (
    <div
      className={`cal-event ${className}`}
      style={{ ...subjectColorStyle(session.subjectColor), ...style }}
      // Rê chuột xem đủ nội dung — trên lưới giờ ghi chú dài bị rút gọn theo chiều cao thẻ
      title={`${time || `${session.duration} phút`} · ${sessionLabel(session)}${session.note ? `
${session.note}` : ""}`}
      onClick={(e) => e.stopPropagation()}
    >
      <span className="cal-event-time num">{shownTime || `${session.duration} phút`}</span>
      {renderSession(session)}
    </div>
  );
}

function WeekGrid({ days, byDate, todayIso, renderSession, sessionLabel, getPrice, onCreate, fullDay }) {
  const weekSessions = days.flatMap((d) => byDate[d.iso] || []);
  const timed = weekSessions.filter((s) => timeToMinutes(s.startTime) != null);
  const hasUntimed = timed.length < weekSessions.length;

  const [expanded, setExpanded] = useState(false);
  const shortScreen = useMediaQuery("(max-height: 780px)");
  const hourHeight = !fullDay && shortScreen ? 48 : 56;
  const first = Math.min(...timed.map((s) => Math.floor(timeToMinutes(s.startTime) / 60)));
  const last = Math.max(
    ...timed.map((s) => Math.ceil((timeToMinutes(s.startTime) + (s.duration || 0)) / 60))
  );
  // Giáo viên cần các ô trống để ghi buổi. Học sinh có thể thu gọn hai đầu lịch.
  const fullStart = Math.min(DEFAULT_HOURS[0], first);
  const fullEnd = Math.max(DEFAULT_HOURS[1], last);
  const compactStart = timed.length ? Math.max(fullStart, Math.min(first, fullEnd - 6)) : fullStart;
  const compactEnd = timed.length ? Math.min(fullEnd, Math.max(last, compactStart + 6)) : fullEnd;
  const startHour = fullDay || expanded ? fullStart : compactStart;
  const endHour = fullDay || expanded ? fullEnd : compactEnd;
  const hours = Array.from({ length: endHour - startHour }, (_, i) => startHour + i);
  const slots = Array.from({ length: hours.length * (60 / SLOT_MINUTES) }, (_, i) => startHour * 60 + i * SLOT_MINUTES);

  // Ngày trống để "—" thay vì "0 đ": 7 cột cùng hiện "0 đ" chỉ gây nhiễu
  const dayTotal = (list) => {
    if (!list.length) return "—";
    if (getPrice) return formatMoney(list.reduce((sum, s) => sum + (getPrice(s) || 0), 0));
    return `${list.length} buổi`;
  };

  return (
    <>
      {!fullDay && (compactStart !== fullStart || compactEnd !== fullEnd) && (
        <div className="session-hours-toggle">
          <span className="num">Khung giờ {startHour}:00 – {endHour}:00</span>
          <button type="button" className="link-btn" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
            {expanded ? "Thu gọn giờ trống" : "Xem đủ khung giờ"}
          </button>
        </div>
      )}
      <div className="tg-scroll">
        <div className="tg">
          <div className="tg-row tg-head">
            <div className="tg-corner" />
            {days.map((day, i) => {
              const list = byDate[day.iso] || [];
              const isToday = day.iso === todayIso;
              return (
                <div
                  key={day.iso}
                  className={`tg-dayhead ${isToday ? "is-today" : ""}`}
                  aria-current={isToday ? "date" : undefined}
                  title={isToday ? "Hôm nay" : undefined}
                >
                  <span className="tg-dayname">
                    {DAY_SHORT[i]} <span className="tg-daydate num">{shortDate(day.date)}</span>
                  </span>
                  <span className={`tg-daytotal num ${list.length ? "" : "is-zero"}`}>{dayTotal(list)}</span>
                </div>
              );
            })}
          </div>

          {hasUntimed && (
            <div className="tg-row tg-untimed">
              <div className="tg-gutter-label">Chưa có giờ</div>
              {days.map((day) => (
                <div key={day.iso} className="tg-untimed-cell">
                  {(byDate[day.iso] || [])
                    .filter((s) => timeToMinutes(s.startTime) == null)
                    .map((s) => (
                      <SessionBlock key={s.id} session={s} renderSession={renderSession} sessionLabel={sessionLabel} className="cal-event-flat" />
                    ))}
                </div>
              ))}
            </div>
          )}

          <div className="tg-row tg-body" style={{ height: hours.length * hourHeight, "--slot-height": `${hourHeight * SLOT_MINUTES / 60}px` }}>
            <div className="tg-gutter">
              {hours.map((h) => (
                <span key={h} className="tg-hour num" style={{ top: (h - startHour) * hourHeight }}>
                  {h}:00
                </span>
              ))}
            </div>
            {days.map((day) => {
              const items = layoutDay((byDate[day.iso] || []).filter((s) => timeToMinutes(s.startTime) != null));
              return (
                <div key={day.iso} className="tg-col">
                  {slots.map((minutes) =>
                    onCreate ? (
                      <button
                        key={minutes}
                        type="button"
                        tabIndex={-1}
                        aria-hidden="true" // lối tắt cho chuột; bàn phím/trình đọc màn hình dùng nút "Ghi buổi học"
                        className="tg-slot is-clickable"
                        onClick={() => onCreate({ sessionDate: day.iso, startTime: minutesToTime(minutes) })}
                        title={`Ghi buổi học ${DAY_LABELS[day.index]} ${shortDate(day.date)} lúc ${minutesToTime(minutes)}`}
                      >
                        <IconPlus />
                        <span className="num">{minutesToTime(minutes)}</span>
                      </button>
                    ) : (
                      <div key={minutes} className="tg-slot" />
                    )
                  )}
                  {items.map((item) => {
                    const minutes = item.end - item.start;
                    const height = Math.max((minutes / 60) * hourHeight - 2, 22);
                    const narrow = item.lanes > 1;
                    const layout = eventLayout(minutes, height, narrow, item.session.subjectName);
                    return (
                      <SessionBlock
                        key={item.session.id}
                        session={item.session}
                        renderSession={renderSession}
                        sessionLabel={sessionLabel}
                        compactTime={narrow || layout.className !== ""}
                        className={`${layout.className} ${narrow ? "is-narrow" : ""} ${layout.showSubject ? "" : "no-subject"} ${layout.noteLines ? "" : "no-note"}`}
                        style={{
                          top: ((item.start - startHour * 60) / 60) * hourHeight + 1,
                          height,
                          left: `calc(${(100 / item.lanes) * item.lane}% + 2px)`,
                          width: `calc(${100 / item.lanes}% - 4px)`,
                          "--note-lines": layout.noteLines || 1,
                        }}
                      />
                    );
                  })}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </>
  );
}

// Điện thoại: danh sách 7 ngày xếp dọc, ngày trống thu gọn
function WeekAgenda({ days, byDate, todayIso, renderSession, sessionLabel, onCreate }) {
  return (
    <div className="agenda">
      {days.map((day) => {
        const list = [...(byDate[day.iso] || [])].sort(byStartTime);
        return (
          <div key={day.iso} className={`agenda-day ${day.iso === todayIso ? "is-today" : ""}`}>
            <div className="agenda-day-header">
              <span className="agenda-day-name">{DAY_LABELS[day.index]}</span>
              <span className="agenda-day-date num">{shortDate(day.date)}</span>
            </div>
            <div className="agenda-day-body">
              {list.map((s) => (
                <SessionBlock key={s.id} session={s} renderSession={renderSession} sessionLabel={sessionLabel} className="cal-event-flat" />
              ))}
              {list.length === 0 &&
                (onCreate ? (
                  <button
                    type="button"
                    className="agenda-add"
                    onClick={() => onCreate({ sessionDate: day.iso, startTime: "" })}
                  >
                    <IconPlus />
                    Ghi buổi học
                  </button>
                ) : (
                  <span className="agenda-empty">Trống</span>
                ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}

function MonthGrid({ anchor, byDate, todayIso, sessionLabel, onPickDay }) {
  const first = new Date(anchor.getFullYear(), anchor.getMonth(), 1);
  const last = new Date(anchor.getFullYear(), anchor.getMonth() + 1, 0);
  const gridStart = getMonday(first);
  const weekCount = Math.ceil(((first.getDay() + 6) % 7 + last.getDate()) / 7);
  const cells = Array.from({ length: weekCount * 7 }, (_, i) => {
    const date = addDays(gridStart, i);
    return { date, iso: toIsoDate(date), inMonth: date.getMonth() === anchor.getMonth() };
  });

  return (
    <div className="month">
      <div className="month-head">
        {DAY_SHORT.map((d) => (
          <div key={d}>{d}</div>
        ))}
      </div>
      <div className="month-grid">
        {cells.map((cell) => {
          if (!cell.inMonth) {
            return <div key={cell.iso} className="month-cell" aria-hidden="true" />;
          }

          const list = [...(byDate[cell.iso] || [])].sort(byStartTime);
          return (
            <button
              key={cell.iso}
              type="button"
              className={`month-cell${cell.iso === todayIso ? " is-today" : ""}`}
              onClick={() => onPickDay(cell.date)}
              aria-label={`${shortDate(cell.date)}: ${list.length} buổi học. Mở lịch tuần`}
            >
              <span className="month-date num">{cell.date.getDate()}</span>
              <span className="month-events">
                {list.slice(0, MONTH_VISIBLE).map((s) => (
                  <span key={s.id} className="month-event" style={subjectColorStyle(s.subjectColor)}
                    title={`${formatTimeRange(s.startTime, s.duration) || "Chưa có giờ"} · ${sessionLabel(s)}${s.studentName && s.subjectName ? ` · ${s.subjectName}` : ""}`}>
                    {s.startTime && <span className="num">{minutesToTime(timeToMinutes(s.startTime))}</span>}
                    <span className="month-event-name">{sessionLabel(s)}</span>
                  </span>
                ))}
                {list.length > MONTH_VISIBLE && <span className="month-more">+{list.length - MONTH_VISIBLE} buổi</span>}
              </span>
              {list.length > 0 && <span className="month-count num">{list.length}</span>}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export default function ScheduleCalendar({
  sessions: allSessions,
  renderSession,
  sessionLabel = () => "Buổi học",
  getPrice,
  onCreate,
  showStudents = false,
  students = [],
  studentId,
  onStudentChange,
  actions,
  renderRowActions,
}) {
  const [period, setPeriod] = useState("week");
  const [showList, setShowList] = useState(false);
  const view = showList ? "list" : period;
  const setView = (mode) => {
    setShowList(mode === "list");
    if (mode !== "list") setPeriod(mode);
  };
  const [subject, setSubject] = useState("");
  const [query, setQuery] = useState("");
  const subjects = useMemo(() => {
    const map = new Map();
    for (const s of allSessions) map.set(String(s.subjectId ?? "none"), s.subjectName || "Chưa gắn môn");
    return [...map].sort((a, b) => a[1].localeCompare(b[1], "vi"));
  }, [allSessions]);
  const subjectId = subjects.some(([id]) => id === subject) ? subject : "";
  const sessions = useMemo(() => subjectId
    ? allSessions.filter((s) => String(s.subjectId ?? "none") === subjectId)
    : allSessions, [allSessions, subjectId]);
  const [anchor, setAnchor] = useState(() => new Date());
  const now = useCurrentTime();
  const compactWeek = useMediaQuery(showStudents ? "(max-width: 759px)" : "(max-width: 1120px)");
  const todayIso = toIsoDate(now);

  const byDate = useMemo(
    () =>
      sessions.reduce((acc, s) => {
        (acc[s.sessionDate] ||= []).push(s);
        return acc;
      }, {}),
    [sessions]
  );

  const listSessions = useMemo(() => query
    ? sessions.filter((s) => matchesSearch(query, s.studentName, s.subjectName, s.note))
    : sessions, [sessions, query]);

  const monday = getMonday(anchor);
  const days = Array.from({ length: 7 }, (_, i) => {
    const date = addDays(monday, i);
    return { date, iso: toIsoDate(date), index: i };
  });

  const monthPrefix = `${anchor.getFullYear()}-${String(anchor.getMonth() + 1).padStart(2, "0")}`;
  const weekSessions = days.flatMap((d) => byDate[d.iso] || []);
  const monthSessions = sessions.filter((s) => s.sessionDate.startsWith(monthPrefix));
  const periodSessions = view === "week" ? weekSessions : monthSessions;
  const summary = summarize(periodSessions, getPrice);
  const modes = [
    { value: "week", label: "Tuần", icon: IconCalendar, count: weekSessions.length },
    { value: "month", label: "Tháng", icon: IconGrid, count: monthSessions.length },
    { value: "list", label: "Danh sách", icon: IconList, count: listSessions.length },
  ];

  const isCurrentPeriod =
    view === "week" ? days.some((d) => d.iso === todayIso) : todayIso.startsWith(monthPrefix);
  const rangeLabel =
    view === "week"
      ? `${shortDate(days[0].date)} – ${shortDate(days[6].date)}/${days[6].date.getFullYear()}`
      : `Tháng ${anchor.getMonth() + 1}/${anchor.getFullYear()}`;

  const shift = (step) => {
    const next = new Date(anchor);
    if (view === "week") next.setDate(next.getDate() + step * 7);
    else next.setMonth(next.getMonth() + step, 1);
    setAnchor(next);
  };
  const periodName = view === "week" ? "Tuần" : "Tháng";

  const create = onCreate && ((slot) => onCreate({
    ...slot, studentId, subjectId: subjectId && subjectId !== "none" ? Number(subjectId) : null,
  }));
  const subjectFilter = (
    <select className="select" aria-label="Lọc theo môn học" value={subjectId}
      onChange={(e) => setSubject(e.target.value)}>
      <option value="">Tất cả môn học</option>
      {subjects.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
    </select>
  );

  return (
    <div className={`assignments-overview sessions-board${showStudents ? " teacher-sessions" : ""}`}>
      {showStudents ? (
        <PageHeader
          title="Buổi học"
          description="Lịch dạy theo tuần, tháng và nhật ký các buổi học. Bấm vào khung giờ trống để ghi nhanh."
          actions={
            <>
              <select className="select" aria-label="Lọc theo học sinh" value={studentId}
                onChange={(e) => { onStudentChange(e.target.value); setSubject(""); }} disabled={!students.length}>
                <option value="">Tất cả học sinh</option>
                {students.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
              {actions}
              <SegmentedControl label="Chế độ xem" value={showList ? "list" : "calendar"}
                onChange={(mode) => setShowList(mode === "list")}
                options={[
                  { value: "calendar", label: "Lịch", icon: IconCalendar },
                  { value: "list", label: "Danh sách", icon: IconList },
                ]} />
              {create && (
                <button type="button" className="btn btn-primary" onClick={() => create({})}>
                  <IconPlus /> Ghi buổi học
                </button>
              )}
            </>
          }
        />
      ) : (
        <section className="panel" aria-labelledby="sessions-title">
          <header className="assignment-list-heading">
            <h1 id="sessions-title"><IconCalendar /> Buổi học</h1>
          </header>
          <div className="assignment-filters" role="group" aria-label="Chế độ xem buổi học">
            {modes.map(({ value, label, icon: Icon, count }) => (
              <button type="button" key={value} aria-pressed={view === value} onClick={() => setView(value)}>
                <Icon /> {label} <span className="num">{count}</span>
              </button>
            ))}
          </div>
        </section>
      )}
      <section className="panel cal assignment-results" aria-label="Lịch và danh sách buổi học">
        {view === "list" ? (
          <SessionList key={`${studentId}-${subjectId}`} sessions={listSessions} filters={subjectFilter}
            query={query} onQueryChange={setQuery} today={todayIso}
            showStudents={showStudents} renderRowActions={renderRowActions} />
        ) : (
          <>
            <div className="session-tools cal-toolbar">
              {showStudents && (
                <SegmentedControl label="Kiểu lịch" value={period} onChange={setPeriod}
                  options={[{ value: "week", label: "Tuần" }, { value: "month", label: "Tháng" }]} />
              )}
              {subjectFilter}
              <h2 className="cal-range num" aria-live="polite">
                {rangeLabel}
              </h2>
              <div className="cal-nav">
                <button type="button" className="btn btn-icon" onClick={() => shift(-1)} aria-label={`${periodName} trước`} title={`${periodName} trước`}>
                  <IconChevronLeft />
                </button>
                <button type="button" className="btn" onClick={() => setAnchor(new Date())} disabled={isCurrentPeriod}>
                  Hôm nay
                </button>
                <button type="button" className="btn btn-icon" onClick={() => shift(1)} aria-label={`${periodName} sau`} title={`${periodName} sau`}>
                  <IconChevronRight />
                </button>
              </div>
            </div>

            <Stats
              summary={summary}
              showStudents={showStudents}
              showMoney={Boolean(getPrice)}
            />
            {periodSessions.length === 0 && (
              <p className="cal-empty" role="status">Không có buổi học trong kỳ này với bộ lọc đang chọn.</p>
            )}

            {view === "month" ? (
              <MonthGrid
                anchor={anchor}
                byDate={byDate}
                todayIso={todayIso}
                sessionLabel={sessionLabel}
                onPickDay={(date) => {
                  setAnchor(date);
                  setView("week");
                }}
              />
            ) : compactWeek ? (
              <WeekAgenda
                days={days}
                byDate={byDate}
                todayIso={todayIso}
                renderSession={renderSession}
                sessionLabel={sessionLabel}
                onCreate={create}
              />
            ) : (
              <WeekGrid
                fullDay={showStudents}
                days={days}
                byDate={byDate}
                todayIso={todayIso}
                renderSession={renderSession}
                sessionLabel={sessionLabel}
                getPrice={getPrice}
                onCreate={create}
              />
            )}
          </>
        )}
      </section>
    </div>
  );
}
