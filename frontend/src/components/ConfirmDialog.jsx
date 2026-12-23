/**
 * ============================================================
 * FILE: frontend/src/components/ConfirmDialog.jsx (Confirmation Modal)
 * ============================================================
 * 🎯 CHỨC NĂNG:
 *    - Hộp thoại cảnh báo xác nhận trước khi thực hiện các hành động nguy hiểm (như Xóa học sinh, Xóa bài tập, Xóa buổi học, Xóa môn học...).
 *    - Hỗ trợ biến thể nguy hiểm (`danger=true` hiển thị nút màu đỏ `.btn-danger`) và trạng thái đang xử lý (`loading=true`).
 *
 * 🔗 MỐI QUAN HỆ & LUỒNG DỮ LIỆU:
 *    - Nhận vào từ: Modal.jsx, props (title, message, onConfirm, onCancel, danger, loading).
 *    - Cung cấp cho: StudentsList.jsx, StudentDetail.jsx, TeacherSessionsOverview.jsx, AssignmentDetail.jsx...
 *    - Luồng dữ liệu: Bấm nút Xóa ➔ Mở ConfirmDialog ➔ Bấm "Xác nhận" ➔ Kích hoạt onConfirm() gọi API xóa.
 * ============================================================
 */
import Modal from "./Modal";
import { ButtonSpinner } from "./ui";

export default function ConfirmDialog({
  title,
  message,
  confirmLabel = "Xác nhận",
  danger,
  onConfirm,
  onCancel,
  loading,
}) {
  return (
    <Modal title={title} onClose={loading ? () => {} : onCancel}>
      <p>{message}</p>
      <div className="modal-actions">
        <button type="button" className="btn" onClick={onCancel} disabled={loading}>
          Hủy
        </button>
        <button
          type="button"
          className={`btn ${danger ? "btn-danger" : "btn-primary"}`}
          onClick={onConfirm}
          disabled={loading}
          autoFocus
        >
          {loading && <ButtonSpinner />}
          {loading ? "Đang xử lý..." : confirmLabel}
        </button>
      </div>
    </Modal>
  );
}
