const LEGACY_KEYS = {
  transactions: "huarefa-ledger-transactions-v1",
  watchedCategory: "huarefa-ledger-watch-category-v1"
};

function normalizeDescription(value) {
  return String(value || "").trim().toLocaleLowerCase().replace(/\s+/g, " ");
}

function isMonthKey(value) {
  if (typeof value !== "string" || !/^\d{4}-(0[1-9]|1[0-2])$/.test(value)) return false;
  const [year, month] = value.split("-").map(Number);
  return Number.isInteger(year) && year > 0 && month >= 1 && month <= 12;
}

function isTransaction(value) {
  if (!value || (value.type !== "expense" && value.type !== "income") ||
      !Number.isSafeInteger(Number(value.amount)) || Number(value.amount) <= 0 ||
      typeof value.description !== "string" || !value.description.trim() ||
      typeof value.category !== "string" || !value.category.trim() ||
      typeof value.date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value.date) ||
      (value.time !== undefined && value.time !== "" && !/^([01]\d|2[0-3]):[0-5]\d$/.test(String(value.time)))) return false;
  const [year, month, day] = value.date.split("-").map(Number);
  const parsed = new Date(Date.UTC(year, month - 1, day));
  return parsed.getUTCFullYear() === year && parsed.getUTCMonth() === month - 1 && parsed.getUTCDate() === day;
}

export function createMockLedgerService(options = {}) {
  const storage = options.storage === undefined ? globalThis.localStorage : options.storage;
  const userId = String(options.userId || "demo-user");
  const prefix = "huarefa-mock:" + encodeURIComponent(userId) + ":";
  const memory = Object.create(null);
  let persistenceAvailable = Boolean(storage);
  let warning = "";

  function key(name) { return prefix + name + ":v1"; }

  function read(name, fallback) {
    if (Object.prototype.hasOwnProperty.call(memory, name)) return memory[name];
    if (!storage) return fallback;
    try {
      const raw = storage.getItem(key(name));
      if (raw === null) return fallback;
      const value = JSON.parse(raw);
      memory[name] = value;
      return value;
    } catch (error) {
      persistenceAvailable = false;
      warning = "瀏覽器無法讀取本機帳本，變更只會暫存在此分頁。";
      return fallback;
    }
  }

  function write(name, value) {
    memory[name] = value;
    if (!storage) {
      persistenceAvailable = false;
      warning = "瀏覽器儲存未啟用，資料只會暫存在此分頁。";
      return true;
    }
    try {
      storage.setItem(key(name), JSON.stringify(value));
      return true;
    } catch (error) {
      persistenceAvailable = false;
      warning = "瀏覽器無法儲存本機帳本，這次變更只會暫存在此分頁。";
      return true;
    }
  }

  function getTransactions() {
    const saved = read("transactions", null);
    if (Array.isArray(saved)) return saved.filter(isTransaction).map((item) => ({
      id: String(item.id || Date.now() + Math.random()),
      type: item.type,
      amount: Number(item.amount),
      description: item.description.trim(),
      category: item.category,
      subcategory: String(item.subcategory || ""),
      date: item.date,
      ...(item.time ? { time: String(item.time) } : {})
    }));

    // Keep the existing local prototype's records when upgrading to this adapter.
    if (storage && userId === "demo-user") {
      try {
        const legacy = storage.getItem(LEGACY_KEYS.transactions);
        if (legacy !== null) {
          const parsed = JSON.parse(legacy);
          if (Array.isArray(parsed)) {
            const valid = parsed.filter(isTransaction);
            write("transactions", valid);
            return valid;
          }
        }
      } catch (error) {
        warning = "舊版示範資料格式無法讀取；原資料保留未更動。";
      }
    }
    return [];
  }

  function saveTransactions(items) {
    if (!Array.isArray(items) || !items.every(isTransaction)) {
      warning = "資料格式不正確，這次變更未儲存。";
      return false;
    }
    return write("transactions", items);
  }

  function getRules() {
    const rules = read("category-rules", {});
    return rules && typeof rules === "object" && !Array.isArray(rules) ? rules : {};
  }

  function getCategoryRule(description, type = "expense") {
    const normalizedDescription = normalizeDescription(description);
    return normalizedDescription ? getRules()[type + "::" + normalizedDescription] || null : null;
  }

  function saveCategoryRule(description, type, category, subcategory = "") {
    const normalizedDescription = normalizeDescription(description);
    if (!normalizedDescription || !category || (type !== "expense" && type !== "income")) return false;
    const rules = getRules();
    rules[type + "::" + normalizedDescription] = {
      normalizedDescription,
      type,
      category,
      subcategory: String(subcategory || ""),
      source: "userConfirmed",
      updatedAt: new Date().toISOString()
    };
    return write("category-rules", rules);
  }

  function getWatchedCategory() {
    const saved = read("watched-category", "");
    if (saved) return String(saved);
    if (storage && userId === "demo-user") {
      try { return storage.getItem(LEGACY_KEYS.watchedCategory) || ""; }
      catch (error) { persistenceAvailable = false; }
    }
    return "";
  }

  function setWatchedCategory(category) {
    return write("watched-category", String(category || ""));
  }

  function getMonthlyBudget(month) {
    if (!isMonthKey(month)) return 0;
    const budgets = read("monthly-budgets", {});
    if (!budgets || typeof budgets !== "object" || Array.isArray(budgets)) return 0;
    const amount = Number(budgets[month]);
    return Number.isSafeInteger(amount) && amount > 0 ? amount : 0;
  }

  function setMonthlyBudget(month, amount) {
    if (!isMonthKey(month)) return false;
    if (amount !== 0 && (!Number.isSafeInteger(Number(amount)) || Number(amount) <= 0)) return false;
    const stored = read("monthly-budgets", {});
    const budgets = stored && typeof stored === "object" && !Array.isArray(stored) ? stored : {};
    if (Number(amount) === 0) delete budgets[month];
    else budgets[month] = Number(amount);
    return write("monthly-budgets", budgets);
  }

  function getGardenDays(transactions = []) {
    const saved = read("garden-days", []);
    const dates = new Set(Array.isArray(saved) ? saved.filter((value) => /^\d{4}-\d{2}-\d{2}$/.test(value)) : []);
    transactions.forEach((item) => { if (item && /^\d{4}-\d{2}-\d{2}$/.test(item.date)) dates.add(item.date); });
    return Array.from(dates).sort();
  }

  function markGardenDay(date) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(date))) return false;
    const days = getGardenDays();
    if (days.includes(date)) return true;
    days.push(date);
    days.sort();
    return write("garden-days", days);
  }

  function getGardenAdventure() {
    const saved = read("garden-adventure", {});
    const unlockedCount = Number.isInteger(saved && saved.unlockedCount)
      ? Math.max(1, Math.min(50, saved.unlockedCount))
      : 1;
    const explored = Array.isArray(saved && saved.explored)
      ? Array.from(new Set(saved.explored.filter((index) => Number.isInteger(index) && index >= 0 && index < unlockedCount)))
      : [];
    return { unlockedCount, explored };
  }

  function setGardenAdventure(state) {
    if (!state || !Number.isInteger(state.unlockedCount) || state.unlockedCount < 1 || state.unlockedCount > 50 || !Array.isArray(state.explored)) return false;
    const explored = Array.from(new Set(state.explored.filter((index) => Number.isInteger(index) && index >= 0 && index < state.unlockedCount)));
    return write("garden-adventure", { unlockedCount: state.unlockedCount, explored });
  }

  function getGardenPlot() {
    const saved = read("garden-plot", []);
    const plotSize = 36;
    if (!Array.isArray(saved)) return Array(plotSize).fill(null);
    let migrated = false;
    const transactions = getTransactions();
    const currentDayCount = getGardenDays(transactions).length;
    const currentTransactionCount = transactions.length;
    const plot = Array.from({ length: plotSize }, (_, index) => {
      const cell = saved[index];
      if (!cell || !Number.isInteger(cell.flowerIndex) || cell.flowerIndex < 0 || cell.flowerIndex >= 50) return null;
      if (Number.isSafeInteger(cell.plantedAtTransactionCount) && cell.plantedAtTransactionCount >= 0 &&
          Number.isInteger(cell.growthCredit) && cell.growthCredit >= 0 && cell.growthCredit <= 3) {
        return {
          flowerIndex: cell.flowerIndex,
          plantedAtTransactionCount: cell.plantedAtTransactionCount,
          growthCredit: cell.growthCredit
        };
      }
      const plantedAtDayCount = Number.isSafeInteger(cell.plantedAtDayCount) && cell.plantedAtDayCount >= 0
        ? cell.plantedAtDayCount
        : Number.isSafeInteger(cell.plantedAtCount) && cell.plantedAtCount >= 0
          ? currentDayCount
          : -1;
      if (plantedAtDayCount < 0) return null;
      migrated = true;
      return {
        flowerIndex: cell.flowerIndex,
        plantedAtTransactionCount: currentTransactionCount,
        growthCredit: Math.min(3, Math.max(0, currentDayCount - plantedAtDayCount))
      };
    });
    if (migrated) write("garden-plot", plot);
    return plot;
  }

  function setGardenPlot(cells) {
    if (!Array.isArray(cells) || cells.length !== 36) return false;
    const existingCounts = new Map();
    getGardenPlot().forEach((cell) => {
      if (cell) existingCounts.set(cell.flowerIndex, (existingCounts.get(cell.flowerIndex) || 0) + 1);
    });
    const safeCells = [];
    const nextCounts = new Map();
    const transactions = getTransactions();
    const currentTransactionCount = transactions.length;
    const currentDayCount = getGardenDays(transactions).length;
    for (const cell of cells) {
      if (cell === null) {
        safeCells.push(null);
        continue;
      }
      let plantedAtTransactionCount = cell && cell.plantedAtTransactionCount;
      let growthCredit = cell && cell.growthCredit;
      if (!Number.isSafeInteger(plantedAtTransactionCount) && cell && Number.isSafeInteger(cell.plantedAtDayCount)) {
        plantedAtTransactionCount = currentTransactionCount;
        growthCredit = Math.min(3, Math.max(0, currentDayCount - cell.plantedAtDayCount));
      } else if (!Number.isSafeInteger(plantedAtTransactionCount) && cell && Number.isSafeInteger(cell.plantedAtCount)) {
        plantedAtTransactionCount = currentTransactionCount;
        growthCredit = 0;
      }
      if (!cell || !Number.isInteger(cell.flowerIndex) || cell.flowerIndex < 0 || cell.flowerIndex >= 50 ||
          !Number.isSafeInteger(plantedAtTransactionCount) || plantedAtTransactionCount < 0 ||
          !Number.isInteger(growthCredit) || growthCredit < 0 || growthCredit > 3) return false;
      safeCells.push({ flowerIndex: cell.flowerIndex, plantedAtTransactionCount, growthCredit });
      nextCounts.set(cell.flowerIndex, (nextCounts.get(cell.flowerIndex) || 0) + 1);
    }
    for (const [flowerIndex, count] of nextCounts) {
      if (count > Math.max(1, existingCounts.get(flowerIndex) || 0)) return false;
    }
    return write("garden-plot", safeCells);
  }

  function getGardenHarvests() {
    const saved = read("garden-harvests", []);
    if (!Array.isArray(saved)) return [];
    const byFlower = new Map();
    saved.forEach((item) => {
      if (!item || !Number.isInteger(item.flowerIndex) || item.flowerIndex < 0 || item.flowerIndex >= 50 ||
          typeof item.harvestedAt !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(item.harvestedAt)) return;
      const harvestCount = Number.isSafeInteger(item.harvestCount) ? Math.max(1, Math.min(1000000, item.harvestCount)) : 1;
      const current = byFlower.get(item.flowerIndex);
      if (!current || item.harvestedAt >= current.harvestedAt) {
        byFlower.set(item.flowerIndex, { flowerIndex: item.flowerIndex, harvestedAt: item.harvestedAt, harvestCount });
      }
    });
    return Array.from(byFlower.values()).sort((a, b) => a.flowerIndex - b.flowerIndex);
  }

  function harvestGardenFlower(flowerIndex, harvestedAt) {
    if (!Number.isInteger(flowerIndex) || flowerIndex < 0 || flowerIndex >= 50 ||
        typeof harvestedAt !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(harvestedAt)) return false;
    const plot = getGardenPlot();
    const cellIndex = plot.findIndex((cell) => cell && cell.flowerIndex === flowerIndex);
    if (cellIndex < 0 || plot[cellIndex].growthCredit + getTransactions().length - plot[cellIndex].plantedAtTransactionCount < 3) return false;
    const harvests = getGardenHarvests();
    const previous = harvests.find((item) => item.flowerIndex === flowerIndex);
    const next = {
      flowerIndex,
      harvestedAt,
      harvestCount: Math.min(1000000, previous ? previous.harvestCount + 1 : 1)
    };
    plot[cellIndex] = null;
    if (previous) harvests[harvests.findIndex((item) => item.flowerIndex === flowerIndex)] = next;
    else harvests.push(next);
    write("garden-plot", plot);
    write("garden-harvests", harvests);
    return next;
  }

  function getPromptDismissedDate() {
    return String(read("prompt-dismissed-date", "") || "");
  }

  function dismissPrompt(date) {
    return write("prompt-dismissed-date", String(date || ""));
  }

  function getStatus() {
    return {
      persistenceAvailable,
      warning,
      label: persistenceAvailable ? "資料儲存在這個瀏覽器" : "資料只暫存在這個分頁"
    };
  }

  function exportData() {
    return {
      transactions: getTransactions(),
      categoryRules: getRules(),
      watchedCategory: getWatchedCategory(),
      monthlyBudgets: read("monthly-budgets", {}),
      gardenDays: getGardenDays(),
      gardenAdventure: getGardenAdventure(),
      gardenPlot: getGardenPlot(),
      gardenHarvests: getGardenHarvests(),
      promptDismissedDate: getPromptDismissedDate()
    };
  }

  function importData(snapshot = {}) {
    if (!snapshot || typeof snapshot !== "object" || Array.isArray(snapshot)) return false;
    const transactions = Array.isArray(snapshot.transactions)
      ? snapshot.transactions.filter(isTransaction)
      : [];
    const rules = {};
    if (snapshot.categoryRules && typeof snapshot.categoryRules === "object" && !Array.isArray(snapshot.categoryRules)) {
      Object.entries(snapshot.categoryRules).slice(0, 300).forEach(([key, rule]) => {
        if (typeof key !== "string" || key.length > 180 || !rule || typeof rule !== "object" ||
            (rule.type !== "expense" && rule.type !== "income") || typeof rule.category !== "string" ||
            !rule.category.trim() || rule.category.length > 40) return;
        rules[key] = {
          normalizedDescription: String(rule.normalizedDescription || key.split("::").slice(1).join("::")).slice(0, 80),
          type: rule.type,
          category: rule.category.slice(0, 40),
          subcategory: String(rule.subcategory || "").slice(0, 40),
          source: "userConfirmed",
          updatedAt: typeof rule.updatedAt === "string" ? rule.updatedAt.slice(0, 40) : new Date().toISOString()
        };
      });
    }
    const budgets = {};
    if (snapshot.monthlyBudgets && typeof snapshot.monthlyBudgets === "object" && !Array.isArray(snapshot.monthlyBudgets)) {
      Object.entries(snapshot.monthlyBudgets).slice(0, 120).forEach(([month, amount]) => {
        if (isMonthKey(month) && Number.isSafeInteger(Number(amount)) && Number(amount) > 0 && Number(amount) <= 1000000000) {
          budgets[month] = Number(amount);
        }
      });
    }
    const gardenDays = Array.isArray(snapshot.gardenDays)
      ? Array.from(new Set(snapshot.gardenDays.filter((date) => typeof date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(date)))).slice(0, 5000).sort()
      : [];
    const dayCount = new Set(gardenDays.concat(transactions.map((item) => item.date))).size;
    const transactionCount = transactions.length;
    const adventure = snapshot.gardenAdventure && typeof snapshot.gardenAdventure === "object"
      ? snapshot.gardenAdventure
      : {};
    const unlockedCount = Number.isInteger(adventure.unlockedCount) ? Math.max(1, Math.min(50, adventure.unlockedCount)) : 1;
    const explored = Array.isArray(adventure.explored)
      ? Array.from(new Set(adventure.explored.filter((index) => Number.isInteger(index) && index >= 0 && index < unlockedCount)))
      : [];
    const gardenPlot = Array(36).fill(null);
    const plantedFlowers = new Set();
    if (Array.isArray(snapshot.gardenPlot)) {
      snapshot.gardenPlot.slice(0, 36).forEach((cell, index) => {
        let plantedAtTransactionCount = cell && cell.plantedAtTransactionCount;
        let growthCredit = cell && cell.growthCredit;
        if (!Number.isSafeInteger(plantedAtTransactionCount) && cell && Number.isSafeInteger(cell.plantedAtDayCount)) {
          plantedAtTransactionCount = transactionCount;
          growthCredit = Math.min(3, Math.max(0, dayCount - cell.plantedAtDayCount));
        } else if (!Number.isSafeInteger(plantedAtTransactionCount) && cell && Number.isSafeInteger(cell.plantedAtCount)) {
          plantedAtTransactionCount = transactionCount;
          growthCredit = 0;
        }
        if (!cell || !Number.isInteger(cell.flowerIndex) || cell.flowerIndex < 0 || cell.flowerIndex >= 50 ||
            !Number.isSafeInteger(plantedAtTransactionCount) || plantedAtTransactionCount < 0 ||
            !Number.isInteger(growthCredit) || growthCredit < 0 || growthCredit > 3 || plantedFlowers.has(cell.flowerIndex)) return;
        plantedFlowers.add(cell.flowerIndex);
        gardenPlot[index] = { flowerIndex: cell.flowerIndex, plantedAtTransactionCount, growthCredit };
      });
    }
    const gardenHarvests = [];
    const harvestedFlowers = new Set();
    if (Array.isArray(snapshot.gardenHarvests)) {
      snapshot.gardenHarvests.slice(0, 50).forEach((item) => {
        if (!item || !Number.isInteger(item.flowerIndex) || item.flowerIndex < 0 || item.flowerIndex >= 50 ||
            typeof item.harvestedAt !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(item.harvestedAt) || harvestedFlowers.has(item.flowerIndex)) return;
        harvestedFlowers.add(item.flowerIndex);
        gardenHarvests.push({
          flowerIndex: item.flowerIndex,
          harvestedAt: item.harvestedAt,
          harvestCount: Number.isSafeInteger(item.harvestCount) ? Math.max(1, Math.min(1000000, item.harvestCount)) : 1
        });
      });
    }

    write("transactions", transactions);
    write("category-rules", rules);
    write("watched-category", typeof snapshot.watchedCategory === "string" ? snapshot.watchedCategory.slice(0, 40) : "");
    write("monthly-budgets", budgets);
    write("garden-days", gardenDays);
    write("garden-adventure", { unlockedCount, explored });
    write("garden-plot", gardenPlot);
    write("garden-harvests", gardenHarvests);
    write("prompt-dismissed-date", typeof snapshot.promptDismissedDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(snapshot.promptDismissedDate) ? snapshot.promptDismissedDate : "");
    return true;
  }

  function deleteAllUserData() {
    const names = ["transactions", "category-rules", "watched-category", "garden-days", "garden-adventure", "garden-plot", "garden-harvests", "prompt-dismissed-date", "monthly-budgets"];
    names.forEach((name) => { delete memory[name]; });
    if (!storage) {
      persistenceAvailable = false;
      warning = "瀏覽器儲存未啟用；目前分頁中的本機資料已清除。";
      return true;
    }
    try {
      names.forEach((name) => storage.removeItem(key(name)));
      if (userId === "demo-user") {
        storage.removeItem(LEGACY_KEYS.transactions);
        storage.removeItem(LEGACY_KEYS.watchedCategory);
      }
      return true;
    } catch (error) {
      persistenceAvailable = false;
      warning = "瀏覽器無法完成本機資料清除，請再試一次。";
      return false;
    }
  }

  return {
    getTransactions,
    saveTransactions,
    getCategoryRule,
    saveCategoryRule,
    getWatchedCategory,
    setWatchedCategory,
    getMonthlyBudget,
    setMonthlyBudget,
    getGardenDays,
    markGardenDay,
    getGardenAdventure,
    setGardenAdventure,
    getGardenPlot,
    setGardenPlot,
    getGardenHarvests,
    harvestGardenFlower,
    getPromptDismissedDate,
    dismissPrompt,
    exportData,
    importData,
    getStatus,
    deleteAllUserData
  };
}

export { normalizeDescription };

export function listOtherLocalLedgers(currentUserId, storage = globalThis.localStorage) {
  if (!storage) return [];
  const userIds = new Set();
  try {
    for (let index = 0; index < Number(storage.length || 0); index += 1) {
      const key = storage.key(index);
      const match = typeof key === "string" && key.match(/^huarefa-mock:([^:]+):/);
      if (match) userIds.add(decodeURIComponent(match[1]));
    }
    if (storage.getItem(LEGACY_KEYS.transactions) !== null || storage.getItem(LEGACY_KEYS.watchedCategory) !== null) {
      userIds.add("demo-user");
    }
  } catch (error) {
    return [];
  }
  return Array.from(userIds).filter((userId) => userId !== currentUserId && userId !== "signed-out" && userId !== "firebase-auth-pending")
    .map((userId) => ({ userId, data: createMockLedgerService({ storage, userId }).exportData() }))
    .filter((candidate) => candidate.data.transactions.length || Object.keys(candidate.data.categoryRules).length ||
      candidate.data.watchedCategory || Object.keys(candidate.data.monthlyBudgets).length ||
      candidate.data.gardenDays.length || candidate.data.gardenAdventure.unlockedCount > 1 ||
      candidate.data.gardenPlot.some(Boolean) || candidate.data.gardenHarvests.length || candidate.data.promptDismissedDate);
}
