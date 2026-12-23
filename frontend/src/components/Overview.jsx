import { useState } from "react";
import { Link } from "react-router-dom";
import { IconCalendar, IconChevronRight, IconGrid, IconNote } from "./icons";
import { describeDeadline, formatDate, formatDateTime, formatHours, formatTimeRange, timeToMinutes, toIsoDate } from "../utils/format";
import { subjectColorStyle } from "../utils/subjectColor";
import "../styles/AssignmentsOverview.css";
import "../styles/overview.css";

export function OverviewHeader({ now, metrics, actions, greeting }) {
  const today = toIsoDate(now);
  return (
    <section className="panel" aria-labelledby="overview-title">
      <header className="assignment-list-heading">
        <div className="overview-title">
          <h1 id="overview-title"><IconGrid /> Tổng quan</h1>
          <time dateTime={today}>{now.toLocaleDateString("vi-VN", { weekday: "long" })}, {formatDate(today)}</time>
        </div>
        {actions && <div className="overview-actions">{actions}</div>}
        {greeting && <span className="overview-greeting">{greeting}</span>}
      </header>
      <nav className="overview-metrics" aria-label="Lối tắt tổng quan">
        {metrics.map(({ label, value, to, icon: Icon, highlight }) => (
          <Link key={to} to={to} className={highlight ? "is-needed" : undefined}>
            <span><Icon /> {label}</span>
            <strong className="num">{value}</strong>
            <IconChevronRight aria-hidden="true" />
          </Link>
        ))}
      </nav>
    </section>
  );
}

export function SectionHeading({ icon: Icon, title, to, action, children }) {
  return (
    <header className="overview-heading">
      <div>
        <h2><Icon />{title}</h2>
        {children}
      </div>
      <Link to={to} className="overview-link">{action} <IconChevronRight /></Link>
    </header>
  );
}

export function SubjectLabel({ session }) {
  return session.subjectName
    ? <span className="subject-color-chip" style={subjectColorStyle(session.subjectColor)}>{session.subjectName}</span>
    : null;
}

export function AssignmentOverview({ assignments, now, student = false, children, emptyMessage }) {
  const path = student ? "/student/assignments" : "/teacher/assignments";
  return (
    <section className="panel overview-card overview-work">
      <SectionHeading icon={IconNote} title={student ? "Bài tập cần làm" : "Bài tập sắp đến hạn"}
        to={student ? `${path}?status=all` : path} action="Tất cả">
        {children}
      </SectionHeading>
      {assignments.length ? (
        <ul className="overview-list">
          {assignments.map((a) => {
            const id = student ? a.id : a.assignmentId;
            const due = describeDeadline(a.deadline, now);
            const detail = student ? a.subjectName : a.studentName;
            return (
              <li key={id}>
                <Link className="overview-row" to={`${path}/${id}`}>
                  <div>
                    <strong>{a.title}</strong>
                    <p>{detail && `${detail} · `}<time className="num" dateTime={a.deadline}>{formatDateTime(a.deadline)}</time></p>
                  </div>
                  <span className={`tag tag-${due.tone || "success"}`}>{due.label}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      ) : <p className="overview-empty">{emptyMessage}</p>}
    </section>
  );
}

export function WeeklySchedule({ sessions, now, totalSessions, student = false }) {
  const [selected, setSelected] = useState(null);
  const monday = new Date(now);
  monday.setDate(now.getDate() - ((now.getDay() + 6) % 7));
  const days = Array.from({ length: 7 }, (_, i) => {
    const date = new Date(monday);
    date.setDate(monday.getDate() + i);
    return { iso: toIsoDate(date), label: i === 6 ? "CN" : `T${i + 2}`, date, lessons: [] };
  });
  let minutes = 0;
  let count = 0;
  for (const lesson of sessions) {
    if (lesson.sessionDate < days[0].iso || lesson.sessionDate > days[6].iso) continue;
    const day = days.find((d) => d.iso === lesson.sessionDate);
    if (!day) continue;
    day.lessons.push(lesson);
    minutes += lesson.duration || 0;
    count++;
  }
  const today = toIsoDate(now);
  const current = days.find((d) => d.iso === selected) || days.find((d) => d.iso === today);
  const isToday = current.iso === today;
  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  const lessons = current.lessons.sort((a, b) => (timeToMinutes(a.startTime) ?? 1440) - (timeToMinutes(b.startTime) ?? 1440));
  const next = days.find((d) => d.iso > current.iso && d.lessons.length);

  return (
    <section className="panel overview-card overview-schedule">
      <SectionHeading icon={IconCalendar} title={student ? "Lịch học" : "Lịch dạy"}
        to={student ? "/student/sessions" : "/teacher/sessions"} action="Mở lịch">
        <p>Tuần này · {count} buổi · {formatHours(minutes)}</p>
      </SectionHeading>
      <div className="overview-week" role="group" aria-label="Chọn ngày trong tuần này">
        {days.map(({ date, iso, label, lessons: items }) => (
          <button key={iso} type="button" aria-pressed={current.iso === iso}
            aria-current={iso === today ? "date" : undefined}
            aria-label={`${label}, ${formatDate(iso)}, ${items.length} buổi`}
            onClick={() => setSelected(iso)}>
            <span>{label}</span>
            <strong>{date.getDate()}</strong>
            <span className="overview-dots" aria-hidden="true">
              {items.slice(0, 3).map((lesson) => (
                <i key={lesson.id} style={subjectColorStyle(lesson.subjectColor)} />
              ))}
            </span>
          </button>
        ))}
      </div>
      <div aria-live="polite">
        {lessons.length === 0 ? (
          <div className="overview-free">
            <IconCalendar />
            <div>
              <strong>{isToday ? "Hôm nay không có buổi học" : `Không có buổi học ngày ${formatDate(current.iso).slice(0, 5)}`}</strong>
              {next && (
                <button className="overview-link" type="button" onClick={() => setSelected(next.iso)}>
                  Xem lịch ngày {formatDate(next.iso).slice(0, 5)} <IconChevronRight />
                </button>
              )}
            </div>
          </div>
        ) : (
          <ul className="overview-list">
            {lessons.map((s) => {
              const start = timeToMinutes(s.startTime);
              const finished = current.iso < today || (isToday && start != null && start + s.duration <= nowMinutes);
              const live = isToday && start != null && start <= nowMinutes && !finished;
              return (
                <li key={s.id} className="overview-lesson">
                  <div className="overview-time num">
                    <strong>{formatTimeRange(s.startTime, s.duration) || "Chưa đặt giờ"}</strong>
                    <span>{s.duration} phút</span>
                  </div>
                  <div className="overview-lesson-body">
                    {!student && <Link className="overview-name" to={`/teacher/students/${s.studentId}`}>{s.studentName}</Link>}
                    {student && !s.subjectName && <strong>Buổi học</strong>}
                    <SubjectLabel session={s} />
                    {s.note && <p className="overview-note" title={s.note}>{s.note}</p>}
                  </div>
                  {finished ? <span className="tag">Đã xong</span>
                    : live ? <span className="tag tag-success">Đang học</span>
                    : start != null && <span className="tag tag-brand">Sắp tới</span>}
                </li>
              );
            })}
          </ul>
        )}
      </div>
      <footer className="overview-footer">
        <span>{student ? "Đã học" : "Đã ghi tổng cộng"} <strong>{totalSessions} buổi</strong></span>
        {!isToday && <button type="button" className="overview-link" onClick={() => setSelected(null)}>Về hôm nay</button>}
      </footer>
    </section>
  );
}
