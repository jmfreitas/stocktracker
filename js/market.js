/* Mercado escolhido (EUA ou Portugal): partilhado pelas três páginas.
   A escolha fica guardada no navegador; também se pode forçar com ?m=us ou ?m=pt no endereço. */
(function () {
  const ALL = {
    us: { id: "us", label: "EUA", cur: "USD", sym: "$", base: "data/",
          desc: "S&P 500 e Nasdaq 100",
          idx: [{ k: "SPX", n: "S&P 500", step: 100 }, { k: "NDX", n: "Nasdaq 100", step: 500 }],
          volNote: "" },
    pt: { id: "pt", label: "Portugal", cur: "EUR", sym: "€", base: "data/pt/",
          desc: "PSI (Euronext Lisboa)",
          idx: [{ k: "PSI", n: "PSI", step: 250 }, { k: "SX5E", n: "Euro Stoxx 50", step: 100 }],
          volNote: "Não há um índice de volatilidade português gratuito: usa-se o VIX americano como referência do sentimento global." },
  };
  const save = id => { try { localStorage.setItem("market", id); } catch {} };
  function pick() {
    const q = new URLSearchParams(location.search).get("m");
    if (q && ALL[q]) { save(q); return ALL[q]; }
    try { const v = localStorage.getItem("market"); if (v && ALL[v]) return ALL[v]; } catch {}
    return ALL.us;
  }
  const M = pick();

  const money = (v, d = 2, cur = M.cur) => {
    if (v == null || !isFinite(v)) return "–";
    const s = (cur === "EUR" ? "€" : "$");
    const n = Math.abs(v).toLocaleString("pt-PT", { minimumFractionDigits: d, maximumFractionDigits: d });
    return (v < 0 ? "−" : "") + (cur === "EUR" ? n + " " + s : s + n);
  };

  function renderSwitch() {
    const nav = document.querySelector("nav"); if (!nav || nav.querySelector(".mkt")) return;
    const st = document.createElement("style");
    st.textContent = `.mkt{display:inline-flex;border:1px solid var(--border);border-radius:999px;overflow:hidden;margin-left:auto}
      .mkt button{font:inherit;font-size:13px;border:0;background:transparent;color:var(--ink2);padding:5px 12px;cursor:pointer}
      .mkt button[aria-pressed="true"]{background:var(--s1);color:#fff}
      nav .pwa-btn{margin-left:0}`;
    document.head.appendChild(st);
    const box = document.createElement("span"); box.className = "mkt"; box.setAttribute("role", "group"); box.setAttribute("aria-label", "Mercado");
    box.innerHTML = Object.values(ALL).map(m => `<button data-m="${m.id}" aria-pressed="${m.id === M.id}">${m.label}</button>`).join("");
    box.addEventListener("click", e => {
      const b = e.target.closest("button"); if (!b || b.dataset.m === M.id) return;
      save(b.dataset.m);
      location.href = location.pathname + location.hash; // recarrega sem ?m=
    });
    nav.appendChild(box);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", renderSwitch); else renderSwitch();

  window.Market = { ...M, all: ALL, money };
})();
