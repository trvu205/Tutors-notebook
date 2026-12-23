import { useEffect, useRef, useState } from "react";
import { tuitionApi } from "../../api/tuitionApi";
import TuitionSlipModal from "./TuitionSlipModal";
import { useToast } from "../../context/ToastContext";
import { IconCheck, IconFile } from "../../components/icons";
import { Alert, ButtonSpinner, LoadingState, MonthPicker } from "../../components/ui";
import { formatDateTime, formatMoney } from "../../utils/format";


export default function TuitionTab({ studentId }) {
  const now = new Date();
  const requestRef = useRef(0);
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [tuition, setTuition] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [showSlip, setShowSlip] = useState(false);
  const toast = useToast();

  const load = async () => {
    const request = ++requestRef.current;
    setLoading(true);
    setTuition(null);
    setShowSlip(false);
    setError("");
    try {
      const { data } = await tuitionApi.getForStudent(studentId, year, month);
      if (request === requestRef.current) setTuition(data);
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
  }, [studentId, year, month]);

  // paid=true khi đã thu rồi: thu thêm các buổi dạy sau lần chốt
  const handleSetPaid = async (paid) => {
    if (saving || !tuition) return;
    const request = requestRef.current;
    setSaving(true);
    setError("");
    try {
      const { data } = await tuitionApi.setPaid(studentId, year, month, paid);
      if (request === requestRef.current) setTuition(data);
      toast.success(data.paid ? "Đã ghi nhận thu học phí!" : "Đã chuyển về trạng thái chưa thu");
    } catch (err) {
      toast.error(err.response?.data?.message || "Cập nhật trạng thái thất bại");
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="panel tuition-panel">
      <div className="panel-header">
        <h2 className="panel-title">
          Học phí tháng {month}/{year}
        </h2>
        <MonthPicker
          year={year}
          month={month}
          onChange={(v) => {
            setYear(v.year);
            setMonth(v.month);
          }}
        />
      </div>

      {error && (
        <div className="panel-body">
          <Alert>{error}</Alert>
        </div>
      )}

      {loading ? (
        <LoadingState />
      ) : tuition ? (
        <>
          <dl className="summary-list">
            <div>
              <dt>{tuition.paid ? "Số buổi đã thu" : "Số buổi đã dạy"}</dt>
              <dd className="num">
                {tuition.sessionCount} buổi
                {!tuition.paid && tuition.upcomingSessionCount > 0 && (
                  <span className="text-xs text-muted summary-note">
                    Còn {tuition.upcomingSessionCount} buổi sắp tới, chưa tính tiền
                  </span>
                )}
              </dd>
            </div>
            <div>
              <dt>Học phí mỗi buổi</dt>
              <dd className="num">
                {tuition.pricePerSession != null ? (
                  formatMoney(tuition.pricePerSession)
                ) : (
                  <span className="text-muted">
                    {tuition.paid && tuition.totalAmount > 0 ? "Nhiều mức giá" : "Chưa đặt — sửa trong thông tin học sinh"}
                  </span>
                )}
              </dd>
            </div>
            <div className="summary-total">
              <dt>Tổng học phí</dt>
              <dd className="num">{formatMoney(tuition.totalAmount)}</dd>
            </div>
            <div>
              <dt>Trạng thái</dt>
              <dd>
                <span className={`status ${tuition.paid ? "status-success" : "status-warning"}`}>
                  {tuition.paid ? "Đã thu" : "Chưa thu"}
                </span>
                {tuition.paid && tuition.paidAt && (
                  <span className="text-xs text-muted num summary-note">lúc {formatDateTime(tuition.paidAt)}</span>
                )}
                {tuition.unbilledSessionCount > 0 && (
                  <span className="text-xs text-muted num summary-note">
                    Dạy thêm {tuition.unbilledSessionCount} buổi sau khi thu · {formatMoney(tuition.unbilledAmount)}
                  </span>
                )}
              </dd>
            </div>
          </dl>
          <div className="panel-footer panel-actions">
            {tuition.totalAmount > 0 && (
              <button type="button" className="btn" onClick={() => setShowSlip(true)}>
                <IconFile />
                Xuất phiếu học phí
              </button>
            )}
            {tuition.unbilledSessionCount > 0 && (
              <button type="button" className="btn btn-primary" disabled={saving} onClick={() => handleSetPaid(true)}>
                <IconCheck />
                Thu thêm {tuition.unbilledSessionCount} buổi
              </button>
            )}
            <button
              type="button"
              className={`btn ${tuition.paid ? "" : "btn-primary"}`}
              disabled={saving}
              onClick={() => handleSetPaid(!tuition.paid)}
            >
              {saving ? <ButtonSpinner /> : !tuition.paid && <IconCheck />}
              {saving ? "Đang lưu..." : tuition.paid ? "Hủy xác nhận đã thu" : "Xác nhận đã thu"}
            </button>
          </div>
        </>
      ) : null}

      {showSlip && tuition && (
        <TuitionSlipModal
          studentId={studentId}
          studentName={tuition.studentName}
          month={month}
          year={year}
          onClose={() => setShowSlip(false)}
        />
      )}
    </section>
  );
}
