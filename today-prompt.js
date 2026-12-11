export function shouldShowTodayPrompt(transactions, today, dismissedDate) {
  if (typeof today !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(today)) return false;
  const parsedToday = new Date(today + "T00:00:00Z");
  if (Number.isNaN(parsedToday.getTime()) || parsedToday.toISOString().slice(0, 10) !== today) return false;
  const hasTodayTransaction = Array.isArray(transactions) && transactions.some((item) => item && item.date === today);
  return !hasTodayTransaction && dismissedDate !== today;
}
