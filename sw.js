// Service worker : affiche les notifications push, rien d'autre (pas de cache, pas de données).
self.addEventListener("push", e => {
  let d = {}; try { d = e.data.json(); } catch {}
  e.waitUntil(self.registration.showNotification(d.title || "停车守护", { body: d.body || "", icon: "icon-192.png", badge: "icon-192.png", tag: "parking", renotify: true, requireInteraction: true }));
});
self.addEventListener("notificationclick", e => {
  e.notification.close();
  e.waitUntil(clients.matchAll({ type: "window" }).then(l => l.length ? l[0].focus() : clients.openWindow("./")));
});
