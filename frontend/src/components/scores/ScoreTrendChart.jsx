/**
 * ============================================================
 * FILE: frontend/src/components/scores/ScoreTrendChart.jsx (Biểu đồ xu hướng điểm)
 * ============================================================
 * 🎯 CHỨC NĂNG:
 *    - Biểu đồ đường SVG (không dùng thư viện) cho điểm theo thời gian, trục 0–10.
 *    - 2 đường riêng: điểm gia sư (bài tập + kiểm tra tại buổi) và điểm ở trường — không gộp.
 *    - Các điểm cách đều nhau theo thứ tự thời gian (nhiều bài cùng tuần vẫn tách rõ); nhãn ngày ở dưới.
 *    - Đo bề rộng thật bằng ResizeObserver để chữ không bị co nhỏ trên điện thoại.
 *
 * 🔗 MỐI QUAN HỆ & LUỒNG DỮ LIỆU:
 *    - Nhận vào từ: ScoreBoard.jsx (entries đã lọc theo cùng bộ lọc với bảng), utils/score.js.
 *    - Cung cấp cho: components/scores/ScoreBoard.jsx.
 * ============================================================
 */
import { useEffect, useRef, useState } from "react";
import { formatScore, isSchool } from "../../utils/score";
import { formatDate } from "../../utils/format";

const HEIGHT = 220;
const PAD = { top: 14, right: 26, bottom: 36, left: 34 };

export default function ScoreTrendChart({ entries }) {
  const wrapRef = useRef(null);
  const [width, setWidth] = useState(0);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return undefined;
    const observer = new ResizeObserver(([entry]) => setWidth(Math.floor(entry.contentRect.width)));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Cũ -> mới, chỉ bài đã có điểm
  const points = entries
    .filter((e) => e.score != null)
    .sort((a, b) => a.date.localeCompare(b.date) || a.key.localeCompare(b.key));

  const innerW = Math.max(0, width - PAD.left - PAD.right);
  const innerH = HEIGHT - PAD.top - PAD.bottom;
  const step = points.length > 1 ? innerW / (points.length - 1) : 0;
  const x = (i) => PAD.left + (points.length > 1 ? i * step : innerW / 2);
  const y = (score) => PAD.top + innerH - (Number(score) / 10) * innerH;

  const series = [
    { key: "tutor", label: "Điểm gia sư", className: "trend-tutor", match: (e) => !isSchool(e) },
    { key: "school", label: "Điểm ở trường", className: "trend-school", match: isSchool },
  ].map((s) => ({ ...s, items: points.map((p, i) => ({ p, i })).filter(({ p }) => s.match(p)) }));

  // Chừa đủ chỗ cho ngày cuối cùng khi các điểm nằm sát nhau.
  const labelEvery = Math.max(1, Math.ceil(64 / (step || 64)));

  return (
    <div className="trend-chart">
      <div className="trend-legend" aria-hidden="true">
        {series
          .filter((s) => s.items.length > 0)
          .map((s) => (
            <span key={s.key} className={`trend-legend-item ${s.className}`}>
              <span className="trend-swatch" />
              {s.label}
            </span>
          ))}
      </div>
      <div ref={wrapRef} className="trend-canvas">
        {width > 0 && (
          <svg width={width} height={HEIGHT} role="img" aria-label={`Biểu đồ xu hướng ${points.length} điểm`}>
            {[0, 2.5, 5, 7.5, 10].map((v) => (
              <g key={v}>
                <line x1={PAD.left} x2={width - PAD.right} y1={y(v)} y2={y(v)} className={v === 5 ? "trend-grid trend-grid-mid" : "trend-grid"} />
                {Number.isInteger(v) && (
                  <text x={PAD.left - 8} y={y(v)} className="trend-axis" textAnchor="end" dominantBaseline="middle">
                    {v}
                  </text>
                )}
              </g>
            ))}
            {points.map((p, i) =>
              i === points.length - 1 || (i % labelEvery === 0 && x(points.length - 1) - x(i) >= 64) ? (
                <text key={p.key} x={x(i)} y={HEIGHT - 8} className="trend-axis" textAnchor="middle">
                  {formatDate(p.date).slice(0, 5)}
                </text>
              ) : null
            )}
            {series.map((s) => (
              <g key={s.key} className={s.className}>
                {s.items.length > 1 && (
                  <polyline
                    className="trend-line"
                    points={s.items.map(({ p, i }) => `${x(i)},${y(p.score)}`).join(" ")}
                  />
                )}
                {s.items.map(({ p, i }) => (
                  <circle key={p.key} cx={x(i)} cy={y(p.score)} r={4} className="trend-dot">
                    <title>{`${formatDate(p.date)} · ${p.title}: ${formatScore(p.score)}`}</title>
                  </circle>
                ))}
              </g>
            ))}
          </svg>
        )}
      </div>
    </div>
  );
}
