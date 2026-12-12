import { getFirebaseCore } from "./firebase-core.js?v=final-firebase-core-1";

const COLLECTION_NAMES = ["transactions", "categoryRules", "monthlyBudgets", "gardenDays", "gardenExplored", "gardenPlots", "gardenHarvests"];
const MAX_BATCH_OPERATIONS = 450;
// Keep the existing Firestore document shape and deployed Rules compatible.
const GARDEN_ENTRY_COUNT_OFFSET = 100000;
const LEGACY_GARDEN_DAY_COUNT_OFFSET = 900000;

function documentId(value) {
  return encodeURIComponent(String(value)).replaceAll("%", "_").slice(0, 240);
}

function stableJson(value) {
  if (Array.isArray(value)) return "[" + value.map(stableJson).join(",") + "]";
  if (value && typeof value === "object") {
    return "{" + Object.keys(value).sort().map((key) => JSON.stringify(key) + ":" + stableJson(value[key])).join(",") + "}";
  }
  return JSON.stringify(value);
}

function transactionMap(items) {
  return new Map(items.map((item) => [String(item.id), item]));
}

function collectionData(snapshot) {
  return new Map(snapshot.docs.map((item) => [item.id, item.data()]));
}

export function makeCollections(snapshot) {
  const collections = new Map(COLLECTION_NAMES.map((name) => [name, new Map()]));
  snapshot.transactions.forEach((item) => collections.get("transactions").set(documentId(item.id), item));
  Object.entries(snapshot.categoryRules).forEach(([key, item]) => collections.get("categoryRules").set(documentId(key), item));
  Object.entries(snapshot.monthlyBudgets).forEach(([month, amount]) => {
    collections.get("monthlyBudgets").set(month, { month, amount });
  });
  snapshot.gardenDays.forEach((date) => collections.get("gardenDays").set(date, { date }));
  snapshot.gardenAdventure.explored.forEach((destinationIndex) => {
    const destinationKey = String(destinationIndex);
    collections.get("gardenExplored").set(destinationKey, { destinationKey });
  });
  snapshot.gardenPlot.forEach((plot, cellIndex) => {
    if (!plot) return;
    const plantedAtCount = Number.isSafeInteger(plot.plantedAtTransactionCount)
      ? GARDEN_ENTRY_COUNT_OFFSET + plot.plantedAtTransactionCount * 4 + (Number.isInteger(plot.growthCredit) ? plot.growthCredit : 0)
      : LEGACY_GARDEN_DAY_COUNT_OFFSET + plot.plantedAtDayCount;
    collections.get("gardenPlots").set(String(plot.flowerIndex), {
      flowerKey: String(plot.flowerIndex),
      cellIndex,
      plantedAtCount
    });
  });
  snapshot.gardenHarvests.forEach((harvest) => {
    const flowerKey = String(harvest.flowerIndex);
    collections.get("gardenHarvests").set(flowerKey, {
      flowerKey,
      harvestedAt: harvest.harvestedAt,
      harvestCount: harvest.harvestCount
    });
  });
  return collections;
}

function makeSingleDocs(snapshot) {
  return new Map([
    ["gardenProgress", { unlockedCount: snapshot.gardenAdventure.unlockedCount }],
    ["preferences", { watchedCategory: snapshot.watchedCategory }],
    ["ledgerMeta", { promptDismissedDate: snapshot.promptDismissedDate }]
  ]);
}

export function buildSnapshot(collections, singles) {
  const transactions = Array.from(collections.get("transactions").entries()).map(([id, item]) => ({
    ...item,
    id: String(item.id || id)
  }));
  const categoryRules = {};
  collections.get("categoryRules").forEach((rule) => {
    if (rule && (rule.type === "expense" || rule.type === "income") && rule.normalizedDescription) {
      categoryRules[rule.type + "::" + rule.normalizedDescription] = rule;
    }
  });
  const monthlyBudgets = {};
  collections.get("monthlyBudgets").forEach((budget) => {
    if (budget && budget.month) monthlyBudgets[budget.month] = budget.amount;
  });
  const gardenDays = Array.from(collections.get("gardenDays").values()).map((item) => item.date);
  const gardenDayCount = new Set(gardenDays.concat(transactions.map((item) => item.date))).size;
  const explored = Array.from(collections.get("gardenExplored").values()).map((item) =>
    Number(item.destinationKey ?? item.destinationIndex)
  );
  const gardenPlot = Array(36).fill(null);
  collections.get("gardenPlots").forEach((plot, flowerKey) => {
    const cellIndex = Number(plot && plot.cellIndex);
    const flowerIndex = Number((plot && plot.flowerKey) ?? flowerKey);
    if (Number.isInteger(cellIndex) && cellIndex >= 0 && cellIndex < gardenPlot.length &&
        Number.isInteger(flowerIndex) && flowerIndex >= 0 && flowerIndex < 50) {
      const storedCount = Number(plot.plantedAtCount);
      if (Number.isSafeInteger(storedCount) && storedCount >= LEGACY_GARDEN_DAY_COUNT_OFFSET) {
        gardenPlot[cellIndex] = {
          flowerIndex,
          plantedAtDayCount: storedCount - LEGACY_GARDEN_DAY_COUNT_OFFSET
        };
      } else if (Number.isSafeInteger(storedCount) && storedCount >= GARDEN_ENTRY_COUNT_OFFSET) {
        const encodedGrowth = storedCount - GARDEN_ENTRY_COUNT_OFFSET;
        gardenPlot[cellIndex] = {
          flowerIndex,
          plantedAtTransactionCount: Math.floor(encodedGrowth / 4),
          growthCredit: encodedGrowth % 4
        };
      } else {
        gardenPlot[cellIndex] = { flowerIndex, plantedAtCount: gardenDayCount };
      }
    }
  });
  const gardenHarvests = [];
  collections.get("gardenHarvests").forEach((harvest, flowerKey) => {
    const flowerIndex = Number((harvest && harvest.flowerKey) ?? flowerKey);
    if (Number.isInteger(flowerIndex) && flowerIndex >= 0 && flowerIndex < 50 &&
        harvest && typeof harvest.harvestedAt === "string" && /^\d{4}-\d{2}-\d{2}$/.test(harvest.harvestedAt)) {
      gardenHarvests.push({ flowerIndex, harvestedAt: harvest.harvestedAt, harvestCount: Number(harvest.harvestCount) || 1 });
    }
  });
  const progress = singles.get("gardenProgress") || {};
  const preferences = singles.get("preferences") || {};
  const meta = singles.get("ledgerMeta") || {};
  return {
    transactions,
    categoryRules,
    watchedCategory: preferences.watchedCategory || "",
    monthlyBudgets,
    gardenDays,
    gardenAdventure: {
      unlockedCount: Number.isInteger(progress.unlockedCount) ? progress.unlockedCount : 1,
      explored
    },
    gardenPlot,
    gardenHarvests,
    promptDismissedDate: meta.promptDismissedDate || ""
  };
}

export async function createFirebaseLedgerService({ userId, localService, onStatusChange = function() {}, onDataChange = function() {}, onFirstCloudSync = async function() {} }) {
  if (!userId || !localService) throw new TypeError("Firebase ledger requires an authenticated user and a local service.");
  const { app, firestoreSdk } = await getFirebaseCore();
  const db = firestoreSdk.getFirestore(app);
  const collectionRefs = new Map(COLLECTION_NAMES.map((name) => [
    name,
    firestoreSdk.collection(db, "users", userId, name)
  ]));
  const singleRefs = new Map([
    ["gardenProgress", firestoreSdk.doc(db, "users", userId, "gardenProgress", "main")],
    ["preferences", firestoreSdk.doc(db, "users", userId, "preferences", "main")],
    ["ledgerMeta", firestoreSdk.doc(db, "users", userId, "ledgerMeta", "main")]
  ]);
  const notificationCollectionRef = firestoreSdk.collection(db, "users", userId, "notificationSubscriptions");
  let syncState = "loading";
  let syncWarning = "";
  let clearRequested = false;
  let knownCollections = new Map(COLLECTION_NAMES.map((name) => [name, new Map()]));
  let knownSingles = new Map();
  let remoteCollections = new Map(COLLECTION_NAMES.map((name) => [name, new Map()]));
  let remoteSingles = new Map();
  let writeQueue = Promise.resolve();
  const listeners = [];

  function setSyncState(state, warning = "") {
    syncState = state;
    syncWarning = warning;
    onStatusChange();
  }

  function getStatus() {
    const local = localService.getStatus();
    const status = { persistenceAvailable: local.persistenceAvailable, warning: syncWarning || local.warning, syncState };
    if (syncState === "loading") status.label = "正在載入雲端帳本…";
    else if (syncState === "syncing") status.label = "正在同步至 Firestore…";
    else if (syncState === "synced") status.label = "已同步至 Firestore";
    else status.label = "雲端暫時未連線，資料保存在這個瀏覽器";
    if (!local.persistenceAvailable && !status.warning) status.warning = local.warning;
    return status;
  }

  async function commitWrites(operations) {
    for (let start = 0; start < operations.length; start += MAX_BATCH_OPERATIONS) {
      const batch = firestoreSdk.writeBatch(db);
      operations.slice(start, start + MAX_BATCH_OPERATIONS).forEach((operation) => {
        if (operation.kind === "delete") batch.delete(operation.ref);
        else batch.set(operation.ref, operation.data);
      });
      await batch.commit();
    }
  }

  function diffMap(before, after, referenceForId) {
    const operations = [];
    before.forEach((value, id) => {
      if (!after.has(id)) operations.push({ kind: "delete", ref: referenceForId(id) });
    });
    after.forEach((value, id) => {
      if (stableJson(before.get(id)) !== stableJson(value)) {
        operations.push({ kind: "set", ref: referenceForId(id), data: value });
      }
    });
    return operations;
  }

  async function persistSnapshot() {
    const snapshot = localService.exportData();
    const nextCollections = makeCollections(snapshot);
    const nextSingles = makeSingleDocs(snapshot);
    const operations = [];
    COLLECTION_NAMES.forEach((name) => {
      operations.push(...diffMap(knownCollections.get(name), nextCollections.get(name), function(id) {
        return firestoreSdk.doc(collectionRefs.get(name), id);
      }));
    });
    nextSingles.forEach((data, name) => {
      if (stableJson(knownSingles.get(name)) !== stableJson(data)) {
        operations.push({ kind: "set", ref: singleRefs.get(name), data });
      }
    });
    await commitWrites(operations);
    knownCollections = nextCollections;
    knownSingles = nextSingles;
    remoteCollections = new Map(nextCollections);
    remoteSingles = new Map(nextSingles);
  }

  function enqueue(task) {
    setSyncState("syncing");
    writeQueue = writeQueue.then(task).then(function() {
      setSyncState("synced");
    }).catch(function(error) {
      setSyncState("offline", describeError(error));
    });
    return writeQueue;
  }

  function scheduleSync() {
    clearRequested = false;
    enqueue(persistSnapshot);
  }

  async function clearRemoteData() {
    const snapshots = await Promise.all(COLLECTION_NAMES.map((name) => firestoreSdk.getDocs(collectionRefs.get(name))));
    const notificationSnapshot = await firestoreSdk.getDocs(notificationCollectionRef);
    const operations = [];
    snapshots.forEach((snapshot) => snapshot.docs.forEach((item) => operations.push({ kind: "delete", ref: item.ref })));
    notificationSnapshot.docs.forEach((item) => operations.push({ kind: "delete", ref: item.ref }));
    singleRefs.forEach((ref) => operations.push({ kind: "delete", ref }));
    await commitWrites(operations);
    knownCollections = new Map(COLLECTION_NAMES.map((name) => [name, new Map()]));
    knownSingles = new Map();
    remoteCollections = new Map(COLLECTION_NAMES.map((name) => [name, new Map()]));
    remoteSingles = new Map();
  }

  function describeError(error) {
    const code = error && error.code;
    if (code === "permission-denied") return "Firestore 權限尚未設定正確；本機資料已保留。";
    if (code === "unavailable" || code === "deadline-exceeded") return "目前無法連線 Firestore；本機資料已保留，恢復連線後會重試。";
    if (code === "resource-exhausted") return "Firestore 請求量暫時達到上限；本機資料已保留。";
    return "Firestore 同步未完成；本機資料已保留。";
  }

  function hydrateFromRemote(notify) {
    const snapshot = buildSnapshot(remoteCollections, remoteSingles);
    if (stableJson(localService.exportData()) === stableJson(snapshot)) return;
    localService.importData(snapshot);
    if (notify) onDataChange();
  }

  function listenForRemoteChanges() {
    COLLECTION_NAMES.forEach((name) => {
      listeners.push(firestoreSdk.onSnapshot(collectionRefs.get(name), function(snapshot) {
        const next = collectionData(snapshot);
        if (stableJson(remoteCollections.get(name)) === stableJson(next)) return;
        remoteCollections.set(name, next);
        knownCollections.set(name, next);
        hydrateFromRemote(true);
      }, function(error) {
        setSyncState("offline", describeError(error));
      }));
    });
    singleRefs.forEach((ref, name) => {
      listeners.push(firestoreSdk.onSnapshot(ref, function(snapshot) {
        const next = snapshot.exists() ? snapshot.data() : null;
        if (stableJson(remoteSingles.get(name)) === stableJson(next)) return;
        if (next === null) remoteSingles.delete(name);
        else remoteSingles.set(name, next);
        if (next === null) knownSingles.delete(name);
        else knownSingles.set(name, next);
        hydrateFromRemote(true);
      }, function(error) {
        setSyncState("offline", describeError(error));
      }));
    });
  }

  async function initialize() {
    try {
      const [collectionSnapshots, singleSnapshots] = await Promise.all([
        Promise.all(COLLECTION_NAMES.map((name) => firestoreSdk.getDocs(collectionRefs.get(name)))),
        Promise.all(Array.from(singleRefs.entries()).map(async ([name, ref]) => [name, await firestoreSdk.getDoc(ref)]))
      ]);
      remoteCollections = new Map(COLLECTION_NAMES.map((name, index) => [name, collectionData(collectionSnapshots[index])]));
      remoteSingles = new Map(singleSnapshots.filter(([, snapshot]) => snapshot.exists()).map(([name, snapshot]) => [name, snapshot.data()]));
      const hasCloudData = collectionSnapshots.some((snapshot) => !snapshot.empty) || remoteSingles.size > 0;
      if (!hasCloudData) {
        await onFirstCloudSync();
        knownCollections = new Map(COLLECTION_NAMES.map((name) => [name, new Map()]));
        knownSingles = new Map();
        await persistSnapshot();
      } else {
        knownCollections = new Map(remoteCollections);
        knownSingles = new Map(remoteSingles);
        localService.importData(buildSnapshot(remoteCollections, remoteSingles));
      }
      setSyncState("synced");
      listenForRemoteChanges();
      return true;
    } catch (error) {
      setSyncState("offline", describeError(error));
      return false;
    }
  }

  const onOnline = () => {
    if (!clearRequested) return scheduleSync();
    enqueue(async function() {
      await clearRemoteData();
      clearRequested = false;
    });
  };

  const service = {
    getTransactions: () => localService.getTransactions(),
    saveTransactions(items) {
      const saved = localService.saveTransactions(items);
      if (saved) scheduleSync();
      return saved;
    },
    getCategoryRule: (...args) => localService.getCategoryRule(...args),
    saveCategoryRule(...args) {
      const saved = localService.saveCategoryRule(...args);
      if (saved) scheduleSync();
      return saved;
    },
    getWatchedCategory: () => localService.getWatchedCategory(),
    setWatchedCategory(value) {
      const saved = localService.setWatchedCategory(value);
      if (saved) scheduleSync();
      return saved;
    },
    getMonthlyBudget: (...args) => localService.getMonthlyBudget(...args),
    setMonthlyBudget(...args) {
      const saved = localService.setMonthlyBudget(...args);
      if (saved) scheduleSync();
      return saved;
    },
    getGardenDays: (...args) => localService.getGardenDays(...args),
    markGardenDay(value) {
      const saved = localService.markGardenDay(value);
      if (saved) scheduleSync();
      return saved;
    },
    getGardenAdventure: () => localService.getGardenAdventure(),
    setGardenAdventure(value) {
      const saved = localService.setGardenAdventure(value);
      if (saved) scheduleSync();
      return saved;
    },
    getGardenPlot: () => localService.getGardenPlot(),
    setGardenPlot(value) {
      const saved = localService.setGardenPlot(value);
      if (saved) scheduleSync();
      return saved;
    },
    getGardenHarvests: () => localService.getGardenHarvests(),
    harvestGardenFlower(...args) {
      const harvested = localService.harvestGardenFlower(...args);
      if (harvested) scheduleSync();
      return harvested;
    },
    getPromptDismissedDate: () => localService.getPromptDismissedDate(),
    dismissPrompt(value) {
      const saved = localService.dismissPrompt(value);
      if (saved) scheduleSync();
      return saved;
    },
    getStatus,
    deleteAllUserData() {
      const deletedLocally = localService.deleteAllUserData();
      clearRequested = true;
      return enqueue(async function() {
        await clearRemoteData();
        clearRequested = false;
      }).then(function() {
        return deletedLocally && syncState === "synced";
      });
    },
    initialize,
    dispose() {
      listeners.forEach((unsubscribe) => unsubscribe());
      window.removeEventListener("online", onOnline);
    }
  };

  window.addEventListener("online", onOnline);
  return service;
}
