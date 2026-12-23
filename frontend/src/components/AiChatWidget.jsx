/**
 * ============================================================
 * FILE: frontend/src/components/AiChatWidget.jsx
 * ============================================================
 * 🎯 CHỨC NĂNG:
 *    - Nút chat nổi ở góc phải dưới trên mọi trang giáo viên; bấm vào mở khung chat hỏi đáp với trợ lý AI.
 *    - AI trả lời dựa trên dữ liệu lớp thật (backend tự gom: học sinh, buổi học, bài tập, điểm 30 ngày, lịch 7 ngày tới).
 *    - Đang mở hồ sơ một học sinh -> gửi kèm studentId để AI ưu tiên học sinh đó ("em này...").
 *    - Lịch sử giữ trong sessionStorage của tab (đóng tab là mất); backend không lưu hội thoại.
 *
 * 🔗 MỐI QUAN HỆ & LUỒNG DỮ LIỆU:
 *    - Nhận vào từ: aiApi.chat, studentApi.getById (tên học sinh đang xem), useAiStatus, utils/chatText.
 *    - Cung cấp cho: layouts/TeacherLayout.jsx (gắn 1 lần cho toàn bộ trang giáo viên).
 *    - Luồng: giáo viên gõ ➔ aiApi.chat(lịch sử, studentId) ➔ AiController ➔ AiChatService (đọc DB + Gemini) ➔ hiện câu trả lời.
 * ============================================================
 */
import { Fragment, useEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import { aiApi, aiErrorMessage } from "../api/aiApi";
import { studentApi } from "../api/studentApi";
import { aiDisabledHint, useAiStatus } from "../hooks/useAiStatus";
import { parseChatText, studentIdFromPath } from "../utils/chatText";
import { IconChatBubble, IconCopy, IconPlus, IconSparkle, IconX } from "./icons";

const STORAGE_KEY = "tutor.aiChat.v1";
const MAX_HISTORY = 20; // số tin gửi lại cho AI mỗi lượt (backend nhận tối đa 30)

const GENERAL_SUGGESTIONS = [
  "Học sinh nào đang cần chú ý nhất?",
  "Tuần này tôi có lịch dạy những ai?",
  "Những em nào còn bài quá hạn chưa nộp?",
];
const STUDENT_SUGGESTIONS = [
  "Tóm tắt tình hình học tập của em này",
  "Soạn tin nhắn gửi phụ huynh em này",
  "Gợi ý nội dung luyện tập cho em này",
];

function loadMessages() {
  try {
    const saved = JSON.parse(sessionStorage.getItem(STORAGE_KEY) ?? "[]");
    return Array.isArray(saved) ? saved.filter((m) => m && (m.role === "user" || m.role === "model") && m.content) : [];
  } catch {
    return [];
  }
}

function Segments({ segments }) {
  return segments.map((s, i) => {
    if (s.bold) return <strong key={i}>{s.text}</strong>;
    if (s.italic) return <em key={i}>{s.text}</em>;
    return <Fragment key={i}>{s.text}</Fragment>;
  });
}

function ChatText({ text }) {
  return parseChatText(text).map((block, i) => {
    if (block.type === "p") {
      return (
        <p key={i}>
          {block.lines.map((line, j) => (
            <Fragment key={j}>
              {j > 0 && <br />}
              <Segments segments={line} />
            </Fragment>
          ))}
        </p>
      );
    }
    const List = block.type;
    return (
      <List key={i}>
        {block.items.map((item, j) => <li key={j}><Segments segments={item} /></li>)}
      </List>
    );
  });
}

function CopyButton({ text }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // trình duyệt chặn clipboard -> bỏ qua, người dùng vẫn bôi đen để chép được
    }
  };
  return (
    <button type="button" className="ai-chat-copy" onClick={copy}>
      <IconCopy /> {copied ? "Đã chép" : "Chép"}
    </button>
  );
}

export default function AiChatWidget() {
  const status = useAiStatus();
  const { pathname } = useLocation();
  const studentId = studentIdFromPath(pathname);
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState(loadMessages);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [student, setStudent] = useState(null); // { id, name } học sinh đang xem
  const listRef = useRef(null);
  const inputRef = useRef(null);

  const enabled = Boolean(status?.enabled);
  const focusName = studentId && student?.id === studentId ? student.name : null;

  useEffect(() => {
    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(messages.slice(-50)));
    } catch {
      // hết dung lượng / chế độ riêng tư -> chỉ mất lịch sử khi tải lại trang
    }
  }, [messages]);

  useEffect(() => {
    if (!open || !studentId || student?.id === studentId) return;
    let active = true;
    studentApi.getById(studentId)
      .then(({ data }) => { if (active) setStudent({ id: studentId, name: data.name }); })
      .catch(() => {});
    return () => { active = false; };
  }, [open, studentId, student?.id]);

  useEffect(() => {
    if (open) listRef.current?.scrollTo({ top: listRef.current.scrollHeight });
  }, [open, messages, sending, error]);

  useEffect(() => {
    if (!open) return;
    inputRef.current?.focus();
    const onKey = (e) => { if (e.key === "Escape") setOpen(false); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const ask = async (history) => {
    setSending(true);
    setError("");
    try {
      const { data } = await aiApi.chat(history.slice(-MAX_HISTORY), studentId);
      setMessages([...history, { role: "model", content: data.reply }]);
    } catch (err) {
      setError(aiErrorMessage(err, "Trợ lý AI chưa trả lời được. Vui lòng thử lại."));
    } finally {
      setSending(false);
    }
  };

  const send = (text) => {
    const content = text.trim();
    if (!content || sending || !enabled) return;
    const history = [...messages, { role: "user", content }];
    setMessages(history);
    setInput("");
    ask(history);
  };

  const retry = () => {
    if (messages.at(-1)?.role === "user") ask(messages);
  };

  const reset = () => {
    if (sending) return;
    setMessages([]);
    setError("");
    inputRef.current?.focus();
  };

  const suggestions = studentId ? STUDENT_SUGGESTIONS : GENERAL_SUGGESTIONS;

  return (
    <>
      {open && (
        <section className="ai-chat" role="dialog" aria-label="Trợ lý AI">
          <header className="ai-chat-head">
            <span className="ai-chat-avatar"><IconSparkle /></span>
            <div className="ai-chat-title">
              <strong>Trợ lý AI</strong>
              <span>{focusName ? `Đang xem: ${focusName}` : "Hỏi về học sinh, lịch dạy, bài tập…"}</span>
            </div>
            <button type="button" className="btn btn-ghost btn-icon btn-sm" onClick={reset} disabled={sending || messages.length === 0}
              title="Cuộc trò chuyện mới" aria-label="Cuộc trò chuyện mới">
              <IconPlus />
            </button>
            <button type="button" className="btn btn-ghost btn-icon btn-sm" onClick={() => setOpen(false)} title="Đóng" aria-label="Đóng trợ lý AI">
              <IconX />
            </button>
          </header>

          <div className="ai-chat-body" ref={listRef} aria-live="polite">
            {messages.length === 0 && (
              <div className="ai-chat-empty">
                <p>
                  Xin chào! Mình đọc được dữ liệu lớp học của bạn (học sinh, buổi học, bài tập, điểm) để trả lời.
                  {focusName && <> Đang ưu tiên học sinh <strong>{focusName}</strong>.</>}
                </p>
                <div className="ai-chat-suggestions">
                  {suggestions.map((s) => (
                    <button key={s} type="button" className="ai-chat-chip" onClick={() => send(s)} disabled={!enabled || sending}>
                      {s}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {messages.map((m, i) => (
              <div key={i} className={`ai-chat-msg ai-chat-msg-${m.role}`}>
                {m.role === "model" ? (
                  <>
                    <div className="ai-chat-bubble"><ChatText text={m.content} /></div>
                    <CopyButton text={m.content} />
                  </>
                ) : (
                  <div className="ai-chat-bubble">{m.content}</div>
                )}
              </div>
            ))}

            {sending && (
              <div className="ai-chat-msg ai-chat-msg-model">
                <div className="ai-chat-bubble ai-chat-typing" aria-label="Trợ lý đang trả lời">
                  <span /><span /><span />
                </div>
              </div>
            )}

            {error && (
              <div className="ai-chat-error" role="alert">
                <span>{error}</span>
                {messages.at(-1)?.role === "user" && (
                  <button type="button" className="link-btn" onClick={retry}>Thử lại</button>
                )}
              </div>
            )}
          </div>

          <form className="ai-chat-input" onSubmit={(e) => { e.preventDefault(); send(input); }}>
            {status && !enabled && <p className="field-hint">{aiDisabledHint(status)}</p>}
            <div className="ai-chat-compose">
              <textarea
                ref={inputRef}
                className="textarea"
                rows={1}
                maxLength={4000}
                value={input}
                placeholder={enabled ? "Nhập câu hỏi… (Enter để gửi)" : "Trợ lý AI chưa được bật"}
                disabled={!enabled}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                    e.preventDefault();
                    send(input);
                  }
                }}
                aria-label="Câu hỏi cho trợ lý AI"
              />
              <button type="submit" className="btn btn-primary" disabled={!enabled || sending || !input.trim()}>
                Gửi
              </button>
            </div>
            <p className="ai-chat-note">AI có thể sai — kiểm tra lại trước khi gửi cho phụ huynh.</p>
          </form>
        </section>
      )}

      <button
        type="button"
        className={`ai-chat-fab${open ? " is-open" : ""}`}
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-label={open ? "Đóng trợ lý AI" : "Mở trợ lý AI"}
        title="Trợ lý AI"
      >
        {open ? <IconX /> : <IconChatBubble />}
      </button>
    </>
  );
}
