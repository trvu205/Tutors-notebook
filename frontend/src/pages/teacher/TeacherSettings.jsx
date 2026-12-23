/**
 * ============================================================
 * FILE: frontend/src/pages/teacher/TeacherSettings.jsx (Cài đặt phiếu học phí)
 * ============================================================
 * 🎯 CHỨC NĂNG:
 *    - Giáo viên khai báo thông tin in trên phiếu học phí: tên hiển thị, SĐT, ngân hàng,
 *      số tài khoản, chủ tài khoản, câu kết mặc định.
 *    - Tải lên ảnh QR chuyển khoản lưu từ app ngân hàng (QR tĩnh, không gắn số tiền — phụ huynh
 *      tự nhập số tiền nên có thể chuyển dư để bo cho giáo viên). Xem trước, thay, gỡ ảnh.
 *    - Chọn ảnh xong mở QrCropModal để cắt đúng vùng mã QR (ảnh chụp cả màn hình app làm mã QR
 *      trên phiếu bị nhỏ); "Cắt lại" để cắt ảnh đang dùng.
 *    - Lần đầu mở: nếu server chưa có tài khoản ngân hàng mà trình duyệt còn cấu hình cũ của
 *      hộp thoại VietQR (localStorage), tự điền sẵn để giáo viên chỉ cần bấm Lưu.
 *
 * 🔗 MỐI QUAN HỆ & LUỒNG DỮ LIỆU:
 *    - Nhận vào từ: paymentProfileApi.js, AuthContext (userId cho khóa localStorage cũ), ToastContext.
 *    - Cung cấp cho: Route `/teacher/settings` (App.jsx); mở từ menu tài khoản, trang Học phí
 *      và hộp thoại Phiếu học phí khi còn thiếu thông tin.
 *    - Luồng: Form ➔ paymentProfileApi.update / uploadQr ➔ BE lưu bảng teachers ➔ TuitionSlipModal đọc lại.
 * ============================================================
 */
import { useEffect, useId, useRef, useState } from "react";
import { paymentProfileApi } from "../../api/paymentProfileApi";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import ConfirmDialog from "../../components/ConfirmDialog";
import QrCropModal from "../../components/QrCropModal";
import { IconEdit, IconQr, IconTrash, IconUpload } from "../../components/icons";
import { Alert, ButtonSpinner, LoadingState, PageHeader } from "../../components/ui";

const BANK_SUGGESTIONS = [
  "MB Bank", "Vietcombank", "Techcombank", "VPBank", "ACB", "BIDV",
  "VietinBank", "TPBank", "Sacombank", "VIB", "Agribank", "MoMo",
];
// Mã ngân hàng của hộp thoại VietQR cũ (lưu trong localStorage) -> tên hiển thị
const LEGACY_BANK_NAMES = {
  MB: "MB Bank", VCB: "Vietcombank", TCB: "Techcombank", VPB: "VPBank", ACB: "ACB",
  BIDV: "BIDV", ICB: "VietinBank", TPB: "TPBank", STB: "Sacombank", VIB: "VIB",
};
const MAX_QR_BYTES = 2 * 1024 * 1024;

const EMPTY = { displayName: "", phone: "", bankName: "", bankAccountNo: "", bankAccountName: "", closingNote: "" };

function readLegacyBank(userId) {
  try {
    const saved = JSON.parse(localStorage.getItem(`tutor_bank_config:${userId}`));
    if (!saved?.accountNo) return null;
    return {
      bankName: LEGACY_BANK_NAMES[saved.bankCode] || "",
      bankAccountNo: saved.accountNo,
      bankAccountName: saved.accountName || "",
    };
  } catch {
    return null;
  }
}

// Dùng độc lập hoặc trong hộp thoại, để giữ nguyên ngữ cảnh phiếu/học phí của trang gọi.
export default function TeacherSettings({ embedded = false, onSaved, onCancel, onBusyChange, returnLabel = "quay lại phiếu" }) {
  const { auth } = useAuth();
  const toast = useToast();
  const fileRef = useRef(null);
  const formId = useId();
  const [form, setForm] = useState(EMPTY);
  const [hasQr, setHasQr] = useState(false);
  const [qrUrl, setQrUrl] = useState(null);
  const [qrLoading, setQrLoading] = useState(false);
  const [qrError, setQrError] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [prefilled, setPrefilled] = useState(false);
  const [qrVersion, setQrVersion] = useState(0);
  const [cropSrc, setCropSrc] = useState(null); // { url, file } — file null khi cắt lại ảnh đang dùng // tăng sau mỗi lần thay ảnh để tải lại preview

  const busy = saving || uploading || removing || Boolean(cropSrc) || confirmRemove;
  useEffect(() => {
    onBusyChange?.(busy);
    return () => onBusyChange?.(false);
  }, [busy, onBusyChange]);

  useEffect(() => {
    let cancelled = false;
    paymentProfileApi
      .get()
      .then(({ data }) => {
        if (cancelled) return;
        const next = Object.fromEntries(Object.keys(EMPTY).map((k) => [k, data[k] ?? ""]));
        const legacy = !next.bankAccountNo && readLegacyBank(auth.userId);
        if (legacy) {
          Object.assign(next, legacy);
          setPrefilled(true);
        }
        setForm(next);
        setHasQr(data.hasQr);
      })
      .catch((err) => !cancelled && setError(err.response?.data?.message || "Không tải được cài đặt"))
      .finally(() => !cancelled && setLoading(false));
    return () => { cancelled = true; };
  }, [auth.userId]);

  // Ảnh QR cần JWT nên tải qua axios rồi tạo blob URL; thu hồi URL cũ khi đổi ảnh / rời trang
  useEffect(() => {
    setQrError(false);
    setQrLoading(hasQr);
    if (!hasQr) return;
    let url = null;
    let cancelled = false;
    paymentProfileApi
      .getQr()
      .then(({ data }) => {
        if (cancelled) return;
        url = URL.createObjectURL(data);
        setQrUrl(url);
      })
      .catch(() => { if (!cancelled) { setQrUrl(null); setQrError(true); } })
      .finally(() => { if (!cancelled) setQrLoading(false); });
    return () => {
      cancelled = true;
      if (url) URL.revokeObjectURL(url);
      setQrUrl(null);
    };
  }, [hasQr, qrVersion]);

  const handleChange = (e) => setForm((f) => ({ ...f, [e.target.name]: e.target.value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (busy) return;
    setSaving(true);
    setError("");
    try {
      await paymentProfileApi.update(form);
      if (prefilled) localStorage.removeItem(`tutor_bank_config:${auth.userId}`);
      setPrefilled(false);
      toast.success("Đã lưu thông tin phiếu học phí");
      onSaved?.();
    } catch (err) {
      // Lỗi validate trả về { errors: { field: message } } — hiện lỗi cụ thể thay vì "Dữ liệu không hợp lệ"
      const fieldErrors = err.response?.data?.errors;
      setError((fieldErrors && Object.values(fieldErrors)[0]) || err.response?.data?.message || "Lưu thất bại, vui lòng thử lại");
    } finally {
      setSaving(false);
    }
  };

  const handlePickFile = (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!/\.(png|jpe?g)$/i.test(file.name)) {
      toast.error("Ảnh QR phải là file PNG hoặc JPG");
      return;
    }
    // Chưa kiểm tra 2MB ở đây: ảnh lớn sau khi cắt thường nhỏ đi nhiều
    setCropSrc({ url: URL.createObjectURL(file), file });
  };

  const closeCrop = () => {
    if (cropSrc?.file) URL.revokeObjectURL(cropSrc.url); // URL của ảnh đang dùng do effect preview quản lý
    setCropSrc(null);
  };

  const uploadQr = async (file) => {
    if (file.size > MAX_QR_BYTES) {
      toast.error("Ảnh QR tối đa 2MB — hãy cắt nhỏ vùng mã QR");
      return;
    }
    setUploading(true);
    try {
      await paymentProfileApi.uploadQr(file);
      closeCrop();
      setHasQr(true);
      setQrVersion((v) => v + 1);
      toast.success("Đã cập nhật ảnh QR");
    } catch (err) {
      toast.error(err.response?.data?.message || "Tải ảnh thất bại");
    } finally {
      setUploading(false);
    }
  };

  const handleRemoveQr = async () => {
    setRemoving(true);
    try {
      await paymentProfileApi.deleteQr();
      setHasQr(false);
      setConfirmRemove(false);
      toast.success("Đã gỡ ảnh QR");
    } catch (err) {
      toast.error(err.response?.data?.message || "Gỡ ảnh thất bại");
    } finally {
      setRemoving(false);
    }
  };

  if (loading) return <LoadingState />;

  return (
    <>
      {!embedded && <PageHeader
        title="Cài đặt phiếu học phí"
        description="Thông tin này in trên phiếu học phí gửi phụ huynh."
      />}

      <div className="grid-main-aside payment-settings-grid">
        <section className="panel">
          <div className="panel-header">
            <h2 className="panel-title">Thông tin giáo viên & tài khoản</h2>
          </div>
          <form id={formId} className="form panel-body" onSubmit={handleSubmit}>
            {error && <Alert>{error}</Alert>}
            {prefilled && (
              <Alert tone="info">Đã điền sẵn tài khoản ngân hàng bạn lưu trước đây trên trình duyệt này. Bấm “Lưu” để giữ lại.</Alert>
            )}
            <div className="form-grid">
              <div className="field">
                <label className="field-label" htmlFor="pp-name">
                  Tên hiển thị <span className="req">*</span>
                </label>
                <input id="pp-name" name="displayName" className="input" value={form.displayName}
                  onChange={handleChange} maxLength={100} placeholder="VD: Cô Lan" required />
              </div>
              <div className="field">
                <label className="field-label" htmlFor="pp-phone">
                  Số điện thoại <span className="req">*</span>
                </label>
                <input id="pp-phone" name="phone" type="tel" className="input num" value={form.phone}
                  onChange={handleChange} pattern="[0-9+\-\s]{8,15}" placeholder="VD: 0912 345 678" required />
              </div>
              <div className="field span-2">
                <label className="field-label" htmlFor="pp-bank">
                  Ngân hàng<span className="opt">không bắt buộc</span>
                </label>
                <input id="pp-bank" name="bankName" className="input" list="pp-bank-list" value={form.bankName}
                  onChange={handleChange} maxLength={100} placeholder="VD: Vietcombank" />
                <datalist id="pp-bank-list">
                  {BANK_SUGGESTIONS.map((b) => <option key={b} value={b} />)}
                </datalist>
              </div>
              <div className="field">
                <label className="field-label" htmlFor="pp-account">Số tài khoản</label>
                <input id="pp-account" name="bankAccountNo" className="input num" value={form.bankAccountNo}
                  onChange={handleChange} pattern="[0-9A-Za-z\-\s]{4,30}" inputMode="numeric" />
              </div>
              <div className="field">
                <label className="field-label" htmlFor="pp-holder">Chủ tài khoản</label>
                <input id="pp-holder" name="bankAccountName" className="input" value={form.bankAccountName}
                  onChange={handleChange} maxLength={100} placeholder="VD: NGUYEN THI LAN" />
              </div>
              <div className="field span-2">
                <label className="field-label" htmlFor="pp-closing">
                  Câu kết mặc định<span className="opt">không bắt buộc</span>
                </label>
                <textarea id="pp-closing" name="closingNote" className="textarea" value={form.closingNote}
                  onChange={handleChange} maxLength={500}
                  placeholder="VD: Cảm ơn phụ huynh đã tin tưởng. Mọi thắc mắc xin liên hệ số điện thoại trên." />
                <span className="field-hint">Có thể sửa riêng cho từng phiếu khi xuất.</span>
              </div>
            </div>
          </form>
        </section>

        <section className="panel">
          <div className="panel-header">
            <h2 className="panel-title">Ảnh QR chuyển khoản</h2>
          </div>
          <div className="panel-body stack-sm">
            <div className="qr-upload-preview">
              {hasQr && qrUrl && !qrError ? (
                <img src={qrUrl} alt="Ảnh QR chuyển khoản" onError={() => setQrError(true)} />
              ) : (
                <span className="qr-upload-empty">
                  <IconQr />
                  <span role="status">{qrError ? "Không tải được ảnh QR" : qrLoading ? "Đang tải ảnh…" : "Chưa có ảnh QR"}</span>
                  {qrError && <button type="button" className="btn btn-sm" onClick={() => setQrVersion((v) => v + 1)}>Tải lại ảnh</button>}
                </span>
              )}
            </div>
            <p className="text-sm text-muted">
              Mở app ngân hàng ➔ “Mã QR nhận tiền” ➔ lưu ảnh rồi tải lên đây. QR không gắn số tiền nên
              phụ huynh tự nhập số tiền khi chuyển. PNG hoặc JPG. Chọn ảnh xong sẽ có bước cắt
              chỉ lấy ô mã QR để mã hiện to, dễ quét trên phiếu.
            </p>
            <input ref={fileRef} type="file" accept="image/png,image/jpeg" hidden onChange={handlePickFile} />
            <div className="panel-actions">
              <button type="button" className="btn" disabled={busy} onClick={() => fileRef.current?.click()}>
                {uploading ? <ButtonSpinner /> : <IconUpload />}
                {uploading ? "Đang tải..." : hasQr ? "Thay ảnh" : "Tải ảnh QR"}
              </button>
              {hasQr && qrUrl && !qrError && (
                <button type="button" className="btn" disabled={busy} onClick={() => setCropSrc({ url: qrUrl, file: null })}>
                  <IconEdit />
                  Cắt lại
                </button>
              )}
              {hasQr && (
                <button type="button" className="btn btn-danger-text" disabled={busy} onClick={() => setConfirmRemove(true)}>
                  <IconTrash />
                  Gỡ ảnh
                </button>
              )}
            </div>
          </div>
        </section>
      </div>

      <div className={embedded ? "modal-actions" : "form-actions payment-settings-actions"}>
        {onCancel && <button type="button" className="btn" disabled={busy} onClick={onCancel}>
          {returnLabel === "quay lại phiếu" ? "Quay lại phiếu" : "Quay lại học phí"}
        </button>}
        <button type="submit" form={formId} className="btn btn-primary" disabled={busy}>
          {saving && <ButtonSpinner />}
          {saving ? "Đang lưu..." : onSaved ? `Lưu và ${returnLabel}` : "Lưu"}
        </button>
      </div>

      {cropSrc && (
        <QrCropModal
          src={cropSrc.url}
          busy={uploading}
          onCancel={closeCrop}
          onUseOriginal={cropSrc.file ? () => uploadQr(cropSrc.file) : null}
          onConfirm={(blob) => uploadQr(new File([blob], "ma-qr.png", { type: "image/png" }))}
        />
      )}

      {confirmRemove && (
        <ConfirmDialog
          title="Gỡ ảnh QR"
          message="Phiếu học phí sẽ không còn hiển thị mã QR cho tới khi bạn tải ảnh mới."
          confirmLabel="Gỡ ảnh"
          danger
          loading={removing}
          onCancel={() => setConfirmRemove(false)}
          onConfirm={handleRemoveQr}
        />
      )}
    </>
  );
}
