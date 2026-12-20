/* Regista o service worker, verifica atualizações (ao abrir, ao voltar à app e a cada 30 min),
   recarrega quando chega uma versão nova, mostra a versão no fundo da página e o botão "Instalar app". */
(function () {
  const PAGE_VERSION = self.APP_VERSION || "?"; // de js/version.js, carregado antes deste ficheiro
  const css = `.pwa-btn{font:inherit;font-size:13px;border:1px solid var(--border);border-radius:999px;padding:5px 12px;background:transparent;color:var(--ink);cursor:pointer}
  .pwa-tip,.pwa-bar{position:fixed;left:50%;bottom:16px;transform:translateX(-50%);max-width:360px;background:var(--surface);color:var(--ink);border:1px solid var(--border);border-radius:12px;padding:12px 14px;font-size:14px;box-shadow:0 8px 24px rgba(0,0,0,.18);z-index:30}
  .pwa-tip button.x{float:right;font:inherit;border:0;background:none;color:var(--ink2);cursor:pointer;margin-left:8px}
  .pwa-bar{display:flex;gap:12px;align-items:center}
  .pwa-bar button{font:inherit;font-size:13px;border:0;border-radius:8px;padding:6px 12px;background:var(--ink);color:var(--surface);cursor:pointer}
  .appver{max-width:1180px;margin:-36px auto 24px;padding:0 16px;font-size:12px;color:var(--muted)}
  .appver button{font:inherit;font-size:12px;border:0;background:none;color:var(--ink2);text-decoration:underline;cursor:pointer;padding:0}`;
  const st = document.createElement("style"); st.textContent = css; document.head.appendChild(st);
  const onReady = fn => document.readyState === "loading" ? document.addEventListener("DOMContentLoaded", fn) : fn();

  /* ---------- versão no fundo da página ---------- */
  let verEl;
  onReady(() => {
    verEl = document.createElement("div"); verEl.className = "appver";
    verEl.innerHTML = `Versão ${PAGE_VERSION} · <button type="button">Verificar atualizações</button> <span></span>`;
    document.body.appendChild(verEl);
    verEl.querySelector("button").onclick = manualCheck;
    try { if (sessionStorage.getItem("pwa.updated")) { sessionStorage.removeItem("pwa.updated"); toast(`App atualizada para a versão ${PAGE_VERSION}.`); } } catch {}
  });
  const say = t => { if (verEl) verEl.querySelector("span").textContent = t; };

  function toast(text, action) {
    document.querySelectorAll(".pwa-bar").forEach(e => e.remove());
    const b = document.createElement("div"); b.className = "pwa-bar";
    b.innerHTML = `<span>${text}</span>${action ? `<button type="button">${action.label}</button>` : ""}`;
    if (action) b.querySelector("button").onclick = action.fn;
    document.body.appendChild(b);
    if (!action) setTimeout(() => b.remove(), 5000);
  }

  /* ---------- service worker e atualizações ---------- */
  let reg = null;
  const hadController = "serviceWorker" in navigator && !!navigator.serviceWorker.controller;
  let reloading = false;
  function reloadNow() {
    if (reloading) return; reloading = true;
    try { sessionStorage.setItem("pwa.updated", "1"); } catch {}
    location.reload();
  }

  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("sw.js", { updateViaCache: "none" }).then(r => {
      reg = r;
      const check = () => r.update().catch(() => {});
      setInterval(check, 30 * 60 * 1000);
      document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") check(); });
    }).catch(() => {});

    // uma versão nova assumiu o controlo: recarregar (se estiveres a preencher algo, pergunta primeiro)
    navigator.serviceWorker.addEventListener("controllerchange", () => {
      if (!hadController) return; // primeira instalação: a página já é a atual
      const busy = document.querySelector("dialog[open]") || (document.activeElement && /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName));
      if (busy) toast("Há uma versão nova da app.", { label: "Atualizar", fn: reloadNow });
      else reloadNow();
    });
    navigator.serviceWorker.addEventListener("message", e => {
      if (e.data && e.data.type === "version" && e.data.version !== PAGE_VERSION) say(`(a app instalada tem a ${e.data.version})`);
    });
    navigator.serviceWorker.ready.then(r => r.active && r.active.postMessage("version")).catch(() => {});
  }

  async function manualCheck() {
    if (!reg) { say("— a atualizar…"); location.reload(); return; }
    say("— a verificar…");
    try {
      await reg.update();
      if (reg.installing || reg.waiting) { say("— versão nova encontrada, a instalar…"); return; } // controllerchange recarrega
      const r = await fetch("js/version.js", { cache: "no-store" });
      const m = (await r.text()).match(/APP_VERSION\s*=\s*"([^"]+)"/);
      if (m && m[1] !== PAGE_VERSION) { say("— versão nova encontrada, a recarregar…"); reloadNow(); }
      else say("— já tens a versão mais recente.");
    } catch { say("— sem ligação."); }
  }

  /* ---------- botão "Instalar app" ---------- */
  const standalone = matchMedia("(display-mode: standalone)").matches || navigator.standalone;
  if (standalone) return;
  const addBtn = (label, onClick) => {
    const nav = document.querySelector("nav"); if (!nav || nav.querySelector(".pwa-btn")) return;
    const b = document.createElement("button"); b.className = "pwa-btn"; b.textContent = label; b.onclick = onClick;
    nav.appendChild(b); return b;
  };
  let deferred = null;
  addEventListener("beforeinstallprompt", e => {
    e.preventDefault(); deferred = e;
    onReady(() => {
      const b = addBtn("⤓ Instalar app", async () => {
        deferred.prompt(); const r = await deferred.userChoice; deferred = null;
        if (r.outcome === "accepted") b.remove();
      });
    });
  });
  addEventListener("appinstalled", () => { const b = document.querySelector(".pwa-btn"); if (b) b.remove(); });
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  if (ios) onReady(() => addBtn("⤓ Instalar app", () => {
    if (document.querySelector(".pwa-tip")) return;
    const t = document.createElement("div"); t.className = "pwa-tip";
    t.innerHTML = `<button class="x" aria-label="Fechar">✕</button>No Safari, toca em <b>Partilhar</b> (o quadrado com a seta) e depois em <b>Adicionar ao ecrã principal</b>.`;
    t.querySelector("button").onclick = () => t.remove(); document.body.appendChild(t);
  }));
})();
