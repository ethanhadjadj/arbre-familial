/* Garde seulement la coquille de l'app. Les données familiales ne sont jamais mises en cache. */
const V = "v6", SHELL = ["./", "index.html", "style.css", "main.js", "arbre.js", "config.js", "icon.svg"];
addEventListener("install", e => e.waitUntil(caches.open(V).then(c => c.addAll(SHELL)).then(() => skipWaiting())));
addEventListener("activate", e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== V).map(x => caches.delete(x))))));
addEventListener("fetch", e => {
  if (e.request.method !== "GET" || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request).catch(() => caches.match(e.request, { ignoreSearch: true })));
});
