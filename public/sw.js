self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("push", (e) => {
  const n = e.data ? e.data.json() : { title: "Zara Pata Karo", body: "Naya jawab aaya hai" };
  e.waitUntil(self.registration.showNotification(n.title, {
    body: n.body, tag: n.tag, data: { url: n.url || "/" }, icon: "/icon-192.png", badge: "/icon-192.png",
    requireInteraction: !!n.urgent, vibrate: n.urgent ? [300, 120, 300, 120, 300] : [120],
  }));
});
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const url = new URL((e.notification.data && e.notification.data.url) || "/", self.location.origin).href;
  e.waitUntil((async () => {
    const open = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    if (open[0]) { await open[0].navigate(url).catch(() => {}); return open[0].focus(); }
    return self.clients.openWindow(url);
  })());
});
