export const GARDEN_UNLOCK_DAYS = [0, 1, 3, 7, 14, 30];
export const GARDEN_REPEAT_UNLOCK_INTERVAL = 3;

export const GARDEN_DESTINATIONS = [
  { name: "起點花園", icon: "🌱", caption: "從這裡開始種花", flowerName: "朝露雛菊", flowerIcon: "🌼", flowerColor: "#f2c14e" },
  { name: "蝴蝶草坪", icon: "🦋", caption: "草地上開著蝴蝶蘭", flowerName: "蝴蝶蘭", flowerIcon: "🌺", flowerColor: "#d976ad" },
  { name: "溪畔木橋", icon: "🌉", caption: "走過木橋，看看溪畔", flowerName: "溪藍鳶尾", flowerIcon: "🪻", flowerColor: "#7888df" },
  { name: "晨露花谷", icon: "🌷", caption: "清晨的花谷裡，鬱金香盛開", flowerName: "粉霧鬱金香", flowerIcon: "🌷", flowerColor: "#ee8999" },
  { name: "蘑菇森林", icon: "🍄", caption: "林間藏著鈴蘭", flowerName: "森林鈴蘭", flowerIcon: "💮", flowerColor: "#a680ba" },
  { name: "風車山丘", icon: "🌾", caption: "山風吹動風車，金盞花盛開", flowerName: "金風金盞", flowerIcon: "🌼", flowerColor: "#e9a83f" },
  { name: "星光池塘", icon: "✨", caption: "池塘映著星光，睡蓮靜靜盛開", flowerName: "星池睡蓮", flowerIcon: "🪷", flowerColor: "#d87fae" },
  { name: "四季溫室", icon: "🏡", caption: "溫室裡四季都有花", flowerName: "四季山茶", flowerIcon: "🌺", flowerColor: "#e46e83" },
  { name: "柑橘果園", icon: "🍊", caption: "柑橘花香飄過果園", flowerName: "柑橘茉莉", flowerIcon: "🌸", flowerColor: "#efa94d" },
  { name: "竹影山徑", icon: "🎋", caption: "走進竹林，看看紫藤", flowerName: "竹影紫藤", flowerIcon: "🪻", flowerColor: "#9572bd" },
  { name: "瀑布秘境", icon: "💧", caption: "瀑布旁的繡球花", flowerName: "瀑布繡球", flowerIcon: "💠", flowerColor: "#6598d0" },
  { name: "雲朵高原", icon: "☁️", caption: "山頂雲霧裡有雪蓮", flowerName: "雲絨雪蓮", flowerIcon: "❀", flowerColor: "#c8b8d7" },
  { name: "小鹿松林", icon: "🦌", caption: "松林深處傳來風鈴聲", flowerName: "松林風鈴草", flowerIcon: "🔔", flowerColor: "#9a82bd" },
  { name: "月光湖畔", icon: "🌙", caption: "月光照著湖畔白蘭", flowerName: "月光白蘭", flowerIcon: "🤍", flowerColor: "#aaa0d5" },
  { name: "花火草原", icon: "🎆", caption: "夜色裡的虞美人像點點花火", flowerName: "花火虞美人", flowerIcon: "🌺", flowerColor: "#ef7f75" },
  { name: "雲端花海", icon: "🌼", caption: "山坡開滿向日葵", flowerName: "雲海向日葵", flowerIcon: "🌻", flowerColor: "#edb63f" },
  { name: "極光山谷", icon: "🌌", caption: "山谷夜空映著極光", flowerName: "極光鳶尾", flowerIcon: "🪻", flowerColor: "#6da4c7" },
  { name: "晨曦峰頂", icon: "🌄", caption: "在峰頂看日出", flowerName: "晨曦玫瑰", flowerIcon: "🌹", flowerColor: "#e97881" },
  { name: "彩虹峽谷", icon: "🌈", caption: "彩虹映在溪谷上", flowerName: "彩虹大麗花", flowerIcon: "🏵️", flowerColor: "#bf78c8" },
  { name: "永恆花園", icon: "🌳", caption: "越過雲端，旅程才剛展開", flowerName: "永恆星花", flowerIcon: "💐", flowerColor: "#d9ad58" },
  { name: "琉璃溪灣", icon: "🫧", caption: "清澈溪水映著藍紫鳶尾", flowerName: "琉光鳶尾", flowerIcon: "🪻", flowerColor: "#718ed3" },
  { name: "螢火森林", icon: "✨", caption: "微光深處藏著小朵鈴蘭", flowerName: "螢光鈴蘭", flowerIcon: "💮", flowerColor: "#a9bd71" },
  { name: "蜜桃果園", icon: "🍑", caption: "果樹間飄來甜甜花香", flowerName: "蜜桃山茶", flowerIcon: "🌺", flowerColor: "#e88d8f" },
  { name: "海風花岸", icon: "🌊", caption: "迎著海風尋找風鈴花", flowerName: "海藍風鈴", flowerIcon: "🔔", flowerColor: "#729ec9" },
  { name: "雲石花階", icon: "🪨", caption: "石階旁的白花像雲一樣柔軟", flowerName: "雲石百合", flowerIcon: "🤍", flowerColor: "#d8d0c0" },
  { name: "月桂樹庭", icon: "🌿", caption: "月桂樹下盛開淡粉玫瑰", flowerName: "月桂玫瑰", flowerIcon: "🌹", flowerColor: "#d8899d" },
  { name: "水晶瀑布", icon: "💎", caption: "水霧裡閃著晶亮的繡球花", flowerName: "水晶繡球", flowerIcon: "💠", flowerColor: "#7897d2" },
  { name: "竹露幽徑", icon: "🎋", caption: "竹葉上的露珠照亮蘭花", flowerName: "竹露蘭", flowerIcon: "🪷", flowerColor: "#90aa73" },
  { name: "夕陽草丘", icon: "🌇", caption: "夕陽把金色花朵染成暖橘", flowerName: "霞光金盞", flowerIcon: "🌼", flowerColor: "#e5a14f" },
  { name: "星河花海", icon: "🌌", caption: "夜空下的矢車菊閃閃發亮", flowerName: "星塵矢車菊", flowerIcon: "💠", flowerColor: "#7387ce" },
  { name: "晨霧林境", icon: "🌫️", caption: "薄霧散去，銀蓮悄悄綻放", flowerName: "晨霧銀蓮", flowerIcon: "🌼", flowerColor: "#e3c6d0" },
  { name: "彩蝶溪畔", icon: "🦋", caption: "溪邊聚集各色蝴蝶與紫菀", flowerName: "彩羽紫菀", flowerIcon: "🪻", flowerColor: "#9b83be" },
  { name: "雪絨山谷", icon: "❄️", caption: "雪白山谷裡開著柔軟白茶花", flowerName: "雪絨白茶", flowerIcon: "🌼", flowerColor: "#e5ded1" },
  { name: "琥珀溫泉", icon: "♨️", caption: "暖霧環繞著琥珀色山茶", flowerName: "琥珀山茶", flowerIcon: "🌺", flowerColor: "#d99064" },
  { name: "玻璃湖心", icon: "🪷", caption: "湖面清亮，睡蓮映出花影", flowerName: "水光睡蓮", flowerIcon: "🪷", flowerColor: "#d58eac" },
  { name: "紅葉步道", icon: "🍁", caption: "沿著紅葉小徑遇見秋色花朵", flowerName: "秋霞楓花", flowerIcon: "🏵️", flowerColor: "#cb806a" },
  { name: "風鈴高原", icon: "🎐", caption: "山風輕響，藍色風鈴草搖曳", flowerName: "高原風鈴草", flowerIcon: "🔔", flowerColor: "#7d95ca" },
  { name: "珊瑚花礁", icon: "🪸", caption: "珊瑚色石竹點亮海岸小徑", flowerName: "珊瑚石竹", flowerIcon: "🌸", flowerColor: "#dc8b88" },
  { name: "棉雲牧場", icon: "🐑", caption: "像棉花般蓬鬆的波斯菊花田", flowerName: "棉雲波斯菊", flowerIcon: "🌼", flowerColor: "#dca8c5" },
  { name: "薔薇城堡", icon: "🏰", caption: "老城牆邊爬滿了盛開薔薇", flowerName: "城堡薔薇", flowerIcon: "🌹", flowerColor: "#c76f86" },
  { name: "浮島花徑", icon: "☁️", caption: "雲霧間的小島長著星翅百合", flowerName: "星翅百合", flowerIcon: "🤍", flowerColor: "#c7acd5" },
  { name: "黃昏燈塔", icon: "🗼", caption: "燈塔亮起時，暮色海棠盛開", flowerName: "暮色海棠", flowerIcon: "🌺", flowerColor: "#d47d91" },
  { name: "翡翠森林", icon: "🌳", caption: "翠綠林間藏著清新的蘭花", flowerName: "翠羽蘭", flowerIcon: "🪷", flowerColor: "#7fa17b" },
  { name: "銀河花橋", icon: "🌉", caption: "花藤沿橋綻放，像銀河落在腳邊", flowerName: "銀河紫藤", flowerIcon: "🪻", flowerColor: "#9278bd" },
  { name: "花雨山頂", icon: "🌸", caption: "花瓣隨風飛舞，櫻花開滿山頂", flowerName: "花雨櫻", flowerIcon: "🌸", flowerColor: "#e9a3b5" },
  { name: "永晝花原", icon: "☀️", caption: "陽光照亮一望無際的百合花原", flowerName: "永晝百合", flowerIcon: "🤍", flowerColor: "#e5cf82" },
  { name: "時光樹海", icon: "🌲", caption: "古樹年輪間長出淡金玉蘭", flowerName: "時光玉蘭", flowerIcon: "🌼", flowerColor: "#dfc17a" },
  { name: "晨星湖畔", icon: "🌟", caption: "第一顆晨星映在粉色睡蓮上", flowerName: "晨星睡蓮", flowerIcon: "🪷", flowerColor: "#c98eb2" },
  { name: "天際花廊", icon: "🌈", caption: "越過彩虹花廊，尋找最後的花園", flowerName: "天際鳶尾", flowerIcon: "🪻", flowerColor: "#8e83c7" },
  { name: "萬花之境", icon: "💐", caption: "旅程盡頭，所有花色在此相遇", flowerName: "萬花星辰", flowerIcon: "💐", flowerColor: "#d6a96b" }
].map((destination, index) => ({
  ...destination,
  unlockAt: index < GARDEN_UNLOCK_DAYS.length
    ? GARDEN_UNLOCK_DAYS[index]
    : GARDEN_UNLOCK_DAYS[GARDEN_UNLOCK_DAYS.length - 1] + (index - GARDEN_UNLOCK_DAYS.length + 1) * GARDEN_REPEAT_UNLOCK_INTERVAL
}));

export function getGardenDayCount(transactions = [], savedDays = []) {
  const dates = new Set();
  (Array.isArray(savedDays) ? savedDays : []).forEach((date) => {
    if (typeof date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(date)) dates.add(date);
  });
  (Array.isArray(transactions) ? transactions : []).forEach((transaction) => {
    if (transaction && typeof transaction.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(transaction.date)) {
      dates.add(transaction.date);
    }
  });
  return dates.size;
}

export function getGardenProgress(dayCount, confirmedUnlockedCount) {
  const value = Number(dayCount);
  const count = Number.isFinite(value) ? Math.max(0, Math.floor(value)) : 0;
  const total = GARDEN_DESTINATIONS.length;
  let availableCount = 1;
  while (availableCount < total && count >= GARDEN_DESTINATIONS[availableCount].unlockAt) availableCount += 1;
  const confirmedCount = confirmedUnlockedCount === undefined
    ? availableCount
    : Math.min(total, Math.max(1, Math.floor(Number(confirmedUnlockedCount) || 1)));
  const unlockedCount = Math.max(availableCount, confirmedCount);
  const currentIndex = unlockedCount - 1;
  const current = GARDEN_DESTINATIONS[currentIndex];
  const next = GARDEN_DESTINATIONS[unlockedCount] || null;
  const waitingForConfirmation = unlockedCount < availableCount;
  const remaining = next && !waitingForConfirmation ? Math.max(0, next.unlockAt - count) : 0;
  const recordsIntoStep = next
    ? Math.max(0, count - current.unlockAt)
    : 0;
  const daysInStep = next ? next.unlockAt - current.unlockAt : 0;
  const stepProgress = next && daysInStep > 0 ? Math.min(100, Math.round(recordsIntoStep / daysInStep * 100)) : 100;

  return {
    dayCount: count,
    total,
    availableCount,
    unlockedCount,
    currentIndex,
    current,
    next,
    remaining,
    waitingForConfirmation,
    progress: next ? (waitingForConfirmation ? 100 : stepProgress) : 100,
    routeProgress: total > 1
      ? Math.min(100, (currentIndex + (next ? (waitingForConfirmation ? 1 : stepProgress / 100) : 0)) / (total - 1) * 100)
      : 100
  };
}
