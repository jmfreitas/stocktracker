/* Service worker: permite instalar a app, abre-a sem rede com os últimos dados vistos,
   e atualiza-a sozinha quando há uma versão nova (ver js/version.js).
   Tudo vem primeiro da rede, sem passar pela cache do navegador; a cópia guardada só é usada sem rede. */
importScripts("js/version.js");
const VERSION = "st-" + self.APP_VERSION;
const SHELL = ["./", "index.html", "oportunidades.html", "simulacao.html", "js/sim.js", "js/pwa.js", "js/market.js", "js/version.js",
  "manifest.json", "icons/icon-192.png", "icons/icon-512.png", "icons/apple-touch-icon.png"];
// dados guardados logo na instalação (se algum ainda não existir, é ignorado)
const DATA = ["data/market.json", "data/fundamentals.json", "data/history.json", "data/snapshots/index.json",
  "data/pt/market.json", "data/pt/fundamentals.json", "data/pt/history.json", "data/pt/snapshots/index.json"];

const fresh = url => new Request(url, { cache: "reload" }); // ignora a cache do navegador

self.addEventListener("install", e => {
  e.waitUntil(caches.open(VERSION)
    .then(c => c.addAll(SHELL.map(fresh)).then(() => Promise.all(DATA.map(u => c.add(fresh(u)).catch(() => {})))))
    .then(() => self.skipWaiting()));
});

self.addEventListener("activate", e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith("st-") && k !== VERSION).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener("message", e => {
  if (e.data === "version" && e.source) e.source.postMessage({ type: "version", version: self.APP_VERSION });
});

// a chave da cache ignora o "?v=..." que as páginas usam para evitar cópias antigas
const keyOf = url => { const u = new URL(url); u.search = ""; return u.toString(); };

self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return; // GitHub API, etc.: não mexer
  if (url.pathname.includes("/icons/")) {      // ícones: raramente mudam
    e.respondWith(caches.match(keyOf(req.url)).then(hit => hit || fetch(req)));
    return;
  }
  // rede primeiro, a validar com o servidor (no-cache); sem rede, a cópia guardada
  e.respondWith(
    fetch(req.url, { cache: "no-cache", credentials: "same-origin" }).then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(VERSION).then(c => c.put(keyOf(req.url), copy)); }
      return res;
    }).catch(async () =>
      (await caches.match(keyOf(req.url))) ||
      (req.mode === "navigate" ? caches.match(new URL("index.html", self.registration.scope).toString()) : undefined) ||
      new Response("Sem ligação e sem cópia guardada.", { status: 503, headers: { "Content-Type": "text/plain; charset=utf-8" } }))
  );
});
