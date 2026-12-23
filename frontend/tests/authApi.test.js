import assert from "node:assert/strict";
import { afterEach, beforeEach, test } from "node:test";
import axiosClient from "../src/api/axiosClient.js";
import { authApi, authError } from "../src/api/authApi.js";
import { wakeServer } from "../src/api/serverWake.js";

const originalAdapter = axiosClient.defaults.adapter;
const originalStorage = globalThis.localStorage;
const credentials = { email: "fixture", password: "test-password" };
const up = () => Response.json({ status: "UP" });
const success = (config) => ({ status: 200, data: { accessToken: "fixture" }, headers: {}, config });
let clock = 0;
beforeEach((t) => {
  clock += 300_000; // Hết hạn kết quả health của test trước.
  t.mock.method(Date, "now", () => clock);
  t.mock.method(globalThis, "fetch", async () => up());
});
afterEach(() => {
  axiosClient.defaults.adapter = originalAdapter;
  if (originalStorage === undefined) delete globalThis.localStorage;
  else globalThis.localStorage = originalStorage;
});

test("cancelled login ignores a late success without deleting the existing session", async () => {
  globalThis.localStorage = {
    getItem: () => null,
    removeItem: () => assert.fail("Cancelling login must not delete auth"),
  };
  const controller = new AbortController();
  let release;
  let started;
  const ready = new Promise((resolve) => { started = resolve; });
  axiosClient.defaults.adapter = (config) => new Promise((resolve) => {
    started();
    release = () => resolve({ status: 200, data: { accessToken: "late" }, headers: {}, config });
  });
  const result = authApi.login({ email: "teacher", password: "test-password" }, controller.signal);
  await ready;
  controller.abort();
  release();
  await assert.rejects(result, (error) => error.code === "ERR_CANCELED");
});

test("timeout and network errors explain the failure without claiming a cold start", () => {
  for (const code of ["ECONNABORTED", "ETIMEDOUT"]) {
    assert.match(authError({ code }, "fallback"), /chưa phản hồi kịp/);
  }
  assert.match(authError({ code: "ERR_NETWORK" }, "fallback"), /kiểm tra mạng/);
});

test("server validation and rate-limit messages are preserved", () => {
  assert.equal(authError({ response: { data: { errors: { email: "Thiếu tài khoản" } } } }, "fallback"), "Thiếu tài khoản");
  assert.equal(authError({ response: { status: 429, data: { message: "Thử lại sau 60 giây" } } }, "fallback"), "Thử lại sau 60 giây");
  assert.equal(authError({}, "fallback"), "fallback");
  assert.match(authError({ response: { status: 503, data: "<html>Unavailable</html>" } }, "fallback"), /tạm thời/);
});

test("authentication allows a slow startup and submits each credential only once", async () => {
  const requests = [];
  axiosClient.defaults.adapter = async (config) => {
    requests.push(config);
    return success(config);
  };
  await authApi.login({ email: "fixture", password: "test-password" });
  await authApi.register({});
  await authApi.startGoogle("test-code");
  assert.deepEqual(requests.map(r => r.url), ["/auth/login", "/auth/register", "/auth/google"]);
  assert.deepEqual(requests.map(r => r.timeout), [90_000, 240_000, 240_000]);
  assert.equal(axiosClient.defaults.timeout, 60_000);
});

test("wake requests coalesce, resume after idle, and recover from an unavailable backend", async () => {
  let available = true;
  fetch.mock.mockImplementation(async () => available ? up() : new Response(null, { status: 503 }));
  await Promise.all([wakeServer(), wakeServer()]);
  await wakeServer();
  assert.equal(fetch.mock.callCount(), 1);
  const [url, options] = fetch.mock.calls[0].arguments;
  assert.ok(url.endsWith("/actuator/health"));
  assert.equal(options.credentials, "omit");
  clock += 16 * 60_000;
  available = false;
  await wakeServer();
  available = true;
  await wakeServer();
  assert.equal(fetch.mock.callCount(), 3);
});

test("cold login waits through an HTML splash and DOWN before sending one password", async () => {
  const calls = [];
  const replies = [new Response("<html>Starting</html>"), Response.json({ status: "DOWN" }), up()];
  fetch.mock.mockImplementation(async () => {
    calls.push("health");
    return replies.shift();
  });
  axiosClient.defaults.adapter = async (config) => {
    calls.push("login");
    return success(config);
  };
  await wakeServer();
  await authApi.login(credentials);
  assert.deepEqual(calls, ["health", "health", "health", "login"]);
});

test("a timeout reconnects via a fresh health check then signs in once more", async () => {
  const phases = [];
  let posts = 0;
  axiosClient.defaults.adapter = async (config) => {
    if (++posts === 1) throw Object.assign(new Error("timeout"), { code: "ECONNABORTED" });
    return success(config);
  };
  const result = await authApi.login(credentials, undefined, phase => phases.push(phase));
  assert.equal(result.data.accessToken, "fixture");
  assert.equal(posts, 2);
  assert.equal(fetch.mock.callCount(), 2);
  assert.deepEqual(phases, ["connecting", "authenticating", "reconnecting", "authenticating"]);
});

test("transient failures retry within the remaining time and stop at the deadline", async () => {
  const timeouts = [];
  axiosClient.defaults.adapter = async (config) => {
    timeouts.push(config.timeout);
    clock += config.timeout; // Mỗi lần thử dùng hết thời gian được cấp.
    if (timeouts.length === 1) throw { response: { status: 503 } };
    throw { code: "ERR_NETWORK" };
  };
  await assert.rejects(authApi.login(credentials), { code: "ERR_NETWORK" });
  assert.deepEqual(timeouts, [90_000, 90_000, 60_000]);
});

test("validation, credentials, permission and rate limit failures never replay", async () => {
  for (const status of [400, 401, 403, 429, 500]) {
    let posts = 0;
    axiosClient.defaults.adapter = async () => {
      posts++;
      throw { response: { status } };
    };
    await assert.rejects(authApi.login(credentials), err => err.response.status === status);
    assert.equal(posts, 1);
  }
});

test("cancelling a shared wake does not send credentials or break other callers", async () => {
  const controller = new AbortController();
  const pending = Promise.withResolvers();
  fetch.mock.mockImplementation(() => pending.promise);
  const wake = wakeServer();
  let posts = 0;
  axiosClient.defaults.adapter = async () => { posts++; };
  const result = authApi.login(credentials, controller.signal);
  await new Promise(resolve => setTimeout(resolve, 10));
  controller.abort();
  await assert.rejects(result, { name: "AbortError" });
  pending.resolve(up());
  assert.equal(await wake, "ready");
  assert.equal(fetch.mock.callCount(), 1);
  assert.equal(posts, 0);
});

test("a late UP cannot extend the total login deadline", async () => {
  fetch.mock.mockImplementation(async () => {
    clock += 240_001;
    return up();
  });
  axiosClient.defaults.adapter = async () => assert.fail("deadline exceeded");
  await assert.rejects(authApi.login(credentials), { code: "ETIMEDOUT" });
});

test("health rate limit stops the login before any POST", async () => {
  fetch.mock.mockImplementation(async () => new Response(null, { status: 429 }));
  axiosClient.defaults.adapter = async () => assert.fail("rate limited");
  await assert.rejects(authApi.login(credentials), error => error.response.status === 429);
});

test("a proxy loading page is never treated as a signed-in user", async () => {
  let posts = 0;
  axiosClient.defaults.adapter = async config => ++posts === 1
    ? { status: 200, data: "<!doctype html><html>Loading</html>", headers: {}, config }
    : success(config);
  const result = await authApi.login(credentials);
  assert.equal(posts, 2);
  assert.equal(result.data.accessToken, "fixture");
});

test("cancelling during reconnect prevents the second POST", async () => {
  const controller = new AbortController();
  let posts = 0;
  axiosClient.defaults.adapter = async () => {
    posts++;
    throw { code: "ETIMEDOUT" };
  };
  const result = authApi.login(credentials, controller.signal, phase => {
    if (phase === "reconnecting") controller.abort();
  });
  await assert.rejects(result, { name: "AbortError" });
  assert.equal(posts, 1);
});
