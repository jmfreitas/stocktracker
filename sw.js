/* Service worker: permite instalar a app e abri-la sem rede com os últimos dados vistos.
   Páginas e dados (data/*.json): primeiro a rede, para estarem sempre atualizados; sem rede, usa a cópia guardada.
   Restantes ficheiros (scripts, ícones): usa a cópia guardada e atualiza-a em segundo plano.
   Ao alterar ficheiros da app, sobe a versão abaixo para forçar a atualização. */
const VERSION = "st-v2";
const SHELL = ["./", "index.html", "oportunidades.html", "simulacao.html", "js/sim.js", "js/pwa.js", "js/market.js",
  "manifest.json", "icons/icon-192.png", "icons/icon-512.png", "icons/apple-touch-icon.png"];

// dados guardados logo na instalação (se algum ainda não existir, é ignorado)
const DATA = ["data/market.json", "data/fundamentals.json", "data/history.json", "data/snapshots/index.json",
  "data/pt/market.json", "data/pt/fundamentals.json", "data/pt/history.json", "data/pt/snapshots/index.json"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(VERSION)
    .then(c => c.addAll(SHELL).then(() => Promise.all(DATA.map(u => c.add(u).catch(() => {})))))
    .then(() => self.skipWaiting()));
});

self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

// a chave da cache ignora o "?v=..." que as páginas usam para evitar cópias antigas
const keyOf = req => { const u = new URL(req.url); u.search = ""; return u.toString(); };

self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return; // GitHub API, etc.: não mexer

  const fresh = req.mode === "navigate" || url.pathname.endsWith(".html") || url.pathname.includes("/data/");
  if (fresh) {
    e.respondWith(
      fetch(req).then(res => {
        if (res.ok) { const copy = res.clone(); caches.open(VERSION).then(c => c.put(keyOf(req), copy)); }
        return res;
      }).catch(async () =>
        (await caches.match(keyOf(req))) ||
        (req.mode === "navigate" ? caches.match(new URL("index.html", self.registration.scope).toString()) : undefined) ||
        new Response("Sem ligação e sem cópia guardada.", { status: 503, headers: { "Content-Type": "text/plain; charset=utf-8" } }))
    );
  } else {
    e.respondWith(caches.match(keyOf(req)).then(hit => {
      const net = fetch(req).then(res => { if (res.ok) { const copy = res.clone(); caches.open(VERSION).then(c => c.put(keyOf(req), copy)); } return res; });
      return hit || net;
    }));
  }
});
