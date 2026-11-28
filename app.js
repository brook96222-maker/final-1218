const STORAGE_KEY = "huarefa-ledger-transactions-v1";
const CATEGORIES = {
  expense: {
    "伙食費": ["早餐", "午餐", "晚餐", "宵夜", "飲料", "其他"],
    "娛樂": ["電影", "遊戲", "休閒", "其他"],
    "日常用品": ["生活用品", "文具", "清潔用品", "其他"],
    "交通": ["大眾運輸", "計程車", "共享交通", "其他"],
    "其他": ["未分類"]
  },
  income: { "收入": ["生活費", "薪資", "獎學金", "其他"] }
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
const LABELS = { overview: "總覽", entry: "快速記帳", report: "收支回顧" };
const $ = function(selector, root) { return (root || document).querySelector(selector); };
const $$ = function(selector, root) { return Array.from((root || document).querySelectorAll(selector)); };
const today = new Date();
const todayISO = localDate(today);
let transactions = loadTransactions();
let entryType = "expense";
let reportFilter = "";
let toastTimeout;

function localDate(date) {
  return date.getFullYear() + "-" + String(date.getMonth() + 1).padStart(2, "0") + "-" + String(date.getDate()).padStart(2, "0");
}

function monthKey(date) {
  return date.getFullYear() + "-" + String(date.getMonth() + 1).padStart(2, "0");
}

function formatMoney(value) {
  return "NT$ " + new Intl.NumberFormat("zh-TW", { maximumFractionDigits: 0 }).format(Math.round(value || 0));
}

function safe(value) {
  return String(value).replace(/[&<>"']/g, function(char) {
    return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char];
  });
}

function loadTransactions() {
  const stored = localStorage.getItem(STORAGE_KEY);
  if (stored) {
    try { return JSON.parse(stored); }
    catch (error) { localStorage.removeItem(STORAGE_KEY); }
  }
  const samples = createSamples();
  localStorage.setItem(STORAGE_KEY, JSON.stringify(samples));
  return samples;
}

function createSamples() {
  function offset(days) {
    const date = new Date(today);
    date.setDate(date.getDate() - days);
    return localDate(date);
  }
  return [
    { id: "demo-1", type: "expense", amount: 65, description: "拿鐵", category: "伙食費", subcategory: "飲料", date: offset(0) },
    { id: "demo-2", type: "expense", amount: 120, description: "午餐便當", category: "伙食費", subcategory: "午餐", date: offset(0) },
    { id: "demo-3", type: "expense", amount: 320, description: "電影票", category: "娛樂", subcategory: "電影", date: offset(1) },
    { id: "demo-4", type: "expense", amount: 89, description: "衛生紙", category: "日常用品", subcategory: "生活用品", date: offset(2) },
    { id: "demo-5", type: "expense", amount: 45, description: "捷運", category: "交通", subcategory: "大眾運輸", date: offset(3) },
    { id: "demo-6", type: "income", amount: 12000, description: "本月生活費", category: "收入", subcategory: "生活費", date: offset(5) }
  ];
}

function saveTransactions() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(transactions));
}

function transactionsForMonth(month) {
  return transactions.filter(function(item) { return item.date.slice(0, 7) === month; });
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

function recordMarkup(item) {
  const income = item.type === "income";
  return '<article class="record"><span class="record-icon">' + (GLYPHS[item.category] || "•") + '</span>' +
    '<span><b class="record-name">' + safe(item.description) + '</b><small class="record-meta">' + safe(item.category) + (item.subcategory ? " · " + safe(item.subcategory) : "") + '</small></span>' +
    '<span class="record-right"><b class="record-amount ' + (income ? "income" : "") + '">' + (income ? "+ " : "− ") + formatMoney(item.amount) + '</b><small class="record-date">' + itemDateLabel(item.date) + '</small></span></article>';
}

function selectCategories(type, wanted, wantedSub) {
  const category = $("#category");
  const subcategory = $("#subcategory");
  const options = Object.keys(CATEGORIES[type]);
  category.innerHTML = options.map(function(name) { return '<option value="' + safe(name) + '">' + safe(name) + "</option>"; }).join("");
  const chosen = options.includes(wanted) ? wanted : options[0];
  category.value = chosen;
  const subOptions = CATEGORIES[type][chosen];
  subcategory.innerHTML = subOptions.map(function(name) { return '<option value="' + safe(name) + '">' + safe(name) + "</option>"; }).join("");
  subcategory.value = subOptions.includes(wantedSub) ? wantedSub : subOptions[0];
}

function classify(text, type) {
  const content = text.trim().toLowerCase();
  if (type === "income") {
    if (content.includes("薪")) return { category: "收入", subcategory: "薪資", label: "依內容建議" };
    if (content.includes("獎學金")) return { category: "收入", subcategory: "獎學金", label: "依內容建議" };
    return { category: "收入", subcategory: content.includes("生活費") ? "生活費" : "其他", label: "收入分類" };
  }
  const result = KEYWORDS.find(function(entry) {
    return entry[0].some(function(word) { return content.includes(word.toLowerCase()); });
  });
  if (result) return { category: result[1], subcategory: result[2], label: "依內容建議" };
  return content ? { category: "其他", subcategory: "未分類", label: "可自行調整" } : null;
}

function updateSuggestion() {
  const result = classify($("#description").value, entryType);
  if (!result) {
    $("#suggestion").textContent = "輸入內容後顯示建議";
    $("#suggestion-label").textContent = "待輸入";
    selectCategories(entryType);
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

  const recent = transactions.slice().sort(function(a, b) {
    return b.date.localeCompare(a.date) || b.id.localeCompare(a.id);
  }).slice(0, 5);
  $("#recent").innerHTML = recent.length ? recent.map(recordMarkup).join("") : '<div class="empty">新增第一筆記帳，這裡就會顯示紀錄。</div>';
}

function renderReport() {
  const monthValue = $("#month").value || monthKey(today);
  const items = transactionsForMonth(monthValue);
  const totals = getTotals(items);
  const expenses = items.filter(function(item) { return item.type === "expense"; });
  $("#report-expense").textContent = formatMoney(totals.expense);
  $("#report-income").textContent = formatMoney(totals.income);
  $("#report-balance").textContent = formatMoney(totals.income - totals.expense);
  $("#report-count").textContent = expenses.length + " 筆支出";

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
    return '<div><button class="report-category ' + (selected ? "selected" : "") + '" data-category="' + safe(item.name) + '" style="--cat:' + color + '"><span class="dot"></span><span><span class="report-top"><b>' + safe(item.name) + '</b><span>' + formatMoney(item.amount) + '</span></span><span class="meter"><i style="width:' + share + '%"></i></span></span><span class="report-share">' + share + '%</span></button>' + detail + "</div>";
  }).join("") : '<div class="empty">這個月還沒有支出紀錄。</div>';

  const filtered = reportFilter ? items.filter(function(item) { return item.type === "expense" && item.category === reportFilter; }) : items;
  $("#detail-title").textContent = reportFilter ? reportFilter + "明細" : "交易明細";
  $("#detail-subtitle").textContent = "本月共 " + filtered.length + " 筆紀錄";
  $("#clear-filter").hidden = !reportFilter;
  const ordered = filtered.slice().sort(function(a, b) { return b.date.localeCompare(a.date) || b.id.localeCompare(a.id); });
  $("#report-records").innerHTML = ordered.length ? ordered.map(recordMarkup).join("") : '<div class="empty">目前沒有符合的紀錄。</div>';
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
}

function toast(message) {
  const box = $("#toast");
  box.textContent = message;
  box.classList.add("show");
  clearTimeout(toastTimeout);
  toastTimeout = setTimeout(function() { box.classList.remove("show"); }, 2200);
}

function initialize() {
  $("#today").textContent = new Intl.DateTimeFormat("zh-TW", { year: "numeric", month: "long", day: "numeric" }).format(today);
  $("#entry-day").textContent = todayISO.replaceAll("-", "/");
  $("#date").value = todayISO;
  $("#month").value = monthKey(today);
  selectCategories("expense");
  renderOverview();

  $$(".nav-button").forEach(function(button) { button.addEventListener("click", function() { go(button.dataset.view); }); });
  $$("[data-go]").forEach(function(button) { button.addEventListener("click", function() { go(button.dataset.go); }); });
  $$(".type").forEach(function(button) { button.addEventListener("click", function() { setEntryType(button.dataset.type); }); });
  $$(".shortcut").forEach(function(button) {
    button.addEventListener("click", function() {
      $("#description").value = button.dataset.description;
      $("#amount").value = button.dataset.amount;
      setEntryType("expense");
      $("#description").focus();
    });
  });
  $("#description").addEventListener("input", updateSuggestion);
  $("#category").addEventListener("change", function() {
    const values = CATEGORIES[entryType][$("#category").value] || [];
    $("#subcategory").innerHTML = values.map(function(name) { return '<option value="' + safe(name) + '">' + safe(name) + "</option>"; }).join("");
  });
  $("#month").addEventListener("change", function() { reportFilter = ""; renderReport(); });
  $("#report-categories").addEventListener("click", function(event) {
    const button = event.target.closest("[data-category]");
    if (!button) return;
    reportFilter = reportFilter === button.dataset.category ? "" : button.dataset.category;
    renderReport();
  });
  $("#clear-filter").addEventListener("click", function() { reportFilter = ""; renderReport(); });
  $("#entry-form").addEventListener("submit", function(event) {
    event.preventDefault();
    const amount = Number($("#amount").value);
    const description = $("#description").value.trim();
    const date = $("#date").value;
    if (!Number.isFinite(amount) || amount <= 0 || !description || !date) {
      $("#error").textContent = "請輸入正確的金額、內容與日期。";
      return;
    }
    transactions.push({
      id: String(Date.now()),
      type: entryType,
      amount: amount,
      description: description,
      category: $("#category").value,
      subcategory: $("#subcategory").value,
      date: date
    });
    saveTransactions();
    $("#entry-form").reset();
    $("#error").textContent = "";
    setEntryType("expense");
    $("#date").value = todayISO;
    $("#suggestion").textContent = "輸入內容後顯示建議";
    $("#suggestion-label").textContent = "待輸入";
    renderOverview();
    toast("已儲存這筆記帳");
    go("overview");
  });
}

initialize();
