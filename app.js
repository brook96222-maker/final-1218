import { createMockLedgerService } from "./mock-ledger-service.js?v=monthly-budget-2";
import { createMockAuthService } from "./mock-auth-service.js";
import { GARDEN_DESTINATIONS, getGardenProgress } from "./garden-journey.js";

const CATEGORIES = {
  expense: {
    "伙食費": ["早餐", "午餐", "晚餐", "宵夜", "飲料", "其他"],
    "娛樂": ["電影", "遊戲", "休閒", "其他"],
    "日常用品": ["生活用品", "文具", "清潔用品", "其他"],
    "交通": ["大眾運輸", "計程車", "共享交通", "其他"],
    "其他": ["未分類"]
  },
  income: { "收入": ["生活費", "薪資／打工", "其他"] }
};
const COLORS = { "伙食費": "#ff7968", "娛樂": "#8b5de5", "日常用品": "#ffb84d", "交通": "#40a8e8", "其他": "#db62aa" };
const KEYWORDS = [
  [["咖啡", "拿鐵", "奶茶", "飲料", "茶", "果汁"], "伙食費", "飲料"],
  [["早餐", "蛋餅", "吐司"], "伙食費", "早餐"],
  [["午餐", "便當"], "伙食費", "午餐"],
  [["晚餐"], "伙食費", "晚餐"],
  [["宵夜"], "伙食費", "宵夜"],
  [["電影"], "娛樂", "電影"],
  [["遊戲", "KTV", "唱歌"], "娛樂", "休閒"],
  [["衛生紙", "洗衣", "牙膏", "日用品"], "日常用品", "生活用品"],
  [["捷運", "公車", "火車", "計程車", "交通"], "交通", "大眾運輸"]
];
const CATEGORY_ORDER = ["伙食費", "娛樂", "日常用品", "交通", "其他"];
const GLYPHS = { "伙食費": "餐", "娛樂": "票", "日常用品": "日", "交通": "行", "其他": "•", "收入": "入" };
const LABELS = { overview: "總覽", garden: "花園地圖", entry: "快速記帳", report: "收支回顧", settings: "帳號設定" };
const GARDEN_ZONES = [
  { category: "伙食費", name: "香草菜圃", icon: "🌱", className: "zone-food", caption: "早餐、午餐與日常飲食" },
  { category: "娛樂", name: "花影小徑", icon: "🌼", className: "zone-fun", caption: "休閒、電影與遊戲" },
  { category: "日常用品", name: "生活苗圃", icon: "🧺", className: "zone-home", caption: "生活用品與日常所需" },
  { category: "交通", name: "風行步道", icon: "🛤️", className: "zone-travel", caption: "通勤、交通與移動" },
  { category: "其他", name: "靈感角落", icon: "✨", className: "zone-other", caption: "其他生活花費" },
  { category: "收入", name: "豐收小屋", icon: "🏡", className: "zone-income", caption: "生活費、薪資與其他收入" }
];
const GARDEN_LANDMARKS = [
  { at: 5, id: "landmark-5", icon: "⛺", name: "花瓣營帳", caption: "五站旅程的第一個落腳處" },
  { at: 10, id: "landmark-10", icon: "🔥", name: "星光營火", caption: "一起分享旅途故事" },
  { at: 15, id: "landmark-15", icon: "🎐", name: "風鈴花亭", caption: "聽見高原吹來的風" },
  { at: 20, id: "landmark-20", icon: "🗼", name: "雲端燈塔", caption: "為二十站旅程點亮終點" }
];
const GARDEN_COMPANIONS = ["🦋", "🐿️", "🐈", "🐇", "🦉", "🐝", "🐢", "🐦"];
const COLLECTION_FILTERS = [
  { id: "badge", label: "景點徽章" },
  { id: "companion", label: "小旅伴" },
  { id: "postcard", label: "明信片" },
  { id: "landmark", label: "營地地標" }
];
const $ = function(selector, root) { return (root || document).querySelector(selector); };
const $$ = function(selector, root) { return Array.from((root || document).querySelectorAll(selector)); };
const today = new Date();
const todayISO = localDate(today);
const mockLedger = createMockLedgerService({ userId: "demo-user" });
const mockAuth = createMockAuthService();
let currentUser = mockAuth.getCurrentUser();
let transactions = mockLedger.getTransactions();
let entryType = "expense";
let reportFilter = "";
let calendarDateFilter = "";
let reportMode = "month";
let editingId = "";
let watchedCategory = mockLedger.getWatchedCategory();
let gardenSelectedCategory = "伙食費";
let gardenAdventure = mockLedger.getGardenAdventure();
let activeAdventureIndex = -1;
let gardenCollectionFilter = "badge";
let toastTimeout;

function localDate(date) {
  return date.getFullYear() + "-" + String(date.getMonth() + 1).padStart(2, "0") + "-" + String(date.getDate()).padStart(2, "0");
}

function monthKey(date) {
  return date.getFullYear() + "-" + String(date.getMonth() + 1).padStart(2, "0");
}

function monthLabel(value) {
  const parts = value.split("-").map(Number);
  return parts[0] + " 年 " + parts[1] + " 月";
}

function weekStart(value) {
  const parts = value.split("-").map(Number);
  const date = new Date(parts[0], parts[1] - 1, parts[2]);
  date.setDate(date.getDate() - ((date.getDay() + 6) % 7));
  return localDate(date);
}

function weekEnd(startValue) {
  const parts = startValue.split("-").map(Number);
  const date = new Date(parts[0], parts[1] - 1, parts[2]);
  date.setDate(date.getDate() + 6);
  return localDate(date);
}

function weekLabel(startValue) {
  const endValue = weekEnd(startValue);
  return startValue.replaceAll("-", "/") + " – " + endValue.replaceAll("-", "/");
}

function isValidISODate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(value + "T00:00:00");
  return !Number.isNaN(parsed.getTime()) && localDate(parsed) === value;
}

function saveWatchedCategory() {
  const saved = mockLedger.setWatchedCategory(watchedCategory);
  updateStorageStatus();
  return saved;
}

function formatMoney(value) {
  return "NT$ " + new Intl.NumberFormat("zh-TW", { maximumFractionDigits: 0 }).format(Math.round(value || 0));
}

function safe(value) {
  return String(value).replace(/[&<>"']/g, function(char) {
    return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char];
  });
}

function saveTransactions(items = transactions) {
  const saved = mockLedger.saveTransactions(items);
  updateStorageStatus();
  return saved;
}

function transactionsForMonth(month) {
  return transactions.filter(function(item) { return item.date.slice(0, 7) === month; });
}

function sortTransactions(items) {
  return items.map(function(item, index) { return { item: item, index: index }; })
    .sort(function(a, b) {
      return b.item.date.localeCompare(a.item.date) || b.index - a.index;
    })
    .map(function(entry) { return entry.item; });
}

function getTotals(items) {
  return items.reduce(function(result, item) {
    result[item.type === "income" ? "income" : "expense"] += Number(item.amount);
    return result;
  }, { income: 0, expense: 0 });
}

function moneyByCategory(items) {
  const sums = {};
  items.filter(function(item) { return item.type === "expense"; }).forEach(function(item) {
    sums[item.category] = (sums[item.category] || 0) + Number(item.amount);
  });
  return CATEGORY_ORDER.filter(function(name) { return sums[name] > 0; })
    .map(function(name) { return { name: name, amount: sums[name] }; })
    .sort(function(a, b) { return b.amount - a.amount; });
}

function itemDateLabel(value) {
  if (value === todayISO) return "今天";
  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);
  if (value === localDate(yesterday)) return "昨天";
  const parts = value.split("-");
  return Number(parts[1]) + "/" + Number(parts[2]);
}

function recordMarkup(item, withActions) {
  const income = item.type === "income";
  const actions = withActions ? '<span class="record-tools"><button type="button" data-edit="' + safe(item.id) + '" aria-label="編輯 ' + safe(item.description) + '">編輯</button><button type="button" data-delete="' + safe(item.id) + '" aria-label="刪除 ' + safe(item.description) + '">刪除</button></span>' : "";
  return '<article class="record"><span class="record-icon">' + (GLYPHS[item.category] || "•") + '</span>' +
    '<span><b class="record-name">' + safe(item.description) + '</b><small class="record-meta">' + safe(item.category) + (item.subcategory ? " · " + safe(item.subcategory) : "") + '</small></span>' +
    '<span class="record-right"><b class="record-amount ' + (income ? "income" : "") + '">' + (income ? "+ " : "− ") + formatMoney(item.amount) + '</b><small class="record-date">' + itemDateLabel(item.date) + '</small>' + actions + '</span></article>';
}

function selectCategories(type, wanted, wantedSub) {
  const category = $("#category");
  const subcategory = $("#subcategory");
  const options = Object.keys(CATEGORIES[type]);
  const hasChoice = options.includes(wanted);
  category.innerHTML = (hasChoice ? "" : '<option value="">請選擇分類</option>') +
    options.map(function(name) { return '<option value="' + safe(name) + '">' + safe(name) + "</option>"; }).join("");
  const chosen = hasChoice ? wanted : "";
  category.value = chosen;
  const subOptions = chosen ? CATEGORIES[type][chosen] : [];
  subcategory.innerHTML = subOptions.map(function(name) { return '<option value="' + safe(name) + '">' + safe(name) + "</option>"; }).join("");
  subcategory.value = subOptions.includes(wantedSub) ? wantedSub : subOptions[0];
  subcategory.disabled = !chosen;
}

function classify(text, type) {
  const content = text.trim().toLowerCase();
  const personalRule = mockLedger.getCategoryRule(text, type);
  if (personalRule) {
    return { category: personalRule.category, subcategory: personalRule.subcategory, label: "沿用你的選擇", personal: true };
  }
  if (type === "income") {
    if (content.includes("薪") || content.includes("打工")) return { category: "收入", subcategory: "薪資／打工", label: "依內容建議" };
    return { category: "收入", subcategory: content.includes("生活費") ? "生活費" : "其他", label: "收入分類" };
  }
  const result = KEYWORDS.find(function(entry) {
    return entry[0].some(function(word) { return content.includes(word.toLowerCase()); });
  });
  if (result) return { category: result[1], subcategory: result[2], label: "依內容建議" };
  return content ? { category: "", subcategory: "", label: "需要確認分類" } : null;
}

function updateSuggestion() {
  const result = classify($("#description").value, entryType);
  if (!result) {
    $("#suggestion").textContent = "輸入內容後顯示建議";
    $("#suggestion-label").textContent = "待輸入";
    selectCategories(entryType, "", "");
    return;
  }
  if (!result.category) {
    selectCategories(entryType, "", "");
    $("#suggestion").textContent = "尚未找到明確分類，請自行選擇";
    $("#suggestion-label").textContent = result.label;
    return;
  }
  selectCategories(entryType, result.category, result.subcategory);
  $("#suggestion").textContent = result.category + " · " + result.subcategory;
  $("#suggestion-label").textContent = result.label;
}

function setEntryType(type) {
  entryType = type;
  $$(".type").forEach(function(button) {
    const active = button.dataset.type === type;
    button.classList.toggle("active", active);
    button.setAttribute("aria-pressed", String(active));
  });
  $("#date-label").textContent = type === "income" ? "收入日期" : "消費日期";
  selectCategories(type);
  updateSuggestion();
}

function renderOverview() {
  const month = transactionsForMonth(monthKey(today));
  const totals = getTotals(month);
  const expenses = month.filter(function(item) { return item.type === "expense"; });
  $("#total-expense").textContent = formatMoney(totals.expense);
  $("#total-income").textContent = formatMoney(totals.income);
  $("#balance").textContent = formatMoney(totals.income - totals.expense);
  $("#expense-count").textContent = expenses.length + " 筆支出";
  renderBudgetSummary(totals.expense);
  const recent = sortTransactions(transactions).slice(0, 3);
  $("#recent").innerHTML = recent.length ? recent.map(function(item) { return recordMarkup(item, false); }).join("") : '<div class="empty">新增第一筆記帳，這裡就會顯示紀錄。</div>';
  renderGarden();
  renderGardenMap();
  renderShortcuts();
}

function renderBudgetSummary(expense) {
  const month = monthKey(today);
  const budget = mockLedger.getMonthlyBudget(month);
  const summary = $("#budget-summary");
  const form = $("#budget-form");
  const input = $("#budget-amount");
  const error = $("#budget-error");
  form.hidden = true;
  error.hidden = true;
  $("#budget-clear").hidden = !budget;
  input.value = budget ? String(budget) : "";

  if (!budget) {
    summary.innerHTML = '<button class="budget-setup" id="budget-edit" type="button">＋ 設定月預算</button>';
    return;
  }

  const percent = Math.round(expense / budget * 100);
  const fillPercent = Math.min(100, Math.max(0, percent));
  const remaining = budget - expense;
  const daysInMonth = new Date(today.getFullYear(), today.getMonth() + 1, 0).getDate();
  const daysLeft = Math.max(1, daysInMonth - today.getDate() + 1);
  const note = remaining < 0
    ? "超出 " + formatMoney(Math.abs(remaining))
    : remaining === 0
      ? "本月預算已用完"
      : "剩餘 " + formatMoney(remaining) + " · 約 " + formatMoney(Math.floor(remaining / daysLeft)) + "/日";
  const tone = percent >= 100 ? "is-over" : percent >= 90 ? "is-alert" : percent >= 75 ? "is-near" : "";
  const ariaText = percent + "% 已使用，" + note;
  summary.innerHTML = '<div class="budget-meter ' + tone + '">' +
    '<div class="budget-meter-track" role="progressbar" aria-label="本月支出預算使用率" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + fillPercent + '" aria-valuetext="' + safe(ariaText) + '"><span style="width:' + fillPercent + '%"></span></div>' +
    '<div class="budget-meta"><small>' + safe(note) + '</small><small>' + percent + '% · 預算 ' + formatMoney(budget) + '</small></div></div>' +
    '<button class="budget-setup" id="budget-edit" type="button">調整</button>';
}

function renderGarden() {
  const startKey = weekStart(todayISO);
  const datesThisWeek = new Set(mockLedger.getGardenDays(transactions)
    .filter(function(value) { return value >= startKey && value <= todayISO; }));
  const days = Math.min(7, datesThisWeek.size);
  const recordCount = transactions.length;
  const stage = recordCount >= 57 ? ["花園盛開中", "bloom"] :
    recordCount >= 30 ? ["枝葉茂盛", "full"] :
    recordCount >= 3 ? ["長出新葉", "leafy"] : ["小芽剛冒出", "sprout"];
  $("#garden-title").textContent = stage[0];
  $("#garden-hero").dataset.growth = stage[1];
  $("#garden-days").textContent = String(days);
  $("#garden-progress-text").textContent = days >= 7
    ? "本週花園已吸收滿滿養分。"
    : days > 0 ? "有記下來的日子，都是成長的一部分。" : "想到時記下一筆，就能替花園添一點養分。";
  $("#garden-progress").setAttribute("aria-valuenow", String(days));
  $("#garden-progress").setAttribute("aria-valuetext", days + " / 7 天");
  $("#garden-progress span").style.width = (days / 7 * 100) + "%";
}

function renderGardenJourney(progress) {
  const rowHeight = 96;
  const padding = 26;
  const mapHeight = rowHeight * GARDEN_DESTINATIONS.length + padding * 2;
  const points = GARDEN_DESTINATIONS.map(function(destination, index) {
    return { x: index % 2 === 0 ? 216 : 784, y: padding + rowHeight / 2 + index * rowHeight };
  });
  // Each group of stops has its own landscape motif, so the long map reads as
  // a journey through distinct places instead of one repeating S-shaped road.
  // Control points are intentionally hand-shaped to make petals, river bends,
  // ridgelines, a lake loop, and the final summit spiral.
  const routeCurves = [
    { firstX: 105, secondX: 915, firstY: -18, secondY: -34 },
    { firstX: 960, secondX: 925, firstY: 20, secondY: 48 },
    { firstX: 45, secondX: 115, firstY: -42, secondY: 28 },
    { firstX: 895, secondX: 430, firstY: 8, secondY: 48 },
    { firstX: 820, secondX: 955, firstY: -24, secondY: 18 },
    { firstX: 980, secondX: 875, firstY: 26, secondY: 58 },
    { firstX: 72, secondX: 205, firstY: -55, secondY: 18 },
    { firstX: 610, secondX: 72, firstY: -35, secondY: 46 },
    { type: "ridge", firstX: 175, secondX: 890, firstY: -32, secondY: -64 },
    { type: "ridge", firstX: 980, secondX: 785, firstY: 5, secondY: 52 },
    { type: "ridge", firstX: 35, secondX: 145, firstY: -28, secondY: 58 },
    { type: "ridge", firstX: 665, secondX: 45, firstY: -45, secondY: 44 },
    { firstX: 130, secondX: 865, firstY: -35, secondY: -78 },
    { firstX: 970, secondX: 910, firstY: 8, secondY: 54 },
    { firstX: 55, secondX: 185, firstY: -56, secondY: 50 },
    { firstX: 865, secondX: 365, firstY: -14, secondY: 42 },
    { firstX: 105, secondX: 850, firstY: -30, secondY: -76 },
    { firstX: 980, secondX: 820, firstY: 8, secondY: 34 },
    { firstX: 55, secondX: 925, firstY: -28, secondY: -30 }
  ];
  const path = points.reduce(function(result, point, index) {
    if (index === 0) return "M " + point.x + " " + point.y;
    const previous = points[index - 1];
    const middle = (previous.y + point.y) / 2;
    const curve = routeCurves[index - 1];
    if (curve.type === "ridge") return result + " L " + point.x + " " + point.y;
    return result + " C " + curve.firstX + " " + (middle + curve.firstY) + ", " + curve.secondX + " " + (middle + curve.secondY) + ", " + point.x + " " + point.y;
  }, "");

  const scenery =
    '<path d="M0 0H1000V390C835 360 737 427 576 398 378 362 253 432 0 386Z" fill="#e4cfeb" opacity=".58"/>' +
    '<path d="M30 150C170 28 345 76 415 179 480 278 390 346 281 325 176 303 139 400 42 350Z" fill="#d6bbdf" opacity=".42"/>' +
    '<g fill="#f4d995" opacity=".68"><circle cx="115" cy="122" r="7"/><circle cx="157" cy="278" r="5"/><circle cx="838" cy="263" r="6"/><circle cx="900" cy="322" r="4"/></g>' +
    '<path class="journey-flower-ring" d="M500 300c-54-30-45-91 8-87 34-62 101-39 87 21 66 1 77 66 20 87 24 62-40 96-78 43-49 45-104 1-63-47-51-33-33-87 26-76Z"/>' +
    '<g class="journey-bloom" fill="#f1c77d"><circle cx="482" cy="292" r="5"/><circle cx="510" cy="278" r="4"/><circle cx="530" cy="301" r="5"/><circle cx="504" cy="320" r="4"/></g>' +
    '<path d="M-30 610C161 539 252 720 442 649s286-109 603 20" fill="none" stroke="#a9c8d6" stroke-width="82" opacity=".42"/>' +
    '<path d="M-30 610C161 539 252 720 442 649s286-109 603 20" fill="none" stroke="#d1e3eb" stroke-width="48" opacity=".72"/>' +
    '<path d="M375 660l115-18 110 29M388 644l-8 31m34-37-5 34m36-39-4 34m37-33-5 33m37-29-6 32" fill="none" stroke="#a9875e" stroke-width="8" stroke-linecap="round" opacity=".65"/>' +
    '<path d="M0 840C105 812 150 730 259 806s188 61 280-14 154-67 235 3 139 56 226 10v322H0Z" fill="#d0b7d9" opacity=".35"/>' +
    '<path d="M0 953C126 914 178 853 273 907s170 72 268 8 176-70 250-7 132 62 209 28v246H0Z" fill="#c09ecb" opacity=".28"/>' +
    '<path class="journey-ridge" d="M382 1092l38-45 30 25 38-74 32 39 45-56 41 49"/>' +
    '<g fill="#a17cad" opacity=".46"><circle cx="98" cy="1250" r="42"/><circle cx="151" cy="1272" r="31"/><circle cx="855" cy="1235" r="46"/><circle cx="911" cy="1273" r="32"/><circle cx="112" cy="1515" r="35"/><circle cx="879" cy="1480" r="39"/></g>' +
    '<g fill="none" stroke="#8a6b94" stroke-width="8" stroke-linecap="round" opacity=".44"><path d="M86 1273v-35m0 12-18-17m18 22 18-20M906 1285v-42m0 18-20-18m20 24 21-22M118 1540v-38m0 13-17-17m17 24 20-20"/></g>' +
    '<path d="M0 1590C162 1514 286 1652 448 1578s331-95 582 8v378H0Z" fill="#d8d9e9" opacity=".42"/>' +
    '<path d="M-20 1760C170 1680 280 1794 447 1744s365-89 600 10" fill="none" stroke="#b8acd5" stroke-width="5" stroke-dasharray="5 14" opacity=".46"/>' +
    '<path class="journey-lake-loop" d="M500 1432c-79-50-70-143 6-146 83-3 110 92 48 126-50 27-100-26-67-64 24-27 65-7 52 20-12 25-45 14-36-6 8-18 40-18 57 2 37 44 6 110-53 109-46-1-67-37-45-63 20-24 60-12 58 14"/>' +
    '<path class="journey-summit-orbit" d="M500 1830c-74-29-92-112-27-140 69-30 132 37 91 91-33 44-96 18-81-23 12-33 57-27 56 1-1 25-34 31-40 10-5-18 20-31 38-23 50 21 41 98-14 109-45 10-75-24-55-54"/>' +
    '<g class="journey-region-label"><text x="70" y="382">花瓣迷宮</text><text x="790" y="782">溪谷吊橋</text><text x="70" y="1168">松林稜線</text><text x="800" y="1548">月湖星環</text><text x="70" y="1900">雲端花鐘</text></g>';
  $("#journey-art").innerHTML = scenery + '<path class="journey-trail-base" d="' + path + '"/><path class="journey-trail-progress" pathLength="100" stroke-dasharray="' + progress.routeProgress + ' 100" d="' + path + '"/><path class="journey-trail-stitches" d="' + path + '"/>';
  $("#garden-journey").innerHTML = GARDEN_DESTINATIONS.map(function(destination, index) {
    const isCurrent = index === progress.currentIndex;
    const isUnlocked = index < progress.unlockedCount;
    const isNext = index === progress.unlockedCount;
    const state = isCurrent ? "is-current" : isUnlocked ? "is-reached" : isNext ? "is-next" : "is-locked";
    const isExplored = gardenAdventure.explored.includes(index);
    const isPending = isNext && progress.waitingForConfirmation;
    const canExplore = isUnlocked;
    const status = isCurrent && !isExplored ? "待探索" : isCurrent ? "目前所在" : isUnlocked ? (isExplored ? "探索完成" : "已開放") : isPending ? "待你開啟" : isNext ? "還差 " + progress.remaining + " 筆" : "待解鎖";
    const spokenStatus = isCurrent ? (isExplored ? "目前所在區域，探索完成，可重溫收藏" : "目前所在區域，點擊探索") : isUnlocked ? (isExplored ? "已開放，探索完成，可重溫收藏" : "已開放，點擊繼續探索") : isPending ? "已達記帳條件，點擊地圖站點解鎖並探索" : "記滿 " + destination.unlockAt + " 筆即可解鎖";
    return '<li class="journey-stop ' + state + (isPending ? " is-pending" : "") + (isExplored ? " is-explored" : "") + (index % 2 === 0 ? " side-left" : " side-right") + '" style="--row:' + (index + 1) + '"' + (canExplore || isPending ? ' role="button" tabindex="0" data-map-destination="' + index + '"' : ' aria-disabled="true"') + ' aria-label="第 ' + (index + 1) + ' 站，' + safe(destination.name + "，" + spokenStatus) + '">' +
      '<span class="journey-index">' + String(index + 1).padStart(2, "0") + '</span>' +
      '<span class="journey-icon" aria-hidden="true">' + destination.icon + '</span>' +
      '<span class="journey-copy"><b>' + safe(destination.name) + '</b><small>' + safe(destination.caption) + '</small></span>' +
      '<span class="journey-status">' + safe(status) + '</span></li>';
  }).join("");
}

function renderGardenMap() {
  const month = $("#garden-month").value || monthKey(today);
  const monthItems = transactionsForMonth(month);
  const monthTotals = getTotals(monthItems);
  const recordCount = transactions.length;
  const expansion = getGardenProgress(recordCount, gardenAdventure.unlockedCount);
  const zoneCounts = {};
  GARDEN_ZONES.forEach(function(zone) {
    zoneCounts[zone.category] = monthItems.filter(function(item) {
      return zone.category === "收入" ? item.type === "income" : item.type === "expense" && item.category === zone.category;
    }).length;
  });
  const monthName = monthLabel(month);

  $("#map-record-days").textContent = recordCount + " 筆";
  $("#map-active-zones").textContent = expansion.unlockedCount + " / " + expansion.total + " 區";
  $("#map-month-label").textContent = monthName + "支出";
  $("#map-month-expense").textContent = formatMoney(monthTotals.expense);
  $("#map-expansion-copy").textContent = "點擊地圖站點，可解鎖新景點或繼續探索已開放景點。";
  const nextMessage = expansion.waitingForConfirmation
    ? "條件已達成，點地圖上的「" + expansion.next.name + "」即可解鎖並開始探索。"
    : expansion.next
      ? "再記 " + expansion.remaining + " 筆，下一站「" + expansion.next.name + "」就會亮起。"
      : "二十個景點都已開放，點擊已探索站點可以重溫紀念物。";
  $("#map-stage-title").textContent = "第 " + (expansion.currentIndex + 1) + " 站 · " + expansion.current.name;
  $("#map-stage-next").textContent = nextMessage;
  $("#map-stage-progress").setAttribute("aria-valuenow", String(expansion.progress));
  $("#map-stage-progress").setAttribute("aria-valuetext", expansion.progress + "%，" + nextMessage);
  $("#map-stage-progress span").style.width = expansion.progress + "%";
  $("#map-stage-progress").setAttribute("aria-label", expansion.waitingForConfirmation ? "已達解鎖條件，點擊地圖上的下一站即可解鎖" : "下一個花園解鎖進度");
  $("#garden-world").dataset.stage = String(expansion.currentIndex);
  renderGardenJourney(expansion);

  $("#garden-zone-list").innerHTML = GARDEN_ZONES.map(function(zone) {
    const count = zoneCounts[zone.category];
    const selected = gardenSelectedCategory === zone.category;
    const accessibilityStatus = count ? count + " 筆紀錄" : "尚無紀錄";
    return '<button class="garden-zone ' + zone.className + (count ? " has-growth" : " awaiting-growth") + (selected ? " selected" : "") + '" type="button" data-garden-category="' + safe(zone.category) + '" aria-pressed="' + selected + '" aria-label="' + safe(zone.name + "，" + zone.category + "，" + accessibilityStatus) + '">' +
      '<span class="zone-icon" aria-hidden="true">' + zone.icon + '</span><span class="zone-copy"><b>' + safe(zone.name) + '</b><small>' + safe(zone.category) + '</small></span><span class="zone-count">' + (count ? count + " 筆" : "待記錄") + '</span></button>';
  }).join("");

  const selectedZone = GARDEN_ZONES.find(function(zone) { return zone.category === gardenSelectedCategory; }) || GARDEN_ZONES[0];
  const selectedItems = monthItems.filter(function(item) {
    return selectedZone.category === "收入" ? item.type === "income" : item.type === "expense" && item.category === selectedZone.category;
  });
  const selectedTotal = selectedItems.reduce(function(sum, item) { return sum + Number(item.amount); }, 0);
  const share = selectedZone.category === "收入"
    ? (monthTotals.income ? Math.round(selectedTotal / monthTotals.income * 100) : 0)
    : (monthTotals.expense ? Math.round(selectedTotal / monthTotals.expense * 100) : 0);
  const latest = sortTransactions(selectedItems).slice(0, 3);
  const categoryLabel = selectedZone.category === "收入" ? "本月收入" : "本月支出";

  $("#map-detail-icon").textContent = selectedZone.icon;
  $("#map-detail-eyebrow").textContent = selectedZone.category === "收入" ? "花園區域 · 收入" : "花園區域 · 本月觀察";
  $("#map-detail-title").textContent = selectedZone.name;
  $("#map-detail-subtitle").textContent = selectedZone.category + "花圃 · " + selectedZone.caption;
  $("#map-detail-total-label").textContent = categoryLabel;
  $("#map-detail-total").textContent = formatMoney(selectedTotal);
  $("#map-detail-meta").textContent = selectedItems.length + " 筆紀錄 · 占" + (selectedZone.category === "收入" ? "收入 " : "支出 ") + share + "%";
  $("#map-detail-record-caption").textContent = monthName + " · 最近 " + Math.min(3, selectedItems.length) + " 筆";
  $("#map-detail-record-list").innerHTML = latest.length
    ? latest.map(function(item) { return recordMarkup(item, false); }).join("")
    : '<div class="map-empty"><span aria-hidden="true">🌱</span><b>這片花圃還在等第一筆紀錄</b><small>記帳後，這裡會整理「' + safe(selectedZone.category) + '」的收支。</small></div>';
  renderGardenCamp();
}

function getGardenCollection() {
  const items = [];
  gardenAdventure.explored.forEach(function(index) {
    const destination = GARDEN_DESTINATIONS[index];
    if (!destination) return;
    items.push({ id: index + "-badge", type: "badge", icon: destination.icon, name: destination.name + "徽章", caption: "景點紀念章 · " + destination.name });
    items.push({ id: index + "-companion", type: "companion", icon: GARDEN_COMPANIONS[index % GARDEN_COMPANIONS.length], name: destination.name + "旅伴", caption: "小旅伴 · 陪你繼續旅行" });
    items.push({ id: index + "-postcard", type: "postcard", icon: "📮", name: destination.name + "明信片", caption: "旅途明信片 · " + destination.caption });
  });
  const exploredCount = gardenAdventure.explored.length;
  GARDEN_LANDMARKS.forEach(function(landmark) {
    if (exploredCount >= landmark.at) items.push({ id: landmark.id, type: "landmark", icon: landmark.icon, name: landmark.name, caption: "探索 " + landmark.at + " 個景點解鎖 · " + landmark.caption });
  });
  return items;
}

function renderGardenCamp() {
  const collection = getGardenCollection();
  const displayed = gardenAdventure.campDisplay || { badge: "", companion: "", postcard: "", landmark: "" };
  const exploredCount = gardenAdventure.explored.length;
  const nextLandmark = GARDEN_LANDMARKS.find(function(landmark) { return exploredCount < landmark.at; });
  const ownedLandmarks = collection.filter(function(item) { return item.type === "landmark"; }).length;
  const filter = COLLECTION_FILTERS.some(function(item) { return item.id === gardenCollectionFilter; }) ? gardenCollectionFilter : "badge";
  const selectedFilter = COLLECTION_FILTERS.find(function(item) { return item.id === filter; });
  const visibleItems = collection.filter(function(item) { return item.type === filter; });

  $("#garden-keepsake-total").textContent = String(collection.length - ownedLandmarks);
  $("#garden-landmark-total").textContent = ownedLandmarks + " / " + GARDEN_LANDMARKS.length;
  $("#garden-landmark-progress").textContent = nextLandmark
    ? "再探索 " + (nextLandmark.at - exploredCount) + " 個景點，就能帶回「" + nextLandmark.name + "」。"
    : "二十站旅程已完成，四座營地地標都已收藏。";

  const slots = [
    { id: "badge", label: "徽章牆", icon: "🏅", empty: "挑一枚景點徽章" },
    { id: "companion", label: "旅伴小窩", icon: "🧸", empty: "邀一位小旅伴入住" },
    { id: "postcard", label: "旅行留言板", icon: "💌", empty: "掛上一張旅途明信片" },
    { id: "landmark", label: "營地地標", icon: "🏕️", empty: nextLandmark ? "探索 5 個景點後開放" : "選擇一座營地地標" }
  ];
  $("#garden-camp-slots").innerHTML = slots.map(function(slot) {
    const item = collection.find(function(candidate) { return candidate.id === displayed[slot.id]; });
    return '<article class="camp-display-slot slot-' + slot.id + (item ? " is-filled" : "") + '">' +
      '<div class="camp-slot-scene" aria-hidden="true">' + (item ? item.icon : slot.icon) + '</div>' +
      '<div class="camp-slot-copy"><b>' + safe(slot.label) + '</b><small>' + safe(item ? item.name : slot.empty) + '</small></div>' +
      (item ? '<button class="camp-remove" type="button" data-camp-slot-clear="' + slot.id + '" aria-label="從' + safe(slot.label) + '取下' + safe(item.name) + '">取下</button>' : '') +
      '</article>';
  }).join("");

  $("#garden-collection-tabs").innerHTML = COLLECTION_FILTERS.map(function(item) {
    const count = collection.filter(function(keepsake) { return keepsake.type === item.id; }).length;
    const active = item.id === filter;
    return '<button class="collection-tab' + (active ? " is-active" : "") + '" type="button" data-collection-filter="' + item.id + '" aria-pressed="' + active + '">' + safe(item.label) + '<span>' + count + '</span></button>';
  }).join("");
  $("#garden-collection-caption").textContent = selectedFilter.label + " · " + visibleItems.length + " 件收藏。選擇一件，就能放進上方營地位置。";
  $("#garden-collection-grid").innerHTML = visibleItems.length
    ? visibleItems.map(function(item) {
      const isDisplayed = displayed[item.type] === item.id;
      return '<article class="keepsake-card' + (isDisplayed ? " is-displayed" : "") + '">' +
        '<div class="keepsake-art" aria-hidden="true">' + item.icon + '</div>' +
        '<div class="keepsake-copy"><b>' + safe(item.name) + '</b><small>' + safe(item.caption) + '</small></div>' +
        '<button class="keepsake-display" type="button" data-camp-item="' + safe(item.id) + '" aria-pressed="' + isDisplayed + '"' + (isDisplayed ? " disabled" : "") + '>' + (isDisplayed ? "已展示" : "放入營地") + '</button>' +
        '</article>';
    }).join("")
    : '<div class="collection-empty"><span aria-hidden="true">' + (filter === "landmark" ? "🏕️" : "🎒") + '</span><b>' + (filter === "landmark" ? "營地地標會隨旅程逐步開放" : "這個收藏格還空著") + '</b><small>' + (filter === "landmark" ? "每探索 5 個景點，就能帶回一件專屬地標。" : "完成一站探索，就能把徽章、旅伴和明信片收進來。") + '</small></div>';
}

function renderAdventure(index) {
  const destination = GARDEN_DESTINATIONS[index];
  if (!destination) return;
  const found = gardenAdventure.found[index] || [];
  const explored = gardenAdventure.explored.includes(index);
  const places = ["花叢深處", "小路旁", "景點角落"];
  const keepsakes = [
    { icon: destination.icon, name: "景點徽章" },
    { icon: "🦋", name: "小旅伴貼紙" },
    { icon: "📮", name: "旅途明信片" }
  ];
  $("#adventure-title").textContent = "探索「" + destination.name + "」";
  $("#adventure-intro").textContent = explored
    ? "這裡的三件紀念物都收集完成了。你可以重溫旅程，或到營地挑選收藏來佈置。"
    : destination.caption + "。點開三個角落，找齊景點紀念物。";
  $("#adventure-count").textContent = (explored ? 3 : Math.min(3, found.length)) + " / 3";
  $("#adventure-choices").innerHTML = places.map(function(place, choice) {
    const collected = found.includes(choice) || explored;
    const keepsake = keepsakes[choice];
    return '<button class="adventure-choice' + (collected ? " is-found" : "") + '" type="button" data-adventure-choice="' + choice + '"' + (collected ? " disabled" : "") + '>' +
      '<span class="adventure-choice-icon" aria-hidden="true">' + (collected ? keepsake.icon : ["🌿", "🔎", "✨"][choice]) + '</span><span><b>' + safe(collected ? keepsake.name : place) + '</b><small>' + (collected ? "已收進旅程紀念冊" : "點一下探索這裡") + '</small></span>' +
      '<span class="adventure-choice-mark" aria-hidden="true">' + (collected ? "✓" : "＋") + '</span></button>';
  }).join("");
  $("#adventure-result").textContent = explored
    ? "收藏已放進旅程紀念冊！到「我的花園營地」挑選徽章、旅伴或明信片；每探索 5 個景點，還能帶回一座營地地標。"
    : "每找到一件，就會收進你的旅程紀念冊。完成後可以把收藏擺進營地。";
  $("#close-adventure").textContent = explored ? "前往我的營地" : "稍後繼續";
}

function openGardenAdventure(index) {
  if (!Number.isInteger(index) || index < 0 || index >= gardenAdventure.unlockedCount) return;
  activeAdventureIndex = index;
  renderAdventure(index);
  $("#garden-adventure-layer").hidden = false;
  document.body.classList.add("has-adventure");
  $("#garden-adventure-dialog").focus();
}

function closeGardenAdventure() {
  $("#garden-adventure-layer").hidden = true;
  document.body.classList.remove("has-adventure");
  const mapStop = $("[data-map-destination=\"" + activeAdventureIndex + "\"]");
  if (mapStop) mapStop.focus();
}

function renderShortcuts() {
  const grouped = {};
  transactions.forEach(function(item, index) {
    const key = [item.type, item.description, item.category, item.subcategory].join("|");
    if (!grouped[key]) grouped[key] = { item: item, count: 0, lastIndex: index };
    grouped[key].count += 1;
    grouped[key].lastIndex = index;
    grouped[key].item = item;
  });
  const ranked = Object.keys(grouped).map(function(key) { return grouped[key]; })
    .sort(function(a, b) { return b.count - a.count || b.item.date.localeCompare(a.item.date) || b.lastIndex - a.lastIndex; });
  const defaults = [
    { item: { type: "expense", description: "拿鐵", category: "伙食費", subcategory: "飲料" }, count: 0 },
    { item: { type: "expense", description: "午餐便當", category: "伙食費", subcategory: "午餐" }, count: 0 },
    { item: { type: "expense", description: "衛生紙", category: "日常用品", subcategory: "生活用品" }, count: 0 },
    { item: { type: "income", description: "每月生活費", category: "收入", subcategory: "生活費" }, count: 0 }
  ];
  defaults.forEach(function(fallback) {
    const actual = ranked.find(function(entry) {
      return entry.item.type === fallback.item.type && entry.item.description === fallback.item.description;
    });
    if (actual) {
      fallback.item = actual.item;
      fallback.count = actual.count;
    }
  });
  const items = [];
  ranked.filter(function(entry) { return entry.count > 1; }).forEach(function(entry) {
    if (items.length < 4) items.push(entry);
  });
  const fillFrom = ranked.filter(function(entry) { return !items.some(function(current) {
    return current.item.type === entry.item.type && current.item.description === entry.item.description && current.item.category === entry.item.category;
  }); });
  defaults.concat(fillFrom).forEach(function(entry) {
    if (items.length >= 4) return;
    const exists = items.some(function(current) {
      return current.item.type === entry.item.type && current.item.description === entry.item.description && current.item.category === entry.item.category;
    });
    if (!exists) items.push(entry);
  });
  $("#shortcuts-list").innerHTML = items.map(function(entry) {
    const item = entry.item;
    const glyph = item.category === "伙食費" ? (item.subcategory === "飲料" ? "杯" : "餐") : (GLYPHS[item.category] || "•");
    const usage = entry.count ? "常用 " + entry.count + " 次" : "快速捷徑";
    return '<button type="button" class="shortcut" data-type="' + safe(item.type || "expense") + '" data-description="' + safe(item.description) + '" data-category="' + safe(item.category) + '" data-subcategory="' + safe(item.subcategory || "") + '">' +
      '<span>' + glyph + '</span><div><b>' + safe(item.description) + '</b><small>' + safe(item.category) + (item.subcategory ? " · " + safe(item.subcategory) : "") + " · " + usage + '</small></div><em>帶入</em></button>';
  }).join("");
}

function previousMonth(monthValue) {
  const parts = monthValue.split("-").map(Number);
  return monthKey(new Date(parts[0], parts[1] - 2, 1));
}

function renderInsight(items, monthValue) {
  const totals = getTotals(items);
  const currentCategories = moneyByCategory(items);
  const previousItems = transactionsForMonth(previousMonth(monthValue));
  const previousCategories = moneyByCategory(previousItems);
  const previousTotals = getTotals(previousItems);
  const topCategory = currentCategories[0];
  $("#insight-period").textContent = monthLabel(monthValue) + " 消費觀察";
  const focus = reportFilter || watchedCategory || (topCategory && topCategory.name) || "";
  const currentAmount = currentCategories.find(function(item) { return item.name === focus; });
  const previousAmount = previousCategories.find(function(item) { return item.name === focus; });

  if (!topCategory) {
    $("#insight-title").textContent = "先記下一筆消費";
    $("#insight-text").textContent = "累積一些紀錄後，這裡會整理最高花費類別與每月變化。";
    $("#watch-category").hidden = true;
    return;
  }

  $("#watch-category").hidden = false;
  const amount = currentAmount ? currentAmount.amount : 0;
  const label = watchedCategory === focus ? "你正在留意「" + focus + "」" :
    focus === topCategory.name ? monthLabel(monthValue) + "最高花費是「" + focus + "」" : "你正在查看「" + focus + "」";
  $("#insight-title").textContent = label + " · " + formatMoney(amount);
  if (previousTotals.expense > 0) {
    const delta = amount - (previousAmount ? previousAmount.amount : 0);
    if (delta === 0) {
      $("#insight-text").textContent = "和上月相同。你可以點選分類查看細項。";
    } else {
      const movement = delta > 0 ? "比上月多 " : "比上月少 ";
      $("#insight-text").textContent = movement + formatMoney(Math.abs(delta)) + "。你可以點選分類查看細項，再決定是否想調整。";
    }
  } else {
    const share = totals.expense ? Math.round(amount / totals.expense * 100) : 0;
    $("#insight-text").textContent = "這個類別占 " + monthLabel(monthValue) + " 支出的 " + share + "%。加入更多月份紀錄後，可回頭比較趨勢。";
  }
  const watchButton = $("#watch-category");
  watchButton.dataset.category = focus;
  watchButton.setAttribute("aria-pressed", String(watchedCategory === focus));
  watchButton.textContent = watchedCategory === focus ? "已加入觀察" : "加入觀察";
}

function renderCalendar(items, monthValue) {
  const parts = monthValue.split("-").map(Number);
  const year = parts[0];
  const month = parts[1];
  const firstWeekday = new Date(year, month - 1, 1).getDay();
  const daysInMonth = new Date(year, month, 0).getDate();
  const expensesByDate = {};
  items.filter(function(item) { return item.type === "expense"; }).forEach(function(item) {
    expensesByDate[item.date] = (expensesByDate[item.date] || 0) + Number(item.amount);
  });
  const maxDaily = Math.max.apply(null, Object.values(expensesByDate).concat([1]));
  let cells = "";
  for (let blank = 0; blank < firstWeekday; blank += 1) cells += '<span class="calendar-blank" aria-hidden="true"></span>';
  for (let day = 1; day <= daysInMonth; day += 1) {
    const dateValue = year + "-" + String(month).padStart(2, "0") + "-" + String(day).padStart(2, "0");
    const total = expensesByDate[dateValue] || 0;
    const level = total ? Math.min(4, Math.ceil(total / maxDaily * 4)) : 0;
    const count = items.filter(function(item) { return item.date === dateValue; }).length;
    const selected = calendarDateFilter === dateValue;
    const todayClass = dateValue === todayISO ? " today" : "";
    const spoken = year + " 年 " + month + " 月 " + day + " 日，支出 " + formatMoney(total) + "，" + count + " 筆紀錄";
    cells += '<button type="button" class="calendar-day heat-' + level + (selected ? " selected" : "") + todayClass +
      '" data-date="' + dateValue + '" aria-label="' + spoken + '" aria-pressed="' + selected + '" title="' + spoken + '">' +
      '<b>' + day + '</b><small>' + (total ? formatMoney(total).replace("NT$ ", "") : "&nbsp;") + "</small></button>";
  }
  $("#calendar-grid").innerHTML = cells;
  $("#calendar-caption").textContent = calendarDateFilter
    ? month + " 月 " + Number(calendarDateFilter.slice(8, 10)) + " 日 · " + formatMoney(expensesByDate[calendarDateFilter] || 0)
    : "選擇日期查看當天紀錄";
  $("#calendar-clear").hidden = !calendarDateFilter;
}

function renderReport() {
  const monthValue = $("#month").value || monthKey(today);
  const anchor = $("#week-anchor").value || todayISO;
  const start = reportMode === "week" ? weekStart(anchor) : "";
  const end = reportMode === "week" ? weekEnd(start) : "";
  const items = reportMode === "month"
    ? transactionsForMonth(monthValue)
    : transactions.filter(function(item) { return item.date >= start && item.date <= end; });
  const totals = getTotals(items);
  const expenses = items.filter(function(item) { return item.type === "expense"; });
  const periodLabel = reportMode === "month" ? monthLabel(monthValue) : "本週";
  $("#month-control").hidden = reportMode !== "month";
  $("#week-control").hidden = reportMode !== "week";
  $("#report-month-button").classList.toggle("active", reportMode === "month");
  $("#report-week-button").classList.toggle("active", reportMode === "week");
  $("#report-month-button").setAttribute("aria-pressed", String(reportMode === "month"));
  $("#report-week-button").setAttribute("aria-pressed", String(reportMode === "week"));
  $("#report-period-text").textContent = reportMode === "month" ? periodLabel : weekLabel(start);
  $("#report-description").textContent = reportMode === "month"
    ? "依月份查看金額與類別細項。"
    : "週期為星期一至星期日，依交易日期整理收支。";
  $("#report-expense-label").textContent = periodLabel + "支出";
  $("#report-income-label").textContent = periodLabel + "收入";
  $("#report-balance-label").textContent = periodLabel + "結餘";
  $("#report-expense").textContent = formatMoney(totals.expense);
  $("#report-income").textContent = formatMoney(totals.income);
  $("#report-balance").textContent = formatMoney(totals.income - totals.expense);
  $("#report-count").textContent = expenses.length + " 筆支出";
  $("#insight-card").hidden = reportMode !== "month";
  $("#calendar-panel").hidden = reportMode !== "month";
  if (reportMode === "month") {
    renderInsight(items, monthValue);
    renderCalendar(items, monthValue);
  } else {
    calendarDateFilter = "";
  }

  const categories = moneyByCategory(items);
  const categoryRows = categories.map(function(item) {
    const share = totals.expense ? Math.round(item.amount / totals.expense * 100) : 0;
    const color = COLORS[item.name] || COLORS["其他"];
    const selected = reportFilter === item.name;
    const subTotals = {};
    expenses.filter(function(tx) { return tx.category === item.name; }).forEach(function(tx) {
      const name = tx.subcategory || "其他";
      subTotals[name] = (subTotals[name] || 0) + Number(tx.amount);
    });
    const detail = selected ? '<div class="sub-list">' + Object.keys(subTotals).sort(function(a, b) { return subTotals[b] - subTotals[a]; }).map(function(name) {
      return '<div class="sub-row"><span>' + safe(name) + '</span><b>' + formatMoney(subTotals[name]) + "</b></div>";
    }).join("") + "</div>" : "";
    return '<div><button type="button" class="report-category ' + (selected ? "selected" : "") + '" data-category="' + safe(item.name) + '" style="--cat:' + color + '"><span class="dot"></span><span><span class="report-top"><b>' + safe(item.name) + '</b><span>' + formatMoney(item.amount) + '</span></span><span class="meter"><i style="width:' + share + '%"></i></span></span><span class="report-share">' + share + '%</span></button>' + detail + "</div>";
  });
  if (categoryRows.length) {
    let angle = 0;
    const slices = categories.map(function(item, index) {
      const start = angle;
      angle += index === categories.length - 1
        ? 360 - angle
        : (totals.expense ? item.amount / totals.expense * 360 : 0);
      return (COLORS[item.name] || COLORS["其他"]) + " " + start.toFixed(2) + "deg " + angle.toFixed(2) + "deg";
    });
    const accessibleSummary = categories.map(function(item) {
      const share = totals.expense ? Math.round(item.amount / totals.expense * 100) : 0;
      return item.name + " " + share + "%";
    }).join("、");
    $("#report-categories").innerHTML = '<div class="report-pie-layout"><div class="report-pie-column"><div class="report-pie" role="img" aria-label="' + safe(periodLabel + "支出分類：" + accessibleSummary) + '" style="background:conic-gradient(' + slices.join(",") + ')"></div><div class="report-pie-total"><small>總支出</small><b>' + formatMoney(totals.expense) + '</b></div></div><div class="report-category-list">' + categoryRows.join("") + '</div></div>';
  } else {
    $("#report-categories").innerHTML = '<div class="empty">' + safe(periodLabel) + '還沒有支出紀錄。</div>';
  }

  const filtered = items.filter(function(item) {
    const matchesCategory = !reportFilter || (item.type === "expense" && item.category === reportFilter);
    const matchesDate = !calendarDateFilter || item.date === calendarDateFilter;
    return matchesCategory && matchesDate;
  });
  const dayText = calendarDateFilter ? Number(calendarDateFilter.slice(5, 7)) + " 月 " + Number(calendarDateFilter.slice(8, 10)) + " 日" : "";
  $("#detail-title").textContent = (reportFilter || "交易") + (dayText ? " · " + dayText : "") + (reportFilter ? "明細" : "紀錄");
  $("#detail-subtitle").textContent = periodLabel + "共 " + filtered.length + " 筆紀錄";
  $("#clear-filter").hidden = !reportFilter;
  const ordered = sortTransactions(filtered);
  $("#report-records").innerHTML = ordered.length ? ordered.map(function(item) { return recordMarkup(item, true); }).join("") : '<div class="empty">目前沒有符合的紀錄。</div>';
}

function go(view) {
  $$(".view").forEach(function(section) {
    const active = section.id === view;
    section.classList.toggle("active", active);
    section.hidden = !active;
  });
  $$(".nav-button").forEach(function(button) { button.classList.toggle("active", button.dataset.view === view); });
  $("#crumb").textContent = LABELS[view] || "總覽";
  if (view === "entry") {
    $("#date").value = todayISO;
    $("#entry-day").textContent = todayISO.replaceAll("-", "/");
  }
  if (view === "report") renderReport();
  if (view === "garden") renderGardenMap();
}

function toast(message) {
  const box = $("#toast");
  box.textContent = message;
  box.classList.add("show");
  clearTimeout(toastTimeout);
  toastTimeout = setTimeout(function() { box.classList.remove("show"); }, 2200);
}

function updateStorageStatus() {
  const note = $("#storage-note");
  if (!note) return;
  const status = mockLedger.getStatus();
  note.textContent = status.label;
  note.title = status.warning || "這是前端模擬資料，不會連線至 Firebase。";
}

function renderSession() {
  $("#auth-view").hidden = Boolean(currentUser);
  $(".app").hidden = !currentUser;
  if (!currentUser) return;
  $("#profile-name").textContent = currentUser.displayName || "示範使用者";
  $("#profile-email").textContent = "模擬登入 · 尚未連接 Google";
  $("#settings-name").textContent = currentUser.displayName || "示範使用者";
  $("#settings-email").textContent = currentUser.email || "本機示範帳號";
  $("#settings-auth-state").textContent = "模擬服務 · 不會連線至 Google";
  updateStorageStatus();
}

function resetEntryForm() {
  editingId = "";
  $("#entry-form").reset();
  $("#entry-heading").textContent = "記下一筆";
  $("#save-entry").textContent = "儲存記帳";
  $("#cancel-edit").hidden = true;
  $("#entry-options").open = false;
  $("#suggestion").textContent = "輸入內容後顯示建議";
  $("#suggestion-label").textContent = "待輸入";
  $("#error").textContent = "";
  setEntryType("expense");
  $("#date").value = todayISO;
  $("#entry-day").textContent = todayISO.replaceAll("-", "/");
}

function editTransaction(id) {
  const item = transactions.find(function(tx) { return String(tx.id) === String(id); });
  if (!item) return;
  editingId = String(item.id);
  go("entry");
  setEntryType(item.type);
  $("#amount").value = item.amount;
  $("#description").value = item.description;
  $("#date").value = item.date;
  $("#entry-day").textContent = item.date.replaceAll("-", "/");
  selectCategories(item.type, item.category, item.subcategory);
  $("#suggestion").textContent = item.category + (item.subcategory ? " · " + item.subcategory : "");
  $("#suggestion-label").textContent = "目前分類";
  $("#entry-heading").textContent = "編輯記帳";
  $("#save-entry").textContent = "更新記帳";
  $("#cancel-edit").hidden = false;
  $("#entry-options").open = true;
  $("#amount").focus();
}

function deleteTransaction(id) {
  const item = transactions.find(function(tx) { return String(tx.id) === String(id); });
  if (!item || !window.confirm("確定刪除「" + item.description + "」這筆記帳嗎？")) return;
  const nextTransactions = transactions.filter(function(tx) { return String(tx.id) !== String(id); });
  if (!mockLedger.saveTransactions(nextTransactions)) {
    updateStorageStatus();
    toast("瀏覽器無法保存刪除，原紀錄仍保留");
    return;
  }
  transactions = nextTransactions;
  if (editingId === String(id)) resetEntryForm();
  reportFilter = "";
  calendarDateFilter = "";
  renderOverview();
  renderReport();
  toast("已刪除這筆記帳");
}

function openDeleteAccountDialog() {
  const dialog = $("#delete-account-dialog");
  $("#delete-confirm-input").value = "";
  $("#delete-confirm-check").checked = false;
  $("#confirm-delete-account").disabled = true;
  dialog.showModal();
}

function updateDeleteConfirmation() {
  $("#confirm-delete-account").disabled = !(
    $("#delete-confirm-input").value.trim() === "刪除" && $("#delete-confirm-check").checked
  );
}

function deleteMockAccount() {
  if ($("#confirm-delete-account").disabled) return;
  if (!mockLedger.deleteAllUserData()) {
    updateStorageStatus();
    toast(mockLedger.getStatus().warning || "無法完成模擬刪除，請重試。");
    return;
  }
  mockAuth.signOut();
  currentUser = null;
  transactions = [];
  watchedCategory = "";
  gardenAdventure = mockLedger.getGardenAdventure();
  closeGardenAdventure();
  $("#delete-account-dialog").close();
  renderSession();
  toast("模擬帳號與資料已清除");
}

function initialize() {
  renderSession();
  updateStorageStatus();
  $("#today").textContent = new Intl.DateTimeFormat("zh-TW", { year: "numeric", month: "long", day: "numeric" }).format(today);
  $("#entry-day").textContent = todayISO.replaceAll("-", "/");
  $("#date").value = todayISO;
  $("#month").value = monthKey(today);
  $("#week-anchor").value = todayISO;
  $("#garden-month").value = monthKey(today);
  selectCategories("expense");
  renderOverview();
  renderReport();

  $$(".nav-button").forEach(function(button) { button.addEventListener("click", function() { go(button.dataset.view); }); });
  $$("[data-go]").forEach(function(button) { button.addEventListener("click", function() { go(button.dataset.go); }); });
  $("#budget-summary").addEventListener("click", function(event) {
    if (!event.target.closest("#budget-edit")) return;
    const form = $("#budget-form");
    form.hidden = false;
    $("#budget-error").hidden = true;
    $("#budget-amount").focus();
  });
  $("#budget-form").addEventListener("submit", function(event) {
    event.preventDefault();
    const amount = Number($("#budget-amount").value);
    const error = $("#budget-error");
    if (!Number.isSafeInteger(amount) || amount <= 0) {
      error.textContent = "請輸入大於 0 的整數預算。";
      error.hidden = false;
      return;
    }
    if (!mockLedger.setMonthlyBudget(monthKey(today), amount)) {
      error.textContent = mockLedger.getStatus().warning || "無法保存預算，請重試。";
      error.hidden = false;
      return;
    }
    updateStorageStatus();
    renderOverview();
    toast("已設定本月支出預算");
  });
  $("#budget-cancel").addEventListener("click", function() { $("#budget-form").hidden = true; });
  $("#budget-clear").addEventListener("click", function() {
    if (!mockLedger.setMonthlyBudget(monthKey(today), 0)) {
      $("#budget-error").textContent = mockLedger.getStatus().warning || "無法移除預算，請重試。";
      $("#budget-error").hidden = false;
      return;
    }
    updateStorageStatus();
    renderOverview();
    toast("已移除本月預算");
  });
  $$(".type").forEach(function(button) { button.addEventListener("click", function() { setEntryType(button.dataset.type); }); });
  $("#shortcuts-list").addEventListener("click", function(event) {
    const button = event.target.closest(".shortcut");
    if (!button) return;
    go("entry");
    setEntryType(button.dataset.type || "expense");
    $("#description").value = button.dataset.description;
    $("#amount").value = "";
    const rule = mockLedger.getCategoryRule(button.dataset.description, entryType);
    selectCategories(entryType, rule ? rule.category : button.dataset.category, rule ? rule.subcategory : button.dataset.subcategory);
    $("#suggestion").textContent = $("#category").value
      ? $("#category").value + " · " + $("#subcategory").value
      : "請確認分類";
    $("#suggestion-label").textContent = rule ? "沿用你的選擇" : "常用項目";
    $("#error").textContent = "";
    $("#amount").focus();
  });
  $("#edit-entry-options").addEventListener("click", function() {
    $("#entry-options").open = true;
    $("#category").focus();
  });
  $("#description").addEventListener("input", updateSuggestion);
  $("#category").addEventListener("change", function() {
    const values = CATEGORIES[entryType][$("#category").value] || [];
    $("#subcategory").innerHTML = values.map(function(name) { return '<option value="' + safe(name) + '">' + safe(name) + "</option>"; }).join("");
    $("#suggestion-label").textContent = "手動調整";
    $("#suggestion").textContent = $("#category").value + (values.length ? " · " + values[0] : "");
  });
  $("#subcategory").addEventListener("change", function() {
    $("#suggestion-label").textContent = "手動調整";
    $("#suggestion").textContent = $("#category").value + " · " + $("#subcategory").value;
  });
  $("#month").addEventListener("change", function() {
    reportFilter = "";
    calendarDateFilter = "";
    renderReport();
  });
  $("#week-anchor").addEventListener("change", function() {
    reportFilter = "";
    calendarDateFilter = "";
    renderReport();
  });
  $("#report-month-button").addEventListener("click", function() {
    reportMode = "month";
    reportFilter = "";
    calendarDateFilter = "";
    renderReport();
  });
  $("#report-week-button").addEventListener("click", function() {
    reportMode = "week";
    reportFilter = "";
    calendarDateFilter = "";
    renderReport();
  });
  $("#garden-month").addEventListener("change", renderGardenMap);
  function activateGardenDestination(index) {
    if (!Number.isInteger(index)) return;
    const expansion = getGardenProgress(transactions.length, gardenAdventure.unlockedCount);
    if (expansion.waitingForConfirmation && expansion.next && index === expansion.unlockedCount) {
      gardenAdventure.unlockedCount += 1;
      gardenAdventure.found = gardenAdventure.found || {};
      mockLedger.setGardenAdventure(gardenAdventure);
      updateStorageStatus();
      renderGardenMap();
      openGardenAdventure(index);
      return;
    }
    if (index < gardenAdventure.unlockedCount) openGardenAdventure(index);
  }
  $("#garden-journey").addEventListener("click", function(event) {
    const stop = event.target.closest("[data-map-destination]");
    if (stop) activateGardenDestination(Number(stop.dataset.mapDestination));
  });
  $("#garden-journey").addEventListener("keydown", function(event) {
    if (event.key !== "Enter" && event.key !== " ") return;
    const stop = event.target.closest("[data-map-destination]");
    if (!stop) return;
    event.preventDefault();
    activateGardenDestination(Number(stop.dataset.mapDestination));
  });
  $("#adventure-choices").addEventListener("click", function(event) {
    const choiceButton = event.target.closest("[data-adventure-choice]");
    if (!choiceButton || activeAdventureIndex < 0 || gardenAdventure.explored.includes(activeAdventureIndex)) return;
    const choice = Number(choiceButton.dataset.adventureChoice);
    const found = gardenAdventure.found[activeAdventureIndex] || [];
    if (!Number.isInteger(choice) || choice < 0 || choice > 2 || found.includes(choice)) return;
    gardenAdventure.found[activeAdventureIndex] = found.concat(choice);
    if (gardenAdventure.found[activeAdventureIndex].length >= 3) {
      gardenAdventure.explored.push(activeAdventureIndex);
      delete gardenAdventure.found[activeAdventureIndex];
    }
    mockLedger.setGardenAdventure(gardenAdventure);
    updateStorageStatus();
    renderAdventure(activeAdventureIndex);
    renderGardenMap();
    if (gardenAdventure.explored.includes(activeAdventureIndex)) toast("探索完成！三件收藏已加入收藏冊，來佈置你的營地吧。");
  });
  $("#close-adventure").addEventListener("click", function() {
    const completed = gardenAdventure.explored.includes(activeAdventureIndex);
    closeGardenAdventure();
    if (!completed) return;
    const camp = $("#garden-camp");
    camp.scrollIntoView({ behavior: "smooth", block: "start" });
    const firstTab = $("#garden-collection-tabs button");
    if (firstTab) firstTab.focus({ preventScroll: true });
    else camp.focus({ preventScroll: true });
  });
  $("#adventure-backdrop").addEventListener("click", closeGardenAdventure);
  document.addEventListener("keydown", function(event) {
    if (event.key === "Escape" && !$("#garden-adventure-layer").hidden) closeGardenAdventure();
  });
  $("#garden-zone-list").addEventListener("click", function(event) {
    const button = event.target.closest("[data-garden-category]");
    if (!button) return;
    gardenSelectedCategory = button.dataset.gardenCategory;
    renderGardenMap();
  });
  $("#garden-collection-tabs").addEventListener("click", function(event) {
    const button = event.target.closest("[data-collection-filter]");
    if (!button) return;
    gardenCollectionFilter = button.dataset.collectionFilter;
    renderGardenCamp();
  });
  $("#garden-collection-grid").addEventListener("click", function(event) {
    const button = event.target.closest("[data-camp-item]");
    if (!button) return;
    const item = getGardenCollection().find(function(candidate) { return candidate.id === button.dataset.campItem; });
    if (!item) return;
    gardenAdventure.campDisplay = Object.assign({ badge: "", companion: "", postcard: "", landmark: "" }, gardenAdventure.campDisplay || {});
    gardenAdventure.campDisplay[item.type] = item.id;
    if (!mockLedger.setGardenAdventure(gardenAdventure)) {
      updateStorageStatus();
      toast(mockLedger.getStatus().warning || "無法儲存營地擺設，請重試。");
      return;
    }
    updateStorageStatus();
    renderGardenCamp();
    toast("「" + item.name + "」已放進營地。");
  });
  $("#garden-camp-slots").addEventListener("click", function(event) {
    const button = event.target.closest("[data-camp-slot-clear]");
    if (!button) return;
    const slot = button.dataset.campSlotClear;
    if (!Object.hasOwn(gardenAdventure.campDisplay || {}, slot)) return;
    gardenAdventure.campDisplay[slot] = "";
    if (!mockLedger.setGardenAdventure(gardenAdventure)) {
      updateStorageStatus();
      toast(mockLedger.getStatus().warning || "無法儲存營地擺設，請重試。");
      return;
    }
    updateStorageStatus();
    renderGardenCamp();
    toast("已從營地取下收藏品。");
  });
  $("#report-categories").addEventListener("click", function(event) {
    const button = event.target.closest("[data-category]");
    if (!button) return;
    reportFilter = reportFilter === button.dataset.category ? "" : button.dataset.category;
    renderReport();
  });
  $("#calendar-grid").addEventListener("click", function(event) {
    const button = event.target.closest("[data-date]");
    if (!button) return;
    calendarDateFilter = calendarDateFilter === button.dataset.date ? "" : button.dataset.date;
    renderReport();
  });
  $("#calendar-clear").addEventListener("click", function() { calendarDateFilter = ""; renderReport(); });
  $("#clear-filter").addEventListener("click", function() { reportFilter = ""; renderReport(); });
  $("#sign-out").addEventListener("click", function() {
    mockAuth.signOut();
    currentUser = null;
    renderSession();
  });
  $("#mock-sign-in").addEventListener("click", function() {
    currentUser = mockAuth.signInWithGoogleSimulation();
    transactions = mockLedger.getTransactions();
    watchedCategory = mockLedger.getWatchedCategory();
    renderSession();
    renderOverview();
    renderReport();
    go("overview");
    toast("已進入模擬帳號 Brook");
  });
  $("#delete-account").addEventListener("click", openDeleteAccountDialog);
  $("#cancel-delete-account").addEventListener("click", function() { $("#delete-account-dialog").close(); });
  $("#delete-confirm-input").addEventListener("input", updateDeleteConfirmation);
  $("#delete-confirm-check").addEventListener("change", updateDeleteConfirmation);
  $("#confirm-delete-account").addEventListener("click", deleteMockAccount);
  $("#watch-category").addEventListener("click", function() {
    const category = $("#watch-category").dataset.category;
    watchedCategory = watchedCategory === category ? "" : category;
    saveWatchedCategory();
    renderReport();
    toast(mockLedger.getStatus().warning
      ? mockLedger.getStatus().warning
      : (watchedCategory ? "已加入你的觀察清單" : "已從觀察清單移除"));
  });
  $("#report-records").addEventListener("click", function(event) {
    const edit = event.target.closest("[data-edit]");
    const remove = event.target.closest("[data-delete]");
    if (edit) editTransaction(edit.dataset.edit);
    if (remove) deleteTransaction(remove.dataset.delete);
  });
  $("#cancel-edit").addEventListener("click", function() {
    resetEntryForm();
    go("entry");
  });
  $("#entry-form").addEventListener("submit", function(event) {
    event.preventDefault();
    const amount = Number($("#amount").value);
    const description = $("#description").value.trim();
    const date = $("#date").value;
    if (!Number.isSafeInteger(amount) || amount <= 0 || !description || !$("#category").value || !isValidISODate(date)) {
      $("#error").textContent = !$("#category").value
        ? "這個項目沒有明確分類，請先選擇最適合的分類。"
        : "請輸入正確的金額、內容、分類與日期。";
      if (!$("#category").value) {
        $("#entry-options").open = true;
        $("#category").focus();
      }
      return;
    }
    if (!CATEGORIES[entryType][$("#category").value].includes($("#subcategory").value)) {
      $("#error").textContent = "請選擇有效的細分類。";
      return;
    }
    const record = {
      id: editingId || (window.crypto && typeof window.crypto.randomUUID === "function"
        ? window.crypto.randomUUID()
        : String(Date.now()) + "-" + Math.random().toString(36).slice(2)),
      type: entryType,
      amount: amount,
      description: description,
      category: $("#category").value,
      subcategory: $("#subcategory").value,
      date: date
    };
    const wasEditing = Boolean(editingId);
    const previousTransactions = transactions;
    const nextTransactions = transactions.slice();
    if (wasEditing) {
      const index = nextTransactions.findIndex(function(item) { return String(item.id) === editingId; });
      if (index >= 0) nextTransactions[index] = record;
      else nextTransactions.push(record);
    } else nextTransactions.push(record);
    if (!saveTransactions(nextTransactions)) {
      transactions = previousTransactions;
      $("#error").textContent = mockLedger.getStatus().warning || "無法保存，請重試。";
      return;
    }
    transactions = nextTransactions;
    mockLedger.markGardenDay(date);
    if ($("#suggestion-label").textContent === "手動調整") {
      mockLedger.saveCategoryRule(description, entryType, $("#category").value, $("#subcategory").value);
    }
    updateStorageStatus();
    reportFilter = "";
    calendarDateFilter = "";
    resetEntryForm();
    renderOverview();
    renderReport();
    const garden = $("#garden-hero");
    garden.classList.remove("growing");
    void garden.offsetWidth;
    garden.classList.add("growing");
    toast(wasEditing ? "已更新這筆記帳" : "已儲存這筆記帳");
    go("overview");
  });
}

initialize();
