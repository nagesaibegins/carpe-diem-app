// Upright phone view of the Finance room (director 2026-12-04, portrait part 2).
// Room on top (view only), simple panel below: this month's total, budget left,
// last 3 entries, and the same Log box as the console. No console here:
// turn the phone sideways for the full console.
// Only shows when the screen is upright (CSS: body.has-mobile + orientation: portrait).

(function () {
  const V = window.VILLAGE;
  const L = V.ledger;
  if (!L || !V.makeLogBox) return;
  const money = V.money, esc = V.esc;
  const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const DOW = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

  document.body.classList.add("has-mobile");
  const box = document.createElement("section");
  box.className = "mpanel";
  box.setAttribute("aria-label", "Finance summary and log");
  box.innerHTML = `
    <div class="mp-sum">
      <div class="mp-stat"><small class="mp-lbl mp-month"></small><b class="mp-total"></b></div>
      <div class="mp-stat mp-right"><small class="mp-lbl mp-leftlbl"></small><b class="mp-left"></b></div>
      <div class="cx-meter mp-meter"><div class="cx-fill mp-fill"></div></div>
    </div>
    <h3 class="mp-h">Last 3 entries</h3>
    <ul class="mp-list"></ul>
    <h3 class="mp-h">Log new</h3>
    <div class="mp-log"></div>
    <p class="mp-tip">Turn the phone sideways for the full console.</p>`;
  document.body.appendChild(box);

  const $ = (s) => box.querySelector(s);

  function render() {
    const now = new Date();
    const rows = L.inMonth(now.getFullYear(), now.getMonth());
    const total = rows.reduce((s, e) => s + (Number(e.amount) || 0), 0);
    const cap = L.monthlyCap;
    $(".mp-month").textContent = "Spent · " + MON[now.getMonth()] + " " + now.getFullYear();
    $(".mp-total").textContent = money(total);

    const left = cap ? cap - total : 0;
    const pct = cap ? Math.min(100, (total / cap) * 100) : 0;
    const pace = now.getDate() / new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
    const st = !cap ? "none" : total > cap ? "critical" : total / cap > pace + 0.10 ? "warning" : "good";
    $(".mp-leftlbl").textContent = !cap ? "Budget" : left < 0 ? "Over budget by" : "Budget left";
    $(".mp-left").textContent = !cap ? "No cap set" : money(Math.abs(left));
    $(".mp-left").className = "mp-left st-" + st;
    $(".mp-meter").hidden = !cap;
    $(".mp-fill").style.width = pct + "%";
    $(".mp-fill").className = "cx-fill mp-fill st-" + st;

    // newest date first; same date → most recently logged first
    const all = L.all().map((e, i) => ({ e, i }));
    all.sort((a, b) => (a.e.date < b.e.date ? 1 : a.e.date > b.e.date ? -1 : b.i - a.i));
    const last = all.slice(0, 3).map((x) => x.e);
    $(".mp-list").innerHTML = last.length ? last.map((e) => {
      const d = L.fromIso(e.date);
      return `<li><span class="mp-date">${DOW[d.getDay()]} ${d.getDate()} ${MON[d.getMonth()]}</span>
        <span class="mp-what"><i class="lb-dot" style="background:${L.colorOf(e.category)}"></i>${esc(e.category)}${e.note ? ` <em>· ${esc(e.note)}</em>` : ""}</span>
        <b class="mp-amt">${money(e.amount)}</b></li>`;
    }).join("") : `<li class="mp-empty">Nothing logged yet.</li>`;
  }

  V.makeLogBox($(".mp-log"), { onSaved: render, onDone: render });
  L.on(render);  // also redraws when the cloud copy arrives
  render();
})();
