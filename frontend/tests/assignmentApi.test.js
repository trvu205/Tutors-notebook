import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import axiosClient from "../src/api/axiosClient.js";
import { assignmentApi } from "../src/api/assignmentApi.js";

const originalAdapter = axiosClient.defaults.adapter;
const originalStorage = globalThis.localStorage;
afterEach(() => {
  axiosClient.defaults.adapter = originalAdapter;
  if (originalStorage === undefined) delete globalThis.localStorage;
  else globalThis.localStorage = originalStorage;
});

function captureRequest() {
  globalThis.localStorage = { getItem: () => null };
  let request;
  axiosClient.defaults.adapter = async (config) => {
    request = config;
    return { status: 201, statusText: "Created", data: { id: 12 }, headers: {}, config };
  };
  return () => request;
}

test("creating without an attachment preserves the JSON API", async () => {
  const request = captureRequest();
  const values = { title: "Ôn tập", deadline: "2027-01-01T10:00", description: "Bài 1" };
  await assignmentApi.create(7, { ...values, file: null });
  assert.equal(request().url, "/students/7/assignments");
  assert.deepEqual(JSON.parse(request().data), values);
});

test("creating with an attachment sends JSON metadata and the original file together", async () => {
  const request = captureRequest();
  const values = { title: "Ôn tập", deadline: "2027-01-01T10:00", description: "Bài 1" };
  const file = new File(["%PDF-1.7\nfixture"], "đề-bài.pdf", { type: "application/pdf" });
  await assignmentApi.create(7, { ...values, file });
  const form = request().data;
  assert.ok(form instanceof FormData);
  assert.deepEqual([...form.keys()], ["assignment", "file"]);
  assert.equal(form.get("assignment").type, "application/json");
  assert.deepEqual(JSON.parse(await form.get("assignment").text()), values);
  assert.equal(form.get("file").name, file.name);
  assert.equal(await form.get("file").text(), await file.text());
});
