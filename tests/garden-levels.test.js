import test from "node:test";
import assert from "node:assert/strict";
import { getGardenLevel } from "../garden-levels.js";

test("garden starts at level one and previews the first farm decoration", () => {
  const status = getGardenLevel(0);
  assert.equal(status.current.level, 1);
  assert.equal(status.current.title, "新手農人");
  assert.equal(status.next.reward, "農地名牌");
  assert.equal(status.flowersToNext, 1);
  assert.equal(status.progress, 0);
});

test("each flower-count milestone unlocks the matching farm level and decoration", () => {
  const milestones = [1, 3, 6, 9, 12, 16, 20];
  const rewards = ["農地名牌", "稻草人", "木長椅", "花藤拱門", "手壓水井", "石砌鳥浴池", "玻璃溫室"];
  milestones.forEach(function(count, index) {
    const status = getGardenLevel(count);
    assert.equal(status.current.level, index + 2);
    assert.equal(status.current.reward, rewards[index]);
  });
});

test("garden level progress is based on planted flowers and stops at the eighth level", () => {
  assert.equal(getGardenLevel(2).progress, 50);
  const complete = getGardenLevel(24);
  assert.equal(complete.flowersPlanted, 20);
  assert.equal(complete.current.level, 8);
  assert.equal(complete.next, null);
  assert.equal(complete.progress, 100);
});

test("invalid flower counts safely resolve to the first level", () => {
  assert.equal(getGardenLevel(NaN).current.level, 1);
  assert.equal(getGardenLevel(-3).flowersPlanted, 0);
});
