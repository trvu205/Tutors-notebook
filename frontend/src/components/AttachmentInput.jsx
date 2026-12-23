import { useRef, useState } from "react";
import { IconFile, IconUpload } from "./icons";

// Dùng chung cho đề bài và bài nộp; backend vẫn kiểm tra nội dung file thực tế.
export default function AttachmentInput({ id, file, onChange, material = false, required = false, disabled = false }) {
  const [error, setError] = useState("");
  const inputRef = useRef(null);

  const clearFile = () => {
    inputRef.current.value = "";
    inputRef.current.setCustomValidity("");
    setError("");
    onChange(null);
    inputRef.current.focus();
  };

  const handleChange = (event) => {
    const selected = event.target.files[0] ?? null;
    let message = "";
    if (selected) {
      if (!/\.(pdf|docx?|jpe?g|png)$/i.test(selected.name)) {
        message = "Chỉ chấp nhận PDF, Word hoặc ảnh JPG, PNG.";
      } else if (selected.size === 0) {
        message = "File không được để trống.";
      } else if (selected.size > 5 * 1024 * 1024) {
        message = "File không được vượt quá 5MB.";
      } else if (selected.name.length > 255) {
        message = "Tên file không được vượt quá 255 ký tự.";
      }
    }
    event.target.setCustomValidity(message);
    setError(message);
    onChange(selected);
  };

  const input = (
    <input ref={inputRef} id={id} type="file" className="file-input" accept=".pdf,.doc,.docx,.jpg,.jpeg,.png"
      required={required} disabled={disabled} title={file?.name}
      aria-invalid={Boolean(error)} aria-describedby={`${id}-hint${error ? ` ${id}-error` : ""}`}
      onChange={handleChange} />
  );

  return (
    <div className="field">
      <label className="field-label" htmlFor={id}>
        {material ? "Tệp tài liệu" : "Tệp bài làm"}
        {required ? <span className="req"> *</span> : <span className="opt">(không bắt buộc)</span>}
      </label>
      <div className="task-drop-zone">
        {file ? <IconFile /> : <IconUpload />}
        <strong>{file ? file.name : "Chọn tệp hoặc kéo thả vào đây"}</strong>
        {file && <span>Chọn tệp khác</span>}
        {input}
      </div>
      {file && (!material || !required) && (
        <button className="link-btn" type="button" disabled={disabled} onClick={clearFile}>Gỡ tệp đã chọn</button>
      )}
      <span id={`${id}-hint`} className="field-hint">PDF, Word (doc, docx) hoặc ảnh (jpg, png) — tối đa 5MB.</span>
      {error && <span id={`${id}-error`} className="field-hint" role="alert">{error}</span>}
    </div>
  );
}
