/**
 * ============================================================
 * FILE: frontend/src/components/QrCropModal.jsx (Cắt ảnh QR)
 * ============================================================
 * 🎯 CHỨC NĂNG:
 *    - Giáo viên thường tải lên ảnh chụp CẢ màn hình app ngân hàng (ảnh dọc, nhiều khoảng trống)
 *      nên trên phiếu học phí mã QR bị nhỏ. Hộp thoại này cho chọn đúng vùng mã QR:
 *      khung vuông kéo để di chuyển, kéo góc dưới-phải để đổi cỡ.
 *    - Xuất vùng đã chọn thành PNG (tối đa 900px) qua canvas — xử lý hoàn toàn trên trình duyệt.
 *    - "Dùng nguyên ảnh" để bỏ qua bước cắt.
 *
 * 🔗 MỐI QUAN HỆ & LUỒNG DỮ LIỆU:
 *    - Nhận vào từ: props src (object URL / blob URL của ảnh), onConfirm(blob), onUseOriginal, onCancel; Modal.jsx.
 *    - Cung cấp cho: pages/teacher/TeacherSettings.jsx.
 *    - Luồng: Chọn file / ảnh đang dùng ➔ QrCropModal ➔ Blob PNG ➔ paymentProfileApi.uploadQr.
 * ============================================================
 */
import { useRef, useState } from "react";
import Modal from "./Modal";
import { Alert, ButtonSpinner } from "./ui";

const MIN_SIZE = 40; // px trên màn hình
const MAX_OUTPUT = 900; // px ảnh xuất ra — đủ nét để in, file nhỏ

export default function QrCropModal({ src, busy, onConfirm, onUseOriginal, onCancel }) {
  const imgRef = useRef(null);
  const dragRef = useRef(null); // { mode: "move" | "resize", startX, startY, box }
  const [box, setBox] = useState(null); // { x, y, size } theo px hiển thị
  const [imageError, setImageError] = useState(false);

  // Khung mặc định: hình vuông 60% cạnh ngắn, đặt giữa ảnh
  const handleLoad = () => {
    const img = imgRef.current;
    const size = Math.round(Math.min(img.clientWidth, img.clientHeight) * 0.6);
    setBox({ x: Math.round((img.clientWidth - size) / 2), y: Math.round((img.clientHeight - size) / 2), size });
  };

  const clamp = (next) => {
    const img = imgRef.current;
    const size = Math.max(MIN_SIZE, Math.min(next.size, img.clientWidth, img.clientHeight));
    return {
      size,
      x: Math.max(0, Math.min(next.x, img.clientWidth - size)),
      y: Math.max(0, Math.min(next.y, img.clientHeight - size)),
    };
  };

  const startDrag = (mode) => (e) => {
    e.preventDefault();
    e.stopPropagation();
    try {
      e.currentTarget.setPointerCapture(e.pointerId); // kéo ra ngoài khung vẫn nhận sự kiện
    } catch {
      // pointer đã kết thúc — sự kiện move/up vẫn bắt ở .qr-crop-stage
    }
    dragRef.current = { mode, startX: e.clientX, startY: e.clientY, box };
  };

  const onPointerMove = (e) => {
    const drag = dragRef.current;
    if (!drag) return;
    const dx = e.clientX - drag.startX;
    const dy = e.clientY - drag.startY;
    setBox(
      clamp(
        drag.mode === "move"
          ? { ...drag.box, x: drag.box.x + dx, y: drag.box.y + dy }
          : { ...drag.box, size: drag.box.size + Math.max(dx, dy) }
      )
    );
  };

  const endDrag = () => { dragRef.current = null; };

  const handleConfirm = () => {
    const img = imgRef.current;
    const scale = img.naturalWidth / img.clientWidth;
    const sx = box.x * scale;
    const sy = box.y * scale;
    const sSize = box.size * scale;
    const out = Math.min(MAX_OUTPUT, Math.round(sSize));
    const canvas = document.createElement("canvas");
    canvas.width = out;
    canvas.height = out;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, out, out);
    ctx.drawImage(img, sx, sy, sSize, sSize, 0, 0, out, out);
    canvas.toBlob((blob) => blob && onConfirm(blob), "image/png");
  };

  return (
    <Modal title="Cắt vùng mã QR" size="lg" busy={busy} onClose={onCancel}>
      <p className="text-sm text-muted">
        Kéo khung vuông vào đúng ô mã QR, kéo góc dưới-phải để đổi cỡ. Chỉ phần trong khung được in lên phiếu.
      </p>
      {imageError && <Alert>Không đọc được ảnh. Hãy đóng cửa sổ này và chọn một ảnh PNG hoặc JPG khác.</Alert>}
      <div className="qr-crop-stage" hidden={imageError} onPointerMove={onPointerMove} onPointerUp={endDrag} onPointerCancel={endDrag}>
        <div className="qr-crop-frame">
          <img ref={imgRef} src={src} alt="Ảnh QR cần cắt" onLoad={handleLoad}
            onError={() => { setImageError(true); setBox(null); }} draggable={false} />
          {box && (
            <div
              className="qr-crop-box"
              style={{ left: box.x, top: box.y, width: box.size, height: box.size }}
              onPointerDown={startDrag("move")}
            >
              <span className="qr-crop-handle" onPointerDown={startDrag("resize")} aria-hidden="true" />
            </div>
          )}
        </div>
      </div>
      <div className="modal-actions">
        <button type="button" className="btn" onClick={onCancel} disabled={busy}>
          Hủy
        </button>
        {onUseOriginal && (
          <button type="button" className="btn" onClick={onUseOriginal} disabled={busy || imageError}>
            Dùng nguyên ảnh
          </button>
        )}
        <button type="button" className="btn btn-primary" onClick={handleConfirm} disabled={busy || !box}>
          {busy && <ButtonSpinner />}
          {busy ? "Đang lưu..." : "Cắt & lưu"}
        </button>
      </div>
    </Modal>
  );
}
