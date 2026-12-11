self.addEventListener("push", function(event) {
  let payload = {};
  try { payload = event.data ? event.data.json() : {}; } catch (_) {}
  const title = payload.title || "花惹發記帳提醒";
  const options = {
    body: payload.body || "今天還沒記帳，有空時記下一筆吧。",
    icon: "./favicon.svg?v=finance-garden-mark-4",
    badge: "./favicon.svg?v=finance-garden-mark-4",
    tag: "huarefa-daily-ledger-reminder",
    renotify: false,
    data: { url: payload.url || "./" }
  };
  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener("notificationclick", function(event) {
  event.notification.close();
  const target = new URL(event.notification.data && event.notification.data.url || "./", self.location.origin).href;
  event.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(async function(clients) {
    for (const client of clients) {
      if (client.url.startsWith(self.location.origin) && "focus" in client) {
        if ("navigate" in client) await client.navigate(target);
        return client.focus();
      }
    }
    return self.clients.openWindow ? self.clients.openWindow(target) : undefined;
  }));
});
