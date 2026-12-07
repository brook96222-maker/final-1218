export const GARDEN_DESTINATIONS = [
  { name: "起點花園", icon: "🌱", caption: "種下第一顆種子", flowerName: "朝露雛菊", flowerIcon: "🌼", flowerColor: "#f2c14e" },
  { name: "蝴蝶草坪", icon: "🦋", caption: "花影與微風相遇", flowerName: "蝴蝶蘭", flowerIcon: "🌺", flowerColor: "#d976ad" },
  { name: "溪畔木橋", icon: "🌉", caption: "沿溪走向遠方", flowerName: "溪藍鳶尾", flowerIcon: "🪻", flowerColor: "#7888df" },
  { name: "晨露花谷", icon: "🌷", caption: "清晨花朵正盛開", flowerName: "粉霧鬱金香", flowerIcon: "🌷", flowerColor: "#ee8999" },
  { name: "蘑菇森林", icon: "🍄", caption: "探索林間小祕密", flowerName: "森林鈴蘭", flowerIcon: "💮", flowerColor: "#a680ba" },
  { name: "風車山丘", icon: "🌾", caption: "山頂迎著風轉動", flowerName: "金風金盞", flowerIcon: "🌼", flowerColor: "#e9a83f" },
  { name: "星光池塘", icon: "✨", caption: "夜色倒映在水面", flowerName: "星池睡蓮", flowerIcon: "🪷", flowerColor: "#d87fae" },
  { name: "四季溫室", icon: "🏡", caption: "收集不同季節的花", flowerName: "四季山茶", flowerIcon: "🌺", flowerColor: "#e46e83" },
  { name: "柑橘果園", icon: "🍊", caption: "果實慢慢長成甜味", flowerName: "柑橘茉莉", flowerIcon: "🌸", flowerColor: "#efa94d" },
  { name: "竹影山徑", icon: "🎋", caption: "穿過安靜的竹林", flowerName: "竹影紫藤", flowerIcon: "🪻", flowerColor: "#9572bd" },
  { name: "瀑布秘境", icon: "💧", caption: "聽見山谷的水聲", flowerName: "瀑布繡球", flowerIcon: "💠", flowerColor: "#6598d0" },
  { name: "雲朵高原", icon: "☁️", caption: "走進柔軟雲海之上", flowerName: "雲絨雪蓮", flowerIcon: "❀", flowerColor: "#c8b8d7" },
  { name: "小鹿松林", icon: "🦌", caption: "松果與林間訪客", flowerName: "松林風鈴草", flowerIcon: "🔔", flowerColor: "#9a82bd" },
  { name: "月光湖畔", icon: "🌙", caption: "沿著湖岸靜靜散步", flowerName: "月光白蘭", flowerIcon: "🤍", flowerColor: "#aaa0d5" },
  { name: "花火草原", icon: "🎆", caption: "晚風裡亮起微光", flowerName: "花火虞美人", flowerIcon: "🌺", flowerColor: "#ef7f75" },
  { name: "雲端花海", icon: "🌼", caption: "整片山坡花開不歇", flowerName: "雲海向日葵", flowerIcon: "🌻", flowerColor: "#edb63f" },
  { name: "極光山谷", icon: "🌌", caption: "夜空留下綠色光帶", flowerName: "極光鳶尾", flowerIcon: "🪻", flowerColor: "#6da4c7" },
  { name: "晨曦峰頂", icon: "🌄", caption: "在高處迎接日出", flowerName: "晨曦玫瑰", flowerIcon: "🌹", flowerColor: "#e97881" },
  { name: "彩虹峽谷", icon: "🌈", caption: "溪水映出七色光", flowerName: "彩虹大麗花", flowerIcon: "🏵️", flowerColor: "#bf78c8" },
  { name: "永恆花園", icon: "🌳", caption: "二十站旅程的終點", flowerName: "永恆星花", flowerIcon: "💐", flowerColor: "#d9ad58" }
].map((destination, index) => ({
  ...destination,
  unlockAt: index * 3
}));

export function getGardenProgress(recordCount, confirmedUnlockedCount) {
  const value = Number(recordCount);
  const count = Number.isFinite(value) ? Math.max(0, Math.floor(value)) : 0;
  const total = GARDEN_DESTINATIONS.length;
  const availableCount = Math.min(total, 1 + Math.floor(count / 3));
  const unlockedCount = confirmedUnlockedCount === undefined
    ? availableCount
    : Math.min(availableCount, Math.max(1, Math.floor(Number(confirmedUnlockedCount) || 1)));
  const currentIndex = unlockedCount - 1;
  const current = GARDEN_DESTINATIONS[currentIndex];
  const next = GARDEN_DESTINATIONS[unlockedCount] || null;
  const waitingForConfirmation = unlockedCount < availableCount;
  const remaining = next && !waitingForConfirmation ? Math.max(0, next.unlockAt - count) : 0;
  const recordsIntoStep = next ? (waitingForConfirmation ? 3 : count - currentIndex * 3) : 3;

  return {
    recordCount: count,
    total,
    availableCount,
    unlockedCount,
    currentIndex,
    current,
    next,
    remaining,
    waitingForConfirmation,
    progress: next ? (waitingForConfirmation ? 100 : Math.min(100, Math.round(recordsIntoStep / 3 * 100))) : 100,
    routeProgress: total > 1
      ? Math.min(100, (currentIndex + (next && !waitingForConfirmation ? recordsIntoStep / 3 : 0)) / (total - 1) * 100)
      : 100
  };
}
