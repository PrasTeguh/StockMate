const CACHE_NAME = "stockmate-shell-v1";
const APP_SHELL = ["/", "/styles.css", "/manifest.webmanifest", "/icons/stockmate.svg", "/js/app.js", "/js/router.js", "/js/components.js", "/js/theme.js", "/js/auth-screen.js", "/js/auth-client.js", "/js/auth-validation.js", "/js/api-client.js", "/js/inventory-screen.js", "/js/inventory-validation.js", "/js/inventory-api.js"];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((key) => key.startsWith("stockmate-shell-") && key !== CACHE_NAME).map((key) => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;
  if (url.pathname === "/api" || url.pathname.startsWith("/api/")) return;

  const isStaticAsset = /\.(?:css|js|webmanifest|svg|png|jpg|jpeg|webp|woff2?)$/i.test(url.pathname);
  const isAppNavigation = request.mode === "navigate";
  if (!isStaticAsset && !isAppNavigation) return;

  if (isAppNavigation) {
    event.respondWith(fetch(request).catch(async () => (await caches.match("/")) || Response.error()));
    return;
  }

  event.respondWith(
    caches.match(request).then((cached) => cached || fetch(request).then((response) => {
      if (response.ok && response.type === "basic") {
        const copy = response.clone();
        caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
      }
      return response;
    }))
  );
});
