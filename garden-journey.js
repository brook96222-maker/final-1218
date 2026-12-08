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
  { name: "永恆花園", icon: "🌳", caption: "走到旅程最後一站", flowerName: "永恆星花", flowerIcon: "💐", flowerColor: "#d9ad58" }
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
