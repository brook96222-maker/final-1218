export const GARDEN_LEVELS = [
  { level: 1, title: "新手農人", flowersRequired: 0, reward: "基礎農地" },
  { level: 2, title: "播種學徒", flowersRequired: 1, reward: "農地名牌" },
  { level: 3, title: "小田園守護者", flowersRequired: 3, reward: "稻草人" },
  { level: 4, title: "田園設計師", flowersRequired: 6, reward: "木長椅" },
  { level: 5, title: "花田收藏家", flowersRequired: 9, reward: "花藤拱門" },
  { level: 6, title: "百花照料師", flowersRequired: 12, reward: "手壓水井" },
  { level: 7, title: "農場建築師", flowersRequired: 16, reward: "石砌鳥浴池" },
  { level: 8, title: "百花農場主", flowersRequired: 20, reward: "玻璃溫室" }
];

export function getGardenLevel(plantedFlowerCount) {
  const numericCount = Number(plantedFlowerCount);
  const flowersPlanted = Number.isFinite(numericCount)
    ? Math.min(20, Math.max(0, Math.floor(numericCount)))
    : 0;
  let current = GARDEN_LEVELS[0];
  for (const level of GARDEN_LEVELS) {
    if (flowersPlanted < level.flowersRequired) break;
    current = level;
  }
  const next = GARDEN_LEVELS[current.level] || null;
  const flowersToNext = next ? next.flowersRequired - flowersPlanted : 0;
  const interval = next ? next.flowersRequired - current.flowersRequired : 0;
  const progress = next
    ? Math.round((flowersPlanted - current.flowersRequired) / interval * 100)
    : 100;
  return {
    flowersPlanted: flowersPlanted,
    current: current,
    next: next,
    flowersToNext: flowersToNext,
    progress: progress
  };
}
