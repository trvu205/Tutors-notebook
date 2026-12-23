import { useEffect, useState } from "react";

/**
 * Trả về true khi `active` kéo dài quá `delayMs` (mặc định 5 giây).
 * Chỉ phản ánh thời gian chờ; không xác định máy chủ đang ngủ, lỗi mạng hay quá tải.
 */
export default function useSlowHint(active, delayMs = 5000) {
  const [slow, setSlow] = useState(false);

  useEffect(() => {
    if (!active) {
      setSlow(false);
      return undefined;
    }
    const timer = window.setTimeout(() => setSlow(true), delayMs);
    return () => window.clearTimeout(timer);
  }, [active, delayMs]);

  return slow;
}
