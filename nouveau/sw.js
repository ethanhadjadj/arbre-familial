/* Garde seulement le code de l'app. Les données familiales ne passent jamais par ici. */
const V = "arbre-2";
addEventListener("install", () => skipWaiting());
addEventListener("activate", e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== V).map(x => caches.delete(x)))).then(() => clients.claim())));
addEventListener("fetch", e => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin) return;
  const garder = r => { if (r.ok) { const c = r.clone(); e.waitUntil(caches.open(V).then(x => x.put(e.request, c))); } return r; };
  if (u.pathname.includes("/assets/")) e.respondWith(caches.match(e.request).then(r => r || fetch(e.request).then(garder)));
  else e.respondWith(fetch(e.request).then(garder).catch(() => caches.match(e.request, { ignoreSearch: true })));
});
