import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { dashboardApi } from "../../api/dashboardApi";
import { sessionApi } from "../../api/sessionApi";
import { tuitionApi } from "../../api/tuitionApi";
import { IconCalendar, IconClock, IconMoney, IconNote, IconPlus, IconUsers } from "../../components/icons";
import { Alert, Avatar, LoadingState } from "../../components/ui";
import { formatDate, formatMoney, toIsoDate } from "../../utils/format";
import { useCurrentTime } from "../../hooks/useCurrentTime";
import { AssignmentOverview, OverviewHeader, SectionHeading, WeeklySchedule } from "../../components/Overview";

function TuitionOverview({ rows, month, year }) {
  const paid = rows.filter((r) => r.paid);
  const unpaid = rows.filter((r) => !r.paid && r.totalAmount > 0);
  const collected = paid.reduce((sum, r) => sum + r.totalAmount, 0);
  // Buổi dạy thêm sau khi đã chốt thu vẫn là tiền còn phải thu
  const outstanding = unpaid.reduce((sum, r) => sum + r.totalAmount, 0)
    + paid.reduce((sum, r) => sum + r.unbilledAmount, 0);
  const total = collected + outstanding;
  const rate = total > 0 ? Math.round((collected / total) * 100) : 0;

  return (
    <section className="panel overview-card overview-tuition">
      <SectionHeading icon={IconMoney} title={`Học phí tháng ${month}/${year}`} to="/teacher/tuition" action="Chi tiết" />
      {total === 0 ? <p className="overview-empty">Tháng này chưa phát sinh học phí.</p> : (
        <div className="overview-tuition-body">
          <div className="overview-amount num">
            <strong>{formatMoney(collected)}</strong>
            <span>đã thu trên {formatMoney(total)}</span>
          </div>
          <div className="overview-rate num">
            <div className="progress" role="progressbar" aria-valuenow={rate} aria-valuemin={0} aria-valuemax={100} aria-label="Tỷ lệ thu học phí">
              <div className="progress-bar" style={{ width: `${rate}%` }} />
            </div>
            <span>{rate}%</span>
          </div>
          <div className="overview-balance">
            <span>Còn phải thu</span>
            <strong className="num">{formatMoney(outstanding)}</strong>
          </div>
          <div className="overview-payments">
            <span className="tag tag-success">{paid.length} đã đóng</span>
            {unpaid.length > 0 && <span className="tag tag-warning">{unpaid.length} chưa đóng</span>}
          </div>
        </div>
      )}
    </section>
  );
}

export default function TeacherDashboard() {
  const now = useCurrentTime();
  const month = now.getMonth() + 1;
  const year = now.getFullYear();
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    setData(null);
    setError("");
    Promise.all([dashboardApi.get(), tuitionApi.getSummary(year, month), sessionApi.getAllForTeacher()])
      .then(([dashboard, tuition, sessions]) => {
        if (active) setData({ ...dashboard.data, tuition: tuition.data || [], sessions: sessions.data || [] });
      })
      .catch((err) => { if (active) setError(err.response?.data?.message || "Không tải được số liệu"); });
    return () => { active = false; };
  }, [month, year]);

  if (error) return <Alert>{error}</Alert>;
  if (!data) return <LoadingState label="Đang tải tổng quan..." />;

  const today = toIsoDate(now);
  const todayCount = data.sessions.filter((s) => s.sessionDate === today).length;
  return (
    <div className="assignments-overview dashboard-overview">
      <OverviewHeader now={now}
        metrics={[
          { label: "Học sinh", value: data.totalStudents, icon: IconUsers, to: "/teacher/students" },
          { label: "Buổi hôm nay", value: todayCount, icon: IconCalendar, to: "/teacher/sessions" },
          { label: "Bài đã giao", value: data.totalAssignments, icon: IconNote, to: "/teacher/assignments" },
          { label: "Bài chờ chấm", value: data.pendingGrading, icon: IconClock,
            to: "/teacher/assignments?pending=1", highlight: data.pendingGrading > 0 },
        ]}
        actions={
          <>
            <Link to="/teacher/students?new=1" className="btn"><IconUsers /> Thêm học sinh</Link>
            <Link to="/teacher/sessions?new=1" className="btn btn-primary"><IconPlus /> Ghi buổi học</Link>
          </>
        }
      />
      <div className="overview-grid">
        <div className="overview-column">
          <WeeklySchedule sessions={data.sessions} now={now} totalSessions={data.totalSessions} />
          <AssignmentOverview assignments={data.upcomingDeadlines} now={now} emptyMessage="Không có bài tập sắp đến hạn." />
        </div>
        <div className="overview-column">
          <TuitionOverview rows={data.tuition} month={month} year={year} />
          <section className="panel overview-card overview-students">
            <SectionHeading icon={IconUsers} title="Học sinh mới" to="/teacher/students" action="Tất cả" />
            {data.recentStudents.length ? (
              <ul className="overview-list">
                {data.recentStudents.map((s) => (
                  <li key={s.id}>
                    <Link className="overview-row" to={`/teacher/students/${s.id}`}>
                      <Avatar name={s.name} size="sm" />
                      <strong>{s.name}</strong>
                      <time className="num" dateTime={s.createdAt}>{formatDate(s.createdAt)}</time>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : <p className="overview-empty">Chưa có học sinh.</p>}
          </section>
        </div>
      </div>
    </div>
  );
}
