import { useState } from "react";
import { Alert, ButtonSpinner } from "../../components/ui";
import SubjectPicker from "../../components/SubjectPicker";

const EMPTY = { name: "", dateOfBirth: "", phone: "", address: "", pricePerSession: "" };

// Dùng chung cho cả thêm mới và sửa: nếu có initialValue -> chế độ sửa (pre-fill sẵn).
export default function StudentForm({ initialValue, onSubmit, onCancel, loading, submitLabel }) {
  // Chỉ lấy các trường của form; null từ API -> "" để input luôn là controlled
  const [form, setForm] = useState(() =>
    Object.fromEntries(Object.keys(EMPTY).map((key) => [key, initialValue?.[key] ?? ""]))
  );
  const [error, setError] = useState("");
  const [subjectIds, setSubjectIds] = useState([]);
  const [subjectBusy, setSubjectBusy] = useState(false);

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (loading || subjectBusy) return;
    setError("");
    try {
      await onSubmit({
        ...form,
        ...(!initialValue ? { subjectIds } : {}),
        pricePerSession: form.pricePerSession == null || form.pricePerSession === "" ? null : Number(form.pricePerSession),
      });
    } catch (err) {
      setError(err.response?.data?.message || "Có lỗi xảy ra, vui lòng thử lại");
    }
  };

  return (
    <form onSubmit={handleSubmit} className="form">
      {error && <Alert>{error}</Alert>}
      <div className="form-grid">
        <div className="field span-2">
          <label className="field-label" htmlFor="student-name">
            Họ và tên <span className="req">*</span>
          </label>
          <input
            id="student-name"
            name="name"
            className="input"
            value={form.name}
            onChange={handleChange}
            placeholder="VD: Nguyễn Minh Anh"
            maxLength={100}
            autoFocus
            required
          />
        </div>
        <div className="field">
          <label className="field-label" htmlFor="student-dob">
            Ngày sinh
          </label>
          <input
            id="student-dob"
            type="date"
            name="dateOfBirth"
            className="input"
            value={form.dateOfBirth ?? ""}
            onChange={handleChange}
          />
        </div>
        <div className="field">
          <label className="field-label" htmlFor="student-phone">
            Số điện thoại
          </label>
          <input
            id="student-phone"
            name="phone"
            type="tel"
            className="input"
            value={form.phone ?? ""}
            onChange={handleChange}
            placeholder="Của học sinh hoặc phụ huynh"
          />
        </div>
        <div className="field span-2">
          <label className="field-label" htmlFor="student-address">
            Địa chỉ
          </label>
          <input
            id="student-address"
            name="address"
            className="input"
            value={form.address ?? ""}
            onChange={handleChange}
            placeholder="Số nhà, đường, quận/huyện"
          />
        </div>
        <div className="field span-2">
          <label className="field-label" htmlFor="student-price">
            Học phí mỗi buổi
          </label>
          <div className="input-affix">
            <input
              id="student-price"
              type="number"
              min="0"
              step="1000"
              name="pricePerSession"
              className="input num"
              placeholder="VD: 200000"
              value={form.pricePerSession ?? ""}
              onChange={handleChange}
            />
            <span className="input-affix-suffix">đ</span>
          </div>
          <span className="field-hint">Để trống nếu chưa thỏa thuận — học phí tháng sẽ tính là 0 đ.</span>
        </div>
      </div>
      {!initialValue && <div className="field">
        <span className="field-label">Môn học <span className="opt">(không bắt buộc)</span></span>
        <SubjectPicker value={subjectIds} onChange={setSubjectIds} disabled={loading} onBusyChange={setSubjectBusy} />
      </div>}
      <div className="modal-actions">
        <button type="button" className="btn" onClick={onCancel} disabled={loading}>
          Hủy
        </button>
        <button type="submit" className="btn btn-primary" disabled={loading || subjectBusy}>
          {loading && <ButtonSpinner />}
          {loading ? "Đang lưu..." : submitLabel}
        </button>
      </div>
    </form>
  );
}
