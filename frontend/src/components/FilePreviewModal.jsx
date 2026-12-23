/**
 * ============================================================
 * FILE: frontend/src/components/FilePreviewModal.jsx (Document Previewer)
 * ============================================================
 * 🎯 CHỨC NĂNG:
 *    - Hộp thoại xem trước tài liệu PDF và hình ảnh trực tiếp trong trình duyệt web:
 *      + Nhận vào URL file dạng Blob hoặc Direct Link.
 *      + Nếu là ảnh (.png, .jpg, .webp...): Render thẻ `<img>` với khả năng thu phóng tự nhiên.
 *      + Nếu là PDF: Nhúng trình đọc PDF gốc của trình duyệt qua thẻ `<iframe>`.
 *      + Tích hợp nút Tải file về máy và phím tắt Escape (ESC) để đóng nhanh.
 *
 * 🔗 MỐI QUAN HỆ & LUỒNG DỮ LIỆU:
 *    - Nhận vào từ: props (url, fileName, onClose).
 *    - Cung cấp cho: AssignmentDetail.jsx (giáo viên xem bài học sinh nộp) và StudentAssignmentDetail.jsx (học sinh xem đề bài hoặc bài mình nộp).
 *    - Luồng dữ liệu: Bấm nút "Xem" ➔ Gọi API download lấy Blob URL ➔ Mở FilePreviewModal hiển thị tài liệu.
 * ============================================================
 */
import { useDialogFocus } from "../hooks/useDialogFocus";
import { useState } from "react";
import { LoadingState } from "./ui";
import { IconDownload, IconFile, IconX } from "./icons";

export default function FilePreviewModal({ url, fileName, onClose }) {
  const dialogRef = useDialogFocus(onClose);
  const [loadedUrl, setLoadedUrl] = useState(null);
  const [failedUrl, setFailedUrl] = useState(null);

  if (!url) return null;

  const isImage = /\.(jpg|jpeg|png|gif|webp)$/i.test(fileName);
  const isPdf = /\.pdf$/i.test(fileName);

  return (
    <div className="preview-overlay" onMouseDown={onClose}>
      <div
        ref={dialogRef}
        tabIndex={-1}
        className="preview-box"
        role="dialog"
        aria-modal="true"
        aria-label={`Xem trước ${fileName}`}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="preview-header">
          <IconFile />
          <span className="preview-title" title={fileName}>
            {fileName}
          </span>
          <a href={url} download={fileName} className="btn btn-sm">
            <IconDownload />
            Tải về
          </a>
          <button type="button" className="btn btn-ghost btn-icon btn-sm" onClick={onClose} aria-label="Đóng xem trước">
            <IconX />
          </button>
        </div>

        <div className="preview-body">
          {isImage ? failedUrl === url ? (
            <div className="preview-unsupported" role="alert">
              <p>Không hiển thị được ảnh này. Bạn có thể tải file để xem trên thiết bị.</p>
              <a href={url} download={fileName} className="btn"><IconDownload />Tải ảnh</a>
            </div>
          ) : (
            <>
              {loadedUrl !== url && <LoadingState label="Đang tải ảnh…" />}
              <img src={url} alt={fileName} className="preview-image" hidden={loadedUrl !== url}
                onLoad={() => setLoadedUrl(url)} onError={() => setFailedUrl(url)} />
            </>
          ) : isPdf ? (
            <iframe src={url} title={fileName} className="preview-iframe" />
          ) : (
            <div className="preview-unsupported">
              <p>Định dạng này không xem trước được trên trình duyệt.</p>
              <a href={url} download={fileName} className="btn btn-primary">
                <IconDownload />
                Tải file về máy
              </a>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
