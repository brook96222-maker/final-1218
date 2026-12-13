import test from "node:test";
import assert from "node:assert/strict";
import { createMockLedgerService } from "../mock-ledger-service.js";
import { createMockAuthService } from "../mock-auth-service.js";
import { GARDEN_DESTINATIONS, getGardenDayCount, getGardenProgress } from "../garden-journey.js";

function createMemoryStorage(initial = {}) {
  const values = new Map(Object.entries(initial));
  return {
    getItem(key) { return values.has(key) ? values.get(key) : null; },
    setItem(key, value) { values.set(key, String(value)); },
    removeItem(key) { values.delete(key); },
    has(key) { return values.has(key); },
    keys() { return Array.from(values.keys()); }
  };
}

test("mock ledger saves valid transactions and rejects invalid amounts", () => {
  const storage = createMemoryStorage();
  const service = createMockLedgerService({ storage });
  const transaction = {
    id: "tx-1", type: "expense", amount: 120, description: "午餐便當",
    category: "伙食費", subcategory: "午餐", date: "2026-12-04"
  };
  assert.equal(service.saveTransactions([transaction]), true);
  assert.deepEqual(service.getTransactions(), [transaction]);
  assert.equal(service.saveTransactions([{ ...transaction, amount: 0 }]), false);
  assert.deepEqual(service.getTransactions(), [transaction]);
});

test("monthly budgets are stored by month, validated, and removable", () => {
  const service = createMockLedgerService({ storage: createMemoryStorage() });
  assert.equal(service.getMonthlyBudget("2026-12"), 0);
  assert.equal(service.setMonthlyBudget("2026-12", 15000), true);
  assert.equal(service.getMonthlyBudget("2026-12"), 15000);
  assert.equal(service.getMonthlyBudget("2027-01"), 0);
  assert.equal(service.setMonthlyBudget("2026-13", 10000), false);
  assert.equal(service.setMonthlyBudget("2026-12", 0), true);
  assert.equal(service.getMonthlyBudget("2026-12"), 0);
});

test("mock ledger preserves a valid 24-hour consumption time", () => {
  const service = createMockLedgerService({ storage: createMemoryStorage() });
  const transaction = {
    id: "timed-tx", type: "expense", amount: 85, description: "珍奶",
    category: "伙食費", subcategory: "飲料", date: "2026-12-09", time: "14:35"
  };
  assert.equal(service.saveTransactions([transaction]), true);
  assert.deepEqual(service.getTransactions(), [transaction]);
  assert.equal(service.saveTransactions([{ ...transaction, time: "25:00" }]), false);
  assert.deepEqual(service.getTransactions(), [transaction]);
});

test("mock ledger remains usable in memory when browser storage is unavailable", () => {
  const service = createMockLedgerService({ storage: null });
  const transaction = {
    id: "memory-tx", type: "expense", amount: 65, description: "拿鐵",
    category: "伙食費", subcategory: "飲料", date: "2026-12-04"
  };

  assert.equal(service.saveTransactions([transaction]), true);
  assert.deepEqual(service.getTransactions(), [transaction]);
  assert.equal(service.getStatus().persistenceAvailable, false);
  assert.match(service.getStatus().warning, /暫存/);
});

test("mock ledger keeps the latest in-memory change if storage writes fail", () => {
  const values = new Map();
  const storage = {
    getItem(key) { return values.has(key) ? values.get(key) : null; },
    setItem() { throw new Error("storage blocked"); },
    removeItem(key) { values.delete(key); }
  };
  const service = createMockLedgerService({ storage });
  const transaction = {
    id: "blocked-write-tx", type: "expense", amount: 65, description: "拿鐵",
    category: "伙食費", subcategory: "飲料", date: "2026-12-04"
  };

  assert.equal(service.saveTransactions([transaction]), true);
  assert.deepEqual(service.getTransactions(), [transaction]);
  assert.equal(service.getStatus().persistenceAvailable, false);
  assert.match(service.getStatus().warning, /暫存/);
});

test("mock account data can be cleared from the in-memory fallback", () => {
  const service = createMockLedgerService({ storage: null });
  const transaction = {
    id: "memory-delete-tx", type: "expense", amount: 65, description: "拿鐵",
    category: "伙食費", subcategory: "飲料", date: "2026-12-04"
  };

  assert.equal(service.saveTransactions([transaction]), true);
  assert.equal(service.deleteAllUserData(), true);
  assert.deepEqual(service.getTransactions(), []);
});

test("manual category choice is remembered by normalized description", () => {
  const service = createMockLedgerService({ storage: createMemoryStorage() });
  assert.equal(service.saveCategoryRule("  拿鐵  ", "expense", "伙食費", "飲料"), true);
  const rule = service.getCategoryRule("拿鐵", "expense");
  assert.equal(rule.normalizedDescription, "拿鐵");
  assert.equal(rule.type, "expense");
  assert.equal(rule.category, "伙食費");
  assert.equal(rule.subcategory, "飲料");
  assert.equal(rule.source, "userConfirmed");
  assert.match(rule.updatedAt, /^\d{4}-\d{2}-\d{2}T/);
});

test("garden counts unique dates, independently of transaction amount", () => {
  const service = createMockLedgerService({ storage: createMemoryStorage() });
  const records = [
    { date: "2026-12-04", amount: 65 },
    { date: "2026-12-04", amount: 9999 },
    { date: "2026-12-03", amount: 45 }
  ];
  assert.deepEqual(service.getGardenDays(records), ["2026-12-03", "2026-12-04"]);
  assert.equal(service.markGardenDay("2026-12-04"), true);
  assert.deepEqual(service.getGardenDays(), ["2026-12-04"]);
  assert.equal(service.getGardenDays(records).length, 2);
  assert.equal(service.markGardenDay("2026-12-02"), true);
  assert.equal(service.getGardenDays(records).length, 3);
});

test("garden map unlocks every three entries, including entries on the same date", () => {
  const entries = [
    { date: "2026-12-04" },
    { date: "2026-12-04" },
    { date: "2026-12-04" }
  ];
  assert.equal(getGardenDayCount(entries, ["2026-12-04", "2026-12-06"]), 2);
  assert.equal(getGardenProgress(entries.length).unlockedCount, 2);
  assert.equal(getGardenProgress(entries.length).remaining, 3);
});

test("a planted flower grows and becomes harvestable after three new entries", () => {
  const service = createMockLedgerService({ storage: createMemoryStorage() });
  const record = (id) => ({ id, type: "expense", amount: 10, description: "測試", category: "其他", subcategory: "", date: "2026-12-04" });
  service.saveTransactions([record("a"), record("b")]);
  const plot = Array(36).fill(null);
  plot[0] = { flowerIndex: 0, plantedAtTransactionCount: service.getTransactions().length, growthCredit: 0 };
  service.setGardenPlot(plot);
  assert.equal(service.harvestGardenFlower(0, "2026-12-04"), false);
  service.saveTransactions([record("a"), record("b"), record("c")]);
  assert.equal(service.harvestGardenFlower(0, "2026-12-04"), false);
  service.saveTransactions([record("a"), record("b"), record("c"), record("d")]);
  assert.equal(service.harvestGardenFlower(0, "2026-12-04"), false);
  service.saveTransactions([record("a"), record("b"), record("c"), record("d"), record("e")]);
  assert.ok(service.harvestGardenFlower(0, "2026-12-04"));
});

test("garden progress migrates forward without retaining retired display items", () => {
  const storage = createMemoryStorage({
    "huarefa-mock:demo-user:garden-adventure:v1": JSON.stringify({
      unlockedCount: 3,
      explored: [0, 1],
      campDisplay: { badge: "1-badge", companion: "0-companion" }
    })
  });
  const service = createMockLedgerService({ storage });
  assert.deepEqual(service.getGardenAdventure(), { unlockedCount: 3, explored: [0, 1] });
  const state = { unlockedCount: 3, explored: [0, 1, 2] };
  assert.equal(service.setGardenAdventure(state), true);
  assert.deepEqual(service.getGardenAdventure(), state);
  assert.equal(JSON.parse(storage.getItem("huarefa-mock:demo-user:garden-adventure:v1")).campDisplay, undefined);
});

test("large garden plot persists 36 spots, allows one of each flower, and rejects extra copies", () => {
  const service = createMockLedgerService({ storage: createMemoryStorage() });
  const emptyPlot = Array(36).fill(null);
  assert.deepEqual(service.getGardenPlot(), emptyPlot);
  const planted = emptyPlot.slice();
  planted[0] = { flowerIndex: 0, plantedAtTransactionCount: 0, growthCredit: 0 };
  planted[35] = { flowerIndex: 19, plantedAtTransactionCount: 0, growthCredit: 0 };
  assert.equal(service.setGardenPlot(planted), true);
  assert.deepEqual(service.getGardenPlot(), planted);
  const duplicateFlower = planted.slice();
  duplicateFlower[1] = { flowerIndex: 0, plantedAtTransactionCount: 0, growthCredit: 0 };
  assert.equal(service.setGardenPlot(duplicateFlower), false);
  assert.equal(service.setGardenPlot([{ flowerIndex: 50, plantedAtTransactionCount: 0, growthCredit: 0 }]), false);
  assert.deepEqual(service.getGardenPlot(), planted);
});

test("expanding the garden preserves every flower in the original nine spots", () => {
  const legacyPlot = Array(9).fill(null);
  legacyPlot[0] = { flowerIndex: 0, plantedAtCount: 3 };
  legacyPlot[8] = { flowerIndex: 4, plantedAtCount: 7 };
  const storage = createMemoryStorage({
    "huarefa-mock:demo-user:garden-plot:v1": JSON.stringify(legacyPlot),
    "huarefa-mock:demo-user:garden-days:v1": JSON.stringify(["2026-12-04", "2026-12-05"])
  });
  const service = createMockLedgerService({ storage });
  const expandedPlot = service.getGardenPlot();
  assert.equal(expandedPlot.length, 36);
  assert.deepEqual(expandedPlot[0], { flowerIndex: 0, plantedAtTransactionCount: 0, growthCredit: 0 });
  assert.deepEqual(expandedPlot[8], { flowerIndex: 4, plantedAtTransactionCount: 0, growthCredit: 0 });
  assert.equal(expandedPlot[9], null);
  assert.equal(expandedPlot[35], null);
});

test("garden journey opens its next area every three entries", () => {
  assert.equal(GARDEN_DESTINATIONS.length, 50);
  assert.ok(GARDEN_DESTINATIONS.every((destination) => destination.flowerName && destination.flowerIcon && destination.flowerColor));
  assert.deepEqual(
    [0, 1, 2, 3, 5, 6, 9].map((count) => getGardenProgress(count).unlockedCount),
    [1, 1, 1, 2, 2, 3, 4]
  );
  assert.equal(getGardenProgress(2).remaining, 1);
  assert.equal(getGardenProgress(3).current.name, "蝴蝶草坪");
  assert.equal(getGardenProgress(3).next.name, "溪畔木橋");
  assert.equal(getGardenProgress(3).remaining, 3);
  assert.equal(getGardenProgress(6).current.name, "溪畔木橋");
  assert.equal(getGardenProgress(6).next.name, "晨露花谷");
  assert.equal(getGardenProgress(0, 3).unlockedCount, 3);
});

test("garden journey reaches all fifty destinations after 147 entries", () => {
  const progress = getGardenProgress(147);
  assert.equal(progress.unlockedCount, 50);
  assert.equal(progress.current.name, "萬花之境");
  assert.equal(progress.next, null);
  assert.equal(progress.progress, 100);
  assert.equal(progress.routeProgress, 100);
});

test("account deletion removes this demo account's records but leaves unrelated browser data", () => {
  const storage = createMemoryStorage({
    "huarefa-mock:demo-user:transactions:v1": "[]",
    "huarefa-mock:demo-user:category-rules:v1": "{}",
    "huarefa-mock:demo-user:monthly-budgets:v1": JSON.stringify({ "2026-12": 15000 }),
    "other-app:settings": "keep"
  });
  const service = createMockLedgerService({ storage });
  assert.equal(service.getMonthlyBudget("2026-12"), 15000);
  assert.equal(service.deleteAllUserData(), true);
  assert.equal(storage.has("huarefa-mock:demo-user:transactions:v1"), false);
  assert.equal(storage.has("huarefa-mock:demo-user:category-rules:v1"), false);
  assert.equal(storage.has("huarefa-mock:demo-user:monthly-budgets:v1"), false);
  assert.equal(storage.getItem("other-app:settings"), "keep");
  assert.equal(service.getMonthlyBudget("2026-12"), 0);
});

test("mock user data is namespaced by account id", () => {
  const storage = createMemoryStorage();
  const brook = createMockLedgerService({ storage, userId: "demo-user" });
  const other = createMockLedgerService({ storage, userId: "another-user" });
  const transaction = {
    id: "tx-brook", type: "expense", amount: 50, description: "茶",
    category: "伙食費", subcategory: "飲料", date: "2026-12-04"
  };
  assert.equal(brook.saveTransactions([transaction]), true);
  assert.deepEqual(other.getTransactions(), []);
  assert.deepEqual(brook.getTransactions(), [transaction]);
});

test("mock authentication simulates sign-in and sign-out without contacting Google", () => {
  const storage = createMemoryStorage();
  const auth = createMockAuthService(storage);
  assert.equal(auth.getCurrentUser().uid, "demo-user");
  assert.equal(auth.signOut(), true);
  assert.equal(auth.getCurrentUser(), null);
  assert.equal(auth.signInWithGoogleSimulation().provider, "mock");
  assert.equal(auth.getCurrentUser().uid, "demo-user");
});
