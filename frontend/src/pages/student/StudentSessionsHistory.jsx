import { useEffect, useState } from "react";
import { sessionApi } from "../../api/sessionApi";
import ScheduleCalendar from "../../components/ScheduleCalendar";
import { Alert, LoadingState } from "../../components/ui";

export default function StudentSessionsHistory() {
  const [sessions, setSessions] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    sessionApi.getAllForCurrentStudent()
      .then(({ data }) => setSessions(data))
      .catch((err) => setError(err.response?.data?.message || "Không tải được lịch sử buổi học"));
  }, []);

  if (error) return <Alert>{error}</Alert>;
  if (!sessions) return <section className="panel"><LoadingState /></section>;

  return (
    <ScheduleCalendar
      sessions={sessions}
      sessionLabel={(s) => s.subjectName || "Buổi học"}
      renderSession={(s) => (
        <>
          <span className="cal-event-title">{s.subjectName || "Buổi học"}</span>
          {s.startTime && <p className="cal-event-subject">{s.duration} phút</p>}
          {s.note && <p className="cal-event-note">{s.note}</p>}
        </>
      )}
    />
  );
}
