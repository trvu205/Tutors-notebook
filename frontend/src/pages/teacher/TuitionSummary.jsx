/**
 * ============================================================
 * FILE: frontend/src/pages/teacher/TuitionSummary.jsx (Tuition Summary & Billing)
 * ============================================================
 * 🎯 CHỨC NĂNG:
 *    - Bảng tổng hợp thu chi học phí toàn bộ học sinh theo từng tháng:
 *      + Chọn tháng / năm cần xem (MonthPicker, có nút lùi/tiến 1 tháng).
 *      + Tổng quan: số còn phải thu là số chính, kèm đã thu, tổng và thanh tiến độ.
 *      + Danh sách học sinh: cách tính (số buổi × đơn giá), trạng thái, số tiền; người cần thu xếp lên đầu.
 *      + Xác nhận thu / thu thêm ngay tại dòng; hủy xác nhận phải qua hộp thoại vì sẽ mất số tiền đã chốt.
 *      + Nút "Phiếu": Mở TuitionSlipModal xuất phiếu học phí (ảnh PNG / PDF) gửi phụ huynh.
 *      + Nút "Cài đặt phiếu": mở cài đặt tại chỗ, lưu xong giữ nguyên tháng, bộ lọc và phân trang.
 *      + Tìm kiếm học sinh, lọc theo Cần thu / Đã thu / Chưa phát sinh, phân trang.
 *
 * 🔗 MỐI QUAN HỆ & LUỒNG DỮ LIỆU:
 *    - Nhận vào từ: tuitionApi.js (getSummary, setPaid), TuitionSlipModal.jsx, ToastContext.
 *    - Cung cấp cho: Route `/teacher/tuition` trong App.jsx.
 *    - Luồng dữ liệu: Chọn tháng/năm ➔ tuitionApi.getSummary() ➔ Render bảng số liệu ➔ Bấm "Phiếu" mở hộp thoại xuất phiếu học phí.
 * ============================================================
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { tuitionApi } from "../../api/tuitionApi";
import TuitionSlipModal from "./TuitionSlipModal";
import TeacherSettings from "./TeacherSettings";
import Modal from "../../components/Modal";
import ConfirmDialog from "../../components/ConfirmDialog";
import { useToast } from "../../context/ToastContext";
import { usePagination } from "../../hooks/usePagination";
import { IconCheck, IconFile, IconMoney, IconSettings } from "../../components/icons";
import {
  Alert,
  Avatar,
  ButtonSpinner,
  EmptyState,
  LoadingState,
  MonthPicker,
  PageHeader,
  Pagination,
  SearchInput,
  SegmentedControl,
} from "../../components/ui";
import { formatDate, formatMoney, matchesSearch } from "../../utils/format";
import "../../styles/TuitionSummary.css";

// Nhóm của 1 dòng, cũng là thứ tự hiển thị: việc cần làm trước, xong rồi xuống dưới.
const GROUPS = ["due", "noPrice", "paid", "none"];

function groupOf(r) {
  if (r.unbilledSessionCount > 0 || (!r.paid && r.totalAmount > 0)) return "due";
  if (r.paid) return "paid";
  return r.sessionCount > 0 && r.pricePerSession == null ? "noPrice" : "none";
}

// Số tiền còn phải thu của 1 dòng: đã thu rồi thì chỉ còn các buổi dạy thêm
const dueOf = (r) => (r.paid ? r.unbilledAmount : r.totalAmount);

const sortRows = (rows) =>
  [...rows].sort((a, b) => GROUPS.indexOf(groupOf(a)) - GROUPS.indexOf(groupOf(b)));

function calculationText(r) {
  if (r.sessionCount === 0) return "Chưa có buổi đã dạy";
  if (r.pricePerSession != null) return `${r.sessionCount} buổi × ${formatMoney(r.pricePerSession)}`;
  return `${r.sessionCount} buổi${r.paid && r.totalAmount > 0 ? " · nhiều mức giá" : ""}`;
}

function TuitionStatus({ row, group }) {
  if (group === "noPrice") return <span className="tag tag-warning">Chưa đặt giá</span>;
  if (group === "none") return <span className="tag">Chưa phát sinh</span>;
  if (group === "paid") {
    return (
      <>
        <span className="tag tag-success">Đã thu</span>
        {row.paidAt && <span className="tuition-sub num">{formatDate(row.paidAt)}</span>}
      </>
    );
  }
  return (
    <>
      <span className="tag tag-warning">{row.paid ? "Cần thu thêm" : "Chưa thu"}</span>
      {row.paid && <span className="tuition-sub num">{row.unbilledSessionCount} buổi mới</span>}
    </>
  );
}

export default function TuitionSummary() {
  const now = new Date();
  const requestRef = useRef(0);
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [savingId, setSavingId] = useState(null);
  const [slipTarget, setSlipTarget] = useState(null); // row object
  const [showSettings, setShowSettings] = useState(false);
  const [settingsBusy, setSettingsBusy] = useState(false);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all"); // all | due | paid | none
  const [cancelTarget, setCancelTarget] = useState(null); // dòng đang hỏi hủy xác nhận
  const toast = useToast();

  const load = async () => {
    const request = ++requestRef.current;
    setLoading(true);
    setRows([]);
    setSlipTarget(null);
    setCancelTarget(null);
    setError("");
    try {
      const { data } = await tuitionApi.getSummary(year, month);
      if (request === requestRef.current) setRows(sortRows(data)); // chỉ xếp khi tải: dòng vừa bấm không nhảy chỗ
    } catch (err) {
      if (request === requestRef.current) setError(err.response?.data?.message || "Không tải được học phí");
    } finally {
      if (request === requestRef.current) setLoading(false);
    }
  };

  useEffect(() => {
    load();
    const invalidate = () => { requestRef.current++; };
    return invalidate;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [year, month]);

  // paid=true khi đã thu rồi: thu thêm các buổi dạy sau lần chốt
  const handleSetPaid = async (row, paid) => {
    if (savingId !== null) return;
    const request = requestRef.current;
    setSavingId(row.studentId);
    setError("");
    try {
      const { data } = await tuitionApi.setPaid(row.studentId, year, month, paid);
      if (request === requestRef.current) setRows((prev) => prev.map((r) => (r.studentId === row.studentId ? data : r)));
      toast.success(
        data.paid
          ? `Đã ghi nhận thu ${formatMoney(data.totalAmount - (row.paid ? row.totalAmount : 0))} của ${row.studentName}`
          : `Đã hủy trạng thái thu học phí của ${row.studentName}`
      );
    } catch (err) {
      toast.error(err.response?.data?.message || "Cập nhật trạng thái thất bại");
    } finally {
      setCancelTarget(null);
      setSavingId(null);
    }
  };

  const countOf = (group) => rows.filter((r) => groupOf(r) === group).length;
  const dueRows = rows.filter((r) => groupOf(r) === "due");
  const totalCollected = rows.reduce((sum, r) => sum + (r.paid ? r.totalAmount : 0), 0);
  const totalOutstanding = dueRows.reduce((sum, r) => sum + dueOf(r), 0);
  const totalExpected = totalCollected + totalOutstanding;
  const rate = totalExpected > 0 ? Math.round((totalCollected / totalExpected) * 100) : 0;
  const idleCount = countOf("none") + countOf("noPrice");

  const filtered = useMemo(
    () =>
      rows.filter(
        (r) =>
          matchesSearch(query, r.studentName) &&
          (statusFilter === "all" || statusFilter === groupOf(r) || (statusFilter === "none" && groupOf(r) === "noPrice"))
      ),
    [rows, query, statusFilter]
  );
  const pager = usePagination(filtered, 15);

  return (
    <>
      <PageHeader
        title="Học phí"
        description="Tính theo các buổi đã dạy đến hôm nay."
        actions={
          <>
            <MonthPicker
              year={year}
              month={month}
              onChange={(v) => {
                setYear(v.year);
                setMonth(v.month);
              }}
            />
            <button type="button" className="btn" onClick={() => setShowSettings(true)}>
              <IconSettings />
              Cài đặt phiếu
            </button>
          </>
        }
      />

      {error && <Alert>{error}</Alert>}

      <div className="stack">
        {!loading && rows.length > 0 && (
          <section className="panel tuition-summary" aria-label={`Tổng quan học phí tháng ${month}/${year}`}>
            <dl>
              <div className="tuition-summary-main">
                <dt>Còn phải thu</dt>
                <dd className="num">{formatMoney(totalOutstanding)}</dd>
                <dd className="tuition-sub">
                  {dueRows.length > 0 ? `${dueRows.length} học sinh cần thu`
                    : totalCollected > 0 ? "Đã thu đủ" : "Tháng này chưa phát sinh học phí"}
                </dd>
              </div>
              <div>
                <dt>Đã thu</dt>
                <dd className="num">{formatMoney(totalCollected)}</dd>
              </div>
              <div>
                <dt>Tổng học phí</dt>
                <dd className="num">{formatMoney(totalExpected)}</dd>
              </div>
            </dl>
            {totalExpected > 0 && (
              <div className="tuition-rate">
                <div className="progress" role="progressbar" aria-valuenow={rate} aria-valuemin={0} aria-valuemax={100}
                  aria-label="Tỷ lệ thu học phí">
                  <div className="progress-bar" style={{ width: `${rate}%` }} />
                </div>
                <span className="num">Đã thu {rate}%</span>
              </div>
            )}
          </section>
        )}

        <section className="panel">
          {loading ? (
            <LoadingState />
          ) : rows.length === 0 ? (
            <EmptyState
              icon={IconMoney}
              title="Chưa có học sinh nào"
              description="Thêm học sinh và ghi buổi học — học phí sẽ tự tính theo tháng."
              action={
                <Link to="/teacher/students?new=1" className="btn btn-sm">
                  Thêm học sinh
                </Link>
              }
            />
          ) : (
            <>
              <div className="toolbar tuition-toolbar">
                <SearchInput
                  value={query}
                  onChange={(v) => {
                    setQuery(v);
                    pager.setPage(1);
                  }}
                  placeholder="Tìm học sinh"
                />
                <SegmentedControl
                  label="Lọc theo trạng thái"
                  value={statusFilter}
                  onChange={(v) => {
                    setStatusFilter(v);
                    pager.setPage(1);
                  }}
                  options={[
                    { value: "all", label: "Tất cả", count: rows.length },
                    { value: "due", label: "Cần thu", count: dueRows.length },
                    { value: "paid", label: "Đã thu", count: countOf("paid") },
                    ...(idleCount > 0 ? [{ value: "none", label: "Chưa phát sinh", count: idleCount }] : []),
                  ]}
                />
              </div>

              {filtered.length === 0 ? (
                <EmptyState compact title="Không có học sinh phù hợp" description="Thử từ khóa hoặc bộ lọc khác." />
              ) : (
                <ul className="tuition-list">
                  {pager.pageItems.map((r) => {
                    const group = groupOf(r);
                    const saving = savingId === r.studentId;
                    return (
                      <li key={r.studentId} className="tuition-row">
                        <div className="tuition-student">
                          <Avatar name={r.studentName} size="sm" />
                          <div>
                            <Link to={`/teacher/students/${r.studentId}`}>{r.studentName}</Link>
                            <span className="tuition-sub num">
                              {calculationText(r)}
                              {r.upcomingSessionCount > 0 && ` · ${r.upcomingSessionCount} buổi sắp tới`}
                            </span>
                          </div>
                        </div>
                        <div className="tuition-state"><TuitionStatus row={r} group={group} /></div>
                        <div className="tuition-amount num">
                          {group === "none" || group === "noPrice" ? (
                            <span className="text-muted">—</span>
                          ) : (
                            <strong>{formatMoney(group === "due" ? dueOf(r) : r.totalAmount)}</strong>
                          )}
                          {group === "due" && r.paid && (
                            <span className="tuition-sub">Đã thu {formatMoney(r.totalAmount)}</span>
                          )}
                        </div>
                        <div className="tuition-actions">
                          {r.totalAmount > 0 && (
                            <button
                              type="button"
                              className="btn btn-ghost btn-sm"
                              onClick={() => setSlipTarget(r)}
                              aria-label={`Phiếu học phí của ${r.studentName}`}
                              title="Xuất phiếu học phí gửi phụ huynh"
                            >
                              <IconFile />
                              Phiếu
                            </button>
                          )}
                          {group === "due" && (
                            <button
                              type="button"
                              className="btn btn-sm tuition-collect"
                              disabled={savingId !== null}
                              onClick={() => handleSetPaid(r, true)}
                              aria-label={`${r.paid ? "Thu thêm" : "Xác nhận thu"} học phí của ${r.studentName}`}
                            >
                              {saving ? <ButtonSpinner /> : <IconCheck />}
                              {r.paid ? "Thu thêm" : "Xác nhận thu"}
                            </button>
                          )}
                          {group === "paid" && (
                            <button
                              type="button"
                              className="btn btn-ghost btn-sm tuition-cancel"
                              disabled={savingId !== null}
                              onClick={() => setCancelTarget(r)}
                              aria-label={`Hủy xác nhận thu của ${r.studentName}`}
                            >
                              Hủy xác nhận
                            </button>
                          )}
                          {group === "noPrice" && (
                            <Link to={`/teacher/students/${r.studentId}`} className="btn btn-sm">Đặt giá</Link>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
              <Pagination {...pager} onChange={pager.setPage} />
            </>
          )}
        </section>
      </div>

      {showSettings && <Modal title="Cài đặt phiếu học phí" size="wide" busy={settingsBusy} onClose={() => setShowSettings(false)}>
        <TeacherSettings embedded returnLabel="quay lại học phí" onBusyChange={setSettingsBusy}
          onCancel={() => setShowSettings(false)} onSaved={() => setShowSettings(false)} />
      </Modal>}

      {cancelTarget && (
        <ConfirmDialog
          title="Hủy xác nhận đã thu?"
          message={`Khoản ${formatMoney(cancelTarget.totalAmount)} của ${cancelTarget.studentName} sẽ chuyển về chưa thu và được tính lại theo giá hiện tại.`}
          confirmLabel="Chuyển về chưa thu"
          danger
          loading={savingId !== null}
          onConfirm={() => handleSetPaid(cancelTarget, false)}
          onCancel={() => setCancelTarget(null)}
        />
      )}

      {slipTarget && (
        <TuitionSlipModal
          studentId={slipTarget.studentId}
          studentName={slipTarget.studentName}
          month={month}
          year={year}
          onClose={() => setSlipTarget(null)}
        />
      )}
    </>
  );
}
