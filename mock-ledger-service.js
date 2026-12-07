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
      typeof value.date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value.date)) return false;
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
      warning = "瀏覽器無法讀取示範資料，變更只會暫存在此分頁。";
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
      warning = "瀏覽器無法保存示範資料，這次變更只會暫存在此分頁。";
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
      date: item.date
    }));

    // Keep the existing local prototype's records when upgrading to this adapter.
    if (storage) {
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
      warning = "資料格式不正確，未保存這次變更。";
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
    if (storage) {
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
      ? Math.max(1, Math.min(20, saved.unlockedCount))
      : 1;
    const explored = Array.isArray(saved && saved.explored)
      ? Array.from(new Set(saved.explored.filter((index) => Number.isInteger(index) && index >= 0 && index < unlockedCount)))
      : [];
    const found = saved && saved.found && typeof saved.found === "object" && !Array.isArray(saved.found) ? saved.found : {};
    const safeFound = {};
    Object.keys(found).forEach((key) => {
      const index = Number(key);
      if (!Number.isInteger(index) || index < 0 || index >= unlockedCount || explored.includes(index) || !Array.isArray(found[key])) return;
      safeFound[index] = Array.from(new Set(found[key].filter((choice) => Number.isInteger(choice) && choice >= 0 && choice < 3))).slice(0, 3);
    });
    const campDisplay = normalizeCampDisplay(saved && saved.campDisplay);
    return { unlockedCount, explored, found: safeFound, campDisplay };
  }

  function normalizeCampDisplay(value) {
    const slots = { badge: "", companion: "", postcard: "", landmark: "" };
    const allowed = {
      badge: /^\d{1,2}-badge$/,
      companion: /^\d{1,2}-companion$/,
      postcard: /^\d{1,2}-postcard$/,
      landmark: /^landmark-(?:5|10|15|20)$/
    };
    const source = value && typeof value === "object" && !Array.isArray(value) ? value : {};
    Object.keys(slots).forEach((slot) => {
      const itemId = typeof source[slot] === "string" ? source[slot].slice(0, 40) : "";
      if (allowed[slot].test(itemId)) slots[slot] = itemId;
    });
    // Older previews stored one featured item as a string. Keep it when it
    // matches one of the new collectible IDs.
    if (typeof value === "string") {
      Object.keys(slots).some((slot) => {
        if (allowed[slot].test(value)) {
          slots[slot] = value;
          return true;
        }
        return false;
      });
    }
    return slots;
  }

  function setGardenAdventure(state) {
    if (!state || !Number.isInteger(state.unlockedCount) || state.unlockedCount < 1 || state.unlockedCount > 20 || !Array.isArray(state.explored)) return false;
    const explored = Array.from(new Set(state.explored.filter((index) => Number.isInteger(index) && index >= 0 && index < state.unlockedCount)));
    const found = state.found && typeof state.found === "object" && !Array.isArray(state.found) ? state.found : {};
    const safeFound = {};
    Object.keys(found).forEach((key) => {
      const index = Number(key);
      if (!Number.isInteger(index) || index < 0 || index >= state.unlockedCount || explored.includes(index) || !Array.isArray(found[key])) return;
      safeFound[index] = Array.from(new Set(found[key].filter((choice) => Number.isInteger(choice) && choice >= 0 && choice < 3))).slice(0, 3);
    });
    const campDisplay = normalizeCampDisplay(state.campDisplay);
    return write("garden-adventure", { unlockedCount: state.unlockedCount, explored, found: safeFound, campDisplay });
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
      label: persistenceAvailable ? "模擬資料保存在此瀏覽器" : "資料僅暫存在此分頁"
    };
  }

  function deleteAllUserData() {
    const names = ["transactions", "category-rules", "watched-category", "garden-days", "garden-adventure", "prompt-dismissed-date", "monthly-budgets"];
    names.forEach((name) => { delete memory[name]; });
    if (!storage) {
      persistenceAvailable = false;
      warning = "瀏覽器儲存未啟用；目前分頁中的示範資料已清除。";
      return true;
    }
    try {
      names.forEach((name) => storage.removeItem(key(name)));
      storage.removeItem(LEGACY_KEYS.transactions);
      storage.removeItem(LEGACY_KEYS.watchedCategory);
      return true;
    } catch (error) {
      persistenceAvailable = false;
      warning = "瀏覽器無法完成模擬刪除，請重試。";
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
    getPromptDismissedDate,
    dismissPrompt,
    getStatus,
    deleteAllUserData
  };
}

export { normalizeDescription };
