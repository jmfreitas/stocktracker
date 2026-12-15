/* Regista o service worker e mostra um botão "Instalar app" quando o navegador o permite. */
(function () {
  if ("serviceWorker" in navigator) {
    addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(() => {}));
  }
  const standalone = matchMedia("(display-mode: standalone)").matches || navigator.standalone;
  if (standalone) return;

  const css = `.pwa-btn{font:inherit;font-size:13px;border:1px solid var(--border);border-radius:999px;padding:5px 12px;background:transparent;color:var(--ink);cursor:pointer;margin-left:auto}
  .pwa-tip{position:fixed;left:50%;bottom:16px;transform:translateX(-50%);max-width:340px;background:var(--surface);color:var(--ink);border:1px solid var(--border);border-radius:12px;padding:12px 14px;font-size:14px;box-shadow:0 8px 24px rgba(0,0,0,.18);z-index:30}
  .pwa-tip button{float:right;font:inherit;border:0;background:none;color:var(--ink2);cursor:pointer;margin-left:8px}`;
  const addBtn = (label, onClick) => {
    const nav = document.querySelector("nav"); if (!nav || nav.querySelector(".pwa-btn")) return;
    const st = document.createElement("style"); st.textContent = css; document.head.appendChild(st);
    const b = document.createElement("button"); b.className = "pwa-btn"; b.textContent = label; b.onclick = onClick;
    nav.appendChild(b); return b;
  };

  // Chrome, Edge, Android: instalação direta
  let deferred = null;
  addEventListener("beforeinstallprompt", e => {
    e.preventDefault(); deferred = e;
    const b = addBtn("⤓ Instalar app", async () => {
      deferred.prompt(); const r = await deferred.userChoice; deferred = null;
      if (r.outcome === "accepted") b.remove();
    });
  });
  addEventListener("appinstalled", () => { const b = document.querySelector(".pwa-btn"); if (b) b.remove(); });

  // iPhone/iPad (Safari): não há botão automático, mostra instruções
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  if (ios) addEventListener("DOMContentLoaded", () => addBtn("⤓ Instalar app", () => {
    if (document.querySelector(".pwa-tip")) return;
    const t = document.createElement("div"); t.className = "pwa-tip";
    t.innerHTML = `<button aria-label="Fechar">✕</button>No Safari, toca em <b>Partilhar</b> (o quadrado com a seta) e depois em <b>Adicionar ao ecrã principal</b>.`;
    t.querySelector("button").onclick = () => t.remove(); document.body.appendChild(t);
  }));
})();
