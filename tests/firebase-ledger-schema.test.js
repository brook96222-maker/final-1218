import test from "node:test";
import assert from "node:assert/strict";
import { buildSnapshot, makeCollections } from "../firebase-ledger-service.js";
import { getFirebaseAuthErrorMessage } from "../firebase-auth-service.js";

test("Firestore garden documents use the validated security-rule fields", () => {
  const snapshot = {
    transactions: [],
    categoryRules: {},
    watchedCategory: "伙食費",
    monthlyBudgets: {},
    gardenDays: [],
    gardenAdventure: { unlockedCount: 4, explored: [0, 2] },
    gardenPlot: Array.from({ length: 36 }, (_, index) => index === 11
      ? { flowerIndex: 3, plantedAtDayCount: 5 }
      : null),
    gardenHarvests: [],
    promptDismissedDate: ""
  };

  const collections = makeCollections(snapshot);
  assert.deepEqual(collections.get("gardenExplored").get("2"), { destinationKey: "2" });
  assert.deepEqual(collections.get("gardenPlots").get("3"), {
    flowerKey: "3",
    cellIndex: 11,
    plantedAtCount: 900005
  });

  const restored = buildSnapshot(collections, new Map([
    ["gardenProgress", { unlockedCount: 4 }],
    ["preferences", { watchedCategory: "伙食費" }],
    ["ledgerMeta", { promptDismissedDate: "" }]
  ]));
  assert.deepEqual(restored.gardenAdventure, { unlockedCount: 4, explored: [0, 2] });
  assert.deepEqual(restored.gardenPlot[11], { flowerIndex: 3, plantedAtDayCount: 5 });
});

test("Firestore transaction and preference documents preserve app fields", () => {
  const snapshot = {
    transactions: [{ id: "txn-1", type: "expense", amount: 85, description: "珍奶", category: "伙食費", subcategory: "飲料", date: "2026-12-10", time: "20:10" }],
    categoryRules: { "expense::珍奶": { normalizedDescription: "珍奶", type: "expense", category: "伙食費", subcategory: "飲料", source: "userConfirmed", updatedAt: "2026-12-10T12:00:00.000Z" } },
    watchedCategory: "伙食費",
    monthlyBudgets: { "2026-12": 12000 },
    gardenDays: ["2026-12-10"],
    gardenAdventure: { unlockedCount: 1, explored: [] },
    gardenPlot: Array(36).fill(null),
    gardenHarvests: [],
    promptDismissedDate: "2026-12-09"
  };

  const collections = makeCollections(snapshot);
  assert.deepEqual(collections.get("transactions").get("txn-1"), snapshot.transactions[0]);
  assert.deepEqual(Array.from(collections.get("categoryRules").values())[0], snapshot.categoryRules["expense::珍奶"]);
  assert.deepEqual(collections.get("monthlyBudgets").get("2026-12"), { month: "2026-12", amount: 12000 });
  assert.deepEqual(collections.get("gardenDays").get("2026-12-10"), { date: "2026-12-10" });
});

test("Firestore flower plots preserve their transaction growth progress", () => {
  const collections = new Map([
    "transactions", "categoryRules", "monthlyBudgets", "gardenDays", "gardenExplored", "gardenPlots", "gardenHarvests"
  ].map((name) => [name, new Map()]));
  collections.get("transactions").set("txn-a", { id: "txn-a", date: "2026-12-04" });
  collections.get("transactions").set("txn-b", { id: "txn-b", date: "2026-12-04" });
  collections.get("gardenDays").set("2026-12-04", { date: "2026-12-04" });
  collections.get("gardenDays").set("2026-12-05", { date: "2026-12-05" });
  collections.get("gardenPlots").set("3", { flowerKey: "3", cellIndex: 11, plantedAtCount: 100009 });

  const migrated = buildSnapshot(collections, new Map());
  assert.deepEqual(migrated.gardenPlot[11], { flowerIndex: 3, plantedAtTransactionCount: 2, growthCredit: 1 });
});

test("disabled LINE login reports its setup state clearly", () => {
  assert.equal(
    getFirebaseAuthErrorMessage({ code: "auth/line-provider-unavailable" }, "LINE"),
    "LINE 登入目前尚未開放，請先使用 Google 帳號登入。"
  );
});

test("mobile Firebase initial-state errors tell users how to restart sign-in", () => {
  assert.match(getFirebaseAuthErrorMessage({ code: "auth/missing-initial-state" }), /回到網站.*Safari 或 Chrome/);
  assert.match(getFirebaseAuthErrorMessage({ code: "auth/initial-state-missing" }), /關閉登入頁.*Safari 或 Chrome/);
});
