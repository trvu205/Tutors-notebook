import { useMemo, useState } from "react";
import SubjectSelect from "../../components/SubjectSelect";
import { Link } from "react-router-dom";
import { Alert, ButtonSpinner } from "../../components/ui";
import { formatMoney, minutesToTime, timeToMinutes } from "../../utils/format";

const DURATION_PRESETS = [60, 90, 120];
// Thứ tự hiển thị T2 → CN; value = Date.getDay()
const WEEKDAY_CHIPS = [
  { label: "T2", day: 1 },
  { label: "T3", day: 2 },
  { label: "T4", day: 3 },
  { label: "T5", day: 4 },
  { label: "T6", day: 5 },
  { label: "T7", day: 6 },
  { label: "CN", day: 0 },
];

const pad = (n) => String(n).padStart(2, "0");
const toIso = (y, m, d) => `${y}-${pad(m)}-${pad(d)}`;

// Mặc định là ngày hôm nay — trường hợp phổ biến nhất là ghi buổi vừa dạy xong
function todayIso() {
  const d = new Date();
  return toIso(d.getFullYear(), d.getMonth() + 1, d.getDate());
}

// month: "YYYY-MM" -> [{ iso, day, weekday }]
function daysOfMonth(month) {
  const [y, m] = month.split("-").map(Number);
  const count = new Date(y, m, 0).getDate();
  return Array.from({ length: count }, (_, i) => ({
    iso: toIso(y, m, i + 1),
    day: i + 1,
    weekday: new Date(y, m - 1, i + 1).getDay(),
  }));
}

// Chọn nhiều ngày trong 1 tháng: bấm chip thứ để chọn cả cột, bấm từng ô để thêm/bớt lẻ
function MultiDatePicker({ month, onMonthChange, selected, onChange, disabled }) {
  const days = useMemo(() => daysOfMonth(month), [month]);
  const today = todayIso();
  const leadingBlanks = (days[0].weekday + 6) % 7; // lưới bắt đầu từ T2

  const isWeekdayFull = (wd) => {
    const col = days.filter((d) => d.weekday === wd);
    return col.length > 0 && col.every((d) => selected.has(d.iso));
  };

  const toggleWeekday = (wd) => {
    const next = new Set(selected);
    const full = isWeekdayFull(wd);
    days.filter((d) => d.weekday === wd).forEach((d) => (full ? next.delete(d.iso) : next.add(d.iso)));
    onChange(next);
  };

  const toggleDay = (iso) => {
    const next = new Set(selected);
    if (next.has(iso)) next.delete(iso);
    else next.add(iso);
    onChange(next);
  };

  // Đổi tháng: giữ nguyên các thứ đang chọn trọn cột (VD T3 + T5) để không phải bấm lại
  const changeMonth = (nextMonth) => {
    if (!nextMonth) return;
    const keepWeekdays = WEEKDAY_CHIPS.map((c) => c.day).filter(isWeekdayFull);
    onMonthChange(nextMonth);
    onChange(new Set(daysOfMonth(nextMonth).filter((d) => keepWeekdays.includes(d.weekday)).map((d) => d.iso)));
  };

  return (
    <div className="multi-date">
      <div className="multi-date-head">
        <input
          type="month"
          className="input num multi-date-month"
          value={month}
          onChange={(e) => changeMonth(e.target.value)}
          disabled={disabled}
          aria-label="Tháng"
        />
        <div className="chip-row" role="group" aria-label="Chọn theo thứ trong tuần">
          {WEEKDAY_CHIPS.map((c) => (
            <button
              key={c.day}
              type="button"
              className="chip"
              aria-pressed={isWeekdayFull(c.day)}
              disabled={disabled}
              onClick={() => toggleWeekday(c.day)}
            >
              {c.label}
            </button>
          ))}
        </div>
      </div>
      <div className="multi-date-grid" role="group" aria-label="Chọn ngày học">
        {WEEKDAY_CHIPS.map((c) => (
          <span key={c.day} className="multi-date-dow">
            {c.label}
          </span>
        ))}
        {Array.from({ length: leadingBlanks }, (_, i) => (
          <span key={`b${i}`} />
        ))}
        {days.map((d) => (
          <button
            key={d.iso}
            type="button"
            className={`multi-date-day num${d.iso === today ? " is-today" : ""}`}
            aria-pressed={selected.has(d.iso)}
            aria-label={`Ngày ${d.day}`}
            disabled={disabled}
            onClick={() => toggleDay(d.iso)}
          >
            {d.day}
          </button>
        ))}
      </div>
    </div>
  );
}

// students: truyền vào khi mở form từ trang Buổi học (chưa biết học sinh) -> hiện ô chọn học sinh,
//   giá trị submit có thêm studentId; danh sách môn lấy theo học sinh được chọn.
// subjects / pricePerSession: dùng khi đã biết học sinh (hồ sơ học sinh, sửa buổi học).
// allowBulk: chỉ khi tạo mới — cho phép chuyển sang chế độ "Nhiều buổi", submit có sessionDates[].
// initialValues: khung giờ tạo mới hoặc dữ liệu buổi học cần sửa.
export default function ClassSessionForm({
  onSubmit,
  onCancel,
  loading,
  students,
  subjects,
  studentId: fixedStudentId,
  pricePerSession,
  allowBulk = false,
  initialValues,
  submitLabel = "Lưu buổi học",
}) {
  const initialDate = initialValues?.sessionDate || todayIso();
  const initialStudent = students?.find((s) => String(s.id) === String(initialValues?.studentId));
  const defaultSubject = (student) => {
    if (student?.subjects?.some((s) => s.id === initialValues?.subjectId)) return String(initialValues.subjectId);
    return student?.subjects?.length === 1 ? String(student.subjects[0].id) : "";
  };
  const [form, setForm] = useState({
    studentId: String(initialStudent?.id ?? ""),
    subjectId: students ? defaultSubject(initialStudent) : String(initialValues?.subjectId ?? ""),
    sessionDate: initialDate,
    startTime: initialValues?.startTime?.slice(0, 5) || "",
    duration: initialValues?.duration ?? "",
    note: initialValues?.note ?? "",
  });
  const [bulk, setBulk] = useState(false);
  const [month, setMonth] = useState(initialDate.slice(0, 7));
  const [selectedDates, setSelectedDates] = useState(() => new Set());
  const [error, setError] = useState("");
  const [subjectBusy, setSubjectBusy] = useState(false);

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const selectedStudent = students?.find((s) => String(s.id) === form.studentId);
  const subjectOptions = useMemo(() => {
    const list = (students ? selectedStudent?.subjects : subjects) || [];
    // Buổi cũ gắn môn mà học sinh đã bị gỡ môn đó — vẫn giữ trong danh sách để không mất khi sửa
    if (!students && initialValues?.subjectId && !list.some((s) => s.id === initialValues.subjectId)) {
      return [...list, { id: initialValues.subjectId, name: initialValues.subjectName }];
    }
    return list;
  }, [students, selectedStudent, subjects, initialValues]);
  const price = students ? selectedStudent?.pricePerSession : pricePerSession;

  const handleStudentChange = (e) => {
    const student = students.find((s) => String(s.id) === e.target.value);
    setForm({ ...form, studentId: e.target.value, subjectId: defaultSubject(student) });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (loading || subjectBusy) return;
    setError("");
    if (bulk && selectedDates.size === 0) {
      setError("Chọn ít nhất 1 ngày học trong lịch");
      return;
    }
    const { studentId, subjectId, startTime, sessionDate, ...rest } = form;
    const values = {
      ...rest,
      startTime: startTime || null,
      duration: Number(form.duration),
      subjectId: subjectId ? Number(subjectId) : null,
      ...(bulk ? { sessionDates: [...selectedDates].sort() } : { sessionDate }),
    };
    try {
      await onSubmit(students ? { ...values, studentId: Number(studentId) } : values);
    } catch (err) {
      setError(err.response?.data?.message || "Có lỗi xảy ra, vui lòng thử lại");
    }
  };

  if (students && students.length === 0) {
    return (
      <div className="form">
        <Alert tone="info">Chưa có học sinh nào. Thêm học sinh trước rồi quay lại ghi buổi học.</Alert>
        <div className="modal-actions">
          <button type="button" className="btn" onClick={onCancel}>
            Đóng
          </button>
          <Link to="/teacher/students?new=1" className="btn btn-primary">
            Thêm học sinh
          </Link>
        </div>
      </div>
    );
  }

  const start = timeToMinutes(form.startTime);
  const endTime = start != null && Number(form.duration) > 0 ? minutesToTime(start + Number(form.duration)) : null;
  const noStudentYet = students && !selectedStudent;

  return (
    <form onSubmit={handleSubmit} className="form session-form">
      {error && <Alert>{error}</Alert>}
      {allowBulk && (
        <div className="segmented" role="group" aria-label="Kiểu ghi buổi học">
          <button type="button" aria-pressed={!bulk} onClick={() => setBulk(false)} disabled={loading}>
            Một buổi
          </button>
          <button type="button" aria-pressed={bulk} onClick={() => setBulk(true)} disabled={loading}>
            Nhiều buổi
          </button>
        </div>
      )}
      <div className="form-grid">
        {students && (
          <div className="field">
            <label className="field-label" htmlFor="session-student">
              Học sinh <span className="req">*</span>
            </label>
            <select
              id="session-student"
              name="studentId"
              className="select"
              value={form.studentId}
              onChange={handleStudentChange}
              required
              disabled={loading || subjectBusy}
              autoFocus
            >
              <option value="">Chọn học sinh</option>
              {students.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
            {selectedStudent && (
              <span className="field-hint num">Học phí {formatMoney(selectedStudent.pricePerSession)} / buổi</span>
            )}
          </div>
        )}
        <div className={`field${students ? "" : " span-2"}`}>
          <label className="field-label" htmlFor="session-subject">
            Môn học <span className="opt">(không bắt buộc)</span>
          </label>
          <SubjectSelect
            key={students ? form.studentId : fixedStudentId}
            id="session-subject"
            value={form.subjectId}
            onChange={(value) => setForm((f) => ({ ...f, subjectId: value }))}
            options={subjectOptions} studentId={students ? Number(form.studentId) || null : fixedStudentId}
            assignedOnly onBusyChange={setSubjectBusy} disabled={loading || noStudentYet}
            emptyLabel={noStudentYet ? "Chọn học sinh trước" : "Chưa gắn môn"}
          />
          {!noStudentYet && subjectOptions.length === 0 && (
            <span className="field-hint">Chọn “+ Thêm môn mới…” để tạo và gán môn ngay tại đây.</span>
          )}
        </div>
        {bulk ? (
          <div className="field span-2">
            <span className="field-label">
              Ngày học <span className="req">*</span>
            </span>
            <MultiDatePicker
              month={month}
              onMonthChange={setMonth}
              selected={selectedDates}
              onChange={setSelectedDates}
              disabled={loading}
            />
            <span className="field-hint num">
              {selectedDates.size === 0
                ? "Bấm thứ trong tuần (VD: T3, T5) để chọn cả tháng, hoặc bấm từng ngày."
                : `Đã chọn ${selectedDates.size} buổi${price ? ` · ${formatMoney(price * selectedDates.size)}` : ""}. Ngày đã có buổi cùng giờ sẽ được bỏ qua.`}
            </span>
          </div>
        ) : (
          <div className="field">
            <label className="field-label" htmlFor="session-date">
              Ngày học <span className="req">*</span>
            </label>
            <input
              id="session-date"
              type="date"
              name="sessionDate"
              className="input"
              value={form.sessionDate}
              onChange={handleChange}
              required
              disabled={loading}
              autoFocus={!students}
            />
          </div>
        )}
        <div className="field">
          <label className="field-label" htmlFor="session-start">
            Giờ bắt đầu <span className="opt">(không bắt buộc)</span>
          </label>
          <div className="session-time-picker" role="group" aria-label="Chọn giờ bắt đầu theo định dạng 24 giờ">
            <select
              id="session-start"
              className="select num"
              value={form.startTime.slice(0, 2)}
              onChange={(e) => setForm((f) => ({
                ...f,
                startTime: e.target.value ? `${e.target.value}:${f.startTime.slice(3, 5) || "00"}` : "",
              }))}
              disabled={loading}
            >
              <option value="">Chưa đặt giờ</option>
              {Array.from({ length: 24 }, (_, h) => (
                <option key={h} value={pad(h)}>{pad(h)} giờ</option>
              ))}
            </select>
            <span aria-hidden="true">:</span>
            <select
              className="select num"
              aria-label="Phút bắt đầu"
              value={form.startTime.slice(3, 5) || "00"}
              onChange={(e) => setForm((f) => ({ ...f, startTime: `${f.startTime.slice(0, 2)}:${e.target.value}` }))}
              disabled={loading || !form.startTime}
            >
              {Array.from({ length: 60 }, (_, m) => (
                <option key={m} value={pad(m)}>{pad(m)} phút</option>
              ))}
            </select>
          </div>
          <span className="field-hint num">{endTime ? `Kết thúc lúc ${endTime}` : "Giờ 24 giờ, ví dụ 18:30."}</span>
        </div>
        <div className="field span-2">
          <label className="field-label" htmlFor="session-duration">
            Thời lượng <span className="req">*</span>
          </label>
          <div className="duration-row">
            <div className="input-affix">
              <input
                id="session-duration"
                type="number"
                min="1"
                name="duration"
                className="input num"
                value={form.duration}
                onChange={handleChange}
                required
                disabled={loading}
              />
              <span className="input-affix-suffix">phút</span>
            </div>
            <div className="chip-row" role="group" aria-label="Chọn nhanh thời lượng">
              {DURATION_PRESETS.map((m) => (
                <button
                  key={m}
                  type="button"
                  className="chip"
                  aria-pressed={Number(form.duration) === m}
                  disabled={loading}
                  onClick={() => setForm({ ...form, duration: String(m) })}
                >
                  {m} phút
                </button>
              ))}
            </div>
          </div>
        </div>
        <div className="field span-2">
          <label className="field-label" htmlFor="session-note">
            Nội dung buổi học <span className="opt">(không bắt buộc)</span>
          </label>
          <textarea
            id="session-note"
            name="note"
            rows={2}
            className="textarea"
            maxLength={1000}
            disabled={loading}
            value={form.note}
            onChange={handleChange}
            placeholder="VD: Ôn tập chương 2, chữa bài tập về nhà"
          />
        </div>
      </div>
      <div className="modal-actions">
        <button type="button" className="btn" onClick={onCancel} disabled={loading}>
          Hủy
        </button>
        <button type="submit" className="btn btn-primary" disabled={loading || subjectBusy}>
          {loading && <ButtonSpinner />}
          {loading ? "Đang lưu..." : bulk && selectedDates.size > 0 ? `Lưu ${selectedDates.size} buổi` : submitLabel}
        </button>
      </div>
    </form>
  );
}
