import { useSyncExternalStore } from "react";

// true khi media query khớp; tự cập nhật khi đổi kích thước cửa sổ
export function useMediaQuery(query) {
  return useSyncExternalStore(
    (onChange) => {
      const media = window.matchMedia(query);
      media.addEventListener("change", onChange);
      return () => media.removeEventListener("change", onChange);
    },
    () => window.matchMedia(query).matches
  );
}
