import { useId } from "react";
import { useDialogFocus } from "../hooks/useDialogFocus";
import { IconX } from "./icons";

// Modal dùng chung cho form thêm/sửa, confirm xóa, hiển thị tài khoản vừa tạo...
// size: undefined (480px) | lg (640px) | wide (1080px, form hai cột) | xl (khung xem phiếu).
// Hàng nút cuối modal đặt trong <div className="modal-actions"> để hiển thị như footer.
export default function Modal({ title, onClose, children, size, busy = false }) {
  const titleId = useId();
  const close = () => { if (!busy) onClose(); };
  const dialogRef = useDialogFocus(close);

  return (
    <div className="modal-overlay" onMouseDown={close}>
      <div
        ref={dialogRef}
        tabIndex={-1}
        className={`modal ${size ? `modal-${size}` : ""}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-busy={busy}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <h2 id={titleId}>{title}</h2>
          <button type="button" className="btn btn-ghost btn-icon btn-sm" onClick={close} disabled={busy} aria-label="Đóng">
            <IconX />
          </button>
        </div>
        <div className="modal-body">{children}</div>
      </div>
    </div>
  );
}
