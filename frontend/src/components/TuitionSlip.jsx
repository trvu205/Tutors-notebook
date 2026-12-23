/**
 * ============================================================
 * FILE: frontend/src/components/TuitionSlip.jsx (Phiếu học phí — phần hiển thị)
 * ============================================================
 * 🎯 CHỨC NĂNG:
 *    - Vẽ phiếu học phí 1 học sinh / 1 tháng vừa khung xem trước để xuất ảnh PNG gửi Zalo
 *      hoặc in PDF (khổ in 600px). Component thuần hiển thị: không gọi API, không giữ state.
 *    - 2 mẫu: "compact" (ngày học liệt kê gọn 1 dòng) và "detail" (bảng từng buổi: ngày, giờ,
 *      thời lượng, nội dung).
 *    - Bật/tắt từng phần qua `options`: môn học, số giờ, danh sách buổi, nhận xét từng buổi
 *      (ghi chú giáo viên viết khi ghi buổi học), đơn giá, QR, thông tin ngân hàng.
 *    - Nhận xét từng buổi: mẫu "Chi tiết" hiện ở cột Nội dung của bảng; mẫu "Gọn" hiện thành mục riêng.
 *    - Khối thanh toán: QR một hàng riêng (to, dễ quét), thông tin ngân hàng ở dưới.
 *    - Không có phụ thu / giảm học phí: tổng tiền do backend tính (số buổi × đơn giá, hoặc số đã chốt khi thu).
 *      QR là ảnh tĩnh giáo viên tự tải lên nên không gắn số tiền.
 *
 * 🔗 MỐI QUAN HỆ & LUỒNG DỮ LIỆU:
 *    - Nhận vào từ: props do pages/teacher/TuitionSlipModal.jsx chuẩn bị (tuition, sessions,
 *      student, profile, qrUrl, title, comment, closing); utils/format.js.
 *    - Cung cấp cho: TuitionSlipModal.jsx (bản xem trước + bản in qua portal).
 *    - Luồng: Dữ liệu API ➔ Modal gom lại ➔ TuitionSlip render ➔ html-to-image chụp thành PNG / window.print().
 * ============================================================
 */
import { formatDate, formatHours, formatMoney, formatTimeRange } from "../utils/format";
import { subjectColorStyle } from "../utils/subjectColor";

const WEEKDAYS = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"];

function weekdayOf(iso) {
  const [y, m, d] = iso.split("-").map(Number);
  return WEEKDAYS[new Date(y, m - 1, d).getDay()];
}

// React 19: `ref` là prop thường — Modal cần nó để chụp ảnh bản xem trước
export default function TuitionSlip({
  ref, template, options, title, tuition, sessions, student, profile, qrUrl, comment, closing,
}) {
  const totalMinutes = sessions.reduce((sum, s) => sum + (s.duration || 0), 0);
  const subjects = [...new Map([
    ...(student?.subjects || []).map((s) => [s.id, s]),
    ...sessions.map((s) => [s.subjectId, { id: s.subjectId, name: s.subjectName || "Chưa gắn môn", color: s.subjectColor }]),
  ]).values()];
  const dateBadge = (s, withWeekday = false) => <span className="subject-color-chip slip-date-badge"
    style={subjectColorStyle(s.subjectColor)} title={`${s.subjectName || "Chưa gắn môn"} · ${formatTimeRange(s.startTime, s.duration) || `${s.duration} phút`}`}>
    {withWeekday && `${weekdayOf(s.sessionDate)} `}{formatDate(s.sessionDate).slice(0, 5)}
  </span>;
  const showPayment = !tuition.paid && tuition.totalAmount > 0;
  const showQr = showPayment && options.qr && qrUrl;
  const showBank = showPayment && options.bank && profile.bankAccountNo;
  const notedSessions = sessions.filter((s) => s.note?.trim());
  // Mẫu Chi tiết đã có bảng buổi học -> nhận xét nằm luôn trong cột Nội dung, không lặp lại
  const notesInTable = template === "detail" && options.sessionList && options.sessionNotes;
  const showNotesSection = options.sessionNotes && !notesInTable && notedSessions.length > 0;

  return (
    <div ref={ref} className="slip">
      <header className="slip-head">
        <h2 className="slip-title">{title}</h2>
        <p className="slip-student">
          Học sinh: <strong>{tuition.studentName}</strong>
        </p>
        {options.subjects && subjects.length > 0 && <div className="slip-subjects"><span>Môn học:</span>
          {subjects.map((s) => <span key={s.id ?? "none"} className="subject-color-chip" style={subjectColorStyle(s.color)}>{s.name}</span>)}
        </div>}
      </header>

      <dl className="slip-lines">
        <div className="slip-session-count">
          <dt>Số buổi học</dt>
          <dd>
            <strong>{tuition.sessionCount} buổi</strong>
            {options.hours && totalMinutes > 0 && <span className="slip-dim"> · {formatHours(totalMinutes)}</span>}
          </dd>
        </div>
        {options.unitPrice && tuition.pricePerSession != null && (
          <div>
            <dt>Học phí mỗi buổi</dt>
            <dd>{formatMoney(tuition.pricePerSession)}</dd>
          </div>
        )}
      </dl>

      {options.sessionList && sessions.length > 0 && (
        template === "detail" ? (
          <table className="slip-table">
            <thead>
              <tr>
                <th>Ngày</th>
                <th>Giờ học</th>
                {notesInTable && <th>Nhận xét</th>}
              </tr>
            </thead>
            <tbody>
              {sessions.map((s) => (
                <tr key={s.id}>
                  <td className="slip-nowrap">
                    {dateBadge(s, true)}
                  </td>
                  {/* Có giờ: "07:30–09:30" đã nói thời lượng; chưa có giờ: ghi số phút */}
                  <td className="slip-nowrap"><strong>{formatTimeRange(s.startTime, s.duration) || `${s.duration} phút`}</strong></td>
                  {notesInTable && (
                    <td className="slip-note-cell">{s.note?.trim() || <span className="slip-faint">—</span>}</td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className="slip-dates">
            <span>Ngày học:</span> {sessions.map((s) => <span key={s.id}>{dateBadge(s)}</span>)}
          </p>
        )
      )}

      {showNotesSection && (
        <section className="slip-block slip-session-notes">
          <h3>Nhận xét từng buổi</h3>
          <ul>
            {notedSessions.map((s) => (
              <li key={s.id}>
                <span className="slip-note-date">
                  {dateBadge(s, true)}
                </span>
                <span>{s.note.trim()}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="slip-total">
        <span className="slip-total-label">Tổng học phí</span>
        <strong>{formatMoney(tuition.totalAmount)}</strong>
      </div>

      {comment?.trim() && (
        <section className="slip-block">
          <h3>Nhận xét chung</h3>
          <p>{comment.trim()}</p>
        </section>
      )}

      {(showQr || showBank) && (
        <section className="slip-pay">
          {showQr && <img src={qrUrl} alt="QR chuyển khoản" className="slip-qr" />}
          {showBank && (
            <div className="slip-pay-info">
              {profile.bankName && <p className="slip-dim">{profile.bankName}</p>}
              <p className="slip-account">{profile.bankAccountNo}</p>
              {profile.bankAccountName && <p>{profile.bankAccountName}</p>}
            </div>
          )}
        </section>
      )}

      {closing?.trim() && <p className="slip-closing">{closing.trim()}</p>}

      <footer className="slip-foot">
        {profile.displayName}
        {profile.phone && ` · ${profile.phone}`}
      </footer>
    </div>
  );
}
