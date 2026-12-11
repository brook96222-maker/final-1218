import { createMockLedgerService, listOtherLocalLedgers } from "./mock-ledger-service.js?v=garden-days-v1";
import { createFirebaseAuthService, getFirebaseAuthErrorMessage } from "./firebase-auth-service.js?v=mobile-popup-auth-v1";
import { createFirebaseLedgerService } from "./firebase-ledger-service.js?v=garden-days-v1";
import { GARDEN_DESTINATIONS, getGardenDayCount, getGardenProgress } from "./garden-journey.js?v=garden-days-v1";
import { shouldShowTodayPrompt } from "./today-prompt.js?v=today-prompt-v1";
import { createGardenField3D } from "./garden-field-3d.js?v=garden-days-v1";
import { getGardenLevel } from "./garden-levels.js?v=farm-levels-2";
import { CATEGORIES, classifyEntry } from "./ledger-classifier.js?v=category-import-2";
import { createPushReminderService } from "./push-reminder-service.js?v=push-reminders-meals-v1";

const COLORS = { "伙食費": "#ff7968", "娛樂": "#8b5de5", "日常用品": "#ffb84d", "交通": "#40a8e8", "其他": "#db62aa" };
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
const $ = function(selector, root) { return (root || document).querySelector(selector); };
const $$ = function(selector, root) { return Array.from((root || document).querySelectorAll(selector)); };
const today = new Date();
const todayISO = localDate(today);
let ledgerService = createMockLedgerService({ userId: "firebase-auth-pending" });
let firebaseAuth = null;
let authReady = false;
let ledgerReady = false;
let ledgerSyncEpoch = 0;
let signInPending = "";
let sessionAuthorized = false;
let restoredFirebaseSession = false;
let currentUser = null;
let pushReminderService = null;
let transactions = ledgerService.getTransactions();
let entryType = "expense";
let reportFilter = "";
let calendarDateFilter = "";
let reportMode = "month";
let editingId = "";
let editingReturnView = "report";
let watchedCategory = ledgerService.getWatchedCategory();
let gardenSelectedCategory = "伙食費";
let gardenAdventure = ledgerService.getGardenAdventure();
let activeAdventureIndex = -1;
let gardenPlot = ledgerService.getGardenPlot();
let gardenHarvests = ledgerService.getGardenHarvests();
let activePlotCell = -1;
let toastTimeout;
let gardenField3D = null;

function localDate(date) {
  return date.getFullYear() + "-" + String(date.getMonth() + 1).padStart(2, "0") + "-" + String(date.getDate()).padStart(2, "0");
}

function updateHeaderClock() {
  const now = new Date();
  $("#today-date").textContent = new Intl.DateTimeFormat("zh-TW", { year: "numeric", month: "long", day: "numeric" }).format(now);
  $("#current-time").textContent = String(now.getHours()).padStart(2, "0") + ":" + String(now.getMinutes()).padStart(2, "0");
  $("#current-time").dateTime = now.toISOString();
}

function currentLocalTime(date = new Date()) {
  return String(date.getHours()).padStart(2, "0") + ":" + String(date.getMinutes()).padStart(2, "0");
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
  const saved = ledgerService.setWatchedCategory(watchedCategory);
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
  const saved = ledgerService.saveTransactions(items);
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

function selectCategories(type, wanted, wantedSub, requireMealChoice = false) {
  const category = $("#category");
  const subcategory = $("#subcategory");
  const options = Object.keys(CATEGORIES[type]);
  const hasChoice = options.includes(wanted);
  category.innerHTML = (hasChoice ? "" : '<option value="">請選擇分類</option>') +
    options.map(function(name) { return '<option value="' + safe(name) + '">' + safe(name) + "</option>"; }).join("");
  const chosen = hasChoice ? wanted : "";
  category.value = chosen;
  const subOptions = chosen ? CATEGORIES[type][chosen] : [];
  subcategory.innerHTML = (requireMealChoice && chosen === "伙食費" ? '<option value="">請選擇餐點類型</option>' : "") +
    subOptions.map(function(name) { return '<option value="' + safe(name) + '">' + safe(name) + "</option>"; }).join("");
  subcategory.value = requireMealChoice && chosen === "伙食費" ? "" : subOptions.includes(wantedSub) ? wantedSub : subOptions[0];
  subcategory.disabled = !chosen;
}

function classify(text, type, timeValue = "") {
  return classifyEntry(text, type, timeValue, ledgerService.getCategoryRule(text, type));
}

function parseEntryText(value) {
  const text = String(value || "").trim();
  const candidates = [
    text.match(/^(.+?)\s*(?:NT\$|\$)\s*([\d,]+)(?:\s*元)?$/i),
    text.match(/^(.+?)\s+([\d,]+)(?:\s*元)?$/),
    text.match(/^(.*[\u3400-\u9fff].*?)([\d,]+)\s*元$/),
    text.match(/^(.*[\u3400-\u9fff].*?)([\d,]+)$/),
    text.match(/^\s*(?:NT\$|\$)?\s*([\d,]+)(?:\s*元)?\s+(.+)$/i)
  ];
  for (let index = 0; index < candidates.length; index += 1) {
    const match = candidates[index];
    if (!match) continue;
    const isLeadingAmount = index === 4;
    const description = (isLeadingAmount ? match[2] : match[1]).trim();
    const amountText = (isLeadingAmount ? match[1] : match[2]).replaceAll(",", "");
    const amount = Number(amountText);
    if (description && description.length <= 60 && Number.isSafeInteger(amount) && amount > 0) {
      return { description: description, amount: amount };
    }
  }
  return null;
}

function syncEntryText() {
  const text = $("#entry-text").value.trim();
  const parsed = parseEntryText(text);
  $("#description").value = parsed ? parsed.description : text;
  $("#amount").value = parsed ? String(parsed.amount) : "";
  $("#error").textContent = "";
  updateSuggestion();
}

function updateSuggestion() {
  const result = classify($("#description").value, entryType, $("#time").value);
  if (!result) {
    $("#suggestion").textContent = "輸入消費內容和金額後查看分類建議";
    $("#suggestion-label").textContent = "尚未輸入";
    selectCategories(entryType, "", "");
    return;
  }
  if (!result.category) {
    selectCategories(entryType, "", "");
    $("#suggestion").textContent = "尚未找到明確分類，請自行選擇";
    $("#suggestion-label").textContent = result.label;
    return;
  }
  if (result.needsMealChoice) {
    selectCategories(entryType, result.category, "", true);
    $("#suggestion").textContent = "伙食費 · 請選擇餐別";
    $("#suggestion-label").textContent = "請選餐別";
    $("#entry-options").open = true;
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
  renderTodayPrompt();
  renderGardenLevel(ledgerService.getGardenPlot());
  const recent = sortTransactions(transactions).slice(0, 3);
  $("#recent").innerHTML = recent.length ? recent.map(function(item) { return recordMarkup(item, true); }).join("") : '<div class="empty">新增第一筆記帳，這裡就會顯示紀錄。</div>';
  renderGarden();
  renderGardenMap();
  renderShortcuts();
}

function renderTodayPrompt() {
  const prompt = $("#day-prompt");
  prompt.hidden = !shouldShowTodayPrompt(transactions, todayISO, ledgerService.getPromptDismissedDate());
}

function renderBudgetSummary(expense) {
  const month = monthKey(today);
  const budget = ledgerService.getMonthlyBudget(month);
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

  const percentUsed = Math.round(expense / budget * 100);
  const percentRemaining = Math.min(100, Math.max(0, Math.round((budget - expense) / budget * 100)));
  const fillPercent = percentRemaining;
  const remaining = budget - expense;
  const daysInMonth = new Date(today.getFullYear(), today.getMonth() + 1, 0).getDate();
  const daysLeft = Math.max(1, daysInMonth - today.getDate() + 1);
  const note = remaining < 0
    ? "超出 " + formatMoney(Math.abs(remaining))
    : remaining === 0
      ? "本月預算已用完"
      : "剩餘 " + formatMoney(remaining) + " · 約 " + formatMoney(Math.floor(remaining / daysLeft)) + "/日";
  const tone = percentRemaining === 0 ? "is-over" : percentRemaining <= 10 ? "is-alert" : percentRemaining <= 25 ? "is-near" : "";
  const ariaText = percentRemaining + "% 預算剩餘，" + percentUsed + "% 已使用，" + note;
  summary.innerHTML = '<div class="budget-meter ' + tone + '">' +
    '<div class="budget-meter-track" role="progressbar" aria-label="本月支出預算剩餘比例" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + fillPercent + '" aria-valuetext="' + safe(ariaText) + '"><span style="width:' + fillPercent + '%"></span></div>' +
    '<div class="budget-meta"><small>' + safe(note) + '</small><small>' + percentRemaining + '% 剩餘 · 預算 ' + formatMoney(budget) + '</small></div></div>' +
    '<button class="budget-setup" id="budget-edit" type="button">調整</button>';
}

function renderGarden() {
  const startKey = weekStart(todayISO);
  const datesThisWeek = new Set(ledgerService.getGardenDays(transactions)
    .filter(function(value) { return value >= startKey && value <= todayISO; }));
  const days = Math.min(7, datesThisWeek.size);
  const dayCount = getGardenDayCount(transactions, ledgerService.getGardenDays());
  const stage = dayCount >= 30 ? ["花園盛開中", "bloom"] :
    dayCount >= 14 ? ["枝葉茂盛", "full"] :
    dayCount >= 3 ? ["長出新葉", "leafy"] : ["小芽剛冒出", "sprout"];
  $("#garden-title").textContent = stage[0];
  $("#garden-hero").dataset.growth = stage[1];
  $("#garden-days").textContent = String(days);
  $("#garden-progress").setAttribute("aria-valuenow", String(days));
  $("#garden-progress").setAttribute("aria-valuetext", days + " / 7 天");
  $("#garden-progress span").style.width = (days / 7 * 100) + "%";
}

function renderGardenLevel(plot) {
  const plantedCount = new Set((plot || ledgerService.getGardenPlot())
    .filter(Boolean)
    .map(function(cell) { return cell.flowerIndex; })
    .concat(ledgerService.getGardenHarvests().map(function(harvest) { return harvest.flowerIndex; }))).size;
  const status = getGardenLevel(plantedCount);
  const levelLabel = "農場 Lv." + status.current.level + " · " + status.current.title;
  $("#farm-level-number").textContent = String(status.current.level);
  $("#farm-level-title").textContent = status.current.title;
  $("#farm-level-count").textContent = plantedCount + " / 20 種已栽培或收成";
  $("#farm-level-next").textContent = status.next
    ? "再種 " + status.flowersToNext + " 種花，就能取得「" + status.next.reward + "」"
    : "最高等級，已取得「" + status.current.reward + "」";
  const progress = $("#farm-level-progress");
  progress.setAttribute("aria-valuenow", String(status.progress));
  progress.setAttribute("aria-valuetext", status.next
    ? levelLabel + "，已種 " + plantedCount + " 種，再種 " + status.flowersToNext + " 種就能取得「" + status.next.reward + "」"
    : levelLabel + "，已種滿 20 種花");
  $("#farm-level-progress span").style.width = status.progress + "%";
  $("#farm-level-card").dataset.level = String(status.current.level);
  return status;
}

function renderGardenJourney(progress) {
  const journey = $("#garden-journey");
  const journeyStyle = window.getComputedStyle(journey);
  const rowHeight = parseFloat(journeyStyle.gridTemplateRows) || 96;
  const padding = parseFloat(journeyStyle.paddingTop) || 26;
  const paddingBottom = parseFloat(journeyStyle.paddingBottom) || 26;
  const mapHeight = rowHeight * GARDEN_DESTINATIONS.length + padding + paddingBottom;
  const sceneryScale = rowHeight / 96;
  $("#journey-art").setAttribute("viewBox", "0 0 1000 " + mapHeight);
  const points = GARDEN_DESTINATIONS.map(function(destination, index) {
    return { x: index % 2 === 0 ? 216 : 784, y: padding + rowHeight / 2 + index * rowHeight };
  });
  // The first twenty trail sections keep their original hand-shaped motifs.
  // Continuation patterns carry the same winding route through three new regions.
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
  const continuationPatterns = [
    { firstX: 105, secondX: 915, firstY: -25, secondY: -38 },
    { firstX: 965, secondX: 860, firstY: 18, secondY: 54 },
    { firstX: 58, secondX: 128, firstY: -48, secondY: 30 },
    { firstX: 850, secondX: 430, firstY: 15, secondY: 58 },
    { type: "ridge", firstX: 180, secondX: 820, firstY: -20, secondY: 26 },
    { firstX: 930, secondX: 98, firstY: -5, secondY: 28 },
    { firstX: 150, secondX: 945, firstY: -52, secondY: -32 },
    { firstX: 420, secondX: 965, firstY: 26, secondY: 58 },
    { type: "ridge", firstX: 860, secondX: 140, firstY: 18, secondY: -24 },
    { firstX: 930, secondX: 125, firstY: 44, secondY: -38 }
  ];
  while (routeCurves.length < GARDEN_DESTINATIONS.length - 1) {
    const continuationIndex = routeCurves.length - 19;
    const pattern = continuationPatterns[continuationIndex % continuationPatterns.length];
    const cycle = Math.floor(continuationIndex / continuationPatterns.length);
    const bend = cycle % 2 === 0 ? 1 : -1;
    routeCurves.push({
      type: pattern.type,
      firstX: Math.max(35, Math.min(965, pattern.firstX + bend * cycle * 9)),
      secondX: Math.max(35, Math.min(965, pattern.secondX - bend * cycle * 7)),
      firstY: pattern.firstY + bend * cycle * 4,
      secondY: pattern.secondY - bend * cycle * 4
    });
  }
  const path = points.reduce(function(result, point, index) {
    if (index === 0) return "M " + point.x + " " + point.y;
    const previous = points[index - 1];
    const middle = (previous.y + point.y) / 2;
    const curve = routeCurves[index - 1];
    if (curve.type === "ridge") return result + " L " + point.x + " " + point.y;
    return result + " C " + curve.firstX + " " + (middle + curve.firstY) + ", " + curve.secondX + " " + (middle + curve.secondY) + ", " + point.x + " " + point.y;
  }, "");

  const scenery =
    '<g transform="scale(1 ' + sceneryScale + ')">' +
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
    '<g class="journey-region-label"><text x="70" y="382">花瓣迷宮</text><text x="790" y="782">溪谷吊橋</text><text x="70" y="1168">松林稜線</text><text x="800" y="1548">月湖星環</text><text x="70" y="1900">雲端花鐘</text></g></g>';
  const extensionScenery = [
    { title: "琉璃溪谷・螢火森林", back: "#deeadc", hill: "#b5d0aa", water: "#83b8c3", flower: "#d99eaf" },
    { title: "雪絨山谷・雲頂花原", back: "#e9e6ef", hill: "#c3bfd8", water: "#a6cbd7", flower: "#f1d693" },
    { title: "銀河花橋・萬花之境", back: "#dedff0", hill: "#b5a9d1", water: "#9db9d3", flower: "#e9a5c0" }
  ].map(function(region, regionIndex) {
    const top = padding + rowHeight * 20 + regionIndex * rowHeight * 10;
    const regionScale = rowHeight / 96;
    return '<g transform="translate(0 ' + top + ') scale(1 ' + regionScale + ')">' +
      '<path d="M0 0H1000V960H0Z" fill="' + region.back + '" opacity=".48"/>' +
      '<path d="M0 84C145 14 243 182 375 108S615 4 747 113 900 178 1000 78V478H0Z" fill="' + region.hill + '" opacity=".48"/>' +
      '<path d="M0 706C175 628 297 788 455 711s315-116 545-12v261H0Z" fill="' + region.hill + '" opacity=".34"/>' +
      '<path d="M-40 348C130 277 211 407 354 361s222-86 354-13 195 62 344-8" fill="none" stroke="' + region.water + '" stroke-width="76" opacity=".4"/>' +
      '<path d="M-40 348C130 277 211 407 354 361s222-86 354-13 195 62 344-8" fill="none" stroke="#eff8f4" stroke-width="34" opacity=".63"/>' +
      '<path d="M0 520C145 461 230 565 351 515s228-78 350-14 211 70 299 19" fill="none" stroke="#b99b77" stroke-width="13" stroke-dasharray="2 21" stroke-linecap="round" opacity=".58"/>' +
      '<g fill="#647e57" opacity=".55"><circle cx="86" cy="172" r="42"/><circle cx="132" cy="164" r="31"/><circle cx="885" cy="155" r="48"/><circle cx="938" cy="178" r="32"/><circle cx="80" cy="761" r="36"/><circle cx="922" cy="744" r="43"/></g>' +
      '<g fill="' + region.flower + '" opacity=".76"><circle cx="185" cy="262" r="9"/><circle cx="220" cy="278" r="7"/><circle cx="802" cy="244" r="10"/><circle cx="842" cy="271" r="7"/><circle cx="169" cy="644" r="8"/><circle cx="782" cy="682" r="9"/><circle cx="854" cy="655" r="7"/></g>' +
      '<g fill="none" stroke="#8a6b94" stroke-width="5" stroke-dasharray="3 13" opacity=".48"><path d="M55 891c196-92 246 40 431-24s291-73 474 4"/></g>' +
      '<text x="500" y="88" text-anchor="middle" fill="#786c87" font-size="25" font-weight="700" letter-spacing="5" opacity=".58">' + region.title + '</text>' +
      '</g>';
  }).join("");
  $("#journey-art").innerHTML = scenery + extensionScenery + '<path class="journey-trail-base" d="' + path + '"/><path class="journey-trail-progress" pathLength="100" stroke-dasharray="' + progress.routeProgress + ' 100" d="' + path + '"/><path class="journey-trail-stitches" d="' + path + '"/>';
  $("#garden-journey").innerHTML = GARDEN_DESTINATIONS.map(function(destination, index) {
    const isCurrent = index === progress.currentIndex;
    const isUnlocked = index < progress.unlockedCount;
    const isNext = index === progress.unlockedCount;
    const state = isCurrent ? "is-current" : isUnlocked ? "is-reached" : isNext ? "is-next" : "is-locked";
    const isPending = isNext && progress.waitingForConfirmation;
    const hasSeed = index === 0 || gardenAdventure.explored.includes(index);
    const isHidden = !isUnlocked && !isPending;
    const canExplore = isUnlocked || isPending;
    const status = isHidden ? (isNext ? "還差 " + progress.remaining + " 個記帳日" : "尚未探索") : isPending ? "點選領取花種" : hasSeed ? "已找到花種" : "找找新花種";
    const spokenStatus = isHidden ? (isNext ? "再累積 " + progress.remaining + " 個不同記帳日，就能探索這個區域" : "尚未探索的區域") : hasSeed ? "已找到「" + destination.flowerName + "」花種，點選查看" : "區域已開放，點選探索並尋找「" + destination.flowerName + "」";
    const name = isHidden ? "未知花園" : destination.name;
    const caption = isHidden ? "繼續記帳，地圖會一站一站開放" : destination.flowerName + " · " + destination.caption;
    const icon = isHidden ? "🔒" : destination.icon;
    return '<li class="journey-stop ' + state + (isPending ? " is-pending" : "") + (hasSeed ? " is-explored" : "") + (isHidden ? " is-hidden" : "") + (index % 2 === 0 ? " side-left" : " side-right") + '" style="--row:' + (index + 1) + '"' + (canExplore ? ' role="button" tabindex="0" data-map-destination="' + index + '"' : ' aria-disabled="true"') + ' aria-label="第 ' + (index + 1) + ' 區，' + safe(name + "，" + spokenStatus) + '">' +
      '<span class="journey-index">' + String(index + 1).padStart(2, "0") + '</span>' +
      '<span class="journey-icon" aria-hidden="true">' + icon + '</span>' +
      '<span class="journey-copy"><b>' + safe(name) + '</b><small>' + safe(caption) + '</small></span>' +
      '<span class="journey-status">' + safe(status) + '</span></li>';
  }).join("");
}

function renderGardenMap() {
  const month = $("#garden-month").value || monthKey(today);
  const monthItems = transactionsForMonth(month);
  const monthTotals = getTotals(monthItems);
  const dayCount = getGardenDayCount(transactions, ledgerService.getGardenDays());
  const expansion = getGardenProgress(dayCount, gardenAdventure.unlockedCount);
  const zoneCounts = {};
  GARDEN_ZONES.forEach(function(zone) {
    zoneCounts[zone.category] = monthItems.filter(function(item) {
      return zone.category === "收入" ? item.type === "income" : item.type === "expense" && item.category === zone.category;
    }).length;
  });
  const monthName = monthLabel(month);

  $("#map-record-days").textContent = dayCount + " 天";
  $("#map-active-zones").textContent = expansion.unlockedCount + " / " + expansion.total + " 區";
  $("#map-month-label").textContent = monthName + "支出";
  $("#map-month-expense").textContent = formatMoney(monthTotals.expense);
  $("#map-expansion-copy").textContent = "繼續記帳，探索新的花園區域。";
  const nextMessage = expansion.waitingForConfirmation
    ? "下一站已開放：點選「" + expansion.next.name + "」，找找「" + expansion.next.flowerName + "」。"
    : expansion.next
      ? "再累積 " + expansion.remaining + " 個不同記帳日，下一區就會亮起。"
      : "地圖已全部探索完成，50 種花都能種進你的花園。";
  $("#map-stage-title").textContent = "第 " + (expansion.currentIndex + 1) + " 區 · " + expansion.current.name;
  $("#map-stage-next").textContent = nextMessage;
  $("#map-stage-progress").setAttribute("aria-valuenow", String(expansion.progress));
  $("#map-stage-progress").setAttribute("aria-valuetext", expansion.progress + "%，" + nextMessage);
  $("#map-stage-progress span").style.width = expansion.progress + "%";
  $("#map-stage-progress").setAttribute("aria-label", expansion.waitingForConfirmation ? "已達探索條件，點選地圖上的下一區尋找新花種" : "下一站的記帳進度");
  $("#garden-world").dataset.stage = String(expansion.currentIndex);
  renderGardenJourney(expansion);

  $("#garden-zone-list").innerHTML = GARDEN_ZONES.map(function(zone) {
    const count = zoneCounts[zone.category];
    const selected = gardenSelectedCategory === zone.category;
    const accessibilityStatus = count ? count + " 筆紀錄" : "尚無紀錄";
    return '<button class="garden-zone ' + zone.className + (count ? " has-growth" : " awaiting-growth") + (selected ? " selected" : "") + '" type="button" data-garden-category="' + safe(zone.category) + '" aria-pressed="' + selected + '" aria-label="' + safe(zone.name + "，" + zone.category + "，" + accessibilityStatus) + '">' +
      '<span class="zone-icon" aria-hidden="true">' + zone.icon + '</span><span class="zone-copy"><b>' + safe(zone.name) + '</b><small>' + safe(zone.category) + '</small></span><span class="zone-count">' + (count ? count + " 筆" : "尚無紀錄") + '</span></button>';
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
  $("#map-detail-eyebrow").textContent = selectedZone.category === "收入" ? "花園分類 · 收入" : "花園分類 · 本月支出";
  $("#map-detail-title").textContent = selectedZone.name;
  $("#map-detail-subtitle").textContent = selectedZone.category + "收支 · " + selectedZone.caption;
  $("#map-detail-total-label").textContent = categoryLabel;
  $("#map-detail-total").textContent = formatMoney(selectedTotal);
  $("#map-detail-meta").textContent = selectedItems.length + " 筆紀錄 · 占" + (selectedZone.category === "收入" ? "收入 " : "支出 ") + share + "%";
  $("#map-detail-record-caption").textContent = monthName + " · 最近 " + Math.min(3, selectedItems.length) + " 筆";
  $("#map-detail-record-list").innerHTML = latest.length
    ? latest.map(function(item) { return recordMarkup(item, true); }).join("")
    : '<div class="map-empty"><span aria-hidden="true">🌱</span><b>目前還沒有這類收支</b><small>新增相關紀錄後，金額會顯示在這裡。</small></div>';
  renderPersonalGarden();
  if (!$("#flower-collection-view").hidden) renderFlowerCollection();
}

function availableFlowerIndices() {
  return Array.from(new Set([0].concat(gardenAdventure.explored)))
    .filter(function(index) { return Number.isInteger(index) && index >= 0 && index < gardenAdventure.unlockedCount; })
    .sort(function(a, b) { return a - b; });
}

function renderPersonalGarden() {
  gardenPlot = ledgerService.getGardenPlot();
  gardenHarvests = ledgerService.getGardenHarvests();
  const flowerIndices = availableFlowerIndices();
  let plantedCount = 0;
  let bloomCount = 0;
  const dayCount = getGardenDayCount(transactions, ledgerService.getGardenDays());
  gardenPlot.forEach(function(cell) {
    if (!cell) return;
    const growth = Math.min(3, Math.max(0, dayCount - cell.plantedAtDayCount));
    plantedCount += 1;
    if (growth === 3) bloomCount += 1;
  });
  const farmLevel = renderGardenLevel(gardenPlot);
  if (!gardenField3D) gardenField3D = createGardenField3D($("#flower-bed"));
  gardenField3D.update(gardenPlot, GARDEN_DESTINATIONS, dayCount, farmLevel.current.level);

  const expansion = getGardenProgress(dayCount, gardenAdventure.unlockedCount);
  const nextHint = expansion.waitingForConfirmation
    ? "「" + expansion.next.name + "」已開放，點選探索，找找「" + expansion.next.flowerName + "」。"
    : expansion.next
      ? "再累積 " + expansion.remaining + " 個不同記帳日，地圖下一區就會帶來新花種。"
    : "50 種花都找到了，挑喜歡的花種進你的花園。";
  $("#flower-variety-count").textContent = flowerIndices.length + " / " + GARDEN_DESTINATIONS.length;
  $("#flower-planted-count").textContent = plantedCount + " 格";
  $("#flower-bloom-count").textContent = bloomCount + " 朵";
  $("#garden-bloom-tab-count").textContent = plantedCount + " / " + gardenPlot.length;
  $("#garden-collection-tab-count").textContent = gardenHarvests.length + " / " + GARDEN_DESTINATIONS.length;
  $("#flower-next-seed-hint").textContent = nextHint;
  $("#flower-bed").setAttribute("aria-label", "我的花園，共 " + gardenPlot.length + " 個種植位置");
  $("#personal-garden-guide").textContent = "花園裡有 " + gardenPlot.length + " 個種植位置。每新增一個不同記帳日，花朵就會再長大一些；累積 3 個不同記帳日後即可收成。";
  const readyFlowers = gardenPlot.map(function(cell, cellIndex) {
    return cell && dayCount - cell.plantedAtDayCount >= 3 ? { flowerIndex: cell.flowerIndex, cellIndex: cellIndex } : null;
  }).filter(Boolean);
  $("#garden-harvest-notice").hidden = readyFlowers.length === 0;
  $("#garden-harvest-notice-title").textContent = readyFlowers.length + " 朵花已盛開，可以收成！";
  $("#garden-harvest-notice-copy").textContent = readyFlowers.length === 1
    ? "「" + GARDEN_DESTINATIONS[readyFlowers[0].flowerIndex].flowerName + "」已成熟，收成後會記錄到花朵圖鑑。"
    : "點選花朵旁的土壤收成，或到花朵圖鑑一次查看成熟花朵。";
  $("#flower-seed-grid").innerHTML = flowerIndices.map(function(index) {
    const flower = GARDEN_DESTINATIONS[index];
    const plantedAt = gardenPlot.findIndex(function(cell) { return cell && cell.flowerIndex === index; });
    const plantedCell = plantedAt >= 0 ? gardenPlot[plantedAt] : null;
    const isReady = plantedCell && dayCount - plantedCell.plantedAtDayCount >= 3;
    const harvested = gardenHarvests.find(function(item) { return item.flowerIndex === index; });
    const plantedLabel = plantedCell
      ? "已種在第 " + (plantedAt + 1) + " 格" + (isReady ? " · 可收成" : "")
      : harvested ? "已收成 " + safe(harvested.harvestedAt) : "種子 · 尚未種植";
    return '<article class="flower-seed-card' + (isReady ? " is-ready-harvest" : "") + '" style="--flower-color:' + flower.flowerColor + '"><span class="seed-flower-icon" aria-hidden="true">' + flower.flowerIcon + '</span><div><b>' + safe(flower.flowerName) + '</b><small>' + safe(flower.name) + ' · ' + plantedLabel + '</small></div>' + (isReady ? '<button class="seed-harvest-button" type="button" data-harvest-flower="' + index + '" aria-label="收成「' + safe(flower.flowerName) + '」">收成</button>' : "") + '</article>';
  }).join("");
}

function renderFlowerCollection() {
  gardenPlot = ledgerService.getGardenPlot();
  gardenHarvests = ledgerService.getGardenHarvests();
  const unlocked = new Set(availableFlowerIndices());
  const plantedByFlower = new Map();
  gardenPlot.forEach(function(cell, cellIndex) {
    if (cell) plantedByFlower.set(cell.flowerIndex, { cell: cell, cellIndex: cellIndex });
  });
  const harvestedByFlower = new Map(gardenHarvests.map(function(item) { return [item.flowerIndex, item]; }));
  const dayCount = getGardenDayCount(transactions, ledgerService.getGardenDays());
  $("#flower-collection-progress").textContent = gardenHarvests.length + " / " + GARDEN_DESTINATIONS.length;
  $("#garden-collection-tab-count").textContent = gardenHarvests.length + " / " + GARDEN_DESTINATIONS.length;
  $("#flower-collection-grid").innerHTML = GARDEN_DESTINATIONS.map(function(flower, index) {
    const found = unlocked.has(index);
    const harvested = harvestedByFlower.get(index);
    const planted = plantedByFlower.get(index);
    const ready = planted && dayCount - planted.cell.plantedAtDayCount >= 3;
    const state = ready
      ? harvested ? "再次盛開 · 可以再收成" : "已成熟 · 可以收成"
      : harvested ? "已收成 · " + safe(harvested.harvestedAt) + (harvested.harvestCount > 1 ? " · 第 " + harvested.harvestCount + " 次" : "")
      : planted ? "種植中 · 第 " + (planted.cellIndex + 1) + " 格" : found ? "已解鎖 · 尚未收成" : "尚未解鎖";
    return '<article class="flower-collection-card' + (found ? " is-unlocked" : " is-locked") + (harvested ? " is-harvested" : "") + (ready ? " is-ready-harvest" : "") + '" style="--flower-color:' + flower.flowerColor + '">' +
      '<span class="collection-flower-art" aria-hidden="true">' + (found ? flower.flowerIcon : "✧") + '</span><div class="collection-flower-copy"><small>第 ' + String(index + 1).padStart(2, "0") + " · " + (found ? safe(flower.name) : "未探索區域") + '</small><b>' + (found ? safe(flower.flowerName) : "???") + '</b><span>' + state + '</span></div>' +
      (ready ? '<button class="seed-harvest-button" type="button" data-harvest-flower="' + index + '" aria-label="收成「' + safe(flower.flowerName) + '」">收成</button>' : harvested ? '<span class="collection-check" aria-label="已收成">✓</span>' : !found ? '<span class="collection-lock" aria-hidden="true">🔒</span>' : "") +
      '</article>';
  }).join("");
}

function renderGardenDiscovery(index, newlyFound) {
  const destination = GARDEN_DESTINATIONS[index];
  if (!destination) return;
  $("#discovery-flower-art").textContent = destination.flowerIcon;
  $("#discovery-title").textContent = newlyFound ? "發現新花種！" : "重訪「" + destination.name + "」";
  $("#discovery-intro").textContent = newlyFound
    ? destination.caption + "。這片新區域長著一種從未見過的花。"
    : index === 0
      ? "這裡是你的旅程起點，第一包花種已經準備好了。"
      : "你已經找過這個地方，這種花已經在種子收藏裡了。";
  $("#discovery-seed-name").textContent = destination.flowerName;
  $("#discovery-seed-caption").textContent = newlyFound ? "已加入種子收藏" : "已找到，可種進我的花園";
  $("#discovery-result").textContent = newlyFound
    ? "到我的花園挑一塊土，把它種下去。每多一個不同記帳日，花就會長大一些。"
    : "可以先到我的花園種下這種花，也可以繼續探索下一站。";
  $("#discovery-to-garden").textContent = "到我的花園種下";
}

function setGardenMode(mode, shouldScroll) {
  const isPersonalGarden = mode === "personal";
  const isCollection = mode === "collection";
  const isExploration = !isPersonalGarden && !isCollection;
  $("#exploration-view").hidden = !isExploration;
  $("#personal-garden-view").hidden = !isPersonalGarden;
  $("#flower-collection-view").hidden = !isCollection;
  [["#exploration-tab", isExploration], ["#personal-garden-tab", isPersonalGarden], ["#flower-collection-tab", isCollection]].forEach(function(entry) {
    $(entry[0]).classList.toggle("is-active", entry[1]);
    $(entry[0]).setAttribute("aria-pressed", String(entry[1]));
  });
  if (isPersonalGarden) renderPersonalGarden();
  if (isCollection) renderFlowerCollection();
  if (shouldScroll) $("#garden-mode-tabs").scrollIntoView({ behavior: "smooth", block: "start" });
}

function openGardenDiscovery(index, newlyFound) {
  if (!Number.isInteger(index) || index < 0 || index >= gardenAdventure.unlockedCount) return;
  activeAdventureIndex = index;
  renderGardenDiscovery(index, newlyFound);
  $("#garden-discovery-layer").hidden = false;
  document.body.classList.add("has-adventure");
  $("#garden-discovery-dialog").focus();
}

function closeGardenDiscovery() {
  $("#garden-discovery-layer").hidden = true;
  document.body.classList.remove("has-adventure");
  const mapStop = $("[data-map-destination=\"" + activeAdventureIndex + "\"]");
  if (mapStop) mapStop.focus();
}

function renderFlowerPlanter(index) {
  const cell = gardenPlot[index];
  const currentFlower = cell ? GARDEN_DESTINATIONS[cell.flowerIndex] : null;
  const flowers = availableFlowerIndices();
  $("#planter-title").textContent = "第 " + (index + 1) + " 塊土壤 · 挑選花種";
  const dayCount = getGardenDayCount(transactions, ledgerService.getGardenDays());
  const readyToHarvest = Boolean(cell && dayCount - cell.plantedAtDayCount >= 3);
  $("#planter-intro").textContent = currentFlower
    ? readyToHarvest
      ? "「" + currentFlower.flowerName + "」已盛開，可以收成並收進花朵圖鑑。"
      : "目前種著「" + currentFlower.flowerName + "」。每新增一個不同記帳日就會成長；累積 3 個不同記帳日後即可收成。"
    : "每種花只能種一株。選擇尚未種下的花種，就會立刻長在這塊土壤上。";
  $("#harvest-selected-flower").hidden = !readyToHarvest;
  $("#planter-seed-grid").innerHTML = flowers.map(function(flowerIndex) {
    const flower = GARDEN_DESTINATIONS[flowerIndex];
    const selected = cell && cell.flowerIndex === flowerIndex;
    const plantedElsewhere = gardenPlot.findIndex(function(plot, plotIndex) { return plotIndex !== index && plot && plot.flowerIndex === flowerIndex; });
    const unavailable = plantedElsewhere !== -1;
    const mustHarvestFirst = readyToHarvest && !selected;
    const disabled = selected || unavailable || mustHarvestFirst;
    const choiceMark = selected ? "已種下" : mustHarvestFirst ? "先收成" : unavailable ? "已種在第 " + (plantedElsewhere + 1) + " 格" : currentFlower ? "換種" : "種下";
    return '<button class="planter-seed-option' + (selected ? " is-selected" : unavailable ? " is-unavailable" : "") + '" type="button" data-plant-flower="' + flowerIndex + '" style="--flower-color:' + flower.flowerColor + '"' + (disabled ? " disabled" : "") + '>' +
      '<span class="planter-flower-icon" aria-hidden="true">' + flower.flowerIcon + '</span><span><b>' + safe(flower.flowerName) + '</b><small>' + safe(flower.name) + '</small></span><span class="planter-choice-mark">' + choiceMark + '</span></button>';
  }).join("");
}

function openFlowerPlanter(index) {
  if (!Number.isInteger(index) || index < 0 || index >= gardenPlot.length) return;
  activePlotCell = index;
  renderFlowerPlanter(index);
  $("#flower-planter-layer").hidden = false;
  document.body.classList.add("has-adventure");
  $("#flower-planter-dialog").focus();
}

function closeFlowerPlanter() {
  $("#flower-planter-layer").hidden = true;
  document.body.classList.remove("has-adventure");
  const cell = $("[data-plot-cell=\"" + activePlotCell + "\"]");
  if (cell) cell.focus();
}

function completeFlowerHarvest(flowerIndex) {
  const harvested = ledgerService.harvestGardenFlower(flowerIndex, todayISO);
  if (!harvested) {
    toast("這朵花尚未成熟，累積 3 個不同記帳日後就能收成。");
    return;
  }
  gardenPlot = ledgerService.getGardenPlot();
  gardenHarvests = ledgerService.getGardenHarvests();
  const flower = GARDEN_DESTINATIONS[flowerIndex];
  const harvestedFromPlanter = !$("#flower-planter-layer").hidden;
  const harvestedCellIndex = activePlotCell;
  if (harvestedFromPlanter) {
    $("#flower-planter-layer").hidden = true;
    document.body.classList.remove("has-adventure");
  }
  updateStorageStatus();
  renderPersonalGarden();
  renderFlowerCollection();
  if (harvestedFromPlanter) {
    const cell = $("[data-plot-cell=\"" + harvestedCellIndex + "\"]");
    if (cell) cell.focus();
  }
  toast("「" + flower.flowerName + "」已收成，收進花朵圖鑑！");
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
  $("#insight-period").textContent = monthLabel(monthValue) + " 花費摘要";
  const focus = reportFilter || watchedCategory || (topCategory && topCategory.name) || "";
  const currentAmount = currentCategories.find(function(item) { return item.name === focus; });
  const previousAmount = previousCategories.find(function(item) { return item.name === focus; });

  if (!topCategory) {
    $("#insight-title").textContent = "先記下一筆消費";
    $("#insight-text").textContent = "有幾筆支出後，這裡會顯示花最多的類別和每月變化。";
    $("#watch-category").hidden = true;
    return;
  }

  $("#watch-category").hidden = false;
  const amount = currentAmount ? currentAmount.amount : 0;
  const label = watchedCategory === focus ? "目前查看「" + focus + "」" :
    focus === topCategory.name ? monthLabel(monthValue) + "花最多的是「" + focus + "」" : "目前查看「" + focus + "」";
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
    $("#insight-text").textContent = "這個類別占 " + monthLabel(monthValue) + " 支出的 " + share + "%。記下其他月份的支出後，就能比較變化。";
  }
  const watchButton = $("#watch-category");
  watchButton.dataset.category = focus;
  watchButton.setAttribute("aria-pressed", String(watchedCategory === focus));
  watchButton.textContent = watchedCategory === focus ? "取消關注" : "關注這類花費";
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
    : "選一天查看當日紀錄";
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
    : "每週從星期一開始，依收支日期整理紀錄。";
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
  $("#detail-title").textContent = (reportFilter || "收支") + (dayText ? " · " + dayText : "") + (reportFilter ? "明細" : "紀錄");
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
    $("#time").value = currentLocalTime();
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
  const status = ledgerService.getStatus();
  if (note) {
    note.textContent = status.label;
    note.title = status.warning || "收支與花園資料會同步至這個帳號專屬的 Firestore。";
  }
  const accountStatus = $("#settings-auth-state");
  if (accountStatus && currentUser) accountStatus.textContent = "已連接 " + currentUser.providerNames + " · " + status.label;
}

function renderSession() {
  const sessionReady = Boolean(currentUser && ledgerReady);
  $("#auth-view").hidden = sessionReady;
  $(".app").hidden = !sessionReady;
  $("#google-sign-in").disabled = !authReady || Boolean(signInPending) || Boolean(currentUser) || !firebaseAuth;
  const lineLoginEnabled = Boolean(authReady && firebaseAuth && firebaseAuth.lineEnabled);
  $("#line-sign-in").disabled = !lineLoginEnabled || Boolean(signInPending) || Boolean(currentUser) || !firebaseAuth;
  $("#google-sign-in-label").textContent = signInPending === "Google" ? "正在開啟 Google 登入…" : "以 Google 帳號繼續";
  $("#line-sign-in-label").textContent = signInPending === "LINE"
    ? "正在開啟 LINE 登入…"
    : lineLoginEnabled ? "以 LINE 帳號繼續" : "LINE 登入尚未開放";
  $("#auth-provider-note").textContent = lineLoginEnabled
    ? "選擇 Google 或 LINE 帳號登入，繼續管理自己的記帳花園。"
    : authReady && firebaseAuth
      ? "目前可使用 Google 登入；LINE 登入尚未完成設定。"
      : "正在確認登入服務狀態…";
  $("#auth-loading").hidden = authReady && (!currentUser || ledgerReady);
  $("#auth-loading").textContent = currentUser && !ledgerReady ? "正在載入你的雲端帳本…" : "正在確認登入狀態…";
  if (!currentUser) return;
  const name = currentUser.displayName || "記帳使用者";
  $("#profile-name").textContent = name;
  $("#profile-email").textContent = currentUser.email || currentUser.providerNames + " 帳號已連線";
  $("#settings-name").textContent = name;
  $("#settings-email").textContent = currentUser.email || "未提供電子郵件";
  $("#settings-auth-state").textContent = "已連接 " + currentUser.providerNames + " · " + ledgerService.getStatus().label;
  updateStorageStatus();
}

function showAuthError(error) {
  const box = $("#auth-error");
  box.textContent = typeof error === "string" ? error : getFirebaseAuthErrorMessage(error);
  box.hidden = !box.textContent;
}

async function setCurrentUser(user) {
  const epoch = ++ledgerSyncEpoch;
  pushReminderService = null;
  if (ledgerService && typeof ledgerService.dispose === "function") ledgerService.dispose();
  sessionAuthorized = Boolean(user);
  restoredFirebaseSession = false;
  currentUser = user ? {
    uid: user.uid,
    displayName: user.displayName || "",
    email: user.email || "",
    photoURL: user.photoURL || "",
    providerNames: Array.from(new Set((user.providerData || []).map(function(item) {
      if (item.providerId === "oidc.line") return "LINE";
      if (item.providerId === "google.com") return "Google";
      return item.providerId;
    }))).join("、") || "Google"
  } : null;
  ledgerService = createMockLedgerService({ userId: currentUser ? currentUser.uid : "signed-out" });
  ledgerReady = false;
  transactions = ledgerService.getTransactions();
  watchedCategory = ledgerService.getWatchedCategory();
  gardenAdventure = ledgerService.getGardenAdventure();
  gardenPlot = ledgerService.getGardenPlot();
  gardenHarvests = ledgerService.getGardenHarvests();
  reportFilter = "";
  calendarDateFilter = "";
  let migrationNotice = "";
  if (!currentUser) {
    renderSession();
    return;
  }

  renderSession();
  try {
    const localService = ledgerService;
    const cloudService = await createFirebaseLedgerService({
      userId: currentUser.uid,
      localService,
      onStatusChange: function() {
        if (epoch !== ledgerSyncEpoch) return;
        updateStorageStatus();
      },
      onDataChange: function() {
        if (epoch !== ledgerSyncEpoch) return;
        transactions = ledgerService.getTransactions();
        watchedCategory = ledgerService.getWatchedCategory();
        gardenAdventure = ledgerService.getGardenAdventure();
        gardenPlot = ledgerService.getGardenPlot();
        gardenHarvests = ledgerService.getGardenHarvests();
        renderOverview();
        renderReport();
        if (document.querySelector("#garden.active")) {
          renderGardenMap();
          if (!$("#flower-collection-view").hidden) renderFlowerCollection();
        }
      },
      onFirstCloudSync: function() {
        const candidates = listOtherLocalLedgers(currentUser.uid);
        if (candidates.length === 1) {
          const candidate = candidates[0];
          const count = candidate.data.transactions.length;
          const details = count ? "包含 " + count + " 筆記帳" : "包含分類、預算或花園進度";
          if (window.confirm("這個瀏覽器找到一份舊本機帳本（" + details + "）。要將它匯入目前登入的帳號並同步至新 Firebase 專案嗎？原本的本機資料會保留。")) {
            localService.importData(candidate.data);
          }
        } else if (candidates.length > 1) {
          migrationNotice = "這個瀏覽器找到多份不同帳號的舊本機帳本；為避免混入其他帳號資料，本次沒有自動匯入，原始資料仍保留。";
        }
      }
    });
    if (epoch !== ledgerSyncEpoch) {
      cloudService.dispose();
      return;
    }
    ledgerService = cloudService;
    await cloudService.initialize();
  } catch (error) {
    // Authentication and the local ledger remain usable when Firestore is offline.
    if (epoch !== ledgerSyncEpoch) return;
    ledgerService = createMockLedgerService({ userId: currentUser.uid });
  }
  if (epoch !== ledgerSyncEpoch) return;
  ledgerReady = true;
  transactions = ledgerService.getTransactions();
  watchedCategory = ledgerService.getWatchedCategory();
  gardenAdventure = ledgerService.getGardenAdventure();
  gardenPlot = ledgerService.getGardenPlot();
  gardenHarvests = ledgerService.getGardenHarvests();
  renderSession();
  renderOverview();
  renderReport();
  void initializePushReminderPanel(epoch);
  go("overview");
  if (migrationNotice) toast(migrationNotice);
}

function setPushReminderStatus(message, enabled = false) {
  const status = $("#push-reminder-status");
  if (status) status.textContent = message;
  const enableButton = $("#enable-push-reminder");
  const disableButton = $("#disable-push-reminder");
  if (enableButton) enableButton.textContent = enabled ? "儲存三餐時間" : "開啟三餐推播";
  if (disableButton) disableButton.hidden = !enabled;
}

async function initializePushReminderPanel(epoch) {
  if (!currentUser) {
    setPushReminderStatus("登入後可設定三餐飯後提醒。");
    return;
  }
  setPushReminderStatus("正在載入提醒設定…");
  try {
    const service = await createPushReminderService(currentUser.uid);
    const settings = await service.getSettings();
    if (epoch !== ledgerSyncEpoch) return;
    pushReminderService = service;
    if (settings && settings.enabled) {
      $("#push-breakfast-time").value = settings.breakfastTime || "09:00";
      $("#push-lunch-time").value = settings.lunchTime || "13:30";
      $("#push-dinner-time").value = settings.dinnerTime || "19:30";
      setPushReminderStatus("已開啟早餐 " + $("#push-breakfast-time").value + "、午餐 " + $("#push-lunch-time").value + "、晚餐 " + $("#push-dinner-time").value + " 飯後提醒。", true);
    } else {
      setPushReminderStatus("尚未開啟。設定時間並允許瀏覽器通知，即可在網站關閉時收到提醒。");
    }
  } catch (_) {
    if (epoch === ledgerSyncEpoch) setPushReminderStatus("目前無法讀取提醒設定；請檢查網路或 Firestore Rules 設定。");
  }
}

async function initializeFirebaseAuth() {
  try {
    firebaseAuth = await createFirebaseAuthService();
    let redirectError = null;
    try {
      const redirectResult = await firebaseAuth.completeRedirect();
      if (redirectResult && redirectResult.user) sessionAuthorized = true;
    } catch (error) {
      redirectError = error;
      showAuthError(error);
    }
    firebaseAuth.onAuthStateChanged(function(user) {
      authReady = true;
      signInPending = "";
      if (!redirectError) showAuthError("");
      if (user && !sessionAuthorized) {
        currentUser = null;
        restoredFirebaseSession = true;
        renderSession();
      } else {
        void setCurrentUser(user);
      }
    }, function(error) {
      authReady = true;
      renderSession();
      showAuthError(error);
    });
  } catch (error) {
    authReady = true;
    renderSession();
    showAuthError("無法載入 Firebase 登入服務，請檢查網路後重新整理。");
  }
}

async function handleProviderSignIn(providerName) {
  if (!firebaseAuth || signInPending) return;
  const hadRestoredSession = restoredFirebaseSession;
  signInPending = providerName;
  sessionAuthorized = true;
  restoredFirebaseSession = false;
  showAuthError("");
  renderSession();
  try {
    const result = await firebaseAuth[providerName === "LINE" ? "signInWithLine" : "signInWithGoogle"]();
    if (result && result.user && !currentUser) setCurrentUser(result.user);
  } catch (error) {
    sessionAuthorized = false;
    restoredFirebaseSession = hadRestoredSession;
    showAuthError(getFirebaseAuthErrorMessage(error, providerName));
  } finally {
    signInPending = "";
    renderSession();
  }
}

function resetEntryForm() {
  editingId = "";
  editingReturnView = "report";
  $("#entry-form").reset();
  $("#entry-heading").textContent = "記下一筆";
  $("#save-entry").textContent = "儲存記帳";
  $("#entry-options").open = false;
  $("#suggestion").textContent = "輸入消費內容和金額後查看分類建議";
  $("#suggestion-label").textContent = "尚未輸入";
  $("#error").textContent = "";
  $("#time").value = currentLocalTime();
  setEntryType("expense");
  $("#date").value = todayISO;
  $("#entry-day").textContent = todayISO.replaceAll("-", "/");
}

function editTransaction(id, returnView = "report") {
  const item = transactions.find(function(tx) { return String(tx.id) === String(id); });
  if (!item) return;
  editingId = String(item.id);
  editingReturnView = returnView;
  go("entry");
  setEntryType(item.type);
  $("#amount").value = item.amount;
  $("#description").value = item.description;
  $("#entry-text").value = item.description + " " + item.amount;
  $("#date").value = item.date;
  $("#time").value = item.time || currentLocalTime();
  $("#entry-day").textContent = item.date.replaceAll("-", "/");
  selectCategories(item.type, item.category, item.subcategory);
  $("#suggestion").textContent = item.category + (item.subcategory ? " · " + item.subcategory : "");
  $("#suggestion-label").textContent = "目前分類";
  $("#entry-heading").textContent = "編輯記帳";
  $("#save-entry").textContent = "更新記帳";
  $("#entry-options").open = true;
  $("#entry-text").focus();
}

function deleteTransaction(id) {
  const item = transactions.find(function(tx) { return String(tx.id) === String(id); });
  if (!item || !window.confirm("確定刪除「" + item.description + "」這筆記帳嗎？")) return;
  const nextTransactions = transactions.filter(function(tx) { return String(tx.id) !== String(id); });
  if (!ledgerService.saveTransactions(nextTransactions)) {
    updateStorageStatus();
    toast("刪除未能儲存，原紀錄仍保留");
    return;
  }
  transactions = nextTransactions;
  if (editingId === String(id)) resetEntryForm();
  reportFilter = "";
  calendarDateFilter = "";
  renderOverview();
  renderReport();
  if ($("#garden.active")) renderGardenMap();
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

async function clearLocalAccountData() {
  if ($("#confirm-delete-account").disabled) return;
  const cleared = await ledgerService.deleteAllUserData();
  transactions = ledgerService.getTransactions();
  watchedCategory = "";
  gardenAdventure = ledgerService.getGardenAdventure();
  gardenPlot = ledgerService.getGardenPlot();
  gardenHarvests = ledgerService.getGardenHarvests();
  $("#garden-discovery-layer").hidden = true;
  $("#flower-planter-layer").hidden = true;
  document.body.classList.remove("has-adventure");
  $("#delete-account-dialog").close();
  renderSession();
  renderOverview();
  renderReport();
  toast(cleared ? "已清除帳本資料" : (ledgerService.getStatus().warning || "本機資料已清除；雲端清除尚未完成。"));
}

function initialize() {
  renderSession();
  updateStorageStatus();
  updateHeaderClock();
  window.setInterval(updateHeaderClock, 30_000);
  $("#entry-day").textContent = todayISO.replaceAll("-", "/");
  $("#date").value = todayISO;
  $("#time").value = currentLocalTime();
  $("#month").value = monthKey(today);
  $("#week-anchor").value = todayISO;
  $("#garden-month").value = monthKey(today);
  selectCategories("expense");
  initializeFirebaseAuth();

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
    if (!ledgerService.setMonthlyBudget(monthKey(today), amount)) {
      error.textContent = ledgerService.getStatus().warning || "預算未能儲存，請再試一次。";
      error.hidden = false;
      return;
    }
    updateStorageStatus();
    renderOverview();
    toast("已設定本月支出預算");
  });
  $("#budget-cancel").addEventListener("click", function() { $("#budget-form").hidden = true; });
  $("#budget-clear").addEventListener("click", function() {
    if (!ledgerService.setMonthlyBudget(monthKey(today), 0)) {
      $("#budget-error").textContent = ledgerService.getStatus().warning || "預算未能移除，請再試一次。";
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
    $("#entry-text").value = button.dataset.description + " ";
    const rule = ledgerService.getCategoryRule(button.dataset.description, entryType);
    selectCategories(entryType, rule ? rule.category : button.dataset.category, rule ? rule.subcategory : button.dataset.subcategory);
    $("#suggestion").textContent = $("#category").value
      ? $("#category").value + " · " + $("#subcategory").value
      : "請選擇分類";
    $("#suggestion-label").textContent = rule ? "沿用你的選擇" : "常見消費";
    $("#error").textContent = "";
    $("#entry-text").focus();
  });
  $("#edit-entry-options").addEventListener("click", function() {
    $("#entry-options").open = true;
    $("#category").focus();
  });
  $("#entry-text").addEventListener("input", syncEntryText);
  $("#time").addEventListener("change", updateSuggestion);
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
  $("#dismiss-day-prompt").addEventListener("click", function() {
    ledgerService.dismissPrompt(todayISO);
    renderTodayPrompt();
    updateStorageStatus();
  });
  function activateGardenDestination(index) {
    if (!Number.isInteger(index)) return;
    const dayCount = getGardenDayCount(transactions, ledgerService.getGardenDays());
    const expansion = getGardenProgress(dayCount, gardenAdventure.unlockedCount);
    let newlyFound = false;
    if (expansion.waitingForConfirmation && expansion.next && index === expansion.unlockedCount) {
      gardenAdventure.unlockedCount += 1;
      newlyFound = !gardenAdventure.explored.includes(index);
      if (newlyFound) gardenAdventure.explored.push(index);
      ledgerService.setGardenAdventure(gardenAdventure);
      updateStorageStatus();
      renderGardenMap();
      openGardenDiscovery(index, true);
      return;
    }
    if (index < gardenAdventure.unlockedCount) {
      newlyFound = index > 0 && !gardenAdventure.explored.includes(index);
      if (newlyFound) {
        gardenAdventure.explored.push(index);
        ledgerService.setGardenAdventure(gardenAdventure);
        updateStorageStatus();
        renderGardenMap();
      }
      openGardenDiscovery(index, newlyFound);
    }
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
  $("#close-discovery").addEventListener("click", closeGardenDiscovery);
  $("#discovery-backdrop").addEventListener("click", closeGardenDiscovery);
  $("#discovery-to-garden").addEventListener("click", function() {
    closeGardenDiscovery();
    setGardenMode("personal", true);
    const firstPlot = $("#flower-bed [data-plot-cell]");
    if (firstPlot) firstPlot.focus({ preventScroll: true });
  });
  $("#flower-bed").addEventListener("click", function(event) {
    const cell = event.target.closest("[data-plot-cell]");
    if (cell) openFlowerPlanter(Number(cell.dataset.plotCell));
  });
  $("#close-planter").addEventListener("click", closeFlowerPlanter);
  $("#planter-backdrop").addEventListener("click", closeFlowerPlanter);
  $("#planter-seed-grid").addEventListener("click", function(event) {
    const button = event.target.closest("[data-plant-flower]");
    if (!button || activePlotCell < 0) return;
    const flowerIndex = Number(button.dataset.plantFlower);
    if (!availableFlowerIndices().includes(flowerIndex)) return;
    if (gardenPlot.some(function(plot, plotIndex) { return plotIndex !== activePlotCell && plot && plot.flowerIndex === flowerIndex; })) {
      toast("每種花只能種一株，你已經種過這種花了。");
      return;
    }
    const previousFlowerCount = new Set(gardenPlot.filter(Boolean).map(function(plot) { return plot.flowerIndex; })
      .concat(gardenHarvests.map(function(harvest) { return harvest.flowerIndex; }))).size;
    const previousLevel = getGardenLevel(previousFlowerCount).current.level;
    gardenPlot[activePlotCell] = {
      flowerIndex,
      plantedAtDayCount: getGardenDayCount(transactions, ledgerService.getGardenDays())
    };
    if (!ledgerService.setGardenPlot(gardenPlot)) {
      gardenPlot = ledgerService.getGardenPlot();
      updateStorageStatus();
      toast(ledgerService.getStatus().warning || "花園變更未能儲存，請再試一次。");
      return;
    }
    $("#flower-planter-layer").hidden = true;
    document.body.classList.remove("has-adventure");
    updateStorageStatus();
    renderPersonalGarden();
    const plantedCell = $("[data-plot-cell=\"" + activePlotCell + "\"]");
    if (plantedCell) plantedCell.focus();
    gardenHarvests = ledgerService.getGardenHarvests();
    const farmLevel = getGardenLevel(new Set(gardenPlot.filter(Boolean).map(function(plot) { return plot.flowerIndex; })
      .concat(gardenHarvests.map(function(harvest) { return harvest.flowerIndex; }))).size);
    if (farmLevel.current.level > previousLevel) {
      toast("花園升到 Lv." + farmLevel.current.level + "「" + farmLevel.current.title + "」，獲得「" + farmLevel.current.reward + "」。");
    } else if (farmLevel.next) {
      toast("「" + GARDEN_DESTINATIONS[flowerIndex].flowerName + "」種好了。再種 " + farmLevel.flowersToNext + " 種新花，就能取得「" + farmLevel.next.reward + "」。");
    } else {
      toast("「" + GARDEN_DESTINATIONS[flowerIndex].flowerName + "」已種下，百花農場主等級完成！");
    }
  });
  $("#exploration-tab").addEventListener("click", function() { setGardenMode("exploration", true); });
  $("#personal-garden-tab").addEventListener("click", function() { setGardenMode("personal", true); });
  $("#flower-collection-tab").addEventListener("click", function() { setGardenMode("collection", true); });
  $("#garden-harvest-notice-action").addEventListener("click", function() { setGardenMode("collection", true); });
  $("#harvest-selected-flower").addEventListener("click", function() {
    const cell = gardenPlot[activePlotCell];
    if (cell) completeFlowerHarvest(cell.flowerIndex);
  });
  ["#flower-seed-grid", "#flower-collection-grid"].forEach(function(selector) {
    $(selector).addEventListener("click", function(event) {
      const button = event.target.closest("[data-harvest-flower]");
      if (button) completeFlowerHarvest(Number(button.dataset.harvestFlower));
    });
  });
  document.addEventListener("keydown", function(event) {
    if (event.key !== "Escape") return;
    if (!$("#garden-discovery-layer").hidden) closeGardenDiscovery();
    if (!$("#flower-planter-layer").hidden) closeFlowerPlanter();
  });
  $("#garden-zone-list").addEventListener("click", function(event) {
    const button = event.target.closest("[data-garden-category]");
    if (!button) return;
    gardenSelectedCategory = button.dataset.gardenCategory;
    renderGardenMap();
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
    if (!firebaseAuth) return;
    firebaseAuth.signOut().catch(function(error) {
      toast(getFirebaseAuthErrorMessage(error));
    });
  });
  $("#push-reminder-form").addEventListener("submit", async function(event) {
    event.preventDefault();
    if (!pushReminderService) {
      setPushReminderStatus("提醒服務尚未載入完成，請稍後再試。");
      return;
    }
    const button = $("#enable-push-reminder");
    button.disabled = true;
    setPushReminderStatus("正在向瀏覽器要求通知權限並儲存三餐設定…");
    try {
      const times = {
        breakfast: $("#push-breakfast-time").value,
        lunch: $("#push-lunch-time").value,
        dinner: $("#push-dinner-time").value
      };
      await pushReminderService.enable(times);
      setPushReminderStatus("三餐飯後提醒已開啟。已記帳的那餐不會通知；其他餐點會在設定時間提醒。若尚未完成 GitHub 發送端設定，通知將在設定完成後開始送達。", true);
      toast("三餐飯後推播設定已儲存");
    } catch (error) {
      setPushReminderStatus(error && error.message ? error.message : "推播設定未能儲存，請稍後再試。");
    } finally {
      button.disabled = false;
    }
  });
  $("#disable-push-reminder").addEventListener("click", async function() {
    if (!pushReminderService) return;
    const button = $("#disable-push-reminder");
    button.disabled = true;
    try {
      await pushReminderService.disable();
      setPushReminderStatus("三餐飯後推播已關閉。");
      toast("已關閉三餐飯後推播");
    } catch (error) {
      setPushReminderStatus(error && error.message ? error.message : "目前無法關閉提醒，請稍後再試。", true);
    } finally {
      button.disabled = false;
    }
  });
  $("#google-sign-in").addEventListener("click", function() { handleProviderSignIn("Google"); });
  $("#line-sign-in").addEventListener("click", function() { handleProviderSignIn("LINE"); });
  $("#delete-account").addEventListener("click", openDeleteAccountDialog);
  $("#cancel-delete-account").addEventListener("click", function() { $("#delete-account-dialog").close(); });
  $("#delete-confirm-input").addEventListener("input", updateDeleteConfirmation);
  $("#delete-confirm-check").addEventListener("change", updateDeleteConfirmation);
  $("#confirm-delete-account").addEventListener("click", clearLocalAccountData);
  $("#watch-category").addEventListener("click", function() {
    const category = $("#watch-category").dataset.category;
    watchedCategory = watchedCategory === category ? "" : category;
    saveWatchedCategory();
    renderReport();
    toast(ledgerService.getStatus().warning
      ? ledgerService.getStatus().warning
      : (watchedCategory ? "已關注「" + watchedCategory + "」" : "已取消關注"));
  });
  function handleRecordActions(event) {
    const edit = event.target.closest("[data-edit]");
    const remove = event.target.closest("[data-delete]");
    if (edit) {
      const returnView = event.currentTarget.id === "recent" ? "overview" :
        event.currentTarget.id === "map-detail-record-list" ? "garden" : "report";
      editTransaction(edit.dataset.edit, returnView);
    }
    if (remove) deleteTransaction(remove.dataset.delete);
  }
  ["#report-records", "#recent", "#map-detail-record-list"].forEach(function(selector) {
    $(selector).addEventListener("click", handleRecordActions);
  });
  $("#cancel-entry").addEventListener("click", function() {
    const returnView = editingId ? editingReturnView : "overview";
    resetEntryForm();
    go(returnView);
  });
  $("#entry-form").addEventListener("submit", function(event) {
    event.preventDefault();
    const amount = Number($("#amount").value);
    const description = $("#description").value.trim();
    const date = $("#date").value;
    if (!Number.isSafeInteger(amount) || amount <= 0) {
      $("#error").textContent = "請輸入消費內容和金額，例如「拿鐵 65」。";
      $("#entry-text").focus();
      return;
    }
    if (!description || !$("#category").value || !isValidISODate(date) || !/^([01]\d|2[0-3]):[0-5]\d$/.test($("#time").value)) {
      $("#error").textContent = !$("#category").value
        ? "目前無法判斷這筆消費的分類，請自行選擇。"
        : "請輸入正確的金額、內容、分類與日期。";
      if (!$("#category").value) {
        $("#entry-options").open = true;
        $("#category").focus();
      } else if (!CATEGORIES[entryType][$("#category").value].includes($("#subcategory").value)) {
        $("#entry-options").open = true;
        $("#subcategory").focus();
      }
      return;
    }
    if (!CATEGORIES[entryType][$("#category").value].includes($("#subcategory").value)) {
      $("#error").textContent = $("#category").value === "伙食費"
        ? "請選擇餐點類型；這個時間落在用餐時段交界。"
        : "請選擇有效的細分類。";
      $("#entry-options").open = true;
      $("#subcategory").focus();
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
      date: date,
      time: $("#time").value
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
      $("#error").textContent = ledgerService.getStatus().warning || "記帳未能儲存，請再試一次。";
      return;
    }
    transactions = nextTransactions;
    ledgerService.markGardenDay(date);
    if ($("#suggestion-label").textContent === "手動調整") {
      ledgerService.saveCategoryRule(description, entryType, $("#category").value, $("#subcategory").value);
    }
    updateStorageStatus();
    reportFilter = "";
    calendarDateFilter = "";
    resetEntryForm();
    renderOverview();
    renderReport();
    if ($("#garden.active")) renderGardenMap();
    const garden = $("#garden-hero");
    garden.classList.remove("growing");
    void garden.offsetWidth;
    garden.classList.add("growing");
    toast(wasEditing ? "已更新這筆記帳" : "已儲存這筆記帳");
    go("overview");
  });
}

initialize();
