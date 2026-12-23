import { useState } from "react";

/**
 * Phân trang phía client cho các danh sách mà API trả về toàn bộ (học sinh, buổi học, học phí...).
 * Trang hiện tại tự được kẹp lại khi danh sách ngắn đi (VD sau khi tìm kiếm/xóa).
 */
export function usePagination(items, pageSize = 10) {
  const [page, setPage] = useState(1);
  return { ...paginate(items, pageSize, page), setPage };
}

// Danh sách lưu số trang trên URL cũng sử dụng cùng quy tắc phân trang.
export function paginate(items, pageSize, page) {
  const totalPages = Math.max(1, Math.ceil(items.length / pageSize));
  const currentPage = Number.isSafeInteger(page) && page > 0 ? Math.min(page, totalPages) : 1;
  const start = (currentPage - 1) * pageSize;

  return {
    page: currentPage,
    totalPages,
    pageSize,
    total: items.length,
    pageItems: items.slice(start, start + pageSize),
  };
}
