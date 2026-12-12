// Chaque version est téléchargée en entier, puis remplace la précédente d'un seul coup :
// les fichiers de deux versions ne se mélangent jamais. Changer VERSION à chaque mise en ligne.
const VERSION = "2";
const CACHE = `cent-arrets-${VERSION}`;
const FILES = ["./", "style.css", "manifest.webmanifest", "js/main.js", "js/ui.js", "js/views.js", "js/session.js", "js/games.js", "js/runner.js",
  "js/store.js", "js/srs.js", "js/quiz.js", "data/index.js", "data/decisions-1.js", "data/decisions-2.js", "data/fils.js", "data/cas.js",
  "icons/icon-180.png", "icons/icon-192.png", "icons/icon-512.png"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE)
    .then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: "reload" }))))
    .then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k.startsWith("cent-arrets-") && k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin || url.pathname.endsWith(".ics")) return;
  e.respondWith(caches.open(CACHE).then(async (cache) =>
    (await cache.match(e.request.mode === "navigate" ? "./" : e.request, { ignoreSearch: true })) || fetch(e.request)));
});
