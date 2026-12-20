/* Simulação de ordens: armazenamento + janela "Simular compra".
   Guarda as ordens no navegador (localStorage). Opcionalmente sincroniza com o ficheiro
   data/simulacoes.json do repositório no GitHub, através de um token pessoal, para as ordens
   serem as mesmas em todos os dispositivos. */
(function () {
  const LS_ORDERS = "sim.orders", LS_GH = "sim.github", FILE = "data/simulacoes.json";

  const lsGet = (k, d) => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } };
  const lsSet = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
  const b64enc = s => btoa(unescape(encodeURIComponent(s)));
  const b64dec = s => decodeURIComponent(escape(atob(s.replace(/\s/g, ""))));

  function guessRepo() {
    const m = location.hostname.match(/^([^.]+)\.github\.io$/i);
    const first = location.pathname.split("/").filter(Boolean)[0];
    return m && first && !first.endsWith(".html") ? { owner: m[1], repo: first } : { owner: "", repo: "" };
  }

  let sha = null; // versão do ficheiro no GitHub (necessária para gravar)

  const Store = {
    github() { return lsGet(LS_GH, null); },
    setGithub(cfg) { if (cfg && cfg.token) lsSet(LS_GH, cfg); else { try { localStorage.removeItem(LS_GH); } catch {} } sha = null; },
    guessRepo,
    mode() { return this.github() ? "github" : "local"; },

    async _gh(method, body) {
      const g = this.github();
      const url = `https://api.github.com/repos/${g.owner}/${g.repo}/contents/${FILE}`;
      const r = await fetch(method === "GET" ? url + "?ref=" + (g.branch || "main") + "&t=" + Date.now() : url, {
        method,
        headers: { Authorization: "Bearer " + g.token, Accept: "application/vnd.github+json", "Content-Type": "application/json" },
        body: body ? JSON.stringify(body) : undefined,
        cache: "no-store",
      });
      return r;
    },

    async load() {
      if (this.mode() === "github") {
        const r = await this._gh("GET");
        if (r.status === 404) { sha = null; return lsGet(LS_ORDERS, []); } // ficheiro ainda não existe: começa com as ordens locais
        if (!r.ok) throw new Error(`GitHub respondeu ${r.status}. Confirma o token e o repositório.`);
        const j = await r.json();
        sha = j.sha;
        const orders = JSON.parse(b64dec(j.content || "") || "[]");
        lsSet(LS_ORDERS, orders);
        return orders;
      }
      return lsGet(LS_ORDERS, []);
    },

    async save(orders, msg) {
      lsSet(LS_ORDERS, orders);
      if (this.mode() !== "github") return;
      const g = this.github();
      for (let attempt = 0; attempt < 2; attempt++) {
        if (sha === null && attempt === 0) { const r0 = await this._gh("GET"); if (r0.ok) sha = (await r0.json()).sha; }
        const body = { message: msg || "Simulação atualizada", content: b64enc(JSON.stringify(orders, null, 1)), branch: g.branch || "main" };
        if (sha) body.sha = sha;
        const r = await this._gh("PUT", body);
        if (r.ok) { sha = (await r.json()).content.sha; return; }
        if (r.status === 409 || r.status === 422) { sha = null; const r1 = await this._gh("GET"); if (r1.ok) sha = (await r1.json()).sha; continue; }
        throw new Error(`Não foi possível gravar no GitHub (${r.status}). A ordem ficou guardada neste navegador.`);
      }
      throw new Error("Conflito ao gravar no GitHub. Recarrega a página e tenta de novo.");
    },

    async add(order) {
      const orders = await this.load();
      orders.push(order);
      await this.save(orders, `Simulação: compra de ${order.qty} ${order.s}`);
      return orders;
    },

    async remove(id) {
      const all = await this.load();
      const removed = all.find(o => o.id === id), orders = all.filter(o => o.id !== id);
      await this.save(orders, `Simulação: removida ${removed ? removed.s : id}`);
      return orders;
    },
  };
  window.SimStore = Store;

  /* ---------- Janela "Simular compra" (usada na página Oportunidades) ---------- */
  const CSS = `
  .simdlg { border: 1px solid var(--border); border-radius: 14px; background: var(--surface); color: var(--ink); padding: 0; width: min(420px, calc(100vw - 24px)); }
  .simdlg::backdrop { background: rgba(0,0,0,.35); }
  .simdlg form { padding: 18px; display: grid; gap: 12px; }
  .simdlg h3 { margin: 0; font-size: 17px; }
  .simdlg .nm2 { color: var(--ink2); font-size: 13px; margin-top: -8px; }
  .simdlg .g2 { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
  .simdlg label { display: flex; flex-direction: column; gap: 3px; font-size: 12px; color: var(--ink2); }
  .simdlg input { font: inherit; font-size: 15px; color: var(--ink); background: var(--page); border: 1px solid var(--border); border-radius: 8px; padding: 7px 9px; width: 100%; }
  .simdlg .total { background: var(--wash); border-radius: 10px; padding: 10px 12px; display: flex; justify-content: space-between; align-items: baseline; }
  .simdlg .total b { font-size: 20px; font-variant-numeric: tabular-nums; }
  .simdlg .hint { font-size: 12px; color: var(--muted); }
  .simdlg .btns { display: flex; justify-content: flex-end; gap: 8px; }
  .simdlg button { font: inherit; font-size: 14px; border-radius: 8px; padding: 7px 14px; cursor: pointer; border: 1px solid var(--border); background: transparent; color: var(--ink); }
  .simdlg button.pri { background: var(--ink); color: var(--surface); border-color: var(--ink); }
  .simdlg .msg { font-size: 13px; }
  .simbtn { font: inherit; font-size: 11px; margin-left: 6px; padding: 1px 7px; border-radius: 999px; border: 1px solid var(--border); background: transparent; color: var(--ink2); cursor: pointer; vertical-align: 1px; }
  .simbtn:hover { color: var(--ink); border-color: var(--ink2); }
  .simtoast { position: fixed; left: 50%; bottom: 20px; transform: translateX(-50%); background: var(--ink); color: var(--surface); padding: 10px 16px; border-radius: 10px; font-size: 14px; z-index: 20; box-shadow: 0 6px 20px rgba(0,0,0,.2); }
  .simtoast a { color: inherit; font-weight: 700; margin-left: 8px; }`;

  const MK = () => window.Market || { id: "us", cur: "USD", sym: "$" };
  const money = (v, cur) => window.Market ? Market.money(v, 2, cur || MK().cur)
    : (v == null || !isFinite(v) ? "–" : "$" + v.toLocaleString("pt-PT", { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
  const todayIso = () => { const d = new Date(); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };

  function ensureCss() {
    if (!document.getElementById("simdlg-css")) { const st = document.createElement("style"); st.id = "simdlg-css"; st.textContent = CSS; document.head.appendChild(st); }
  }
  ensureCss(); // estilos do botão "Simular" e da janela, carregados logo à partida

  function openBuyDialog(stock) {
    ensureCss();
    let dlg = document.getElementById("simdlg");
    if (!dlg) { dlg = document.createElement("dialog"); dlg.id = "simdlg"; dlg.className = "simdlg"; document.body.appendChild(dlg); }
    dlg.innerHTML = `<form method="dialog">
      <h3>Simular compra · ${stock.s.replace(/\.LS$/, "")}</h3>
      <div class="nm2">${stock.n || ""}${stock.t ? ` · alvo médio ${money(stock.t)}` : ""}</div>
      <div class="g2">
        <label>Data de entrada<input type="date" id="sd-date" value="${todayIso()}" max="${todayIso()}" required></label>
        <label>Preço por ação (${MK().sym})<input type="number" id="sd-price" value="${stock.p}" min="0.01" step="0.01" required></label>
      </div>
      <div class="g2">
        <label>Nº de ações<input type="number" id="sd-qty" value="${Math.max(1, Math.floor(1000 / stock.p))}" min="0.0001" step="any" required></label>
        <label>Ou montante a investir (${MK().sym})<input type="number" id="sd-amt" min="0" step="any" placeholder="ex.: 1000"></label>
      </div>
      <div class="total"><span>Custo total (sem taxas)</span><b id="sd-total">–</b></div>
      <div class="hint">O montante arredonda para ações inteiras. O preço vem da última atualização dos dados. Se quiseres, ajusta-o para o preço de execução real.</div>
      <div class="msg" id="sd-msg"></div>
      <div class="btns"><button value="cancel" formnovalidate>Cancelar</button><button class="pri" id="sd-ok" value="ok">Guardar simulação</button></div>
    </form>`;
    const $ = id => dlg.querySelector("#" + id);
    const upd = () => { $("sd-total").textContent = money((+$("sd-qty").value || 0) * (+$("sd-price").value || 0)); };
    $("sd-amt").addEventListener("input", () => {
      const a = +$("sd-amt").value, p = +$("sd-price").value;
      if (a > 0 && p > 0) $("sd-qty").value = Math.floor(a / p);
      upd();
    });
    $("sd-qty").addEventListener("input", () => { $("sd-amt").value = ""; upd(); });
    $("sd-price").addEventListener("input", () => { const a = +$("sd-amt").value, p = +$("sd-price").value; if (a > 0 && p > 0) $("sd-qty").value = Math.floor(a / p); upd(); });
    upd();
    $("sd-ok").addEventListener("click", async e => {
      e.preventDefault();
      const qty = +$("sd-qty").value, price = +$("sd-price").value, date = $("sd-date").value;
      if (!(qty > 0) || !(price > 0) || !date) { $("sd-msg").textContent = "Preenche a data, o preço e um número de ações maior que zero."; return; }
      $("sd-ok").disabled = true; $("sd-msg").textContent = Store.mode() === "github" ? "A gravar no GitHub…" : "";
      const order = { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), s: stock.s, n: stock.n || stock.s, sec: stock.sec || "",
        date, price: Math.round(price * 100) / 100, qty, created: new Date().toISOString(), m: MK().id, cur: MK().cur };
      try {
        await Store.add(order);
        dlg.close();
        toast(`Simulação guardada: ${qty} × ${stock.s.replace(/\.LS$/, "")} = ${money(qty * price)}`);
      } catch (err) {
        $("sd-msg").textContent = err.message; $("sd-ok").disabled = false;
      }
    });
    dlg.showModal();
  }

  function toast(text) {
    const t = document.createElement("div"); t.className = "simtoast";
    t.innerHTML = `${text}<a href="simulacao.html">Ver simulação →</a>`;
    document.body.appendChild(t); setTimeout(() => t.remove(), 6000);
  }

  window.SimUI = { openBuyDialog };
})();
