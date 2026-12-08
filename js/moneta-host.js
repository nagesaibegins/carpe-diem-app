// MONETA host — opens the director's MONETA finance app (moneta.html, its own design) as a full-screen
// layer over the Finance Building / plaza. Replaces the old glass console (dashboard.js), 2026-12-08.
// Room stations and Valerie open MONETA on the matching page:
//   Report Wall → Overview · Category Terminal → Budgets · Timeline Terminal → Transactions (calendar)
//   Vault / Stored Receipts → Transactions (list, with receipts) · Valerie's "Bills due?" → Bills
//
//   VILLAGE.openStation(name, { line, day })   (name: overview | categories | timeline | vault | bills | core)
//   VILLAGE.openDashboard({ tab, line })        (Valerie's See Report)
//   VILLAGE.closeDashboard()
// Data: moneta.html saves through VILLAGE.store; VILLAGE.ledger (js/ledger.js) reads the same record.

window.VILLAGE = window.VILLAGE || {};

(function () {
  const V = window.VILLAGE;
  const PAGES = {
    overview: ["overview"], categories: ["budgets"], timeline: ["transactions", "calendar"],
    vault: ["transactions", "list"], bills: ["bills"], reports: ["reports"], savings: ["savings"]
  };
  let host = null, frame = null, ready = null, lastFocus = null;

  function build() {
    host = document.createElement("div");
    host.className = "mn-host";
    host.hidden = true;
    host.innerHTML = `<iframe class="mn-frame" src="moneta.html?v=202612082134" title="MONETA: your money space"></iframe>`;
    document.body.appendChild(host);
    frame = host.querySelector("iframe");
    ready = new Promise((res) => frame.addEventListener("load", res, { once: true }));
  }
  // MONETA's own window (null until loaded)
  const win = () => { try { return frame && frame.contentWindow && frame.contentWindow.monetaOpen ? frame.contentWindow : null; } catch (e) { return null; } };

  V.openStation = async function (name, opts) {
    if (name === "core" && V.openCore) return V.openCore();
    opts = opts || {};
    if (!host) build();
    lastFocus = document.activeElement;
    host.hidden = false;
    document.body.classList.add("dashing", "mn-open");
    await ready;
    const w = win();
    if (!w) return;
    const [page, view] = PAGES[name] || PAGES.overview;
    w.monetaOpen(opts.day ? "transactions" : page, { view, day: opts.day, line: opts.line });
    frame.focus();
  };
  V.openDashboard = (opts) => V.openStation((opts && opts.tab) || "overview", opts);
  V.closeDashboard = function () {
    if (!host || host.hidden) return;
    host.hidden = true;
    document.body.classList.remove("dashing", "mn-open");
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  };
  // something else changed the ledger (Valerie, the phone panel, the cloud): MONETA reloads if its copy is stale
  if (V.ledger) V.ledger.on(() => { const w = win(); if (w && w.monetaReload) w.monetaReload(); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && host && !host.hidden) V.closeDashboard(); });
})();
