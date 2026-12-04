import { createMockLedgerService } from "./mock-ledger-service.js";
import { createMockAuthService } from "./mock-auth-service.js";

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
const COLORS = { "伙食費": "#23664f", "娛樂": "#d77d62", "日常用品": "#c3974d", "交通": "#7899a8", "其他": "#9985a5" };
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

function parseSmartEntry() {
  const raw = $("#smart-line").value.trim();
  const amountMatch = raw.match(/([\d,.]+)\s*(?:元|塊)?\s*$/);
  if (!amountMatch) {
    $("#smart-feedback").textContent = "請在內容後加上金額，例如「拿鐵 65」。";
    return;
  }
  const amountText = amountMatch[1];
  if (!/^(?:\d{1,3}(?:,\d{3})+|\d+)$/.test(amountText)) {
    $("#smart-feedback").textContent = "請輸入整數金額，例如「拿鐵 65」或「午餐 1,200」。";
    return;
  }
  const amount = Number(amountText.replace(/,/g, ""));
  let description = raw.slice(0, amountMatch.index).replace(/[，,、\s]+$/g, "").trim();
  let date = todayISO;
  if (/昨天|昨日/.test(description)) {
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);
    date = localDate(yesterday);
  }
  description = description.replace(/^(今天(?:的)?|昨天(?:的)?|昨日(?:的)?|剛剛|早上|上午|中午|下午|晚上)\s*/g, "").trim();
  if (!description || !Number.isSafeInteger(amount) || amount <= 0) {
    $("#smart-feedback").textContent = "請輸入消費內容和大於 0 的金額。";
    return;
  }
  if (/薪水|薪資|生活費|獎學金|收入/.test(description)) setEntryType("income");
  $("#amount").value = amount;
  $("#description").value = description;
  $("#date").value = date;
  updateSuggestion();
  $("#smart-feedback").textContent = "已帶入「" + description + "」與 " + formatMoney(amount) + "，確認後即可儲存。";
  $("#description").focus();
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
  $("#chart-total").textContent = formatMoney(totals.expense);
  $("#month-label").textContent = today.getFullYear() + " 年 " + (today.getMonth() + 1) + " 月";

  const weeks = [0, 0, 0, 0, 0];
  expenses.forEach(function(item) {
    const week = Math.min(4, Math.floor((Number(item.date.slice(8, 10)) - 1) / 7));
    weeks[week] += Number(item.amount);
  });
  const max = Math.max.apply(null, weeks.concat([1]));
  $("#chart").innerHTML = weeks.map(function(amount, index) {
    const height = amount ? Math.max(6, amount / max * 100) : 2;
    const active = index === Math.min(4, Math.floor((today.getDate() - 1) / 7));
    return '<div class="week"><div class="bar-track"><div class="bar ' + (active ? "current" : "") + '" style="height:' + height + '%" title="' + formatMoney(amount) + '"></div></div><span class="week-label">第 ' + (index + 1) + ' 週</span></div>';
  }).join("");

  const categories = moneyByCategory(month);
  $("#categories").innerHTML = categories.length ? categories.slice(0, 5).map(function(item) {
    const share = totals.expense ? Math.round(item.amount / totals.expense * 100) : 0;
    const count = expenses.filter(function(tx) { return tx.category === item.name; }).length;
    return '<div class="category-row" style="--cat:' + (COLORS[item.name] || COLORS["其他"]) + '"><span class="dot"></span><span><b class="category-name">' + safe(item.name) + '</b><small class="category-note">' + count + ' 筆紀錄</small></span><span class="category-amount">' + formatMoney(item.amount) + '<small>' + share + '%</small></span></div>';
  }).join("") : '<div class="empty">這個月還沒有支出紀錄。</div>';

  const recent = sortTransactions(transactions).slice(0, 5);
  $("#recent").innerHTML = recent.length ? recent.map(function(item) { return recordMarkup(item, false); }).join("") : '<div class="empty">新增第一筆記帳，這裡就會顯示紀錄。</div>';
  renderGarden();
  renderGardenMap();
  renderShortcuts();
  renderDayPrompt();
}

function renderGarden() {
  const startKey = weekStart(todayISO);
  const datesThisWeek = new Set(mockLedger.getGardenDays(transactions)
    .filter(function(value) { return value >= startKey && value <= todayISO; }));
  const allDays = mockLedger.getGardenDays(transactions).length;
  const days = Math.min(7, datesThisWeek.size);
  const stage = allDays >= 30 ? ["花園盛開中", "bloom"] :
    allDays >= 14 ? ["枝葉茂盛", "full"] :
    allDays >= 3 ? ["長出新葉", "leafy"] : ["小芽剛冒出", "sprout"];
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

function gardenExpansion(days) {
  const steps = [0, 1, 3, 7, 14, 30];
  let stage = 0;
  while (stage < steps.length - 1 && days >= steps[stage + 1]) stage += 1;
  const next = steps[stage + 1];
  const remaining = next ? Math.max(0, next - days) : 0;
  const progress = next ? Math.round((days - steps[stage]) / (next - steps[stage]) * 100) : 100;
  const titles = ["種下第一顆種子", "小徑延伸中", "溪水與花圃", "溫室慢慢成形", "果園慢慢成形", "花園生態完整"];
  const messages = [
    "再有 " + remaining + " 個記帳日，小徑就會延伸。",
    "再有 " + remaining + " 個記帳日，溪水就會流進花園。",
    "再有 " + remaining + " 個記帳日，溫室就會現身。",
    "再有 " + remaining + " 個記帳日，果園就會出現。",
    "再有 " + remaining + " 個記帳日，花園就會迎來涼亭。",
    "你的花園已完整展開，仍會隨每個記帳日持續生長。"
  ];
  return { stage: stage, next: next, remaining: remaining, progress: progress, title: titles[stage], message: messages[stage] };
}

function renderGardenMap() {
  const month = $("#garden-month").value || monthKey(today);
  const monthItems = transactionsForMonth(month);
  const monthTotals = getTotals(monthItems);
  const loggedDays = mockLedger.getGardenDays(transactions).length;
  const expansion = gardenExpansion(loggedDays);
  const zoneCounts = {};
  GARDEN_ZONES.forEach(function(zone) {
    zoneCounts[zone.category] = monthItems.filter(function(item) {
      return zone.category === "收入" ? item.type === "income" : item.type === "expense" && item.category === zone.category;
    }).length;
  });
  const activeZones = GARDEN_ZONES.filter(function(zone) { return zone.category !== "收入" && zoneCounts[zone.category] > 0; }).length;
  const monthName = monthLabel(month);

  $("#map-record-days").textContent = loggedDays + " 天";
  $("#map-active-zones").textContent = activeZones + " / 5 區";
  $("#map-month-label").textContent = monthName + "支出";
  $("#map-month-expense").textContent = formatMoney(monthTotals.expense);
  $("#map-expansion-copy").textContent = "已記錄 " + loggedDays + " 個不同日期。花園只依記帳日拓展，不依消費金額升級。";
  $("#map-stage-title").textContent = expansion.title;
  $("#map-stage-next").textContent = expansion.message;
  $("#map-stage-progress").setAttribute("aria-valuenow", String(expansion.progress));
  $("#map-stage-progress").setAttribute("aria-valuetext", expansion.progress + "%，" + expansion.message);
  $("#map-stage-progress span").style.width = expansion.progress + "%";
  $("#garden-world").dataset.stage = String(expansion.stage);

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
  $("#report-categories").innerHTML = categories.length ? categories.map(function(item) {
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
  }).join("") : '<div class="empty">這個月還沒有支出紀錄。</div>';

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

function renderDayPrompt() {
  const loggedToday = transactions.some(function(item) { return item.date === todayISO; });
  const dismissedToday = mockLedger.getPromptDismissedDate() === todayISO;
  $("#day-prompt").hidden = loggedToday || dismissedToday;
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
  $("#smart-line").value = "";
  $("#smart-feedback").textContent = "輸入內容與金額，系統會幫你填入表單。";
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
  $$(".type").forEach(function(button) { button.addEventListener("click", function() { setEntryType(button.dataset.type); }); });
  $("#shortcuts-list").addEventListener("click", function(event) {
    const button = event.target.closest(".shortcut");
    if (!button) return;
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
    $("#description").focus();
  });
  $("#smart-parse").addEventListener("click", parseSmartEntry);
  $("#smart-line").addEventListener("keydown", function(event) {
    if (event.key === "Enter") {
      event.preventDefault();
      parseSmartEntry();
    }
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
  $("#dismiss-day-prompt").addEventListener("click", function() {
    mockLedger.dismissPrompt(todayISO);
    renderDayPrompt();
    updateStorageStatus();
  });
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
