import test from "node:test";
import assert from "node:assert/strict";
import { shouldShowTodayPrompt } from "../today-prompt.js";

test("today prompt appears only when there is no saved transaction or dismissal today", () => {
  const today = "2026-12-11";
  assert.equal(shouldShowTodayPrompt([], today, ""), true);
  assert.equal(shouldShowTodayPrompt([{ date: today }], today, ""), false);
  assert.equal(shouldShowTodayPrompt([], today, today), false);
  assert.equal(shouldShowTodayPrompt([], today, "2026-12-10"), true);
});

test("today prompt rejects an invalid current date", () => {
  assert.equal(shouldShowTodayPrompt([], "2026-02-30", ""), false);
});
