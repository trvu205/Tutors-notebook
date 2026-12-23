import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import axiosClient from "../src/api/axiosClient.js";
import { subjectApi } from "../src/api/subjectApi.js";
import { searchTeacherGuide, teacherGuide } from "../src/help/teacherGuide.js";
import { getTeacherHelpSection } from "../src/help/teacherHelpRoutes.js";

const originalAdapter = axiosClient.defaults.adapter;
const originalStorage = globalThis.localStorage;
afterEach(() => {
  axiosClient.defaults.adapter = originalAdapter;
  if (originalStorage === undefined) delete globalThis.localStorage;
  else globalThis.localStorage = originalStorage;
});
function requests(handler) {
  globalThis.localStorage = { getItem: () => null };
  const calls = [];
  axiosClient.defaults.adapter = async (config) => {
    calls.push({ method: config.method, url: config.url, data: config.data && JSON.parse(config.data) });
    return { status: 200, statusText: "OK", headers: {}, config, data: await handler(config) };
  };
  return calls;
}

test("adding an existing subject name reuses it without duplicate creation", async () => {
  const calls = requests(() => [{ id: 5, name: "Lý 9" }]);
  assert.deepEqual(await subjectApi.findOrCreate("  lý 9  "), { id: 5, name: "Lý 9" });
  assert.equal(calls.length, 1);
  assert.equal(calls[0].method, "get");
});
test("new subject names are trimmed before sending", async () => {
  const calls = requests((config) => config.method === "get" ? [] : { id: 5, name: "Lý 9" });
  await subjectApi.findOrCreate("  Lý 9  ");
  assert.deepEqual(calls[1], { method: "post", url: "/subjects", data: { name: "Lý 9" } });
});
test("automatic assignment preserves the student's latest existing subjects", async () => {
  const calls = requests((config) => config.method === "get" ? { subjects: [{ id: 1 }, { id: 7 }] } : {});
  await subjectApi.addToStudent(2, 5);
  assert.deepEqual(calls[1], { method: "put", url: "/students/2/subjects", data: { subjectIds: [1, 7, 5] } });
});
test("assignment retries do not append duplicate subject links", async () => {
  const calls = requests(() => ({ subjects: [{ id: 5 }] }));
  await subjectApi.addToStudent(2, 5);
  assert.equal(calls.length, 1);
});
test("a failed student lookup never replaces the assigned subjects with an empty list", async () => {
  const calls = requests(() => { throw new Error("offline"); });
  await assert.rejects(subjectApi.addToStudent(2, 5), /offline/);
  assert.equal(calls.length, 1);
});
test("contextual help resolves list, detail and account pages", () => {
  for (const [path, expected] of Object.entries({
    "/teacher/students/42": "student-profile", "/teacher/assignments/9": "assignments",
    "/teacher/sessions/": "sessions", "/teacher/scores": "scores", "/teacher/settings": "settings",
    "/teacher/account": "account", "/teacher/dashboard": "dashboard", "/teacher/students": "students",
  })) assert.equal(getTeacherHelpSection(path), expected);
});
test("guide search supports Vietnamese words without accents and does not change the source", () => {
  const before = JSON.stringify(teacherGuide);
  assert.ok(searchTeacherGuide("hoc phi").some((section) => section.id === "tuition"));
  assert.ok(searchTeacherGuide("ghi nhieu buoi").some((section) => section.id === "sessions"));
  assert.equal(searchTeacherGuide("zzzz-no-match").length, 0);
  assert.equal(searchTeacherGuide("   "), teacherGuide);
  assert.equal(JSON.stringify(teacherGuide), before);
});
test("all help anchors are unique, populated and teacher-only", () => {
  assert.equal(new Set(teacherGuide.map((section) => section.id)).size, teacherGuide.length);
  for (const section of teacherGuide) {
    assert.match(section.id, /^[a-z-]+$/);
    if (section.href) assert.match(section.href, /^\/teacher\//);
    assert.equal(new Set(section.topics.map((topic) => topic.id)).size, section.topics.length);
    for (const topic of section.topics) assert.ok(topic.steps.length && topic.steps.every((step) => step.trim()));
  }
});
