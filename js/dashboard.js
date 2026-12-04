// Finance console — one glass overlay with four tabs. Each room station opens its tab:
//   Report Wall → Overview · Category Terminal → Categories · Timeline Terminal → Timeline
//   Vault / Stored Receipts → Vault          (Holo pad → Budget core readout, js/finance-screens.js)
// The quick log sits under the tabs on every tab. Month picker drives Overview / Categories / Vault.
//
//   VILLAGE.openStation("overview" | "categories" | "timeline" | "vault", { line })
//   VILLAGE.openDashboard({ tab, line })   (same thing; used by Valerie's "See Report")
//   VILLAGE.closeDashboard()

window.VILLAGE = window.VILLAGE || {};

(function () {
  const V = window.VILLAGE;
  const L = V.ledger;
  const money = (v) => V.money(v);
  const esc = (s) => V.esc(s);
  const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const MONTH_FULL = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  const DOW = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const TABS = [["overview", "Overview"], ["categories", "Categories"], ["timeline", "Timeline"], ["vault", "Vault"]];
  const calm = () => document.body.classList.contains("calm");
  const now = new Date();
  const sum = (arr) => arr.reduce((a, e) => a + e.amount, 0);
  const daysIn = (y, m) => new Date(y, m + 1, 0).getDate();

  // ---------- state ----------
  let Y = now.getFullYear(), M = now.getMonth();
  let tab = "overview", chartMode = "monthly";
  let editing = null, confirmDel = null, selCat = null, vaultAll = false;
  const tl = { q: "", cat: "", pay: "", rec: "", year: "", sort: "date", dir: -1, limit: 150 };
  let lastFocus = null;

  // ---------- DOM ----------
  const back = document.createElement("div");
  back.className = "cx-backdrop";
  back.hidden = true;
  back.innerHTML = `
  <section class="cx" role="dialog" aria-modal="true" aria-labelledby="cxTitle">
    <span class="cx-scan" aria-hidden="true"></span>
    <header class="cx-head">
      <h2 id="cxTitle"><span class="cx-mark"></span>Finance Tower <em>// ledger</em></h2>
      <nav class="cx-tabs" role="tablist" aria-label="Console views">
        ${TABS.map(([k, n]) => `<button role="tab" data-tab="${k}" aria-selected="false">${n}</button>`).join("")}
        <span class="cx-tabline" aria-hidden="true"></span>
      </nav>
      <div class="cx-month">
        <button class="cx-ic" data-m="-1" aria-label="Previous month">‹</button>
        <strong class="cx-mlabel"></strong>
        <button class="cx-ic" data-m="1" aria-label="Next month">›</button>
      </div>
      <div class="cx-tools">
        <button class="cx-tool" data-act="caps">Caps</button>
        <button class="cx-tool" data-act="export">Export</button>
        <label class="cx-tool">Import<input type="file" accept="application/json,.json" hidden></label>
        <button class="cx-close" aria-label="Close console">✕</button>
      </div>
    </header>

    <div class="cx-log"><div class="cx-loghost"></div></div>
    <div class="cx-toast" hidden><img alt=""><p></p></div>

    <main class="cx-body">
      <!-- OVERVIEW -->
      <section class="cx-pane" data-pane="overview" role="tabpanel">
        <div class="ov-grid">
          <aside class="glass ov-cats an"><h3>Top spending <span class="cx-sub ov-sub"></span></h3><div class="ov-catlist"></div></aside>
          <div class="ov-main">
            <div class="ov-hero an"></div>
            <div class="ov-mid">
              <div class="glass ov-chart an">
                <div class="cx-h"><h3>Spending over <span class="ov-cyear"></span></h3>
                  <div class="cx-seg" role="group" aria-label="Chart period"><button data-mode="weekly">Weekly</button><button data-mode="monthly">Monthly</button></div></div>
                <div class="cx-plot"><svg></svg><div class="cx-tip" hidden></div></div>
              </div>
              <div class="glass ov-val an">
                <div class="ov-vtop"><img alt="Valerie"><p><b>Valerie</b><span>Finance Director</span></p></div>
                <p class="ov-vline"></p>
              </div>
            </div>
            <div class="glass ov-recent an">
              <div class="cx-h"><h3>Recent entries</h3><button class="cx-link" data-goto="timeline">Full timeline →</button></div>
              <ul class="ov-reclist"></ul>
            </div>
          </div>
        </div>
      </section>

      <!-- CATEGORIES -->
      <section class="cx-pane" data-pane="categories" role="tabpanel" hidden>
        <div class="ct-grid">
          <div class="glass ct-donut an"><h3>Share of <span class="ct-mname"></span></h3><div class="ct-dwrap"><svg></svg><div class="cx-tip" hidden></div></div></div>
          <div class="glass ct-compare an"><h3>vs last month</h3><div class="ct-table"></div></div>
          <div class="glass ct-detail an"></div>
        </div>
        <div class="cx-h ct-mh"><h3>12-month trend <span class="cx-sub ct-year"></span></h3><span class="cx-sub">each chart scaled to its own peak · click to inspect</span></div>
        <div class="ct-multiples"></div>
      </section>

      <!-- TIMELINE -->
      <section class="cx-pane" data-pane="timeline" role="tabpanel" hidden>
        <div class="tl-bar an">
          <div class="tl-stats"></div>
          <div class="tl-filters">
            <input type="search" class="cx-in tl-q" placeholder="Search notes…" aria-label="Search notes">
            <select class="cx-in tl-cat" aria-label="Category"></select>
            <select class="cx-in tl-pay" aria-label="Paid by"></select>
            <select class="cx-in tl-rec" aria-label="Receipt"><option value="">Any receipt</option><option value="filed">Filed</option><option value="pending">Pending</option></select>
            <select class="cx-in tl-year" aria-label="Year"></select>
          </div>
        </div>
        <div class="glass tl-wrap an">
          <table class="tl">
            <thead><tr>
              <th><button class="tl-sort" data-sort="date">Date</button></th><th>Category</th><th>Note</th><th>Paid by</th>
              <th class="num"><button class="tl-sort" data-sort="amount">Amount</button></th><th>Receipt</th><th><span class="sr">Actions</span></th>
            </tr></thead>
            <tbody></tbody>
          </table>
          <button class="cx-tool tl-more" hidden>Show more</button>
        </div>
      </section>

      <!-- VAULT -->
      <section class="cx-pane" data-pane="vault" role="tabpanel" hidden>
        <div class="vt-bar an">
          <div class="cx-seg" role="group" aria-label="Vault range"><button data-vault="month">This month</button><button data-vault="all">All months</button></div>
          <span class="vt-count"></span>
        </div>
        <h3 class="vt-h">Filed receipts</h3>
        <div class="vt-grid"></div>
        <h3 class="vt-h">Missing receipts</h3>
        <ul class="vt-missing"></ul>
      </section>
    </main>

    <div class="cx-modal cx-caps" hidden>
      <div class="glass cx-capbox" role="dialog" aria-label="Budget caps">
        <h3>Budget caps</h3>
        <label class="cx-caprow main"><span>Monthly cap (total)</span><span class="cx-rm">RM <input class="cx-in" type="number" min="0" step="10" data-cap="__month"></span></label>
        <p class="cx-sub">Optional: a cap for any category you want to keep in check. Leave empty for none.</p>
        <div class="cx-caplist"></div>
        <div class="cx-capact"><button class="cx-tool" data-act="capsCancel">Cancel</button><button class="cx-tool hot" data-act="capsSave">Save caps</button></div>
      </div>
    </div>

    <div class="cx-modal cx-lightbox" hidden>
      <div class="glass lbx" role="dialog" aria-label="Receipt">
        <button class="cx-close lbx-x" data-act="lbxClose" aria-label="Close receipt">✕</button>
        <button class="cx-ic lbx-nav prev" data-act="lbxPrev" aria-label="Previous receipt">‹</button>
        <div class="lbx-view"></div>
        <button class="cx-ic lbx-nav next" data-act="lbxNext" aria-label="Next receipt">›</button>
        <div class="lbx-info"></div>
      </div>
    </div>
  </section>`;
  document.body.appendChild(back);
  const $ = (s) => back.querySelector(s);
  const $$ = (s) => [...back.querySelectorAll(s)];

  const val = (V.characters || {}).valerie;
  if (val) { $(".ov-vtop img").src = val.portrait; $(".cx-toast img").src = val.portrait; }

  const catList = document.createElement("datalist");
  catList.id = "cxCats";
  back.appendChild(catList);

  // ---------- quick log (every tab) ----------
  V.makeLogBox($(".cx-loghost"), {
    onSaved: (e) => {
      const d = L.fromIso(e.date);
      if (d.getFullYear() !== Y || d.getMonth() !== M) { Y = d.getFullYear(); M = d.getMonth(); }
      toast(V.ledgerReaction ? V.ledgerReaction(e) : "Filed.");
    }
  });

  // ---------- helpers ----------
  const isCurrent = () => Y === now.getFullYear() && M === now.getMonth();
  function monthData(y, m) {
    y = y == null ? Y : y; m = m == null ? M : m;
    const rows = L.inMonth(y, m);
    const total = sum(rows);
    const by = {};
    rows.forEach((e) => (by[e.category] = (by[e.category] || 0) + e.amount));
    const cats = Object.keys(by).map((c) => ({ cat: c, amt: by[c] })).sort((a, b) => b.amt - a.amt);
    const cap = L.monthlyCap;
    const cur = y === now.getFullYear() && m === now.getMonth();
    const pace = cur ? now.getDate() / daysIn(y, m) : (new Date(y, m, 1) > now ? 0 : 1);
    return { rows, total, cats, cap, pace, by };
  }
  function statusOf(d) {
    if (!d.cap) return { k: "none", icon: "•", label: "No monthly cap set" };
    if (d.total > d.cap) return { k: "critical", icon: "⛔", label: "Over cap by " + money(d.total - d.cap) };
    if (d.total / d.cap > d.pace + 0.10) return { k: "warning", icon: "⚠", label: "Ahead of pace" }; // 10 points of slack so day 1 isn't alarming
    return { k: "good", icon: "✓", label: isCurrent() ? "On track" : "Within cap" };
  }
  const claimTop = (d) => d.cats.slice(0, 6).forEach((c) => L.colorOf(c.cat, "claim"));
  const dateShort = (s) => { const d = L.fromIso(s); return DOW[d.getDay()] + " " + d.getDate() + " " + MON[d.getMonth()]; };

  // LED number that counts up from its last value
  function ledCount(el, to, o) {
    const from = el._v == null ? 0 : el._v;
    el._v = to;
    if (calm() || from === to) { el.innerHTML = V.led(money(to), o); return; }
    const t0 = performance.now(), dur = 700;
    cancelAnimationFrame(el._raf);
    const step = (t) => {
      const k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 3);
      el.innerHTML = V.led(money(from + (to - from) * e), o);
      if (k < 1) el._raf = requestAnimationFrame(step);
    };
    el._raf = requestAnimationFrame(step);
  }

  // replay entrance animations in the current pane
  function enter(pane) {
    if (calm()) return;
    pane.querySelectorAll(".an").forEach((n, i) => {
      n.classList.remove("in"); void n.offsetWidth;
      n.style.animationDelay = i * 70 + "ms";
      n.classList.add("in");
    });
  }

  // ---------- render ----------
  function render(animate) {
    $(".cx-mlabel").textContent = MONTH_FULL[M] + " " + Y;
    $(".cx-month").classList.toggle("off", tab === "timeline" || (tab === "vault" && vaultAll));
    $$(".cx-tabs [role=tab]").forEach((b) => b.setAttribute("aria-selected", String(b.dataset.tab === tab)));
    $$(".cx-pane").forEach((p) => (p.hidden = p.dataset.pane !== tab));
    moveTabLine();
    catList.innerHTML = L.categories().map((c) => `<option value="${esc(c)}">`).join("");
    if (tab === "overview") renderOverview(animate);
    if (tab === "categories") renderCategories(animate);
    if (tab === "timeline") renderTimeline(animate);
    if (tab === "vault") renderVault(animate);
    if (animate) enter($(`.cx-pane[data-pane="${tab}"]`));
  }
  function moveTabLine() {
    const b = $(`.cx-tabs [data-tab="${tab}"]`), line = $(".cx-tabline");
    if (!b || !b.offsetWidth) return;
    line.style.width = b.offsetWidth + "px";
    line.style.transform = `translateX(${b.offsetLeft}px)`;
  }

  // ================= OVERVIEW =================
  function renderOverview(animate) {
    const d = monthData();
    claimTop(d);
    $(".ov-sub").textContent = "· " + MON[M] + " " + Y;
    renderHero(d);
    renderCats(d);
    renderChart(animate);
    renderRecent(d);
    if (!valHold) $(".ov-vline").textContent = commentLine(d);
  }

  function renderHero(d) {
    const st = statusOf(d);
    const pct = d.cap ? d.total / d.cap : 0;
    const left = d.cap ? d.cap - d.total : 0;
    const hero = $(".ov-hero");
    if (!hero.querySelector(".hero-num")) {
      hero.innerHTML = `<div class="hero-l"><p class="cx-lbl hero-lbl"></p><div class="hero-num"></div></div><div class="hero-r"></div><div class="hero-meter"></div>`;
    }
    hero.querySelector(".hero-lbl").textContent = "Total spent · " + MON[M] + " " + Y;
    ledCount(hero.querySelector(".hero-num"), d.total, { color: "#4dffd2", height: 58 });
    hero.querySelector(".hero-r").innerHTML = d.cap ? `
      <p class="cx-lbl">Monthly cap</p>${V.led(money(d.cap), { color: "#c9a6ff", height: 26 })}
      <p class="cx-lbl">Used <b>${Math.round(pct * 100)}%</b>${isCurrent() ? ` · month ${Math.round(d.pace * 100)}% through` : ""}</p>`
      : `<p class="cx-lbl">No monthly cap yet</p><button class="cx-tool hot" data-act="caps">Set a monthly cap</button>`;
    hero.querySelector(".hero-meter").innerHTML = d.cap ? `
      <div class="cx-meter" role="img" aria-label="${Math.round(pct * 100)}% of the monthly cap used">
        <div class="cx-fill st-${st.k}" data-w="${Math.min(100, pct * 100)}"></div>
        ${isCurrent() ? `<div class="cx-pace" style="left:${d.pace * 100}%" title="Where you'd be at an even pace today"><span>pace</span></div>` : ""}
      </div>
      <div class="hero-foot"><span class="cx-status st-${st.k}">${st.icon} ${st.label}</span><span>${left >= 0 ? money(left) + " remaining" : ""}</span></div>` : "";
    grow(hero);
  }
  // bars grow from 0 to their width
  function grow(scope) {
    scope.querySelectorAll("[data-w]").forEach((b) => {
      if (calm()) { b.style.width = b.dataset.w + "%"; return; }
      b.style.width = "0%";
      requestAnimationFrame(() => requestAnimationFrame(() => (b.style.width = b.dataset.w + "%")));
    });
  }

  function renderCats(d) {
    const box = $(".ov-catlist");
    if (!d.cats.length) { box.innerHTML = `<p class="cx-empty">Nothing logged in ${MONTH_FULL[M]}. Categories appear here as you spend.</p>`; return; }
    const top = d.cats.slice(0, 6), more = d.cats.slice(6);
    box.innerHTML = top.map((c, i) => {
      const cap = L.catCap(c.cat);
      const pct = cap ? c.amt / cap : (d.total ? c.amt / d.total : 0);
      return `
      <button class="ov-cat" data-cat="${esc(c.cat)}" style="--k:${L.colorOf(c.cat)};--i:${i}" title="Inspect ${esc(c.cat)}">
        <span class="ov-cname"><i class="lb-dot"></i>${esc(c.cat)}</span><span class="ov-camt">${money(c.amt)}</span>
        <span class="ov-cbar"><span data-w="${Math.min(100, pct * 100)}"></span></span>
        <span class="ov-cpct">${cap && c.amt > cap ? "⛔ " : ""}${Math.round(pct * 100)}% ${cap ? "of " + money(cap) + " cap" : "of month"}</span>
      </button>`;
    }).join("") + (more.length ? `<button class="ov-more" data-goto="categories">+ ${more.length} more · ${money(more.reduce((a, c) => a + c.amt, 0))}</button>` : "")
      + `<button class="ov-setcap" data-act="caps">+ set category caps</button>`;
    grow(box);
  }

  function renderRecent(d) {
    const rows = d.rows.slice().sort((a, b) => (b.date + b.created).localeCompare(a.date + a.created)).slice(0, 6);
    $(".ov-reclist").innerHTML = rows.length ? rows.map((e, i) => `
      <li style="--i:${i}"><span class="rc-date">${esc(dateShort(e.date))}</span>
        <span class="rc-cat"><i class="lb-dot" style="background:${L.colorOf(e.category)}"></i>${esc(e.category)}</span>
        <span class="rc-note">${esc(e.note) || "—"}</span><span class="rc-amt">${money(e.amount)}</span>
        <span class="tag ${e.receipt ? "filed" : "pending"}">${e.receipt ? "FILED" : "PENDING"}</span></li>`).join("")
      : `<li class="cx-empty">No entries in ${MONTH_FULL[M]} yet. Type one in the log bar above, or ask Valerie.</li>`;
  }

  // ----- chart: one series (total spent) + dashed cap line -----
  function series() {
    const all = L.all().filter((e) => L.fromIso(e.date).getFullYear() === Y);
    if (chartMode === "monthly") {
      const v = new Array(12).fill(0);
      all.forEach((e) => (v[L.fromIso(e.date).getMonth()] += e.amount));
      return v.map((val, i) => ({ val, label: MON[i], tip: MONTH_FULL[i] + " " + Y, future: new Date(Y, i, 1) > now, sel: i === M,
        current: Y === now.getFullYear() && i === now.getMonth() }));
    }
    const jan1 = new Date(Y, 0, 1);
    const start = new Date(Y, 0, 1 - ((jan1.getDay() + 6) % 7)); // weeks start Monday; week 1 holds 1 Jan
    const weeks = [];
    for (let w = new Date(start); w <= new Date(Y, 11, 31); w.setDate(w.getDate() + 7)) {
      const end = new Date(w); end.setDate(end.getDate() + 6);
      weeks.push({ start: new Date(w), end, val: 0 });
    }
    all.forEach((e) => { const i = Math.floor((L.fromIso(e.date) - start) / 864e5 / 7); if (weeks[i]) weeks[i].val += e.amount; });
    const fmt = (d) => d.getDate() + " " + MON[d.getMonth()];
    return weeks.map((w, i) => ({
      val: w.val, tip: "Week " + (i + 1) + " · " + fmt(w.start) + " – " + fmt(w.end),
      monthStart: i === 0 ? 0 : (w.end.getMonth() !== w.start.getMonth() || w.start.getDate() === 1) && w.end.getFullYear() === Y ? w.end.getMonth() : null,
      future: w.start > now, current: now >= w.start && now <= new Date(w.end.getTime() + 864e5 - 1),
      sel: (w.start.getMonth() === M && w.start.getFullYear() === Y) || (w.end.getMonth() === M && w.end.getFullYear() === Y)
    }));
  }
  function niceMax(v) { // 4 round steps
    if (v <= 0) return 100;
    const raw = v / 4, p = Math.pow(10, Math.floor(Math.log10(raw)));
    for (const k of [1, 2, 2.5, 5, 10]) if (k * p >= raw) return Math.max(4, k * p * 4);
    return 40 * p;
  }
  const kfmt = (v) => (v >= 1000 ? (v / 1000).toLocaleString("en-MY", { maximumFractionDigits: 1 }) + "k" : String(Math.round(v)));

  let pts = [];
  function renderChart(animate) {
    $(".ov-cyear").textContent = Y + (chartMode === "weekly" ? " · by week" : " · by month");
    $$(".ov-chart [data-mode]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.mode === chartMode)));
    const plot = $(".ov-chart .cx-plot"), svg = plot.querySelector("svg");
    const W = Math.max(280, plot.clientWidth || 600), H = 210;
    const pad = { l: 46, r: 12, t: 14, b: 26 };
    const s = series();
    const cap = L.monthlyCap ? (chartMode === "monthly" ? L.monthlyCap : L.monthlyCap * 12 / 52) : null;
    const maxV = niceMax(Math.max(cap || 0, ...s.map((p) => p.val)) * 1.05);
    const x = (i) => pad.l + (s.length === 1 ? 0 : i * (W - pad.l - pad.r) / (s.length - 1));
    const y = (v) => pad.t + (1 - v / maxV) * (H - pad.t - pad.b);
    const shown = s.map((p, i) => ({ ...p, i })).filter((p) => !p.future);
    pts = s.map((p, i) => ({ ...p, x: x(i), y: y(p.val) }));
    let g = `<defs><linearGradient id="cxArea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#38e8ff" stop-opacity=".32"/><stop offset="1" stop-color="#c56bff" stop-opacity="0"/></linearGradient>
      <linearGradient id="cxLine" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#c56bff"/><stop offset="1" stop-color="#38e8ff"/></linearGradient></defs>`;
    const selIdx = s.map((p, i) => (p.sel ? i : -1)).filter((i) => i >= 0);
    if (selIdx.length) {
      const step = (W - pad.l - pad.r) / Math.max(1, s.length - 1);
      const x0 = Math.max(pad.l, x(selIdx[0]) - step / 2), x1 = Math.min(W - pad.r, x(selIdx[selIdx.length - 1]) + step / 2);
      g += `<rect class="selband" x="${x0}" y="${pad.t}" width="${x1 - x0}" height="${H - pad.t - pad.b}" rx="6"/>`;
    }
    for (let k = 0; k <= 4; k++) {
      const v = maxV * k / 4, yy = y(v);
      g += `<line class="grid" x1="${pad.l}" x2="${W - pad.r}" y1="${yy}" y2="${yy}"/><text class="ax" x="${pad.l - 8}" y="${yy + 4}" text-anchor="end">${kfmt(v)}</text>`;
    }
    s.forEach((p, i) => {
      const lab = chartMode === "monthly" ? p.label : (p.monthStart != null ? MON[p.monthStart] : "");
      if (lab) g += `<text class="ax ${p.sel && chartMode === "monthly" ? "sel" : ""}" x="${x(i)}" y="${H - 6}" text-anchor="middle">${lab}</text>`;
    });
    if (cap) g += `<line class="capline" x1="${pad.l}" x2="${W - pad.r}" y1="${y(cap)}" y2="${y(cap)}"/><text class="caplab" x="${pad.l + 6}" y="${y(cap) - 5}">cap ${money(cap)}${chartMode === "weekly" ? " / wk" : ""}</text>`;
    if (shown.length) {
      const line = shown.map((p, k) => (k ? "L" : "M") + x(p.i).toFixed(1) + " " + y(p.val).toFixed(1)).join(" ");
      const area = line + ` L${x(shown[shown.length - 1].i).toFixed(1)} ${y(0)} L${x(shown[0].i).toFixed(1)} ${y(0)} Z`;
      g += `<path class="area" d="${area}"/><path class="line" d="${line}"/>`;
      const cur = shown.find((p) => p.current) || shown[shown.length - 1];
      g += `<circle class="cur" cx="${x(cur.i)}" cy="${y(cur.val)}" r="5"/>`;
    }
    g += `<line class="cross" x1="0" x2="0" y1="${pad.t}" y2="${H - pad.b}" visibility="hidden"/><circle class="hdot" r="5" visibility="hidden"/>`;
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
    svg.setAttribute("role", "img");
    svg.setAttribute("aria-label", `Spending in ${Y} by ${chartMode === "weekly" ? "week" : "month"}`);
    svg.innerHTML = g;
    if (animate && !calm()) drawIn(svg.querySelector(".line"), 1100);
  }
  // line draws itself in
  function drawIn(p, ms) {
    if (!p || !p.getTotalLength) return;
    const len = p.getTotalLength();
    p.style.transition = "none"; p.style.strokeDasharray = len; p.style.strokeDashoffset = len;
    p.getBoundingClientRect();
    p.style.transition = `stroke-dashoffset ${ms}ms cubic-bezier(.3,.7,.2,1)`;
    p.style.strokeDashoffset = 0;
    setTimeout(() => { p.style.strokeDasharray = ""; p.style.strokeDashoffset = ""; }, ms + 50);
  }
  hoverChart($(".ov-chart .cx-plot"), () => pts, (p) => `<b>${esc(p.tip)}</b><br>${p.future ? "not yet" : money(p.val) + " spent"}`);

  function hoverChart(plot, getPts, html) {
    const tip = plot.querySelector(".cx-tip");
    plot.addEventListener("pointermove", (ev) => {
      const P = getPts(); if (!P.length) return;
      const svg = plot.querySelector("svg"), r = svg.getBoundingClientRect();
      const vb = svg.viewBox.baseVal, k = r.width / vb.width;
      const mx = (ev.clientX - r.left) / k;
      let best = P[0];
      P.forEach((p) => { if (Math.abs(p.x - mx) < Math.abs(best.x - mx)) best = p; });
      const cross = svg.querySelector(".cross"), dot = svg.querySelector(".hdot");
      if (cross) { cross.setAttribute("x1", best.x); cross.setAttribute("x2", best.x); cross.setAttribute("visibility", "visible"); }
      if (dot) { dot.setAttribute("cx", best.x); dot.setAttribute("cy", best.y); dot.setAttribute("visibility", best.future ? "hidden" : "visible"); }
      tip.innerHTML = html(best);
      tip.hidden = false;
      tip.style.left = Math.min(Math.max(best.x * k, 70), r.width - 70) + "px";
      tip.style.top = Math.max(0, best.y * k - 56) + "px";
    });
    plot.addEventListener("pointerleave", () => {
      tip.hidden = true;
      plot.querySelectorAll(".cross,.hdot").forEach((n) => n.setAttribute("visibility", "hidden"));
    });
  }

  // ----- Valerie -----
  let valHold = 0;
  function fill(line, vars) { return line.replace(/\{(\w+)\}/g, (a, k) => (vars[k] != null ? vars[k] : a)); }
  function commentLine(d) {
    const say = (pool, vars) => fill(V.say("valerie", pool), vars || {});
    if (!d.rows.length) return say(isCurrent() ? "reportEmpty" : "reportEmptyPast", { month: MONTH_FULL[M] });
    const top = d.cats[0];
    const vars = { total: money(d.total), top: top.cat, topAmt: money(top.amt), topPct: Math.round(top.amt / d.total * 100) + "%",
      cap: d.cap ? money(d.cap) : "", left: d.cap ? money(Math.max(0, d.cap - d.total)) : "", over: d.cap ? money(d.total - d.cap) : "", month: MONTH_FULL[M] };
    const st = statusOf(d).k;
    if (st === "none") return say("reportNoCap", vars);
    if (st === "critical") return say("reportOver", vars);
    if (st === "warning") return say("reportAhead", vars);
    return say(isCurrent() ? "reportOnTrack" : "reportPastGood", vars);
  }
  let toastT = 0;
  function toast(text) {
    if (!text) return;
    const t = $(".cx-toast");
    t.querySelector("p").textContent = text;
    t.hidden = false; t.classList.remove("in"); void t.offsetWidth; t.classList.add("in");
    clearTimeout(toastT); toastT = setTimeout(() => (t.hidden = true), 7000);
    $(".ov-vline").textContent = text;
    clearTimeout(valHold); valHold = setTimeout(() => (valHold = 0), 9000);
  }

  // ================= CATEGORIES =================
  function renderCategories(animate) {
    const d = monthData();
    claimTop(d);
    const pm = M === 0 ? [Y - 1, 11] : [Y, M - 1];
    const prev = monthData(pm[0], pm[1]);
    $(".ct-mname").textContent = MONTH_FULL[M];
    $(".ct-year").textContent = "· " + Y;
    if (!selCat || !(d.by[selCat] || yearTotals()[selCat])) selCat = d.cats[0] ? d.cats[0].cat : null;
    renderDonut(d, animate);
    renderCompare(d, prev, MON[pm[1]]);
    renderDetail(d);
    renderMultiples(animate);
  }

  let donutSegs = [];
  function renderDonut(d, animate) {
    const wrap = $(".ct-dwrap"), svg = wrap.querySelector("svg");
    const S = 240, cx = S / 2, cy = S / 2, R = 104, r = 70;
    svg.setAttribute("viewBox", `0 0 ${S} ${S}`);
    if (!d.total) { svg.innerHTML = `<circle cx="${cx}" cy="${cy}" r="${(R + r) / 2}" class="d-empty" stroke-width="${R - r}"/><text x="${cx}" y="${cy + 5}" text-anchor="middle" class="d-none">nothing logged</text>`; donutSegs = []; return; }
    // top 6 keep their colour; the rest fold into one grey slice
    const top = d.cats.slice(0, 6), rest = d.cats.slice(6);
    const slices = top.map((c) => ({ ...c, color: L.colorOf(c.cat) }));
    if (rest.length) slices.push({ cat: `Smaller (${rest.length})`, amt: rest.reduce((a, c) => a + c.amt, 0), color: "#5b6190", fold: true });
    let a0 = -Math.PI / 2;
    const gap = slices.length > 1 ? 0.025 : 0;
    donutSegs = [];
    const arc = (a, b, rr) => [cx + rr * Math.cos(a), cy + rr * Math.sin(a), cx + rr * Math.cos(b), cy + rr * Math.sin(b)];
    let g = "";
    slices.forEach((s, i) => {
      const span = (s.amt / d.total) * Math.PI * 2;
      const a = a0 + gap / 2, b = a0 + span - gap / 2;
      const big = b - a > Math.PI ? 1 : 0;
      const [x1, y1, x2, y2] = arc(a, b, R), [x3, y3, x4, y4] = arc(b, a, r);
      const path = span >= Math.PI * 2 - 0.001
        ? `M${cx} ${cy - R}A${R} ${R} 0 1 1 ${cx} ${cy + R}A${R} ${R} 0 1 1 ${cx} ${cy - R}ZM${cx} ${cy - r}A${r} ${r} 0 1 0 ${cx} ${cy + r}A${r} ${r} 0 1 0 ${cx} ${cy - r}Z`
        : `M${x1} ${y1}A${R} ${R} 0 ${big} 1 ${x2} ${y2}L${x3} ${y3}A${r} ${r} 0 ${big} 0 ${x4} ${y4}Z`;
      g += `<path class="d-seg ${s.cat === selCat ? "on" : ""}" d="${path}" fill="${s.color}" data-cat="${s.fold ? "" : esc(s.cat)}" data-i="${i}" style="--i:${i}" fill-rule="evenodd"/>`;
      donutSegs.push(s);
      a0 += span;
    });
    svg.innerHTML = g + `<foreignObject x="${cx - 62}" y="${cy - 26}" width="124" height="52"><div xmlns="http://www.w3.org/1999/xhtml" class="d-center">${V.led(money(d.total), { color: "#4dffd2", height: 20 })}<span>${d.rows.length} entries</span></div></foreignObject>`;
    if (animate && !calm()) svg.querySelectorAll(".d-seg").forEach((p) => p.classList.add("sweep"));
  }
  // donut hover
  (function () {
    const wrap = $(".ct-dwrap"), tip = wrap.querySelector(".cx-tip");
    wrap.addEventListener("pointermove", (ev) => {
      const seg = ev.target.closest(".d-seg");
      if (!seg) { tip.hidden = true; return; }
      const s = donutSegs[+seg.dataset.i], tot = donutSegs.reduce((a, x) => a + x.amt, 0);
      tip.innerHTML = `<b>${esc(s.cat)}</b><br>${money(s.amt)} · ${Math.round(s.amt / tot * 100)}%`;
      const r = wrap.getBoundingClientRect();
      tip.hidden = false; tip.style.left = ev.clientX - r.left + "px"; tip.style.top = ev.clientY - r.top - 56 + "px";
    });
    wrap.addEventListener("pointerleave", () => (tip.hidden = true));
  })();

  function renderCompare(d, prev, prevName) {
    const names = [...new Set([...d.cats.map((c) => c.cat), ...prev.cats.map((c) => c.cat)])]
      .sort((a, b) => (d.by[b] || 0) - (d.by[a] || 0) || (prev.by[b] || 0) - (prev.by[a] || 0));
    if (!names.length) { $(".ct-table").innerHTML = `<p class="cx-empty">Nothing logged this month or last.</p>`; return; }
    const row = (c) => {
      const a = d.by[c] || 0, b = prev.by[c] || 0, diff = a - b;
      const pct = b ? Math.round(diff / b * 100) : null;
      const ch = !diff ? `<span class="chg flat">— same</span>`
        : diff > 0 ? `<span class="chg up">▲ ${money(diff)}${pct != null ? ` (+${pct}%)` : " (new)"}</span>`
        : `<span class="chg down">▼ ${money(-diff)}${pct != null ? ` (${pct}%)` : ""}</span>`;
      return `<tr data-cat="${esc(c)}" class="${c === selCat ? "on" : ""}"><td><i class="lb-dot" style="background:${L.colorOf(c)}"></i>${esc(c)}</td><td class="num">${money(a)}</td><td class="num dim">${money(b)}</td><td class="num">${ch}</td></tr>`;
    };
    const tot = d.total - prev.total;
    $(".ct-table").innerHTML = `<table class="cx-t"><thead><tr><th>Category</th><th class="num">${MON[M]}</th><th class="num">${prevName}</th><th class="num">Change</th></tr></thead>
      <tbody>${names.map(row).join("")}</tbody>
      <tfoot><tr><td>Total</td><td class="num">${money(d.total)}</td><td class="num dim">${money(prev.total)}</td><td class="num">${tot > 0 ? `<span class="chg up">▲ ${money(tot)}</span>` : tot < 0 ? `<span class="chg down">▼ ${money(-tot)}</span>` : "—"}</td></tr></tfoot></table>`;
  }

  function yearTotals() {
    const t = {};
    L.all().forEach((e) => { if (L.fromIso(e.date).getFullYear() === Y) t[e.category] = (t[e.category] || 0) + e.amount; });
    return t;
  }
  function catMonths(cat) {
    const v = new Array(12).fill(0);
    L.all().forEach((e) => { const d = L.fromIso(e.date); if (e.category === cat && d.getFullYear() === Y) v[d.getMonth()] += e.amount; });
    return v;
  }

  function renderDetail(d) {
    const box = $(".ct-detail");
    if (!selCat) { box.innerHTML = `<h3>Category detail</h3><p class="cx-empty">Log something and pick a category to see its details.</p>`; return; }
    const rows = d.rows.filter((e) => e.category === selCat);
    const amt = sum(rows), cap = L.catCap(selCat);
    const biggest = rows.slice().sort((a, b) => b.amount - a.amount).slice(0, 5);
    const freq = {};
    L.all().filter((e) => e.category === selCat && L.fromIso(e.date).getFullYear() === Y).forEach((e) => {
      const k = (e.note || "(no note)").toLowerCase();
      freq[k] = freq[k] || { note: e.note || "(no note)", n: 0, amt: 0 };
      freq[k].n++; freq[k].amt += e.amount;
    });
    const often = Object.values(freq).sort((a, b) => b.n - a.n || b.amt - a.amt).slice(0, 5);
    box.innerHTML = `
      <div class="cx-h"><h3><i class="lb-dot" style="background:${L.colorOf(selCat)}"></i>${esc(selCat)}</h3><span class="cx-sub">${MONTH_FULL[M]}</span></div>
      <div class="dt-kpis">
        <div><p class="cx-lbl">Spent</p>${V.led(money(amt), { color: "#4dffd2", height: 22 })}</div>
        <div><p class="cx-lbl">Entries</p>${V.led(String(rows.length), { color: "#c9a6ff", height: 22 })}</div>
        <div><p class="cx-lbl">${cap ? "Cap" : "Share"}</p>${V.led(cap ? money(cap) : (d.total ? Math.round(amt / d.total * 100) : 0) + "%", { color: "#ffb84d", height: 22 })}</div>
      </div>
      <div class="dt-cols">
        <div><p class="cx-lbl">Biggest this month</p><ol class="dt-list">${biggest.length ? biggest.map((e) => `<li><span>${esc(e.note || "—")}<small>${esc(dateShort(e.date))}</small></span><b>${money(e.amount)}</b></li>`).join("") : `<li class="cx-empty">None this month.</li>`}</ol></div>
        <div><p class="cx-lbl">Most frequent in ${Y}</p><ol class="dt-list">${often.length ? often.map((f) => `<li><span>${esc(f.note)}<small>${f.n}× · ${money(f.amt)}</small></span></li>`).join("") : `<li class="cx-empty">—</li>`}</ol></div>
      </div>`;
  }

  function renderMultiples(animate) {
    const t = yearTotals();
    const cats = Object.keys(t).sort((a, b) => t[b] - t[a]);
    const box = $(".ct-multiples");
    if (!cats.length) { box.innerHTML = `<p class="cx-empty">No spending in ${Y} yet.</p>`; return; }
    const W = 220, H = 70, p = 6;
    box.innerHTML = cats.map((c, n) => {
      const v = catMonths(c), max = Math.max(...v) || 1;
      const last = Y === now.getFullYear() ? now.getMonth() : 11;
      const xs = (i) => p + i * (W - 2 * p) / 11, ys = (val) => H - p - (val / max) * (H - 2 * p);
      const pts = v.slice(0, last + 1).map((val, i) => (i ? "L" : "M") + xs(i).toFixed(1) + " " + ys(val).toFixed(1)).join(" ");
      const color = L.colorOf(c);
      return `<button class="glass sm ${c === selCat ? "on" : ""} an" data-cat="${esc(c)}" style="--k:${color};--i:${n}">
        <span class="sm-top"><span class="sm-name"><i class="lb-dot"></i>${esc(c)}</span><span class="sm-tot">${money(t[c])}</span></span>
        <svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-label="${esc(c)} by month in ${Y}">
          <line x1="${xs(M)}" x2="${xs(M)}" y1="${p}" y2="${H - p}" class="sm-m"/>
          <path d="${pts} L${xs(last)} ${H - p} L${xs(0)} ${H - p} Z" class="sm-area"/>
          <path d="${pts}" class="sm-line"/>
          <circle cx="${xs(M)}" cy="${ys(v[M])}" r="3.5" class="sm-dot"/>
        </svg>
        <span class="sm-foot"><span>Jan</span><span>peak ${money(max)}</span><span>Dec</span></span>
      </button>`;
    }).join("");
    if (animate && !calm()) box.querySelectorAll(".sm-line").forEach((l) => drawIn(l, 900));
  }

  // ================= TIMELINE =================
  function renderTimeline(animate) {
    const all = L.all();
    const years = [...new Set(all.map((e) => e.date.slice(0, 4)))].sort().reverse();
    const sel = (cls, opts, cur) => { const s = $(cls); s.innerHTML = opts; s.value = cur; };
    sel(".tl-cat", `<option value="">All categories</option>` + L.categories().map((c) => `<option value="${esc(c)}">${esc(c)}</option>`).join(""), tl.cat);
    sel(".tl-pay", `<option value="">Any payment</option><option value="-">Not set</option>` + (V.ledgerPayments || []).map((p) => `<option>${p}</option>`).join(""), tl.pay);
    sel(".tl-year", `<option value="">All years</option>` + years.map((y) => `<option>${y}</option>`).join(""), tl.year);
    $(".tl-rec").value = tl.rec;

    const q = tl.q.toLowerCase();
    let rows = all.filter((e) =>
      (!tl.cat || e.category === tl.cat) &&
      (!tl.pay || (tl.pay === "-" ? !e.payment : e.payment === tl.pay)) &&
      (!tl.rec || (tl.rec === "filed" ? !!e.receipt : !e.receipt)) &&
      (!tl.year || e.date.startsWith(tl.year)) &&
      (!q || (e.note + " " + e.category + " " + (e.payment || "")).toLowerCase().includes(q)));
    rows.sort(tl.sort === "amount" ? (a, b) => tl.dir * (a.amount - b.amount) : (a, b) => tl.dir * (a.date + a.created).localeCompare(b.date + b.created));
    $$(".tl-sort").forEach((b) => b.setAttribute("aria-sort", b.dataset.sort === tl.sort ? (tl.dir > 0 ? "ascending" : "descending") : "none"));

    const total = sum(rows);
    $(".tl-stats").innerHTML = `
      <span class="chip"><small>Entries</small>${V.led(String(rows.length), { color: "#c9a6ff", height: 18 })}</span>
      <span class="chip"><small>Total</small>${V.led(money(total), { color: "#4dffd2", height: 18 })}</span>
      <span class="chip"><small>Average</small>${V.led(money(rows.length ? total / rows.length : 0), { color: "#ffb84d", height: 18 })}</span>`;

    const tb = $(".tl tbody");
    if (!rows.length) { tb.innerHTML = `<tr><td colspan="7" class="cx-empty">${all.length ? "No entries match these filters." : "The ledger is empty. Log something in the bar above."}</td></tr>`; $(".tl-more").hidden = true; return; }
    const shown = rows.slice(0, tl.limit);
    const groupByMonth = tl.sort === "date";
    const monthTotals = {};
    if (groupByMonth) rows.forEach((e) => { const k = e.date.slice(0, 7); monthTotals[k] = monthTotals[k] || { n: 0, amt: 0 }; monthTotals[k].n++; monthTotals[k].amt += e.amount; });
    let html = "", lastKey = "";
    shown.forEach((e, i) => {
      const k = e.date.slice(0, 7);
      if (groupByMonth && k !== lastKey) {
        const [yy, mm] = k.split("-").map(Number);
        html += `<tr class="tl-month"><th colspan="7"><span>${MONTH_FULL[mm - 1]} ${yy}</span><span>${monthTotals[k].n} entries · <b>${money(monthTotals[k].amt)}</b></span></th></tr>`;
        lastKey = k;
      }
      html += rowHtml(e, i);
    });
    tb.innerHTML = html;
    $(".tl-more").hidden = rows.length <= tl.limit;
    $(".tl-more").textContent = `Show more (${rows.length - tl.limit} left)`;
    if (animate && !calm()) tb.querySelectorAll("tr").forEach((tr, i) => { if (i < 24) { tr.style.animationDelay = i * 22 + "ms"; tr.classList.add("rowin"); } });
  }
  const payOpts = (cur) => `<option value="">—</option>` + (V.ledgerPayments || []).map((p) => `<option ${p === cur ? "selected" : ""}>${p}</option>`).join("");
  function rowHtml(e) {
    if (editing === e.id) {
      return `<tr class="editing" data-id="${e.id}">
        <td><input type="date" class="cx-in ed-date" value="${e.date}"></td>
        <td><input class="cx-in ed-cat" list="cxCats" value="${esc(e.category)}"></td>
        <td><input class="cx-in ed-note" value="${esc(e.note)}"></td>
        <td><select class="cx-in ed-pay">${payOpts(e.payment)}</select></td>
        <td class="num"><input type="number" class="cx-in ed-amt" min="0" step="0.01" value="${e.amount}"></td>
        <td>${receiptCell(e)}</td>
        <td class="acts"><button class="cx-ic ok" data-row="save" title="Save">✓</button><button class="cx-ic" data-row="cancel" title="Cancel">✕</button></td></tr>`;
    }
    return `<tr data-id="${e.id}">
      <td><div class="tl-date"><b>${L.fromIso(e.date).getDate()}</b><span>${DOW[L.fromIso(e.date).getDay()]}</span></div></td>
      <td><span class="pill" style="--k:${L.colorOf(e.category)}"><i class="lb-dot"></i>${esc(e.category)}</span></td>
      <td class="note">${esc(e.note) || "<i>—</i>"}</td>
      <td class="pay">${esc(e.payment || "—")}</td>
      <td class="num amt">${money(e.amount)}</td>
      <td>${receiptCell(e)}</td>
      <td class="acts"><button class="cx-ic" data-row="edit" title="Edit">✎</button>${confirmDel === e.id
        ? `<button class="cx-ic danger" data-row="del2" title="Delete for good">Delete?</button>`
        : `<button class="cx-ic" data-row="del" title="Delete">🗑</button>`}</td></tr>`;
  }
  function receiptCell(e) {
    return e.receipt
      ? `<button class="tag filed" data-row="view" title="Open receipt">FILED</button>`
      : `<label class="tag pending" title="Attach a receipt">PENDING <span>📎</span><input type="file" accept="image/*,application/pdf" data-row="attach" hidden></label>`;
  }

  // ================= VAULT =================
  const thumbs = {}; // receipt id → object URL
  async function thumbUrl(rid) {
    if (thumbs[rid]) return thumbs[rid];
    const r = await L.getReceipt(rid);
    if (!r) return null;
    thumbs[rid] = { url: URL.createObjectURL(r.blob), type: r.type || "", name: r.name || "receipt" };
    return thumbs[rid];
  }
  let vaultList = [];
  async function renderVault(animate) {
    $$("[data-vault]").forEach((b) => b.setAttribute("aria-pressed", String((b.dataset.vault === "all") === vaultAll)));
    const pool = (vaultAll ? L.all() : L.inMonth(Y, M)).slice().sort((a, b) => (b.date + b.created).localeCompare(a.date + a.created));
    vaultList = pool.filter((e) => e.receipt);
    const missing = pool.filter((e) => !e.receipt);
    $(".vt-count").textContent = `${vaultList.length} filed · ${missing.length} missing · ${vaultAll ? "all months" : MONTH_FULL[M] + " " + Y}`;
    const grid = $(".vt-grid");
    grid.innerHTML = vaultList.length ? vaultList.map((e, i) => `
      <button class="glass vt-card an" data-vi="${i}" style="--i:${i};--k:${L.colorOf(e.category)}">
        <span class="vt-thumb" data-rid="${e.receipt}"><span class="vt-load">◌</span></span>
        <span class="vt-meta"><b>${money(e.amount)}</b><span><i class="lb-dot"></i>${esc(e.category)}</span><small>${esc(dateShort(e.date))}${e.note ? " · " + esc(e.note) : ""}</small></span>
      </button>`).join("")
      : `<p class="cx-empty">No receipts filed ${vaultAll ? "yet" : "in " + MONTH_FULL[M]}. Attach one after logging, or from the list below.</p>`;
    $(".vt-missing").innerHTML = missing.length ? missing.slice(0, 60).map((e) => `
      <li data-id="${e.id}"><span>${esc(dateShort(e.date))}</span><span><i class="lb-dot" style="background:${L.colorOf(e.category)}"></i>${esc(e.category)}</span>
        <span class="note">${esc(e.note) || "—"}</span><b>${money(e.amount)}</b>
        <label class="cx-tool">📎 Attach<input type="file" accept="image/*,application/pdf" data-row="attach" hidden></label></li>`).join("")
      + (missing.length > 60 ? `<li class="cx-empty">…and ${missing.length - 60} more. Use the Timeline tab's Receipt filter to find them.</li>` : "")
      : `<li class="cx-empty">Every entry here has its receipt. Valerie approves. Barely.</li>`;
    for (const n of grid.querySelectorAll(".vt-thumb")) {
      const t = await thumbUrl(n.dataset.rid);
      if (!t) { n.innerHTML = `<span class="vt-file">missing file</span>`; continue; }
      n.innerHTML = t.type.startsWith("image/") ? `<img src="${t.url}" alt="">` : `<span class="vt-file">${t.type.includes("pdf") ? "PDF" : "FILE"}<small>${esc(t.name)}</small></span>`;
    }
  }

  let lbxIndex = 0;
  async function openLightbox(i) {
    if (!vaultList.length) return;
    lbxIndex = (i + vaultList.length) % vaultList.length;
    const e = vaultList[lbxIndex];
    const t = await thumbUrl(e.receipt);
    $(".lbx-view").innerHTML = !t ? `<p class="cx-empty">The receipt file is gone from this browser.</p>`
      : t.type.startsWith("image/") ? `<img src="${t.url}" alt="Receipt for ${esc(e.note || e.category)}">`
      : t.type.includes("pdf") ? `<iframe src="${t.url}" title="Receipt PDF"></iframe>`
      : `<p class="cx-empty">${esc(t.name)}: preview not available.</p>`;
    $(".lbx-info").innerHTML = `
      <div>${V.led(money(e.amount), { color: "#4dffd2", height: 26 })}</div>
      <p><span class="pill" style="--k:${L.colorOf(e.category)}"><i class="lb-dot"></i>${esc(e.category)}</span> ${esc(dateShort(e.date))} ${e.date.slice(0, 4)}</p>
      <p class="note">${esc(e.note || "—")}${e.payment ? " · " + esc(e.payment) : ""}</p>
      <p class="lbx-act">${t ? `<a class="cx-tool" href="${t.url}" target="_blank" rel="noopener">Open full size</a><a class="cx-tool" href="${t.url}" download="${esc(t.name)}">Download</a>` : ""}
        <label class="cx-tool">Replace<input type="file" accept="image/*,application/pdf" data-lbx="replace" hidden></label>
        <button class="cx-tool" data-act="lbxRemove">Remove receipt</button></p>
      <p class="cx-sub">${lbxIndex + 1} of ${vaultList.length} · ← → to browse</p>`;
    $(".cx-lightbox").hidden = false;
    $(".cx-lightbox .lbx").classList.remove("in"); void $(".cx-lightbox .lbx").offsetWidth; $(".cx-lightbox .lbx").classList.add("in");
  }

  // ---------- events ----------
  back.addEventListener("click", async (ev) => {
    if (ev.target === back) return V.closeDashboard();
    const t = ev.target.closest("button, a, [data-act], .d-seg, .ct-table tr[data-cat]");
    if (!t) return;
    if (t.classList.contains("cx-close") && !t.dataset.act) return V.closeDashboard();
    if (t.dataset.tab) { setTab(t.dataset.tab); return; }
    if (t.dataset.goto) { if (t.dataset.goto === "categories") selCat = null; setTab(t.dataset.goto); return; }
    if (t.dataset.m) { M += +t.dataset.m; if (M < 0) { M = 11; Y--; } if (M > 11) { M = 0; Y++; } editing = null; render(true); return; }
    if (t.dataset.mode) { chartMode = t.dataset.mode; renderChart(true); return; }
    if (t.dataset.vault) { vaultAll = t.dataset.vault === "all"; render(true); return; }
    if (t.dataset.vi != null) return openLightbox(+t.dataset.vi);
    if (t.dataset.cat != null && t.dataset.cat !== "") {
      selCat = t.dataset.cat;
      if (tab === "overview") { setTab("categories"); return; }
      renderCategories(false); return;
    }
    if (t.dataset.sort) { if (tl.sort === t.dataset.sort) tl.dir *= -1; else { tl.sort = t.dataset.sort; tl.dir = -1; } renderTimeline(false); return; }
    if (t.classList.contains("tl-more")) { tl.limit += 150; renderTimeline(false); return; }
    const act = t.dataset.act;
    if (act === "caps") return openCaps();
    if (act === "capsCancel") { $(".cx-caps").hidden = true; return; }
    if (act === "capsSave") return saveCaps();
    if (act === "export") return exportFile();
    if (act === "lbxClose") { $(".cx-lightbox").hidden = true; return; }
    if (act === "lbxPrev") return openLightbox(lbxIndex - 1);
    if (act === "lbxNext") return openLightbox(lbxIndex + 1);
    if (act === "lbxRemove") {
      const e = vaultList[lbxIndex];
      if (t.dataset.sure) { L.delReceipt(e.receipt); L.update(e.id, { receipt: null }); $(".cx-lightbox").hidden = true; return; }
      t.dataset.sure = "1"; t.textContent = "Sure? Click again"; return;
    }
    const row = t.dataset.row, tr = t.closest("tr");
    if (!row || !tr) return;
    const id = tr.dataset.id, e = L.get(id);
    if (row === "edit") { editing = id; confirmDel = null; renderTimeline(false); const f = $(`.tl tr[data-id="${id}"] .ed-note`); if (f) f.focus(); }
    if (row === "cancel") { editing = null; renderTimeline(false); }
    if (row === "save") saveRow(tr, e);
    if (row === "del") { confirmDel = id; renderTimeline(false); setTimeout(() => { if (confirmDel === id) { confirmDel = null; renderTimeline(false); } }, 4000); }
    if (row === "del2") { confirmDel = null; L.remove(id); }
    if (row === "view") { vaultList = [e]; openLightbox(0); }
  });
  back.addEventListener("change", async (ev) => {
    const t = ev.target;
    if (t.dataset.row === "attach" && t.files[0]) {
      const id = t.closest("[data-id]").dataset.id;
      const rid = await L.putReceipt(t.files[0]);
      L.update(id, { receipt: rid });
      return;
    }
    if (t.dataset.lbx === "replace" && t.files[0]) {
      const e = vaultList[lbxIndex];
      const rid = await L.putReceipt(t.files[0]);
      if (e.receipt) L.delReceipt(e.receipt);
      L.update(e.id, { receipt: rid });
      $(".cx-lightbox").hidden = true;
      return;
    }
    if (t.closest(".cx-tools") && t.type === "file" && t.files[0]) {
      try { const n = L.importJSON(await t.files[0].text()); toast(`Backup restored. ${n} new entr${n === 1 ? "y" : "ies"} added. Receipts aren't in backups, keep the files yourself.`); }
      catch (err) { toast("That file isn't a ledger backup. Don't waste my time."); }
      t.value = ""; return;
    }
    const map = { "tl-cat": "cat", "tl-pay": "pay", "tl-rec": "rec", "tl-year": "year" };
    const key = Object.keys(map).find((k) => t.classList.contains(k));
    if (key) { tl[map[key]] = t.value; tl.limit = 150; renderTimeline(false); }
  });
  $(".tl-q").addEventListener("input", (ev) => { tl.q = ev.target.value; tl.limit = 150; renderTimeline(false); });
  back.addEventListener("keydown", (ev) => {
    const tr = ev.target.closest && ev.target.closest("tr.editing");
    if (tr && ev.key === "Enter") { ev.preventDefault(); saveRow(tr, L.get(tr.dataset.id)); }
    if (tr && ev.key === "Escape") { ev.stopPropagation(); editing = null; renderTimeline(false); }
    if (!$(".cx-lightbox").hidden && (ev.key === "ArrowLeft" || ev.key === "ArrowRight")) openLightbox(lbxIndex + (ev.key === "ArrowLeft" ? -1 : 1));
    // arrow keys move between tabs
    if (ev.target.getAttribute && ev.target.getAttribute("role") === "tab" && (ev.key === "ArrowLeft" || ev.key === "ArrowRight")) {
      const i = TABS.findIndex(([k]) => k === tab), n = TABS[(i + (ev.key === "ArrowLeft" ? -1 : 1) + TABS.length) % TABS.length][0];
      setTab(n); $(`.cx-tabs [data-tab="${n}"]`).focus();
    }
  });

  function saveRow(tr, e) {
    if (!e) return;
    const amt = parseFloat(tr.querySelector(".ed-amt").value);
    const cat = tr.querySelector(".ed-cat").value.trim() || L.OTHERS;
    const date = tr.querySelector(".ed-date").value || e.date;
    const note = tr.querySelector(".ed-note").value.trim();
    const payment = tr.querySelector(".ed-pay").value;
    if (!(amt > 0)) { tr.querySelector(".ed-amt").focus(); return; }
    if (cat !== e.category) L.learn({ note: note || e.note, catWord: "" }, cat);
    editing = null;
    L.update(e.id, { amount: Math.round(amt * 100) / 100, category: cat, date, note, payment });
  }

  function openCaps() {
    $("[data-cap='__month']").value = L.monthlyCap || "";
    const cats = L.categories();
    $(".cx-caplist").innerHTML = cats.length ? cats.map((c) => `
      <label class="cx-caprow"><span><i class="lb-dot" style="background:${L.colorOf(c)}"></i>${esc(c)}</span>
      <span class="cx-rm">RM <input class="cx-in" type="number" min="0" step="10" data-cap="${esc(c)}" value="${L.catCap(c) || ""}" placeholder="none"></span></label>`).join("")
      : `<p class="cx-empty">Category caps become available once you've logged something.</p>`;
    $(".cx-caps").hidden = false;
    $("[data-cap='__month']").focus();
  }
  function saveCaps() {
    $$("[data-cap]").forEach((i) => {
      const v = parseFloat(i.value);
      if (i.dataset.cap === "__month") L.setMonthlyCap(v > 0 ? v : 0);
      else L.setCatCap(i.dataset.cap, v > 0 ? v : 0);
    });
    $(".cx-caps").hidden = true;
  }
  function exportFile() {
    const blob = new Blob([L.exportJSON()], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "ai-city-finance-backup-" + L.iso(new Date()) + ".json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    toast("Backup exported. Keep it somewhere safe. Receipt files aren't inside it.");
  }

  // ---------- open / close / tabs ----------
  function setTab(t) { tab = t; editing = null; confirmDel = null; render(true); }

  L.on(() => { if (!back.hidden) render(false); });
  window.addEventListener("resize", () => { if (!back.hidden) { moveTabLine(); if (tab === "overview") renderChart(false); } });

  V.openStation = function (name, opts) {
    if (name === "core" && V.openCore) return V.openCore();
    if (!TABS.some(([k]) => k === name)) name = "overview";
    lastFocus = document.activeElement;
    Y = now.getFullYear(); M = now.getMonth();
    tab = name; editing = null; confirmDel = null;
    if (opts && opts.cat) selCat = opts.cat; // e.g. Valerie's "Show me" for a category
    back.hidden = false;
    document.body.classList.add("dashing");
    back.scrollTop = 0;
    const cx = $(".cx");
    cx.classList.remove("boot"); void cx.offsetWidth; if (!calm()) cx.classList.add("boot");
    render(true);
    if (opts && opts.line) toast(opts.line);
    setTimeout(() => $(`.cx-tabs [data-tab="${tab}"]`).focus({ preventScroll: true }), 0);
  };
  V.openDashboard = (opts) => V.openStation((opts && opts.tab) || "overview", opts);
  V.closeDashboard = function () {
    back.hidden = true;
    $$(".cx-modal").forEach((m) => (m.hidden = true));
    document.body.classList.remove("dashing");
    Object.keys(thumbs).forEach((k) => { URL.revokeObjectURL(thumbs[k].url); delete thumbs[k]; });
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  };
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape" || back.hidden) return;
    const open = $$(".cx-modal").find((m) => !m.hidden);
    if (open) { open.hidden = true; return; }
    V.closeDashboard();
  });
})();
