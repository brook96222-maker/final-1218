const admin = require("firebase-admin");
const webpush = require("web-push");
const VAPID_PUBLIC_KEY = "BG_4jYd2cUR5vb7Gul18T0mM6Y6S05ga1Rgqb8FW4-TQh9Bcfdh5u0Lthi9hV_FlhtROEsB0DvAz18QEZPLOmIk";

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
    if (!userRef || !item.endpoint || !item.p256dh || !item.auth || !item.timezone || !item.reminderTime) {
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
    if (item.lastSentDate === today) {
      skipped += 1;
      continue;
    }
    const currentMinutes = Number(current.hour) * 60 + Number(current.minute);
    const [hour, minute] = item.reminderTime.split(":").map(Number);
    const targetMinutes = hour * 60 + minute;
    const elapsed = currentMinutes - targetMinutes;
    if (elapsed < 0 || elapsed > 10) {
      skipped += 1;
      continue;
    }

    const todaysEntries = await userRef.collection("transactions").where("date", "==", today).limit(1).get();
    if (!todaysEntries.empty) {
      await doc.ref.update({ lastSentDate: today });
      skipped += 1;
      continue;
    }

    const subscription = {
      endpoint: item.endpoint,
      keys: { p256dh: item.p256dh, auth: item.auth }
    };
    const message = JSON.stringify({
      title: "花惹發記帳提醒",
      body: "今天還沒記帳，有空時記下一筆，讓花園繼續成長。",
      url: "https://brook96222-maker.github.io/final-1218/"
    });
    try {
      await webpush.sendNotification(subscription, message, { TTL: 3600 });
      await doc.ref.update({ lastSentDate: today });
      sent += 1;
    } catch (error) {
      if (error && (error.statusCode === 404 || error.statusCode === 410)) {
        await doc.ref.delete();
        expired += 1;
      } else {
        console.error("Push delivery failed for one subscription:", error && error.statusCode || "unknown status");
        skipped += 1;
      }
    }
  }
  console.log(`Reminder run complete: sent=${sent}, skipped=${skipped}, expired=${expired}`);
}

main().catch((error) => {
  console.error("Reminder run failed:", error && error.message || "unknown error");
  process.exitCode = 1;
});
