import axiosClient from "./axiosClient.js";

// Chia sẻ lần kiểm tra của AuthLayout với Login, kể cả khi React chạy effect hai lần.
const READY_TTL_MS = 60_000;
let readyAt = -Infinity;
let pending;

async function probe() {
  const apiBase = axiosClient.defaults.baseURL || "";
  const healthUrl = apiBase.replace(/\/api\/?$/, "") + "/actuator/health";
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10_000);
  try {
    const response = await fetch(healthUrl, {
      cache: "no-store",
      credentials: "omit",
      signal: controller.signal,
    });
    // Một số môi trường chỉ định tuyến /api. Để chính API xác thực xử lý khi đó.
    if ([401, 403, 404].includes(response.status)) return "unsupported";
    if (response.status === 429) return "limited";
    // Proxy có thể trả trang HTML chờ khởi động với HTTP 200.
    if (response.ok && (await response.json()).status === "UP") {
      readyAt = Date.now();
      return "ready";
    }
  } catch {
    // Mất kết nối, hết hạn hoặc proxy chưa trả JSON. Không ghi nhớ là đã sẵn sàng.
  } finally {
    clearTimeout(timeout);
  }
  return "waiting";
}

export function wakeServer(force = false) {
  if (pending) return pending;
  const age = Date.now() - readyAt;
  if (!force && age >= 0 && age < READY_TTL_MS) return Promise.resolve("ready");
  readyAt = -Infinity;
  pending = probe().finally(() => { pending = null; });
  return pending;
}

// Hủy chờ riêng cho lần đăng nhập này, không hủy GET dùng chung với trang khác.
function waitForProbe(signal, remaining, force, delay) {
  return new Promise((resolve) => {
    const finish = (result) => {
      clearTimeout(timer);
      clearTimeout(start);
      signal?.removeEventListener("abort", cancel);
      resolve(result);
    };
    const cancel = () => finish("cancelled");
    const timer = setTimeout(() => finish("timeout"), remaining);
    const start = setTimeout(() => wakeServer(force).then(finish), delay);
    signal?.addEventListener("abort", cancel, { once: true });
  });
}

export async function waitForServer(signal, deadline, retry) {
  let delay = retry ? 1000 : 0;
  while (Date.now() < deadline) {
    signal?.throwIfAborted();
    const state = await waitForProbe(signal, deadline - Date.now(), retry, delay);
    signal?.throwIfAborted();
    if (state === "ready" || state === "unsupported") return;
    if (state === "limited") {
      throw Object.assign(new Error("Too many requests"), { response: { status: 429 } });
    }
    if (state === "timeout") break;
    if (globalThis.navigator?.onLine === false) {
      throw Object.assign(new Error("Offline"), { code: "ERR_NETWORK" });
    }
    delay = Math.min(5000, delay + 2000);
  }
  throw Object.assign(new Error("Server not ready"), { code: "ETIMEDOUT" });
}
