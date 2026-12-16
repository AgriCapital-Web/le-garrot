importScripts("https://progressier.app/i850nzwqxAQXCkTtqbYg/sw.js");
const CACHE_NAME = "le-garrot-app-v8";
const APP_SHELL = ["/", "/login", "/manifest.webmanifest", "/offline.html", "/logo-le-garrot.png", "/favicon.svg", "/pwa-icon-192.png", "/pwa-icon-512.png", "/pwa-icon-maskable-512.png"];
self.addEventListener("install", (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    await Promise.all(APP_SHELL.map((path) => cache.add(path).catch(() => undefined)));
    await self.skipWaiting();
  })());
});
self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((key) => key.startsWith("le-garrot-") && key !== CACHE_NAME).map((key) => caches.delete(key)));
    await self.clients.claim();
  })());
});
self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin || url.pathname.startsWith("/api/")) return;
  if (request.mode === "navigate") {
    event.respondWith((async () => {
      try {
        const response = await fetch(request);
        if (response.ok) {
          const cache = await caches.open(CACHE_NAME);
          await cache.put(request, response.clone());
          if (url.pathname === "/login" || url.pathname === "/") await cache.put(url.pathname, response.clone());
        }
        return response;
      } catch {
        const cache = await caches.open(CACHE_NAME);
        return (await cache.match(request)) || (await cache.match("/login")) || (await cache.match("/")) || (await cache.match("/offline.html"));
      }
    })());
    return;
  }
  const isAppAsset = url.pathname.startsWith("/assets/") || /\.(?:js|css|woff2?|png|jpe?g|webp|svg|ico)$/i.test(url.pathname);
  if (!isAppAsset) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    try {
      const response = await fetch(request);
      if (response.ok && response.type === "basic") await cache.put(request, response.clone());
      return response;
    } catch {
      return (await cache.match(request)) || new Response("", { status: 504, statusText: "Ressource indisponible hors connexion" });
    }
  })());
});
self.addEventListener("push", (event) => {
  let payload = {};
  try { payload = event.data ? event.data.json() : {}; } catch { payload = { body: event.data?.text() || "" }; }
  event.waitUntil(self.registration.showNotification(payload.title || "LE GARROT", {
    body: payload.body || "Vous avez une nouvelle notification.",
    icon: "/pwa-icon-192.png", badge: "/pwa-icon-maskable-512.png",
    data: { url: payload.url || "/me" }, tag: payload.tag || "le-garrot-notification", renotify: false,
  }));
});
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const target = new URL(event.notification.data?.url || "/me", self.location.origin).href;
  event.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clients) => {
    const existing = clients.find((client) => "focus" in client);
    if (existing) { existing.navigate(target); return existing.focus(); }
    return self.clients.openWindow(target);
  }));
});
