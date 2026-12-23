import assert from "node:assert/strict";
import { test } from "node:test";
import { DEFAULT_SUBJECT_COLOR, subjectColorStyle } from "../src/utils/subjectColor.js";

test("chosen colors are preserved and text stays readable on light and dark backgrounds", () => {
  assert.deepEqual(subjectColorStyle("#123456"), { backgroundColor: "#123456", color: "#ffffff" });
  assert.deepEqual(subjectColorStyle("#FFFF00"), { backgroundColor: "#FFFF00", color: "#000000" });
  assert.deepEqual(subjectColorStyle("#ffffff"), { backgroundColor: "#ffffff", color: "#000000" });
  assert.deepEqual(subjectColorStyle("#000000"), { backgroundColor: "#000000", color: "#ffffff" });
});

test("legacy, unassigned and invalid colors use the same neutral fallback", () => {
  for (const color of [undefined, null, "", "red", "#fff", "url(test)", "#12345678"]) {
    assert.equal(subjectColorStyle(color).backgroundColor, DEFAULT_SUBJECT_COLOR);
  }
});
