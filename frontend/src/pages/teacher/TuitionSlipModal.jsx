/**
 * ============================================================
 * FILE: frontend/src/pages/teacher/TuitionSlipModal.jsx (Xuất phiếu học phí)
 * ============================================================
 * 🎯 CHỨC NĂNG:
 *    - Hộp thoại tạo phiếu học phí cho 1 học sinh / 1 tháng: chọn mẫu (Gọn / Chi tiết), sửa tiêu đề,
 *      bật/tắt từng phần, viết nhận xét và câu kết, xem trước trực tiếp.
 *    - Xuất: tải ảnh PNG (gửi Zalo), sao chép ảnh vào clipboard, in / lưu PDF (window.print).
 *    - Chặn xuất khi thiếu SĐT giáo viên hoặc thiếu cả QR lẫn số tài khoản (phiếu chưa thu tiền),
 *      mở cài đặt ngay trong hộp thoại rồi quay lại phiếu. Phiếu chỉ liệt kê các buổi được tính tiền
 *      (buổi sau hôm nay không nằm trong phiếu).
 *    - Nhớ mẫu + các tùy chọn bật/tắt theo giáo viên; nhớ tiêu đề / nhận xét / câu kết theo
 *      từng học sinh-tháng (localStorage, chỉ là bản nháp tiện lợi).
 *
 * 🔗 MỐI QUAN HỆ & LUỒNG DỮ LIỆU:
 *    - Nhận vào từ: tuitionApi.getForStudent, sessionApi.getAllForStudent, studentApi.getById,
 *      paymentProfileApi (get, getQr), components/TuitionSlip.jsx, html-to-image, Modal, AuthContext, ToastContext.
 *    - Cung cấp cho: TuitionSummary.jsx (nút "Phiếu" từng dòng), TuitionTab.jsx (hồ sơ học sinh).
 *    - Luồng: 4 API song song ➔ lọc buổi học trong tháng ➔ TuitionSlip xem trước ➔ html-to-image ➔ PNG / clipboard; portal ➔ in.
 * ============================================================
 */
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router-dom";
import { getFontEmbedCSS, toBlob } from "html-to-image";
import { tuitionApi } from "../../api/tuitionApi";
import { sessionApi } from "../../api/sessionApi";
import { studentApi } from "../../api/studentApi";
import { paymentProfileApi } from "../../api/paymentProfileApi";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import Modal from "../../components/Modal";
import TuitionSlip from "../../components/TuitionSlip";
import TeacherSettings from "./TeacherSettings";
import { IconCopy, IconDownload, IconFile } from "../../components/icons";
import { Alert, ButtonSpinner, LoadingState, SegmentedControl } from "../../components/ui";
import { toTransferText } from "../../utils/format";

const OPTION_LABELS = [
  ["subjects", "Môn học"],
  ["hours", "Tổng số giờ"],
  ["sessionList", "Danh sách buổi học"],
  ["sessionNotes", "Nhận xét từng buổi"],
  ["unitPrice", "Học phí mỗi buổi"],
  ["qr", "Mã QR chuyển khoản"],
  ["bank", "Số tài khoản ngân hàng"],
];
const DEFAULT_PREFS = {
  template: "compact",
  options: {
    subjects: true, hours: false, sessionList: true, sessionNotes: true,
    unitPrice: true, qr: true, bank: true,
  },
};

function readJson(key, fallback) {
  try {
    const value = JSON.parse(localStorage.getItem(key));
    return value && typeof value === "object" ? value : fallback;
  } catch {
    return fallback;
  }
}

function writeJson(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // localStorage đầy / bị chặn: bỏ qua, bản nháp chỉ để tiện
  }
}

// Nhúng trực tiếp QR đã tải có xác thực: html-to-image không phải fetch lại
// blob: URL (bị connect-src của bản production chặn).
function qrDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error || new Error("Không đọc được ảnh QR"));
    reader.readAsDataURL(blob);
  });
}

const CAPTURE_ERROR = "Không tạo được ảnh phiếu. Vui lòng thử lại hoặc dùng “In / PDF”.";

export default function TuitionSlipModal({ studentId, studentName, year, month, onClose }) {
  const { auth } = useAuth();
  const toast = useToast();
  const slipRef = useRef(null);
  const fontCssRef = useRef(null);
  const prefsKey = `tutor_slip_prefs:${auth.userId}`;
  const draftKey = `tutor_slip_draft:${auth.userId}:${studentId}:${year}-${month}`;

  const [data, setData] = useState(null);
  const [qrUrl, setQrUrl] = useState(null);
  const [error, setError] = useState("");
  const [editingSettings, setEditingSettings] = useState(false);
  const [settingsBusy, setSettingsBusy] = useState(false);
  const [refreshVersion, setRefreshVersion] = useState(0);
  const [exporting, setExporting] = useState(null); // "png" | "copy" | null
  const [prefs, setPrefs] = useState(() => {
    const saved = readJson(prefsKey, DEFAULT_PREFS);
    return {
      template: saved.template === "detail" ? "detail" : "compact",
      options: Object.fromEntries(
        Object.entries(DEFAULT_PREFS.options).map(([key, value]) => [key, saved.options?.[key] ?? value]),
      ),
    };
  });
  // closing = null -> dùng câu kết mặc định trong Cài đặt
  const [draft, setDraft] = useState(() => ({
    title: `HỌC PHÍ THÁNG ${month}/${year}`,
    comment: "",
    closing: null,
    ...readJson(draftKey, {}),
  }));

  useEffect(() => {
    let cancelled = false;
    const prefix = `${year}-${String(month).padStart(2, "0")}`;
    Promise.all([
      tuitionApi.getForStudent(studentId, year, month),
      sessionApi.getAllForStudent(studentId),
      studentApi.getById(studentId),
      paymentProfileApi.get(),
    ])
      .then(async ([tuition, sessions, student, profile]) => {
        if (cancelled) return;
        let url = null;
        if (profile.data.hasQr) {
          try {
            const { data: blob } = await paymentProfileApi.getQr();
            url = await qrDataUrl(blob);
          } catch {
            url = null; // ảnh QR lỗi không chặn phiếu — chỉ ẩn phần QR
          }
        }
        if (cancelled) return;
        const monthSessions = sessions.data
          .filter((s) => s.sessionDate?.startsWith(prefix))
          .sort((a, b) => a.sessionDate.localeCompare(b.sessionDate) || String(a.startTime ?? "").localeCompare(String(b.startTime ?? "")))
          // Khớp với số buổi backend tính tiền: các buổi sớm nhất trong tháng (đã dạy, hoặc đã chốt thu)
          .slice(0, tuition.data.sessionCount);
        setQrUrl(url);
        setData({ tuition: tuition.data, sessions: monthSessions, student: student.data, profile: profile.data });
      })
      .catch((err) => !cancelled && setError(err.response?.data?.message || "Không tải được dữ liệu phiếu học phí"));
    return () => {
      cancelled = true;
    };
  }, [studentId, year, month, refreshVersion]);

  useEffect(() => writeJson(prefsKey, prefs), [prefsKey, prefs]);

  const setOption = (key, value) => setPrefs((p) => ({ ...p, options: { ...p.options, [key]: value } }));
  // Chỉ lưu nháp khi giáo viên thực sự sửa — tránh tích tụ khóa localStorage cho mọi phiếu từng mở
  const setDraftField = (key, value) =>
    setDraft((d) => {
      const next = { ...d, [key]: value };
      writeJson(draftKey, next);
      return next;
    });

  const profile = data?.profile;
  const tuition = data?.tuition;
  const closing = draft.closing ?? profile?.closingNote ?? "";
  const needsPayment = tuition && !tuition.paid && tuition.totalAmount > 0;
  const missingPhone = profile && !profile.phone;
  const missingPayment = needsPayment && !qrUrl && !profile.bankAccountNo;
  const blocked = Boolean(missingPhone || missingPayment);
  const fileName = `hoc-phi-T${month}-${year}-${toTransferText(studentName).toLowerCase().replace(/ /g, "-") || studentId}.png`;

  const capture = async () => {
    const node = slipRef.current;
    if (!node) throw new Error("Phiếu chưa sẵn sàng");
    await document.fonts.ready;
    // Chờ QR giải mã xong, kể cả khi người dùng bấm xuất ngay sau khi mở phiếu.
    await Promise.all(Array.from(node.querySelectorAll("img"), (img) => img.decode()));
    if (fontCssRef.current == null) {
      // Nhúng font Inter 1 lần rồi dùng lại; lỗi mạng thì chụp bằng font hệ thống
      fontCssRef.current = await getFontEmbedCSS(node).catch(() => "");
    }
    const blob = await toBlob(node, { pixelRatio: 2, backgroundColor: "#ffffff", fontEmbedCSS: fontCssRef.current });
    if (!blob) throw new Error("empty");
    return blob;
  };

  const handleDownload = async () => {
    setExporting("png");
    try {
      const url = URL.createObjectURL(await capture());
      const a = document.createElement("a");
      a.href = url;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
      toast.success("Đã tải ảnh phiếu học phí");
    } catch {
      toast.error(CAPTURE_ERROR);
    } finally {
      setExporting(null);
    }
  };

  const handleCopy = async () => {
    setExporting("copy");
    let captureError = null;
    const imagePromise = capture().catch((err) => { captureError = err; throw err; });
    // Clipboard có thể từ chối ngay trong khi ảnh vẫn đang được tạo.
    // Luôn xử lý rejection của cả hai tác vụ, không báo nhầm lỗi tạo ảnh thành lỗi quyền.
    imagePromise.catch(() => {});
    try {
      // Truyền Promise vào ClipboardItem để Safari không mất "user gesture" trong lúc chờ chụp ảnh
      await navigator.clipboard.write([new ClipboardItem({ "image/png": imagePromise })]);
      toast.success("Đã sao chép ảnh — dán (Ctrl+V) vào Zalo để gửi phụ huynh");
    } catch (err) {
      await imagePromise.catch(() => {});
      toast.error(captureError ? CAPTURE_ERROR : err?.name === "NotAllowedError"
        ? "Trình duyệt chưa cho phép sao chép ảnh. Hãy cấp quyền hoặc dùng “Tải ảnh PNG”."
        : "Không sao chép được ảnh. Hãy dùng “Tải ảnh PNG”.");
    } finally {
      setExporting(null);
    }
  };

  const slipProps = data && {
    template: prefs.template,
    options: prefs.options,
    title: draft.title.trim() || `HỌC PHÍ THÁNG ${month}/${year}`,
    tuition,
    sessions: data.sessions,
    student: data.student,
    profile,
    qrUrl,
    comment: draft.comment,
    closing,
  };
  const canCopy = typeof window !== "undefined" && "ClipboardItem" in window && navigator.clipboard?.write;

  const returnToSlip = () => {
    // QR được lưu ngay khi tải/gỡ, nên cả nút quay lại cũng cần tải dữ liệu mới.
    setData(null);
    setQrUrl(null);
    setError("");
    setRefreshVersion((v) => v + 1);
    setEditingSettings(false);
  };

  if (editingSettings) return <Modal title={`Cài đặt phiếu · ${studentName} · T${month}/${year}`}
    size="wide" busy={settingsBusy} onClose={returnToSlip}>
    <TeacherSettings embedded onBusyChange={setSettingsBusy} onCancel={returnToSlip} onSaved={returnToSlip} />
  </Modal>;

  return (
    <Modal title={`Phiếu học phí · ${studentName} · T${month}/${year}`} size="xl" busy={exporting !== null} onClose={onClose}>
      {error ? (
        <Alert>{error}</Alert>
      ) : !data ? (
        <LoadingState />
      ) : (
        <>
          <div className="slip-layout">
            <div className="slip-controls">
              {missingPhone && (
                <Alert tone="warning">
                  Chưa có số điện thoại giáo viên. <button type="button" className="link-btn" onClick={() => setEditingSettings(true)}>Mở Cài đặt</button>
                </Alert>
              )}
              {missingPayment && (
                <Alert tone="warning">
                  Chưa có ảnh QR hoặc số tài khoản để phụ huynh chuyển khoản.{" "}
                  <button type="button" className="link-btn" onClick={() => setEditingSettings(true)}>Mở Cài đặt</button>
                </Alert>
              )}
              {!tuition.paid && tuition.upcomingSessionCount > 0 && (
                <Alert tone="info">
                  Tháng này còn {tuition.upcomingSessionCount} buổi sau hôm nay — chưa tính vào phiếu.
                </Alert>
              )}
              {!tuition.paid && tuition.pricePerSession == null && (
                <Alert tone="info">
                  Học sinh chưa đặt học phí mỗi buổi nên tổng là 0 đ.{" "}
                  <Link to={`/teacher/students/${studentId}`}>Sửa thông tin học sinh</Link>
                </Alert>
              )}

              <div className="field">
                <span className="field-label">Mẫu phiếu</span>
                <SegmentedControl
                  label="Mẫu phiếu"
                  value={prefs.template}
                  onChange={(v) => setPrefs((p) => ({ ...p, template: v }))}
                  options={[
                    { value: "compact", label: "Gọn" },
                    { value: "detail", label: "Chi tiết" },
                  ]}
                />
              </div>
              <div className="field">
                <label className="field-label" htmlFor="slip-title">Tiêu đề</label>
                <input id="slip-title" className="input" maxLength={80} value={draft.title}
                  onChange={(e) => setDraftField("title", e.target.value)} />
              </div>
              <fieldset className="field slip-options">
                <legend className="field-label">Hiển thị trên phiếu</legend>
                {OPTION_LABELS.map(([key, label]) => {
                  const disabled = key === "qr" && !qrUrl;
                  return (
                    <label key={key} className="checkbox">
                      <input type="checkbox" checked={prefs.options[key] && !disabled} disabled={disabled}
                        onChange={(e) => setOption(key, e.target.checked)} />
                      {label}
                      {disabled && <span className="text-faint">(chưa tải ảnh)</span>}
                    </label>
                  );
                })}
              </fieldset>
              <div className="field">
                <label className="field-label" htmlFor="slip-comment">
                  Nhận xét chung<span className="opt">không bắt buộc</span>
                </label>
                <textarea id="slip-comment" className="textarea" maxLength={600} value={draft.comment}
                  placeholder="VD: Tháng này con tiến bộ phần hình học, cần luyện thêm bài tập về nhà."
                  onChange={(e) => setDraftField("comment", e.target.value)} />
              </div>
              <div className="field">
                <label className="field-label" htmlFor="slip-closing">
                  Câu kết<span className="opt">không bắt buộc</span>
                </label>
                <textarea id="slip-closing" className="textarea" maxLength={500} value={closing}
                  onChange={(e) => setDraftField("closing", e.target.value)} />
              </div>
            </div>

            <div className="slip-preview" aria-label="Xem trước phiếu học phí">
              <TuitionSlip ref={slipRef} {...slipProps} />
            </div>
          </div>

          <div className="modal-actions">
            <button type="button" className="btn" onClick={() => setEditingSettings(true)} disabled={exporting !== null}>
              Cài đặt phiếu
            </button>
            <button type="button" className="btn" onClick={onClose} disabled={exporting !== null}>
              Đóng
            </button>
            <button type="button" className="btn" onClick={() => window.print()} disabled={blocked || exporting !== null}>
              <IconFile />
              In / PDF
            </button>
            {canCopy && (
              <button type="button" className="btn" onClick={handleCopy} disabled={blocked || exporting !== null}>
                {exporting === "copy" ? <ButtonSpinner /> : <IconCopy />}
                Sao chép ảnh
              </button>
            )}
            <button type="button" className="btn btn-primary" onClick={handleDownload} disabled={blocked || exporting !== null}>
              {exporting === "png" ? <ButtonSpinner /> : <IconDownload />}
              {exporting === "png" ? "Đang tạo ảnh..." : "Tải ảnh PNG"}
            </button>
          </div>

          {/* Bản in: nằm ngoài #root để @media print ẩn toàn bộ ứng dụng, chỉ in phiếu */}
          {createPortal(
            <div className="slip-print-root">
              <TuitionSlip {...slipProps} />
            </div>,
            document.body
          )}
        </>
      )}
    </Modal>
  );
}
