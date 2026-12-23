import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import axiosClient from "../src/api/axiosClient.js";
import { aiApi, aiErrorMessage } from "../src/api/aiApi.js";
import { parseChatText, studentIdFromPath } from "../src/utils/chatText.js";
import { composeFeedback, newQuestion, toQuestionPayload, totalPoints, validateQuestions } from "../src/utils/questions.js";

const originalAdapter = axiosClient.defaults.adapter;
const originalStorage = globalThis.localStorage;
afterEach(() => {
  axiosClient.defaults.adapter = originalAdapter;
  if (originalStorage === undefined) delete globalThis.localStorage;
  else globalThis.localStorage = originalStorage;
});

function capture() {
  globalThis.localStorage = { getItem: () => null }; // interceptor đọc token từ localStorage
  const calls = [];
  axiosClient.defaults.adapter = async (config) => {
    calls.push(config);
    return { data: {}, status: 200, statusText: "OK", headers: {}, config };
  };
  return calls;
}

test("đề có cấu trúc: kiểm tra tổng điểm 10, nhập điểm kiểu Việt Nam", () => {
  const qs = [newQuestion({ content: "Câu 1", points: 2.5 }), { ...newQuestion(), content: "Câu 2", points: "7,5" }];
  assert.equal(totalPoints(qs), 10);
  assert.equal(validateQuestions(qs), "");
  assert.deepEqual(toQuestionPayload(qs).map((q) => q.points), [2.5, 7.5]);
  assert.match(validateQuestions([{ ...qs[0], points: "3" }]), /Tổng điểm/);
  assert.match(validateQuestions([{ ...qs[0], content: " " }]), /chưa có nội dung/);
  assert.equal(validateQuestions([]), "");
});

test("nhận xét từ bản nháp AI không vượt 2000 ký tự", () => {
  const text = composeFeedback({ feedback: "x".repeat(1990), suggestions: ["Luyện thêm dấu"] });
  assert.equal(text.length, 2000);
  assert.match(composeFeedback({ feedback: "Tốt", suggestions: ["A"] }), /Gợi ý cải thiện:\n- A/);
});

test("API AI gọi đúng endpoint, có timeout riêng cho lời gọi AI", async () => {
  const calls = capture();
  await aiApi.createGradingDraft(5, "");
  await aiApi.draftAssignment(3, { topic: "Phân số" });
  await aiApi.chat([{ role: "user", content: "Ai cần chú ý?" }], 7);
  await aiApi.chat([{ role: "user", content: "Chào" }]);
  assert.equal(calls[0].url, "/submissions/5/ai-grading");
  assert.deepEqual(JSON.parse(calls[0].data), { criteria: null });
  assert.equal(calls[0].timeout, 120000);
  assert.equal(calls[1].url, "/students/3/assignments/ai-draft");
  assert.equal(calls[2].url, "/ai/chat");
  assert.equal(calls[2].timeout, 120000);
  assert.deepEqual(JSON.parse(calls[2].data), { messages: [{ role: "user", content: "Ai cần chú ý?" }], studentId: 7 });
  assert.equal(JSON.parse(calls[3].data).studentId, null);
});

test("thông báo lỗi AI dễ hiểu", () => {
  assert.match(aiErrorMessage({ code: "ECONNABORTED" }), /quá lâu/);
  assert.equal(aiErrorMessage({ response: { data: { message: "Hết lượt" } } }), "Hết lượt");
});

test("khung chat: tách đoạn, danh sách, in đậm và nhận học sinh đang xem từ URL", () => {
  const blocks = parseChatText("## Tóm tắt\nEm **An** học tốt.\n\n- Toán: **8**\n- Lý: 7\n1. Ôn bài\n2. Làm thêm");
  assert.deepEqual(blocks.map((b) => b.type), ["p", "ul", "ol"]);
  assert.deepEqual(blocks[0].lines[0], [{ text: "Tóm tắt", bold: false }]);
  assert.deepEqual(blocks[0].lines[1], [{ text: "Em ", bold: false }, { text: "An", bold: true }, { text: " học tốt.", bold: false }]);
  assert.equal(blocks[1].items.length, 2);
  assert.equal(blocks[2].items[1][0].text, "Làm thêm");
  assert.equal(parseChatText("<b>x</b>")[0].lines[0][0].text, "<b>x</b>"); // hiển thị như chữ, không chạy HTML
  const italic = parseChatText("*Lưu ý:* chọn *Học sinh* → tab **Bài tập**; 2 * 3 = 6; ten_bien")[0].lines[0];
  assert.deepEqual(italic.filter((s) => s.italic).map((s) => s.text), ["Lưu ý:", "Học sinh"]);
  assert.deepEqual(italic.filter((s) => s.bold).map((s) => s.text), ["Bài tập"]);
  assert.ok(italic.map((s) => s.text).join("").includes("2 * 3 = 6; ten_bien"));
  assert.equal(studentIdFromPath("/teacher/students/12"), 12);
  assert.equal(studentIdFromPath("/teacher/students/12/edit"), 12);
  assert.equal(studentIdFromPath("/teacher/students"), null);
  assert.equal(studentIdFromPath("/teacher/sessions"), null);
});
