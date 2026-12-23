import { useEffect, useState } from "react";
import { commentApi } from "../../api/commentApi";
import { IconStar } from "../../components/icons";
import { Alert, EmptyState, LoadingState, PageHeader } from "../../components/ui";
import { formatDateTime } from "../../utils/format";

export default function StudentCommentsList() {
  const [comments, setComments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    commentApi
      .getAllForCurrentStudent()
      .then(({ data }) => {
        setComments([...data].sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1)));
      })
      .catch((err) => setError(err.response?.data?.message || "Không tải được nhận xét"))
      .finally(() => setLoading(false));
  }, []);

  return (
    <>
      <PageHeader title="Nhận xét" description="Nhận xét của giáo viên về quá trình học của bạn, mới nhất ở trên." />

      {error && <Alert>{error}</Alert>}

      <section className="panel">
        {loading ? (
          <LoadingState />
        ) : comments.length === 0 ? (
          <EmptyState icon={IconStar} title="Chưa có nhận xét nào" description="Khi giáo viên gửi nhận xét, bạn sẽ nhận được thông báo." />
        ) : (
          <ul className="comment-list">
            {comments.map((c) => (
              <li key={c.id} className="comment">
                <div className="comment-meta">
                  <strong>{c.teacherName}</strong>
                  <span className="num">{formatDateTime(c.createdAt)}</span>
                </div>
                <p className="comment-body">{c.content}</p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
