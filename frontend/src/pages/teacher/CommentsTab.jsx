import { useEffect, useState } from "react";
import { commentApi } from "../../api/commentApi";
import { useToast } from "../../context/ToastContext";
import { IconLock, IconStar } from "../../components/icons";
import { Alert, ButtonSpinner, EmptyState, LoadingState } from "../../components/ui";
import { formatDateTime } from "../../utils/format";

export default function CommentsTab({ studentId }) {
  const [comments, setComments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const toast = useToast();

  const [content, setContent] = useState("");
  const [isPrivate, setIsPrivate] = useState(false);
  const [saving, setSaving] = useState(false);

  const load = async () => {
    setLoading(true);
    setError("");
    try {
      const { data } = await commentApi.getAllForStudent(studentId);
      setComments([...data].sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1)));
    } catch (err) {
      setError(err.response?.data?.message || "Không tải được nhận xét");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [studentId]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!content.trim()) return;
    setSaving(true);
    setError("");
    try {
      await commentApi.create(studentId, {
        content,
        visibility: isPrivate ? "PRIVATE" : "PUBLIC",
      });
      toast.success(isPrivate ? "Đã lưu ghi chú riêng" : "Đã gửi nhận xét cho học sinh");
      setContent("");
      setIsPrivate(false);
      await load();
    } catch (err) {
      setError(err.response?.data?.message || "Gửi nhận xét thất bại");
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="panel">
      <form onSubmit={handleSubmit} className="comment-composer">
        <label className="visually-hidden" htmlFor="comment-content">
          Nội dung nhận xét
        </label>
        <textarea
          id="comment-content"
          rows={3}
          className="textarea"
          maxLength={2000}
          placeholder={isPrivate ? "Ghi chú riêng — chỉ bạn xem được..." : "Viết nhận xét cho học sinh..."}
          value={content}
          onChange={(e) => setContent(e.target.value)}
        />
        <div className="comment-composer-footer">
          <label className="checkbox">
            <input type="checkbox" checked={isPrivate} onChange={(e) => setIsPrivate(e.target.checked)} />
            <span>
              Ghi chú riêng tư <span className="text-muted">— học sinh không xem được</span>
            </span>
          </label>
          <button type="submit" className="btn btn-primary btn-sm" disabled={saving || !content.trim()}>
            {saving && <ButtonSpinner />}
            {saving ? "Đang lưu..." : isPrivate ? "Lưu ghi chú" : "Gửi nhận xét"}
          </button>
        </div>
      </form>

      {error && (
        <div className="panel-body">
          <Alert>{error}</Alert>
        </div>
      )}

      {loading ? (
        <LoadingState />
      ) : comments.length === 0 ? (
        <EmptyState compact icon={IconStar} title="Chưa có nhận xét nào" description="Nhận xét công khai sẽ được gửi thông báo tới học sinh." />
      ) : (
        <ul className="comment-list">
          {comments.map((c) => (
            <li key={c.id} className={`comment ${c.visibility === "PRIVATE" ? "comment-private" : ""}`}>
              <div className="comment-meta">
                <strong>{c.teacherName}</strong>
                <span className="num">{formatDateTime(c.createdAt)}</span>
                {c.visibility === "PRIVATE" && (
                  <span className="tag tag-warning">
                    <IconLock />
                    Riêng tư
                  </span>
                )}
              </div>
              <p className="comment-body">{c.content}</p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
