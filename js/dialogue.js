// Dialogue box: talk to a character. Portrait + name plate + typed-out line +
// choice buttons. Lines come from VILLAGE.lines[characterId] pools; the picker
// avoids repeating the last few lines from the same pool.
//
// VILLAGE.talkTo(id) opens the character's main menu.

(function () {
  const V = window.VILLAGE;
  const box = document.getElementById("dialogue");
  if (!box) return;
  const portrait = box.querySelector(".dlg-portrait img");
  const nameEl = box.querySelector(".dlg-name");
  const roleEl = box.querySelector(".dlg-role");
  const textEl = box.querySelector(".dlg-text");
  const choices = box.querySelector(".dlg-choices");

  // ---------- line picker (no recent repeats) ----------
  const recent = {};
  V.say = function (charId, pool) {
    const lines = (V.lines[charId] || {})[pool] || ["…"];
    const key = charId + "." + pool;
    const used = recent[key] || (recent[key] = []);
    const fresh = lines.filter((l) => !used.includes(l));
    const pick = (fresh.length ? fresh : lines)[Math.floor(Math.random() * (fresh.length || lines.length))];
    used.push(pick);
    if (used.length > Math.min(3, lines.length - 1)) used.shift();
    return pick;
  };

  function greetingPool() {
    const h = new Date().getHours();
    if (h >= 5 && h < 12) return "greetMorning";
    if (h >= 12 && h < 18) return "greetAfternoon";
    if (h >= 18 && h < 23) return "greetEvening";
    return "greetNight";
  }

  // ---------- typing effect ----------
  let typing = 0;
  function type(text) {
    clearInterval(typing);
    const calm = document.body.classList.contains("calm");
    if (calm) { textEl.textContent = text; return; }
    let i = 0;
    textEl.textContent = "";
    typing = setInterval(() => {
      i += 2;
      textEl.textContent = text.slice(0, i);
      if (i >= text.length) clearInterval(typing);
    }, 22);
  }

  // ---------- state ----------
  let current = null;
  let lastFocus = null;

  function show(text, options) {
    type(text);
    choices.innerHTML = "";
    options.forEach((o, i) => {
      const b = document.createElement("button");
      b.className = "dlg-choice" + (o.quiet ? " quiet" : "") + (o.small ? " small" : "");
      b.textContent = o.label;
      b.addEventListener("click", o.onPick);
      choices.appendChild(b);
      if (i === 0) setTimeout(() => b.focus(), 0);
    });
  }

  function menu(text) {
    const id = current.id;
    show(text, [
      { label: "📝 Log New", onPick: () => (V.makeLogBox ? logNew() : show(V.say(id, "logNewSoon"), backOpts())) },
      { label: "📊 See Report", onPick: () => (V.openDashboard ? seeReport() : show(V.say(id, "reportSoon"), backOpts())) },
      { label: "❓ Ask a Question", onPick: () => (V.ledger ? ask(V.say(id, "askIntro")) : show(V.say(id, "askSoon"), backOpts())) },
      { label: "Leave", quiet: true, onPick: leave }
    ]);
  }
  function backOpts() {
    return [
      { label: "← Back", onPick: () => menu(V.say(current.id, "poke")) },
      { label: "Leave", quiet: true, onPick: leave }
    ];
  }

  // ---------- Log New: Valerie logs it for you (same log box + ledger as the dashboard) ----------
  function logNew() {
    const id = current.id;
    show(V.say(id, "logAsk"), [
      { label: "📊 See Report", onPick: seeReport },
      { label: "← Back", quiet: true, onPick: () => menu(V.say(id, "poke")) }
    ]);
    const host = document.createElement("div");
    host.className = "dlg-log";
    choices.prepend(host);
    V.makeLogBox(host, {
      autofocus: true,
      onSaved: (e) => type(V.ledgerReaction(e)),
      onDone: () => type(V.say(id, "logAgain"))
    });
  }

  // ---------- Ask a Question: buttons only, answers read from the local ledger ----------
  const fill = (s, vars) => s.replace(/\{(\w+)\}/g, (a, k) => (vars[k] != null ? vars[k] : a));
  const sum = (rows) => rows.reduce((a, x) => a + x.amount, 0);
  const pctStr = (v) => Math.round(v * 100) + "%";
  function monthData() {
    const L = V.ledger, n = new Date(), y = n.getFullYear(), m = n.getMonth();
    const rows = L.inMonth(y, m), total = sum(rows), cap = L.monthlyCap;
    const dim = new Date(y, m + 1, 0).getDate();
    return { L, n, y, m, rows, total, cap, dim, days: dim - n.getDate() + 1 };
  }
  const QUESTIONS = [
    { label: "This month?", run: qMonth },
    { label: "This week?", run: qWeek },
    { label: "Today?", run: qToday },
    { label: "A category…", run: qCatPick },
    { label: "Am I on track?", run: qTrack },
    { label: "Biggest expense?", run: qBiggest },
    { label: "Top category?", run: qTop },
    { label: "vs last month?", run: qVs },
    { label: "Missing receipts?", run: qReceipts },
    { label: "Bills due?", run: qBills }
  ];
  function ask(text) {
    show(text, QUESTIONS.map((q) => ({ label: q.label, small: true, onPick: q.run }))
      .concat([{ label: "← Back", quiet: true, onPick: () => menu(V.say(current.id, "poke")) }]));
  }
  // an answer + optional "Show me" (opens the console tab) + more questions
  function answer(text, showMe) {
    const opts = [];
    if (showMe && V.openStation) opts.push({ label: "🔎 Show me", onPick: () => { close(); V.openStation(showMe.tab, showMe); } });
    opts.push({ label: "Ask another", onPick: () => ask(V.say("valerie", "askMore")) });
    opts.push({ label: "← Back", quiet: true, onPick: () => menu(V.say(current.id, "poke")) });
    show(text, opts);
  }
  const say = (pool, vars) => fill(V.say("valerie", pool), Object.assign({}, vars, vars && typeof vars.n === "number" ? { n: vars.n + (vars.n === 1 ? " entry" : " entries") } : {}));
  const needMonth = (d) => (d.rows.length ? false : (answer(say("askEmpty"), { tab: "overview" }), true));

  function qMonth() {
    const d = monthData();
    if (needMonth(d)) return;
    const ofCap = d.cap ? `That's ${pctStr(d.total / d.cap)} of your ${V.money(d.cap)} cap.` : "No cap set, so I can't tell you if that's bad.";
    answer(say("askMonth", { total: V.money(d.total), n: d.rows.length, ofCap }), { tab: "overview" });
  }
  function since(from) {
    const L = V.ledger, iso = L.iso(from);
    return L.all().filter((e) => e.date >= iso && e.date <= L.iso(new Date()));
  }
  function qWeek() {
    const n = new Date(), mon = new Date(n.getFullYear(), n.getMonth(), n.getDate() - ((n.getDay() + 6) % 7));
    const rows = since(mon);
    answer(rows.length ? say("askWeek", { amt: V.money(sum(rows)), n: rows.length }) : say("askWeekEmpty"), { tab: "timeline" });
  }
  function qToday() {
    const rows = since(new Date());
    answer(rows.length ? say("askToday", { amt: V.money(sum(rows)), n: rows.length }) : say("askTodayEmpty"), { tab: "timeline" });
  }
  function catTotals(d) {
    const by = {};
    d.rows.forEach((e) => { by[e.category] = (by[e.category] || 0) + e.amount; });
    return Object.keys(by).map((cat) => ({ cat, amt: by[cat] })).sort((a, b) => b.amt - a.amt);
  }
  function qCatPick() {
    const d = monthData();
    if (needMonth(d)) return;
    show(say("askCatPick"), catTotals(d).map((c) => ({ label: c.cat, small: true, onPick: () => qCat(c.cat) }))
      .concat([{ label: "← Questions", quiet: true, onPick: () => ask(V.say("valerie", "askMore")) }]));
  }
  function qCat(cat) {
    const d = monthData(), rows = d.rows.filter((e) => e.category === cat), amt = sum(rows);
    let t = say("askCat", { cat, amt: V.money(amt), n: rows.length, share: pctStr(amt / d.total) });
    const cc = d.L.catCap(cat);
    if (cc) t += " " + (amt > cc ? say("askCatCapOver", { catCap: V.money(cc), catOver: V.money(amt - cc) }) : say("askCatCapOk", { catCap: V.money(cc), catLeft: V.money(cc - amt) }));
    answer(t, { tab: "categories", cat });
  }
  function qTrack() {
    const d = monthData();
    if (!d.cap) return answer(say("askTrackNoCap"), { tab: "overview" });
    const left = d.cap - d.total, vars = { total: V.money(d.total), cap: V.money(d.cap), left: V.money(Math.max(0, left)), days: d.days, perDay: V.money(Math.max(0, left) / d.days), pct: pctStr(d.total / d.cap), over: V.money(-left) };
    const pace = (d.n.getDate() / d.dim) * 100, used = (d.total / d.cap) * 100; // same rule as the console: 10+ points over pace
    answer(say(left < 0 ? "askTrackOver" : used - pace >= 10 ? "askTrackAhead" : "askTrackOk", vars), { tab: "overview" });
  }
  function qBiggest() {
    const d = monthData();
    if (needMonth(d)) return;
    const e = d.rows.slice().sort((a, b) => b.amount - a.amount)[0];
    answer(say("askBiggest", { amt: V.money(e.amount), note: e.note || "no note", cat: e.category, date: d.L.dateLabel(e.date) }), { tab: "categories", cat: e.category });
  }
  function qTop() {
    const d = monthData();
    if (needMonth(d)) return;
    const t = catTotals(d)[0];
    answer(say("askTop", { cat: t.cat, amt: V.money(t.amt), share: pctStr(t.amt / d.total) }), { tab: "categories", cat: t.cat });
  }
  function qVs() {
    const d = monthData();
    if (needMonth(d)) return;
    const py = d.m ? d.y : d.y - 1, pm = d.m ? d.m - 1 : 11;
    const prevAll = d.L.inMonth(py, pm);
    const prevDay = Math.min(d.n.getDate(), new Date(py, pm + 1, 0).getDate());
    const prev = sum(prevAll.filter((e) => d.L.fromIso(e.date).getDate() <= prevDay)), diff = d.total - prev;
    const vars = { total: V.money(d.total), prev: V.money(prev), diff: V.money(Math.abs(diff)) };
    answer(say(!prevAll.length ? "askVsNoPrev" : Math.abs(diff) < 0.01 ? "askVsSame" : diff > 0 ? "askVsUp" : "askVsDown", vars), { tab: "categories" });
  }
  function qReceipts() {
    const d = monthData();
    if (needMonth(d)) return;
    const miss = d.rows.filter((e) => !e.receipt);
    answer(miss.length ? say("askReceipts", { n: miss.length, amt: V.money(sum(miss)) }) : say("askReceiptsNone"), { tab: "vault" });
  }

  // ---------- bills: greeting reminder + "Bills due?" (same ledger as the console's Bills tab) ----------
  const dayIso = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return V.ledger.iso(d); };
  function whenStr(due) {
    const n = Math.round((V.ledger.fromIso(due) - V.ledger.fromIso(dayIso(0))) / 86400000);
    if (n < -1) return -n + " days ago";
    if (n === -1) return "yesterday";
    if (n === 0) return "today";
    if (n === 1) return "tomorrow";
    return "in " + n + " days";
  }
  const billVars = (list) => ({ name: list[0].bill.name, amt: V.money(list[0].bill.amount), when: whenStr(list[0].due),
    n: String(list.length), total: V.money(list.reduce((a, o) => a + o.bill.amount, 0)) });
  // one extra sentence for the greeting: overdue first, else due within 3 days, else nothing
  function billReminder() {
    const L = V.ledger;
    if (!L || !L.billsDue) return "";
    const late = L.billsDue("0000-01-01", dayIso(-1)), soon = L.billsDue(dayIso(0), dayIso(3));
    if (late.length) return fill(V.say("valerie", late.length > 1 ? "billOverdueMany" : "billOverdue"), billVars(late));
    if (soon.length) return fill(V.say("valerie", soon.length > 1 ? "billSoonMany" : "billSoon"), billVars(soon));
    return "";
  }
  function qBills() {
    const L = V.ledger;
    if (!L.bills().some((b) => !b.done)) return answer(say("askBillsEmpty"), { tab: "bills" });
    const late = L.billsDue("0000-01-01", dayIso(-1)), week = L.billsDue(dayIso(0), dayIso(7));
    const lines = [];
    if (late.length) lines.push(fill(V.say("valerie", late.length > 1 ? "billOverdueMany" : "billOverdue"), billVars(late)).replace(/^And |^Also: /, ""));
    if (week.length) { const v = billVars(week); v.n = week.length + (week.length === 1 ? " bill" : " bills"); lines.push(fill(V.say("valerie", "askBills"), v)); }
    else if (!late.length) lines.push(V.say("valerie", "askBillsNone"));
    answer(lines.join(" "), { tab: "bills" });
  }

  // ---------- weekly check-in: the first time you talk to her each week, she sums up last week ----------
  function weekMonday(n) { const d = new Date(); d.setDate(d.getDate() - ((d.getDay() + 6) % 7) + n * 7); return V.ledger.iso(d); }
  function weeklyCheckin() {
    const L = V.ledger;
    if (!L || !L.markCheckin) return "";
    const wk = weekMonday(0);
    if (L.checkinWeek === wk) return "";
    const all = L.all();
    if (!all.length && !L.owed().length) return ""; // nothing to talk about yet
    L.markCheckin(wk);
    const from = weekMonday(-1), to = dayIso(-((new Date().getDay() + 6) % 7) - 1);
    const last = all.filter((e) => e.date >= from && e.date <= to), sum = (a) => a.reduce((n, e) => n + e.amount, 0);
    const say2 = (k, v) => fill(V.say("valerie", k), v || {});
    const lines = [say2("weeklyOpen")];
    if (last.length) { const big = last.slice().sort((a, b) => b.amount - a.amount)[0]; lines.push(say2("weeklySpent", { amt: V.money(sum(last)), big: big.note || big.category, bigAmt: V.money(big.amount) })); }
    else lines.push(say2("weeklyNone"));
    // over a limit this month (category budgets, then the monthly limit)
    const now = new Date(), month = L.inMonth(now.getFullYear(), now.getMonth()), byCat = {};
    month.forEach((e) => { byCat[e.category] = (byCat[e.category] || 0) + e.amount; });
    const over = Object.keys(byCat).filter((c) => { const cap = L.catCap(c); return cap != null && byCat[c] > cap; });
    if (L.monthlyCap != null && sum(month) > L.monthlyCap) over.unshift("your monthly limit");
    if (over.length) lines.push(say2("weeklyOver", { cats: over.join(", ") }));
    const bad = last.filter((e) => e.worth === "n");
    if (bad.length) lines.push(say2("weeklyRegret", { n: String(bad.length), amt: V.money(sum(bad)) }));
    const week = L.billsDue(dayIso(0), dayIso(7));
    if (week.length) { const v = billVars(week); v.n = week.length + (week.length === 1 ? " bill" : " bills"); lines.push(say2("askBills", v)); }
    const owed = L.owed();
    if (owed.length) lines.push(say2("weeklyOwed", { amt: V.money(sum(owed)) }));
    if (lines.length === 2 && last.length) lines.push(say2("weeklyGood"));
    return lines.join(" ");
  }

  function seeReport() {
    const line = V.say(current.id, "reportOpen");
    close();
    V.openDashboard({ line });
  }

  // Her reaction to a newly logged expense (also shown on the dashboard).
  V.ledgerReaction = function (e) {
    const L = V.ledger, fill = (s) => s.replace(/\{(\w+)\}/g, (a, k) => vars[k] != null ? vars[k] : a);
    const d = L.fromIso(e.date);
    const month = L.inMonth(d.getFullYear(), d.getMonth()).reduce((a, x) => a + x.amount, 0);
    const cap = L.monthlyCap, catCap = L.catCap(e.category);
    const catTotal = L.inMonth(d.getFullYear(), d.getMonth()).filter((x) => x.category === e.category).reduce((a, x) => a + x.amount, 0);
    const vars = { amt: V.money(e.amount), cat: e.category, total: V.money(month), cap: cap ? V.money(cap) : "", left: cap ? V.money(Math.max(0, cap - month)) : "" };
    let pool = "logged";
    if (cap && month > cap) pool = "loggedOverCap";
    else if (catCap && catTotal > catCap) { pool = "loggedOverCatCap"; vars.catCap = V.money(catCap); }
    else if (e.category === L.OTHERS) pool = "loggedOthers";
    else if (e.amount >= (cap ? cap * 0.1 : 300)) pool = "loggedBig";
    return fill(V.say("valerie", pool));
  };

  function leave() {
    const id = current.id;
    show(V.say(id, "bye"), []);
    setTimeout(close, 1600);
  }

  function close() {
    clearInterval(typing);
    box.hidden = true;
    document.body.classList.remove("talking");
    if (current && V.actors && V.actors[current.id]) V.actors[current.id].setTalking(false);
    current = null;
    if (lastFocus) lastFocus.focus();
  }

  V.talkTo = function (id) {
    const c = V.characters[id];
    if (!c) return;
    if (current && current.id === id) { menu(V.say(id, "poke")); return; }
    lastFocus = document.activeElement;
    current = c;
    box.style.setProperty("--c", c.color);
    portrait.src = c.portrait;
    portrait.alt = c.name;
    nameEl.textContent = c.name;
    roleEl.textContent = c.role;
    box.hidden = false;
    document.body.classList.add("talking");
    if (V.actors && V.actors[id]) V.actors[id].setTalking(true); // she stops and turns to you
    const weekly = id === "valerie" ? weeklyCheckin() : "";
    const remind = id === "valerie" && !weekly ? billReminder() : "";
    menu(weekly || (V.say(id, greetingPool()) + (remind ? " " + remind : "")));
  };

  box.querySelector(".dlg-close").addEventListener("click", close);
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !box.hidden) close();
  });
})();
