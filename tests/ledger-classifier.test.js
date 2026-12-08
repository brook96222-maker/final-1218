import test from "node:test";
import assert from "node:assert/strict";
import { classifyEntry } from "../ledger-classifier.js";

test("common Taiwanese beverage names classify as food drinks", () => {
  for (const name of ["珍奶", "珍珠奶茶", "波霸奶茶", "手搖飲", "美式", "豆漿"]) {
    assert.deepEqual(classifyEntry(name, "expense", "12:00"), {
      category: "伙食費", subcategory: "飲料", label: "依內容建議"
    });
  }
});

test("known food names use the selected 24-hour consumption time", () => {
  const cases = [
    ["飯糰", "08:00", "早餐"],
    ["雞腿便當", "12:00", "午餐"],
    ["地瓜", "15:00", "點心"],
    ["牛肉麵", "19:00", "晚餐"],
    ["鹽酥雞", "23:30", "宵夜"],
    ["蛋餅", "02:00", "宵夜"]
  ];
  for (const [name, time, subcategory] of cases) {
    assert.equal(classifyEntry(name, "expense", time).subcategory, subcategory);
  }
});

test("ambiguous food times require a meal choice while keeping food category", () => {
  for (const time of ["10:30", "10:59", "21:00", "21:59"]) {
    assert.deepEqual(classifyEntry("便當", "expense", time), {
      category: "伙食費", subcategory: "", label: "請選擇餐別", needsMealChoice: true
    });
  }
});

test("explicit meal words and remembered choices override clock inference", () => {
  assert.equal(classifyEntry("午餐便當", "expense", "22:30").subcategory, "午餐");
  assert.equal(classifyEntry("便當", "expense", "22:30", {
    category: "伙食費", subcategory: "晚餐"
  }).subcategory, "晚餐");
});
