// Service worker van Live Quran Translator: maakt de app bruikbaar zonder internet.
// - App en vertalingen: eerst het netwerk (zodat een nieuwe versie direct verschijnt), anders de bewaarde kopie.
// - Model, referentie en rekenbibliotheken (/tilawa/, /vendor/): eerst de bewaarde kopie; die veranderen alleen met een nieuwe VERSION.
// - Testopnames (/test/) worden niet bewaard.
const VERSION = "lqt-1";
const SHELL = ["./", "app.mjs", "volg.mjs", "sadjda.mjs", "atlas.svg", "manifest.webmanifest", "icon-192.png", "icon-512.png", "data/nl.json", "data/en.json", "data/words.json",
  "soeras.mjs", "letters/literata.woff2", "letters/inter.woff2", "letters/BouazziMaghribi-Regular.ttf"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin || url.pathname.includes("/test/") || e.request.headers.has("range")) return;
  const heavy = url.pathname.includes("/tilawa/") || url.pathname.includes("/vendor/");
  e.respondWith((async () => {
    const cache = await caches.open(VERSION);
    const hit = await cache.match(e.request, { ignoreSearch: true });
    if (heavy && hit) return hit;
    try {
      const res = await fetch(e.request);
      if (res.status === 200) cache.put(e.request, res.clone()).catch(() => {});
      return res;
    } catch (err) {
      if (hit) return hit;
      throw err;
    }
  })());
});
