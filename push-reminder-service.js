import { getFirebaseCore } from "./firebase-core.js?v=final-firebase-core-1";
import { firebaseConfig } from "./firebase-config.js?v=push-reminders-v1";

const DEVICE_ID_KEY = "huarefa.pushReminder.deviceId.v1";

function base64UrlToBytes(value) {
  const padded = value + "=".repeat((4 - value.length % 4) % 4);
  const binary = atob(padded.replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(binary, (character) => character.charCodeAt(0));
}

function getDeviceId() {
  let id = localStorage.getItem(DEVICE_ID_KEY);
  if (!id) {
    id = crypto.randomUUID();
    localStorage.setItem(DEVICE_ID_KEY, id);
  }
  return id;
}

const MEAL_KEYS = ["breakfast", "lunch", "dinner"];

function subscriptionData(subscription, times, previous = {}) {
  const value = subscription.toJSON();
  return {
    endpoint: value.endpoint,
    p256dh: value.keys.p256dh,
    auth: value.keys.auth,
    breakfastTime: times.breakfast,
    lunchTime: times.lunch,
    dinnerTime: times.dinner,
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || "Asia/Taipei",
    enabled: true,
    breakfastSentDate: previous.breakfastSentDate || previous.lastSentDate || "",
    lunchSentDate: previous.lunchSentDate || previous.lastSentDate || "",
    dinnerSentDate: previous.dinnerSentDate || previous.lastSentDate || ""
  };
}

export async function createPushReminderService(userId) {
  if (!userId) throw new TypeError("Push reminders need a signed-in user.");
  const { app, firestoreSdk } = await getFirebaseCore();
  const db = firestoreSdk.getFirestore(app);
  const deviceRef = firestoreSdk.doc(db, "users", userId, "notificationSubscriptions", getDeviceId());

  async function registration() {
    if (!("Notification" in window)) throw new Error("這個瀏覽器不支援通知功能。 ");
    if (!("serviceWorker" in navigator) || !("PushManager" in window)) {
      throw new Error("這個瀏覽器不支援背景推播，請改用最新版 Chrome、Edge 或 Android Chrome。 ");
    }
    if (!firebaseConfig.webPushVapidPublicKey) throw new Error("推播金鑰尚未設定，請稍後再試。 ");
    const permission = Notification.permission === "default"
      ? await Notification.requestPermission()
      : Notification.permission;
    if (permission !== "granted") throw new Error("你尚未允許這個網站傳送通知；請在瀏覽器網站設定中開啟通知權限。 ");
    const worker = await navigator.serviceWorker.register("./push-service-worker.js?v=push-reminders-v1", { scope: "./" });
    await navigator.serviceWorker.ready;
    let subscription = await worker.pushManager.getSubscription();
    if (!subscription) {
      subscription = await worker.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: base64UrlToBytes(firebaseConfig.webPushVapidPublicKey)
      });
    }
    return subscription;
  }

  return {
    getSettings: async function() {
      const snapshot = await firestoreSdk.getDoc(deviceRef);
      return snapshot.exists() ? snapshot.data() : null;
    },
    enable: async function(times) {
      if (!times || MEAL_KEYS.some((key) => !/^([01]\d|2[0-3]):[0-5]\d$/.test(times[key] || ""))) {
        throw new Error("請為早餐、午餐和晚餐選擇有效的提醒時間。 ");
      }
      const subscription = await registration();
      const existing = await firestoreSdk.getDoc(deviceRef);
      const previous = existing.exists() ? existing.data() : {};
      if (existing.exists() && !previous.breakfastTime) await firestoreSdk.deleteDoc(deviceRef);
      await firestoreSdk.setDoc(deviceRef, subscriptionData(subscription, times, previous));
      return true;
    },
    disable: async function() {
      const snapshot = await firestoreSdk.getDoc(deviceRef);
      if (snapshot.exists()) await firestoreSdk.updateDoc(deviceRef, { enabled: false });
      return true;
    }
  };
}
