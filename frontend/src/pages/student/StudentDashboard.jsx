import { formatAverage } from "../../utils/score";
import { useEffect, useState } from "react";
import { assignmentApi } from "../../api/assignmentApi";
import { dashboardApi } from "../../api/dashboardApi";
import { sessionApi } from "../../api/sessionApi";
import { useAuth } from "../../context/AuthContext";
import { useCurrentTime } from "../../hooks/useCurrentTime";
import {
  AssignmentOverview, OverviewHeader, SectionHeading, SubjectLabel, WeeklySchedule,
} from "../../components/Overview";
import { IconCalendar, IconChart, IconChatBubble, IconClock, IconInbox, IconNote } from "../../components/icons";
import { Alert, LoadingState } from "../../components/ui";
import { formatDate, formatDateTime, formatTimeRange, timeToMinutes, toIsoDate } from "../../utils/format";

const WEEKDAYS = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"];
const LIST_LIMIT = 5;

function weekdayOf(isoDate) {
  const [y, m, d] = isoDate.split("-").map(Number);
  return WEEKDAYS[new Date(y, m - 1, d).getDay()];
}

export default function StudentDashboard() {
  const { auth } = useAuth();
  const now = useCurrentTime();
  const [data, setData] = useState(null);
  const [assignments, setAssignments] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [error, setError] = useState("");

  useEffect(() => {
    Promise.all([dashboardApi.getForStudent(), assignmentApi.getAllForCurrentStudent(), sessionApi.getAllForCurrentStudent()])
      .then(([dashRes, assignmentRes, sessionRes]) => {
        setData(dashRes.data);
        setAssignments(assignmentRes.data);
        setSessions(sessionRes.data);
      })
      .catch((err) => setError(err.response?.data?.message || "Không tải được số liệu"));
  }, []);

  if (error) return <Alert>{error}</Alert>;
  if (!data) return <LoadingState />;

  const firstName = auth?.name?.trim().split(/\s+/).pop();
  const todayIso = toIsoDate(now);
  const nowMinutes = now.getHours() * 60 + now.getMinutes();

  // Bài cần làm: chưa nộp, hạn gần nhất lên đầu
  const todo = assignments.filter((a) => !a.submitted).sort((a, b) => (a.deadline > b.deadline ? 1 : -1));
  const overdueCount = todo.filter((a) => new Date(a.deadline) < now).length;
  // Buổi đã học: các ngày trước, và buổi hôm nay đã kết thúc (buổi chưa có giờ coi như đã học).
  // Giáo viên có thể xếp lịch trước cho các ngày sau nên không đếm tất cả.
  const pastSessions = sessions.filter((s) => {
    if (s.sessionDate !== todayIso) return s.sessionDate < todayIso;
    const start = timeToMinutes(s.startTime);
    return start == null || start + (s.duration || 0) <= nowMinutes;
  }).length;
  // Buổi đang học đã có trên lịch ngày. Chỉ liệt kê những buổi chưa bắt đầu.
  const upcoming = sessions
    .filter((s) => {
      if (s.sessionDate > todayIso) return true;
      if (s.sessionDate < todayIso) return false;
      const start = timeToMinutes(s.startTime);
      return start != null && start > nowMinutes;
    })
    .sort((a, b) =>
      a.sessionDate === b.sessionDate
        ? (timeToMinutes(a.startTime) ?? -1) - (timeToMinutes(b.startTime) ?? -1)
        : a.sessionDate > b.sessionDate ? 1 : -1
    );

  const average = data.averageScore == null
    ? <span aria-label="Chưa có điểm">—</span>
    : <>{formatAverage(data.averageScore)}<small>/10</small></>;

  return (
    <div className="assignments-overview dashboard-overview">
      <OverviewHeader now={now} greeting={firstName && `Chào ${firstName}`}
        metrics={[
          { label: "Buổi đã học", value: pastSessions, icon: IconCalendar, to: "/student/sessions" },
          { label: "Bài được giao", value: data.totalAssignments, icon: IconNote, to: "/student/assignments?status=all" },
          { label: "Chưa nộp", value: data.incompleteAssignments, icon: IconInbox,
            to: "/student/assignments", highlight: data.incompleteAssignments > 0 },
          { label: "TB điểm gia sư", value: average, icon: IconChart, to: "/student/scores" },
        ]}
      />
      <div className="overview-grid">
        <div className="overview-column">
          <WeeklySchedule student sessions={sessions} now={now} totalSessions={pastSessions} />
          <AssignmentOverview student assignments={todo.slice(0, LIST_LIMIT)} now={now}
            emptyMessage={data.totalAssignments ? "Bạn đã nộp đủ các bài tập." : "Chưa có bài tập nào được giao."}>
            {todo.length > 0 && (
              <p>{data.incompleteAssignments} bài chưa nộp{overdueCount > 0 && ` · ${overdueCount} quá hạn`}</p>
            )}
          </AssignmentOverview>
        </div>
        <div className="overview-column">
          <section className="panel overview-card overview-upcoming">
            <SectionHeading icon={IconClock} title="Buổi học sắp tới" to="/student/sessions" action="Mở lịch" />
            {upcoming.length === 0 ? (
              <p className="overview-empty">Chưa có buổi học nào sắp tới.</p>
            ) : (
              <ul className="overview-list">
                {upcoming.slice(0, LIST_LIMIT).map((s) => (
                  <li key={s.id} className="overview-row">
                    <time dateTime={s.sessionDate} className="overview-date num">
                      <span>{s.sessionDate === todayIso ? "Hôm nay" : weekdayOf(s.sessionDate)}</span>
                      {formatDate(s.sessionDate).slice(0, 5)}
                    </time>
                    <div className="overview-lesson-body">
                      <strong className="num">{formatTimeRange(s.startTime, s.duration) || `${s.duration} phút`}</strong>
                      <SubjectLabel session={s} />
                      {s.note && <p className="overview-note">{s.note}</p>}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
          <section className="panel overview-card overview-feedback">
            <SectionHeading icon={IconChatBubble} title="Nhận xét gần đây" to="/student/comments" action="Tất cả" />
            {data.recentComments.length ? (
              <ul className="overview-list">
                {data.recentComments.map((c) => (
                  <li key={c.id}>
                    <div className="comment-meta">
                      <strong>{c.teacherName}</strong>
                      <time dateTime={c.createdAt} className="num">{formatDateTime(c.createdAt)}</time>
                    </div>
                    <p className="comment-body">{c.content}</p>
                  </li>
                ))}
              </ul>
            ) : <p className="overview-empty">Chưa có nhận xét.</p>}
          </section>
        </div>
      </div>
    </div>
  );
}
