/**
 * ============================================================
 * FILE: frontend/src/pages/student/StudentScores.jsx (Điểm số của học sinh)
 * ============================================================
 * 🎯 CHỨC NĂNG:
 *    - Học sinh xem điểm của mình: bài tập đã chấm, kiểm tra tại buổi học, kiểm tra ở trường.
 *    - Cùng bộ lọc, chỉ số, biểu đồ và cách tính với màn hình của giáo viên (ScoreBoard, chế độ chỉ xem).
 *
 * 🔗 MỐI QUAN HỆ & LUỒNG DỮ LIỆU:
 *    - Nhận vào từ: scoreApi.getMine() ➔ ScoreController `/api/student/scores` (studentId lấy từ JWT).
 *    - Cung cấp cho: Route `/student/scores` (App.jsx), menu "Điểm số" (StudentLayout), thông báo khi có điểm mới.
 * ============================================================
 */
import { useEffect, useState } from "react";
import { scoreApi } from "../../api/scoreApi";
import ScoreBoard from "../../components/scores/ScoreBoard";
import { Alert, LoadingState } from "../../components/ui";

export default function StudentScores() {
  const [entries, setEntries] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    scoreApi
      .getMine()
      .then(({ data }) => setEntries(data))
      .catch((err) => setError(err.response?.data?.message || "Không tải được bảng điểm"));
  }, []);

  if (error) return <Alert>{error}</Alert>;
  if (!entries) return <LoadingState />;
  return <ScoreBoard entries={entries} role="student" />;
}
