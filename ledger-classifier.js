export const CATEGORIES = {
  expense: {
    "伙食費": ["早餐", "午餐", "晚餐", "宵夜", "點心", "飲料", "其他"],
    "娛樂": ["電影", "遊戲", "休閒", "其他"],
    "日常用品": ["生活用品", "文具", "清潔用品", "其他"],
    "交通": ["大眾運輸", "計程車", "共享交通", "其他"],
    "其他": ["未分類"]
  },
  income: { "收入": ["生活費", "薪資／打工", "其他"] }
};

const KEYWORDS = [
  [["珍珠奶茶", "珍奶", "波霸奶茶", "手搖飲", "手搖", "咖啡", "拿鐵", "美式", "卡布奇諾", "摩卡", "奶茶", "奶蓋", "紅茶", "綠茶", "青茶", "烏龍茶", "果汁", "豆漿", "鮮奶", "牛奶", "巧克力牛奶", "可可", "可樂", "汽水", "氣泡水", "飲料", "茶飲", "多多", "乳酸飲料", "bubble tea", "coffee", "latte", "juice"], "伙食費", "飲料"],
  [["早餐"], "伙食費", "早餐"],
  [["午餐"], "伙食費", "午餐"],
  [["晚餐"], "伙食費", "晚餐"],
  [["宵夜"], "伙食費", "宵夜"],
  [["點心", "下午茶", "甜點", "蛋糕", "餅乾", "洋芋片", "冰淇淋", "冰棒", "布丁", "甜甜圈", "可麗餅", "鬆餅", "雞蛋糕", "蛋塔", "蛋撻", "泡芙", "巧克力"], "伙食費", "點心"],
  [["電影"], "娛樂", "電影"],
  [["遊戲", "KTV", "唱歌"], "娛樂", "休閒"],
  [["衛生紙", "洗衣", "牙膏", "日用品"], "日常用品", "生活用品"],
  [["捷運", "公車", "火車", "計程車", "交通"], "交通", "大眾運輸"]
];

export const FOOD_WORDS = [
  "便當", "餐盒", "餐費", "餐點", "飯糰", "滷肉飯", "肉燥飯", "雞肉飯", "排骨飯", "雞腿飯", "控肉飯", "炒飯", "燴飯", "丼飯", "咖哩飯", "蛋炒飯", "燉飯",
  "牛肉麵", "乾麵", "炒麵", "烏龍麵", "鍋燒意麵", "拉麵", "泡麵", "米粉", "粄條", "麵線", "粥", "稀飯", "水餃", "鍋貼", "餃子", "小籠包", "包子", "饅頭", "燒餅油條", "蛋餅", "蘿蔔糕", "三明治", "吐司", "漢堡", "潛艇堡", "可頌", "麵包", "sandwich", "ramen", "pasta",
  "披薩", "比薩", "義大利麵", "壽司", "生魚片", "火鍋", "麻辣鍋", "燒肉", "牛排", "滷味", "鹽酥雞", "雞排", "炸雞", "雞塊", "炸物", "薯條", "蚵仔煎", "臭豆腐", "刈包", "炒青菜", "燙青菜", "水煎包", "煎餃", "早餐店", "小吃", "pizza", "sushi", "burger", "steak", "fries",
  "豆花", "剉冰", "刨冰", "冰淇淋", "冰棒", "蛋糕", "甜點", "餅乾", "洋芋片", "布丁", "甜甜圈", "可麗餅", "鬆餅", "雞蛋糕", "蛋塔", "蛋撻", "泡芙", "巧克力", "優格", "水果", "茶葉蛋", "關東煮", "玉米", "地瓜"
];

function mealPeriodAt(timeValue) {
  const match = /^(\d{2}):(\d{2})$/.exec(String(timeValue || ""));
  if (!match) return "";
  const minutes = Number(match[1]) * 60 + Number(match[2]);
  if (minutes >= 300 && minutes < 630) return "早餐";
  if (minutes >= 660 && minutes < 840) return "午餐";
  if (minutes >= 840 && minutes < 1020) return "點心";
  if (minutes >= 1020 && minutes < 1260) return "晚餐";
  if (minutes >= 1320 || minutes < 300) return "宵夜";
  return "";
}

export function classifyEntry(text, type, timeValue = "", personalRule = null) {
  const content = String(text || "").trim().toLowerCase();
  if (!content) return null;
  if (personalRule) {
    return { category: personalRule.category, subcategory: personalRule.subcategory, label: "沿用你的選擇", personal: true };
  }
  if (type === "income") {
    if (content.includes("薪") || content.includes("打工")) return { category: "收入", subcategory: "薪資／打工", label: "依內容建議" };
    return { category: "收入", subcategory: content.includes("生活費") ? "生活費" : "其他", label: "收入分類" };
  }
  const match = KEYWORDS.find(function(entry) {
    return entry[0].some(function(word) { return content.includes(word.toLowerCase()); });
  });
  if (match) return { category: match[1], subcategory: match[2], label: "依內容建議" };
  if (FOOD_WORDS.some(function(word) { return content.includes(word.toLowerCase()); })) {
    const subcategory = mealPeriodAt(timeValue);
    return subcategory
      ? { category: "伙食費", subcategory: subcategory, label: "依消費時間建議" }
      : { category: "伙食費", subcategory: "", label: "請選擇餐別", needsMealChoice: true };
  }
  if (content.includes("薪") || content.includes("打工")) return { category: "收入", subcategory: "薪資／打工", label: "依內容建議" };
  return { category: "", subcategory: "", label: "請選擇分類" };
}
