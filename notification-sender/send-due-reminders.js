const admin = require("firebase-admin");
const webpush = require("web-push");
const VAPID_PUBLIC_KEY = "BG_4jYd2cUR5vb7Gul18T0mM6Y6S05ga1Rgqb8FW4-TQh9Bcfdh5u0Lthi9hV_FlhtROEsB0DvAz18QEZPLOmIk";
const MEALS = [
  { key: "breakfast", label: "早餐", subcategory: "早餐", timeField: "breakfastTime", sentDateField: "breakfastSentDate" },
  { key: "lunch", label: "午餐", subcategory: "午餐", timeField: "lunchTime", sentDateField: "lunchSentDate" },
  { key: "dinner", label: "晚餐", subcategory: "晚餐", timeField: "dinnerTime", sentDateField: "dinnerSentDate" }
];

const serviceAccount = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_JSON || "null");
if (!serviceAccount || !process.env.VAPID_PRIVATE_KEY) {
  throw new Error("Required sender credentials are missing.");
}

admin.initializeApp({ credential: admin.credential.cert(serviceAccount) });
const db = admin.firestore();
webpush.setVapidDetails(
  "https://brook96222-maker.github.io",
  VAPID_PUBLIC_KEY,
  process.env.VAPID_PRIVATE_KEY
);

function localParts(date, timeZone) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23"
  }).formatToParts(date);
  return Object.fromEntries(parts.map((part) => [part.type, part.value]));
}

async function main() {
  const now = new Date();
  const subscriptions = await db.collectionGroup("notificationSubscriptions")
    .where("enabled", "==", true)
    .get();
  let sent = 0;
  let skipped = 0;
  let expired = 0;

  for (const doc of subscriptions.docs) {
    const item = doc.data();
    const userRef = doc.ref.parent.parent;
    if (!userRef || !item.endpoint || !item.p256dh || !item.auth || !item.timezone) {
      skipped += 1;
      continue;
    }
    let current;
    try {
      current = localParts(now, item.timezone);
    } catch (_) {
      skipped += 1;
      continue;
    }
    const today = `${current.year}-${current.month}-${current.day}`;
    const currentMinutes = Number(current.hour) * 60 + Number(current.minute);
    const todaysEntries = await userRef.collection("transactions").where("date", "==", today).get();
    const recordedMeals = new Set(todaysEntries.docs
      .map((entry) => entry.data())
      .filter((entry) => entry.type === "expense" && entry.category === "伙食費")
      .map((entry) => entry.subcategory));
    const pendingUpdates = {};
    let subscriptionExpired = false;

    for (const meal of MEALS) {
      if (item[meal.sentDateField] === today) {
        skipped += 1;
        continue;
      }
      if (recordedMeals.has(meal.subcategory)) {
        pendingUpdates[meal.sentDateField] = today;
        skipped += 1;
        continue;
      }
      const time = item[meal.timeField];
      if (typeof time !== "string" || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) {
        skipped += 1;
        continue;
      }
      const [hour, minute] = time.split(":").map(Number);
      const elapsed = currentMinutes - (hour * 60 + minute);
      if (elapsed < 0 || elapsed > 10) {
        skipped += 1;
        continue;
      }

      const subscription = {
        endpoint: item.endpoint,
        keys: { p256dh: item.p256dh, auth: item.auth }
      };
      const message = JSON.stringify({
        title: meal.label + "後記帳提醒",
        body: "趁還記得時，記下剛才的" + meal.label + "花費吧。",
        url: "https://brook96222-maker.github.io/final-1218/"
      });
      try {
        await webpush.sendNotification(subscription, message, { TTL: 3600 });
        pendingUpdates[meal.sentDateField] = today;
        sent += 1;
      } catch (error) {
        if (error && (error.statusCode === 404 || error.statusCode === 410)) {
          await doc.ref.delete();
          expired += 1;
          subscriptionExpired = true;
          break;
        }
        console.error("Push delivery failed for one subscription:", error && error.statusCode || "unknown status");
        skipped += 1;
      }
    }
    if (!subscriptionExpired && Object.keys(pendingUpdates).length > 0) await doc.ref.update(pendingUpdates);
  }
  console.log(`Reminder run complete: sent=${sent}, skipped=${skipped}, expired=${expired}`);
}

main().catch((error) => {
  console.error("Reminder run failed:", error && error.message || "unknown error");
  process.exitCode = 1;
});
