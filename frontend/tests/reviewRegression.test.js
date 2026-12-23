import test from "node:test";
import assert from "node:assert/strict";
import axiosClient from "../src/api/axiosClient.js";
import { parseStoredAuth, tokenExpiresAt } from "../src/utils/authStorage.js";
import { getInitial } from "../src/utils/format.js";

test("malformed or incomplete saved sessions cannot authenticate", () => {
  for (const raw of [null, "oops", "{}", "[]", '"text"', '{"accessToken":"x","role":"ADMIN","userId":1}', '{"accessToken":"x","role":"TEACHER","userId":1}']) assert.equal(parseStoredAuth(raw),null);
});
test("valid teacher and student sessions require the correct owner id", () => {
  const teacher = { accessToken: "test", role: "TEACHER", userId: 1, teacherId: 2 };
  assert.deepEqual(parseStoredAuth(JSON.stringify(teacher)),teacher);
  assert.equal(parseStoredAuth(JSON.stringify({...teacher,teacherId:-1})),null);
  assert.equal(parseStoredAuth(JSON.stringify({...teacher,accessToken:" "})),null);
  assert.equal(parseStoredAuth(JSON.stringify({accessToken:"test",role:"STUDENT",userId:3,studentId:4})).studentId,4);
});
test("blank avatar names do not crash the whole page", () => {
  for (const name of [undefined,null,"","  "]) assert.equal(getInitial(name),"?");
  assert.equal(getInitial("Nguyễn Minh Anh"),"A");
});

test("only a 401 for the current authenticated request clears the session", async (t) => {
  let token = "first";
  const session = () => JSON.stringify({ accessToken: token, userId: 1, teacherId: 2, role: "TEACHER" });
  const removed = [];
  const oldAdapter = axiosClient.defaults.adapter;
  const oldStorage = globalThis.localStorage;
  const oldWindow = globalThis.window;
  t.after(() => {
    axiosClient.defaults.adapter = oldAdapter;
    if (oldStorage === undefined) delete globalThis.localStorage;
    else globalThis.localStorage = oldStorage;
    if (oldWindow === undefined) delete globalThis.window;
    else globalThis.window = oldWindow;
  });
  globalThis.localStorage = { getItem: session, removeItem: key => removed.push(key) };
  globalThis.window = { location: { pathname: "/teacher/dashboard" } };
  const headers = [];
  axiosClient.defaults.adapter = async config => {
    headers.push(config.headers.Authorization);
    if (config.url === "/account") token = "renewed";
    throw Object.assign(new Error("Unauthorized"), { response: { status: 401 }, config });
  };
  await assert.rejects(axiosClient.post("/auth/login"), /Unauthorized/);
  await assert.rejects(axiosClient.get("/account"), /Unauthorized/);
  assert.deepEqual(headers, [undefined, "Bearer first"]);
  assert.deepEqual(removed, []);
  await assert.rejects(axiosClient.get("/students"), /Unauthorized/);
  assert.deepEqual(removed, ["auth"]);
  assert.equal(globalThis.window.location.href, "/login");
});

test("stored auth with an expired JWT is treated as logged out", () => {
  const jwt = (exp) => `h.${Buffer.from(JSON.stringify({ sub: "1", exp })).toString("base64url")}.s`;
  const session = (accessToken) => JSON.stringify({ accessToken, role: "TEACHER", userId: 1, teacherId: 2 });
  const now = Math.floor(Date.now() / 1000);
  assert.equal(parseStoredAuth(session(jwt(now - 10))), null);
  assert.equal(parseStoredAuth(session(jwt(now + 3600))).teacherId, 2);
  assert.equal(tokenExpiresAt(jwt(now + 60)), (now + 60) * 1000);
  assert.equal(tokenExpiresAt("not-a-jwt"), null);
});
