/**
 * Tách câu trả lời của trợ lý AI thành các khối hiển thị an toàn (không dùng innerHTML):
 * - Dòng bắt đầu bằng "- ", "* " hoặc "1. " -> mục danh sách.
 * - Các dòng liền nhau khác -> đoạn văn; dòng trống ngăn đoạn.
 * - **chữ** -> in đậm; *chữ* hoặc _chữ_ -> in nghiêng.
 * Trả về [{ type: "p", lines: [segments] } | { type: "ul" | "ol", items: [segments] }], segments = [{ text, bold, italic? }].
 */
export function inlineSegments(line) {
  const segments = [];
  // **đậm** hoặc *nghiêng* / _nghiêng_ (dấu * phải sát chữ để không bắt nhầm phép nhân "2 * 3")
  const re = /\*\*(.+?)\*\*|\*(?=\S)(.+?)(?<=\S)\*|(?<![\p{L}\d])_(?=\S)(.+?)(?<=\S)_(?![\p{L}\d])/gu;
  let last = 0;
  let match;
  while ((match = re.exec(line))) {
    if (match.index > last) segments.push({ text: line.slice(last, match.index), bold: false });
    if (match[1] != null) segments.push({ text: match[1], bold: true });
    else segments.push({ text: match[2] ?? match[3], bold: false, italic: true });
    last = re.lastIndex;
  }
  if (last < line.length) segments.push({ text: line.slice(last), bold: false });
  return segments;
}

export function parseChatText(text) {
  const blocks = [];
  let current = null;
  for (const raw of String(text ?? "").replace(/\r\n/g, "\n").split("\n")) {
    const line = raw.trimEnd();
    const bullet = /^\s*[-*•]\s+(.*)$/.exec(line);
    const numbered = /^\s*\d+[.)]\s+(.*)$/.exec(line);
    if (!line.trim()) {
      current = null;
    } else if (bullet || numbered) {
      const type = bullet ? "ul" : "ol";
      if (current?.type !== type) {
        current = { type, items: [] };
        blocks.push(current);
      }
      current.items.push(inlineSegments((bullet ?? numbered)[1]));
    } else {
      const content = line.replace(/^#{1,6}\s+/, "").trim();
      if (current?.type !== "p") {
        current = { type: "p", lines: [] };
        blocks.push(current);
      }
      current.lines.push(inlineSegments(content));
    }
  }
  return blocks;
}

/** Học sinh đang mở trên màn hình (hồ sơ /teacher/students/:id) -> id, để trợ lý ưu tiên học sinh đó. */
export function studentIdFromPath(pathname) {
  const match = /^\/teacher\/students\/(\d+)(?:\/|$)/.exec(pathname ?? "");
  return match ? Number(match[1]) : null;
}
