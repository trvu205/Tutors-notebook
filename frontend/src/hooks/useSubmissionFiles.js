import { useEffect, useRef, useState } from "react";
import { submissionApi } from "../api/submissionApi";
import { useToast } from "../context/ToastContext";

/**
 * Xem trước / tải về file bài nộp — dùng chung cho trang chi tiết bài tập của giáo viên và học sinh
 * (trước đây mỗi trang tự chép lại 3 hàm này, trang học sinh còn dùng alert() khi lỗi).
 * File tải qua API có kèm JWT (axiosClient) rồi chuyển thành blob URL để hiển thị/tải.
 */
export function useSubmissionFiles() {
  const toast = useToast();
  const [previewData, setPreviewData] = useState(null); // { url, fileName }
  const previewRequest = useRef(0);

  useEffect(() => () => { previewRequest.current += 1; }, []);
  useEffect(() => {
    const url = previewData?.url;
    return () => { if (url) window.URL.revokeObjectURL(url); };
  }, [previewData]);

  const openPreview = async (submission) => {
    const requestId = ++previewRequest.current;
    try {
      const { data } = await submissionApi.download(submission.id);
      if (requestId !== previewRequest.current) return;
      // API tải về dùng octet-stream; iframe PDF cần MIME đúng để hiển thị.
      const extension = submission.fileOriginalName?.split(".").pop().toLowerCase();
      const mime = { pdf: "application/pdf", jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png" }[extension];
      const url = window.URL.createObjectURL(mime ? new Blob([data], { type: mime }) : data);
      setPreviewData({ url, fileName: submission.fileOriginalName });
    } catch {
      if (requestId === previewRequest.current) toast.error("Không mở được file xem trước");
    }
  };

  const closePreview = () => {
    previewRequest.current += 1;
    setPreviewData(null);
  };

  const download = async (submission) => {
    try {
      const { data } = await submissionApi.download(submission.id);
      const url = window.URL.createObjectURL(data);
      const link = document.createElement("a");
      link.href = url;
      link.download = submission.fileOriginalName;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch {
      toast.error("Tải file thất bại");
    }
  };

  return { previewData, openPreview, closePreview, download };
}
