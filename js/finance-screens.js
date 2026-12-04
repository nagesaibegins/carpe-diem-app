// Finance room live displays, drawn over the room art (art pixels, 2000 x 1116):
//   • Report wall (bottom floor): this month's total in LED digits, cap bar, what's left
//   • Budget core (holo pad): a hologram tank that fills with this month's spending vs the cap
//     cyan → amber (75%+) → red + pulse (over cap). Click the pad → today / week / left readout.
// Both update whenever the ledger changes. Motion Off (body.calm) stops their animation.

window.VILLAGE = window.VILLAGE || {};

(function () {
  const V = window.VILLAGE, L = V.ledger;
  const stage = document.getElementById("stage");
  const hot = document.getElementById("hotspots");
  if (!stage || !L || !V.led) return;
  const MON = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
  const money = (v) => V.money(v);
  const fx = V.fxRoom || {};

  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 2000 1116");
  svg.setAttribute("preserveAspectRatio", "xMidYMid meet");
  svg.setAttribute("aria-hidden", "true");
  svg.classList.add("room-screens");
  stage.insertBefore(svg, hot);

  // ---------- report wall ----------
  // A 1000 x 200 drawing area mapped onto the wall's screen (fxRoom.reportWall corners:
  // TL, TR, BR, BL). Average of opposite edges, centred on the screen; the art is slightly
  // perspective so this is within ~8 px at the corners.
  const q = fx.reportWall || [[578, 570], [1232, 545], [1232, 668], [592, 708]];
  const a = ((q[1][0] - q[0][0]) + (q[2][0] - q[3][0])) / 2 / 1000, b = ((q[1][1] - q[0][1]) + (q[2][1] - q[3][1])) / 2 / 1000;
  const c = ((q[3][0] - q[0][0]) + (q[2][0] - q[1][0])) / 2 / 200, d = ((q[3][1] - q[0][1]) + (q[2][1] - q[1][1])) / 2 / 200;
  const cx = (q[0][0] + q[1][0] + q[2][0] + q[3][0]) / 4, cy = (q[0][1] + q[1][1] + q[2][1] + q[3][1]) / 4;
  const e = cx - a * 500 - c * 100, f = cy - b * 500 - d * 100;

  svg.innerHTML = `
    <defs>
      <clipPath id="wallClip"><rect x="0" y="0" width="1000" height="200" rx="6"/></clipPath>
      <linearGradient id="wallScan" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#38e8ff" stop-opacity="0"/><stop offset=".5" stop-color="#38e8ff" stop-opacity=".16"/><stop offset="1" stop-color="#38e8ff" stop-opacity="0"/></linearGradient>
      <linearGradient id="wallBar" x1="0" x2="1"><stop offset="0" stop-color="#c56bff"/><stop offset="1" stop-color="#38e8ff"/></linearGradient>
      <radialGradient id="coreGlow"><stop offset="0" stop-color="#fff" stop-opacity=".9"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
    </defs>
    <g class="wall" transform="matrix(${a} ${b} ${c} ${d} ${e} ${f})" clip-path="url(#wallClip)">
      <rect class="wall-bg" x="0" y="0" width="1000" height="200"/>
      <g class="wall-content"></g>
      <rect class="wall-scan" x="0" y="-60" width="1000" height="60" fill="url(#wallScan)"/>
    </g>
    <g class="core"></g>`;
  const wall = svg.querySelector(".wall-content");
  const core = svg.querySelector(".core");

  const ledW = (s) => parseFloat((s.match(/width="([\d.]+)"/) || [0, 0])[1]);
  const ledAt = (text, o, x, y, anchor) => {
    const s = V.led(text, o), w = ledW(s);
    const xx = anchor === "middle" ? x - w / 2 : anchor === "end" ? x - w : x;
    return V.led(text, Object.assign({}, o, { x: xx.toFixed(1), y }));
  };

  function month() {
    const n = new Date();
    const rows = L.inMonth(n.getFullYear(), n.getMonth());
    const total = rows.reduce((s, x) => s + x.amount, 0);
    return { n, total, cap: L.monthlyCap, rows };
  }

  function drawWall() {
    const m = month();
    const pct = m.cap ? m.total / m.cap : 0;
    const col = !m.cap ? "#38e8ff" : pct > 1 ? "#ff4d5e" : pct >= 0.75 ? "#ffb84d" : "#38e8ff";
    let s = ledAt("TOTAL SPENT // " + MON[m.n.getMonth()] + " " + m.n.getFullYear(), { color: "#c56bff", height: 20, dim: 0.05 }, 36, 18);
    s += ledAt(money(m.total), { color: col, height: 88, dim: 0.06 }, 500, 50, "middle");
    if (m.cap) {
      s += `<rect class="wall-track" x="36" y="152" width="928" height="8" rx="4"/>
            <rect class="wall-fill ${pct > 1 ? "over" : ""}" x="36" y="152" width="${(928 * Math.min(1, pct)).toFixed(1)}" height="8" rx="4" fill="${pct > 1 ? "#ff4d5e" : "url(#wallBar)"}"/>`;
      s += ledAt(Math.round(pct * 100) + "% OF " + money(m.cap).replace(".00", ""), { color: "#ffb84d", height: 18, dim: 0.05 }, 36, 168);
      s += ledAt(m.total > m.cap ? "OVER " + money(m.total - m.cap) : money(m.cap - m.total) + " LEFT", { color: m.total > m.cap ? "#ff4d5e" : "#4dffd2", height: 18, dim: 0.05 }, 964, 168, "end");
    } else {
      s += ledAt(m.rows.length + " ENTRIES  //  NO CAP SET", { color: "#ffb84d", height: 18, dim: 0.05 }, 500, 162, "middle");
    }
    wall.innerHTML = s;
    if (!document.body.classList.contains("calm")) { wall.classList.remove("flick"); void wall.getBoundingClientRect(); wall.classList.add("flick"); }
  }

  // ---------- budget core (hologram tank on the pad) ----------
  const pad = fx.pad || { bottom: [975, 870, 78, 22], top: [975, 770, 58, 16] };
  // tank sits on the pad; its top + % label stay below the report wall (wall bottom edge ≈ y 684 here)
  const X = pad.bottom[0], BASE = pad.bottom[1] - 16, TOPY = 752, RX = 40, RY = 11;
  function drawCore() {
    const m = month();
    const r = m.cap ? m.total / m.cap : 0;
    const lvl = Math.min(1, r);
    const col = !m.cap ? "#38e8ff" : r > 1 ? "#ff4d5e" : r >= 0.75 ? "#ffb84d" : "#38e8ff";
    const yL = BASE - (BASE - TOPY) * lvl;
    const body = `M${X - RX} ${BASE} L${X - RX} ${yL} A${RX} ${RY} 0 0 0 ${X + RX} ${yL} L${X + RX} ${BASE} A${RX} ${RY} 0 0 1 ${X - RX} ${BASE} Z`;
    let bubbles = "";
    for (let i = 0; i < 7; i++) bubbles += `<circle class="bub" cx="${X - RX + 10 + (i * 37) % (RX * 2 - 20)}" cy="${BASE - 4}" r="${1.6 + (i % 3)}" style="--d:${(i * 0.53) % 3}s;--h:${(BASE - yL) - 8}px"/>`;
    core.style.setProperty("--core", col);
    core.classList.toggle("over", r > 1);
    core.innerHTML = `
      <clipPath id="coreClip"><path d="${body}"/></clipPath>
      <ellipse class="core-glass" cx="${X}" cy="${TOPY}" rx="${RX}" ry="${RY}"/>
      <path class="core-glass" d="M${X - RX} ${BASE} L${X - RX} ${TOPY} M${X + RX} ${BASE} L${X + RX} ${TOPY}"/>
      <path class="core-glass dash" d="M${X - RX} ${BASE} A${RX} ${RY} 0 0 0 ${X + RX} ${BASE}"/>
      ${[0.25, 0.5, 0.75].map((t) => `<line class="core-tick" x1="${X + RX - 8}" x2="${X + RX}" y1="${BASE - (BASE - TOPY) * t}" y2="${BASE - (BASE - TOPY) * t}"/>`).join("")}
      ${lvl > 0 ? `<path class="core-liquid" d="${body}"/>
      <ellipse class="core-surface" cx="${X}" cy="${yL}" rx="${RX}" ry="${RY}"/>
      <g clip-path="url(#coreClip)">${bubbles}</g>` : ""}
      ${coreLabel(m.cap ? String(Math.round(r * 100)) : "", col)}`;
  }
  // % readout sits on a dark plate in the middle of the tank (was floating over the wall console, 2026-12-02)
  function coreLabel(num, col) {
    const cy = (BASE + TOPY) / 2;
    if (!num) return `<rect class="core-plate" x="${X - 30}" y="${cy - 9}" width="60" height="18" rx="9"/>
      <text class="core-pct" x="${X}" y="${cy + 4}" text-anchor="middle" fill="${col}" font-size="11">NO CAP</text>`;
    const h = 20, w = ledW(V.led(num, { height: h })), tot = w + 2 + 12; // digits + gap + "%"
    const x0 = X - tot / 2;
    return `<rect class="core-plate" x="${(x0 - 8).toFixed(1)}" y="${cy - h / 2 - 5}" width="${(tot + 16).toFixed(1)}" height="${h + 10}" rx="8"/>
      ${V.led(num, { color: col, height: h, dim: 0.04, x: x0.toFixed(1), y: cy - h / 2 })}
      <text class="core-pct" x="${(x0 + w + 2).toFixed(1)}" y="${cy + h / 2 - 2}" fill="${col}" font-size="12">%</text>`;
  }

  function draw() { drawWall(); drawCore(); }
  L.on(draw);
  draw();
  setInterval(() => { if (new Date().getDate() !== lastDay) { lastDay = new Date().getDate(); draw(); } }, 60000);
  let lastDay = new Date().getDate();

  // ---------- readout popup (click the holo pad) ----------
  const pop = document.createElement("div");
  pop.className = "core-pop";
  pop.hidden = true;
  pop.innerHTML = `<div class="glass core-card" role="dialog" aria-label="Budget core">
    <button class="cx-close" aria-label="Close">✕</button>
    <h3><span class="cx-mark"></span>Budget core</h3>
    <div class="core-rows"></div>
    <p class="core-line"></p>
    <div class="core-act"><button class="cx-tool hot" data-go="overview">Open overview</button><button class="cx-tool" data-go="caps">Set cap</button></div>
  </div>`;
  document.body.appendChild(pop);

  V.openCore = function () {
    const n = new Date(), m = month();
    const iso = L.iso(n);
    const monday = new Date(n.getFullYear(), n.getMonth(), n.getDate() - ((n.getDay() + 6) % 7));
    const today = m.rows.filter((x) => x.date === iso).reduce((s, x) => s + x.amount, 0);
    const week = L.all().filter((x) => { const d = L.fromIso(x.date); return d >= monday && d <= n; }).reduce((s, x) => s + x.amount, 0);
    const daysLeft = new Date(n.getFullYear(), n.getMonth() + 1, 0).getDate() - n.getDate() + 1;
    const left = m.cap ? m.cap - m.total : null;
    const row = (k, v, c) => `<div class="core-row"><span>${k}</span>${V.led(v, { color: c, height: 22 })}</div>`;
    pop.querySelector(".core-rows").innerHTML =
      row("Today", money(today), "#4dffd2") +
      row("This week", money(week), "#38e8ff") +
      row(left == null ? "Spent this month" : left >= 0 ? "Left this month" : "Over cap", left == null ? money(m.total) : money(Math.abs(left)), left != null && left < 0 ? "#ff4d5e" : "#ffb84d") +
      row("Days left", String(daysLeft), "#c9a6ff") +
      (left != null ? row("Safe per day", money(Math.max(0, left) / daysLeft), "#4dffd2") : "");
    pop.querySelector(".core-line").textContent = left == null ? "No cap set. The core can't tell you if you're in trouble. Set one."
      : left < 0 ? "Over the cap. The core is red for a reason. Stop spending."
      : `Keep it under ${money(left / daysLeft)} a day and you'll finish the month inside the cap.`;
    pop.hidden = false;
    const card = pop.querySelector(".core-card");
    card.classList.remove("in"); void card.offsetWidth; card.classList.add("in");
    pop.querySelector(".cx-close").focus();
  };
  const closePop = () => (pop.hidden = true);
  pop.addEventListener("click", (ev) => {
    if (ev.target === pop || ev.target.closest(".cx-close")) return closePop();
    const go = ev.target.closest("[data-go]");
    if (!go) return;
    closePop();
    V.openStation("overview");
    if (go.dataset.go === "caps") setTimeout(() => { const b = document.querySelector('.cx [data-act="caps"]'); if (b) b.click(); }, 50);
  });
  document.addEventListener("keydown", (ev) => { if (ev.key === "Escape" && !pop.hidden) closePop(); });
})();
