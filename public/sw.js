const CACHE = "agriconnect-public-v1";
const offlinePage = "/offline.html";
const publicAssets = new Set([
  offlinePage, "/inter-latin.woff2", "/agriconnect.svg", "/favicon.ico", "/pwa/apple-touch-icon.png",
  "/pwa/icon-192.png", "/pwa/icon-512.png", "/pwa/maskable-512.png",
]);

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll([...publicAssets])));
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter((name) => name.startsWith("agriconnect-public-") && name !== CACHE)
      .map((name) => caches.delete(name)));
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;

  if (url.pathname.startsWith("/api/")) {
    event.respondWith(fetch(request, { cache: "no-store" }));
    return;
  }

  if (request.mode === "navigate") {
    event.respondWith(fetch(request, { cache: "no-store" }).catch(() => caches.open(CACHE).then((cache) => cache.match(offlinePage))));
    return;
  }

  // Dynamic routes, RSC payloads, and commands pass straight to the network.
  if (url.search || !publicAssets.has(url.pathname)) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    return (await cache.match(url.pathname)) ?? fetch(request);
  })());
});
