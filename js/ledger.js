// Finance ledger — the money data every Finance feature reads and writes.
// Since 2026-12-08 the data IS the MONETA workspace (moneta.html, opened from the Finance Building):
// one record in VILLAGE.store under "aicity.moneta.v1" (synced). This file is a small adapter so
// Valerie, the room screens, the phone panel and the log box keep the same simple API:
//
//   VILLAGE.ledger.parse(text)          → { amount, date, category, note, ... } (live preview)
//   VILLAGE.ledger.add(parsed)          → saved expense (a MONETA "Spending" entry)
//   VILLAGE.ledger.update(id, fields) / remove(id) / get(id) / all() / inMonth(y, m)
//   VILLAGE.ledger.learn(parsed, cat)   → remember your category correction
//   VILLAGE.ledger.monthlyCap / catCap(cat)   (MONETA Settings limit / monthly category budgets, in RM)
//   VILLAGE.ledger.bills() / billsDue(fromIso, toIso) → [{ bill, due }] unpaid bill dates
//   VILLAGE.ledger.on(fn)               → called after every change (here, in MONETA, or from the cloud)
//   VILLAGE.ledger.notify()             → MONETA calls this after it saves
//
// Amounts: MONETA stores cents (integers); this API speaks RM (numbers with 2 decimals).

window.VILLAGE = window.VILLAGE || {};

(function () {
  const V = window.VILLAGE;
  const KEY = "aicity.moneta.v1";
  const OTHERS = "Other";
  const MAIN = "main"; // the built-in "Wallet" account used while Accounts & income is off
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

  // ---------- state (MONETA workspace) ----------
  function blank() {
    return {
      version: 1,
      accounts: [{ id: MAIN, name: "Wallet", type: "cash", openDate: "2000-01-01", opening: 0, openInvestment: 0, liquid: true, archived: false, system: true }],
      transactions: [], goals: [], budgets: [], bills: [],
      settings: { payday: 1, money: false, monthlyCap: 0 },
      extra: { learned: {}, catColor: {} },
      updatedAt: null
    };
  }
  let raw = null, cache = null;
  function cur() {
    const r = V.store.get(KEY);
    if (r !== raw || !cache) {
      raw = r;
      let s = null;
      try { s = r ? JSON.parse(r) : null; } catch (e) { s = null; }
      cache = fix(s || blank());
    }
    return cache;
  }
  // fill in anything an older / foreign copy is missing (never removes data)
  function fix(s) {
    const b = blank();
    ["accounts", "transactions", "goals", "budgets", "bills"].forEach((k) => { if (!Array.isArray(s[k])) s[k] = []; });
    if (!s.accounts.some((a) => a.id === MAIN)) s.accounts.unshift(b.accounts[0]);
    s.settings = Object.assign({}, b.settings, s.settings || {});
    s.extra = Object.assign({ learned: {}, catColor: {} }, s.extra || {});
    s.version = 1;
    return s;
  }
  const ex = () => cur().extra;
  const listeners = [];
  function notify() { listeners.forEach((fn) => { try { fn(); } catch (e) { console.error(e); } }); }
  function write(s, quiet) {
    s.updatedAt = new Date().toISOString();
    raw = JSON.stringify(s); cache = s;
    V.store.set(KEY, raw);
    if (!quiet) notify();
  }
  const commit = () => write(cur());
  // the cloud copy replaced the workspace (another device saved): redraw everything
  V.store.onRemote((k) => { if (k === KEY) notify(); });
  // another tab saved
  window.addEventListener("storage", (e) => { if (e.key === KEY) notify(); });

  // ---------- dates ----------
  const pad = (n) => String(n).padStart(2, "0");
  const iso = (d) => d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
  const fromIso = (s) => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
  const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
  const DAYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
  const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };

  function dateLabel(s, now) {
    const t = iso(now), y = iso(addDays(now, -1));
    const d = fromIso(s);
    const nice = d.getDate() + " " + MONTHS[d.getMonth()][0].toUpperCase() + MONTHS[d.getMonth()].slice(1);
    if (s === t) return "Today, " + nice;
    if (s === y) return "Yesterday, " + nice;
    return nice + (d.getFullYear() !== now.getFullYear() ? " " + d.getFullYear() : "");
  }

  // ---------- parser ----------
  // Works on the original text (case kept for the note); each recognised piece is cut out.
  function parse(text, now) {
    now = now || new Date();
    let rest = " " + String(text || "") + " ";
    const cut = (re, fn) => {
      const m = rest.match(re);
      if (!m) return false;
      const r = fn(m);
      if (r === false) return false;
      rest = rest.slice(0, m.index) + " " + rest.slice(m.index + m[0].length);
      return true;
    };

    // 1) date
    let date = null;
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const setDate = (d) => { if (isNaN(d)) return false; if (d > today) d.setFullYear(d.getFullYear() - 1); date = d; };
    cut(/\s(today|tdy|hari ini)\b/i, () => (date = today)) ||
    cut(/\s(yesterday|ytd|semalam)\b/i, () => (date = addDays(today, -1))) ||
    cut(/\s(\d{1,2})\s*days?\s*ago\b/i, (m) => (date = addDays(today, -Number(m[1])))) ||
    cut(/\s(last\s+)?(sunday|monday|tuesday|wednesday|thursday|friday|saturday|sun|mon|tue|tues|wed|thu|thur|thurs|fri|sat)\b(?!\s*\d)/i, (m) => {
      const want = DAYS.indexOf(m[2].toLowerCase().slice(0, 3));
      let back = (today.getDay() - want + 7) % 7;
      if (m[1] && back === 0) back = 7;
      date = addDays(today, -back);
    }) ||
    // "28/11", "28-11-2026", "28.11.2026" (a dot needs the year, so "12.50" stays an amount)
    cut(/\s(\d{1,2})(?:[\/\-](\d{1,2})(?:[\/\-](\d{2,4}))?|\.(\d{1,2})\.(\d{2,4}))(?=\s)/, (m) => {
      if (m[4]) { m[2] = m[4]; m[3] = m[5]; }
      if (!m[2]) return false;
      const day = +m[1], mon = +m[2];
      if (day < 1 || day > 31 || mon < 1 || mon > 12) return false;
      let y = m[3] ? +m[3] : today.getFullYear();
      if (y < 100) y += 2000;
      if (m[3]) { date = new Date(y, mon - 1, day); return; }
      return setDate(new Date(y, mon - 1, day));
    }) ||
    cut(/\s(\d{1,2})(?:st|nd|rd|th)?\s+(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?(?=\s)/i, (m) =>
      setDate(new Date(today.getFullYear(), MONTHS.indexOf(m[2].toLowerCase()), +m[1]))) ||
    cut(/\s(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+(\d{1,2})(?:st|nd|rd|th)?(?=\s)/i, (m) =>
      setDate(new Date(today.getFullYear(), MONTHS.indexOf(m[1].toLowerCase()), +m[2])));
    if (!date) date = today;

    // 2) amount — hide words that contain digits first (e.g. "99 speedmart", "ron95")
    const masked = [];
    allPhrases().filter((p) => /\d/.test(p)).forEach((p) => {
      const re = new RegExp("(^|\\s)(" + p.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + ")(?=\\s)", "i");
      rest = rest.replace(re, (all, sp, w) => { masked.push(w); return sp + "\u0001" + (masked.length - 1) + "\u0001"; });
    });
    let amount = null;
    const num = (s, k) => {
      let t = s;
      if (/^\d{1,3}(,\d{3})+(\.\d{1,2})?$/.test(t)) t = t.replace(/,/g, "");
      else if (/^\d+,\d{1,2}$/.test(t)) t = t.replace(",", ".");
      else t = t.replace(/,/g, "");
      const v = parseFloat(t) * (k ? 1000 : 1);
      return isFinite(v) && v > 0 ? Math.round(v * 100) / 100 : null;
    };
    const N = "(\\d[\\d,]*(?:\\.\\d{1,2})?)(k)?";
    cut(new RegExp("\\s(?:rm|myr)\\s*" + N + "(?=\\s|[a-z])", "i"), (m) => { amount = num(m[1], m[2]); if (!amount) return false; }) ||
    cut(new RegExp("\\s" + N + "\\s*(?:rm|myr|ringgit)\\b", "i"), (m) => { amount = num(m[1], m[2]); if (!amount) return false; }) ||
    cut(new RegExp("\\s" + N + "(?=\\s)", "i"), (m) => { amount = num(m[1], m[2]); if (!amount) return false; });
    rest = rest.replace(/\u0001(\d+)\u0001/g, (a, i) => masked[+i]);

    // 3) note = what's left, minus filler at the edges
    let note = rest.replace(/\s+/g, " ").trim()
      .replace(/^((spent|paid|bought|buy|beli|bayar|on|for|at|the|a|an|untuk|kat|di|rm|myr)\s+)+/i, "")
      .replace(/(\s+(on|for|at|di|kat|rm|myr))+$/i, "")
      .trim();
    if (/^(rm|myr|on|for|at)$/i.test(note)) note = "";

    // 4) category: your corrections first, then the built-in list
    const guess = guessCategory(note);
    return {
      amount, date: iso(date), dateLabel: dateLabel(iso(date), now),
      note: note ? note[0].toUpperCase() + note.slice(1) : "",
      category: guess.category, catSource: guess.source, catWord: guess.word
    };
  }

  function allPhrases() {
    const out = [];
    const W = V.ledgerWords || {};
    Object.keys(W).forEach((c) => W[c].forEach((p) => out.push(p)));
    return out;
  }

  const STOP = new Set(["the", "and", "with", "for", "from", "at", "on", "in", "to", "of", "my", "our", "di", "kat", "dan", "untuk", "some", "few", "new", "buy", "bought", "paid", "spent", "beli", "bayar"]);
  function words(note) {
    return note.toLowerCase().split(/[^a-z0-9']+/).filter((w) => w.length >= 2 && !STOP.has(w));
  }

  function guessCategory(note) {
    const low = " " + note.toLowerCase().replace(/[^a-z0-9' ]+/g, " ").replace(/\s+/g, " ") + " ";
    const phrase = low.trim();
    if (!phrase) return { category: OTHERS, source: "none", word: "" };
    // learned: whole note, then any learned word/phrase (longest first)
    if (ex().learned[phrase]) return { category: ex().learned[phrase], source: "learned", word: phrase };
    const learnedHit = Object.keys(ex().learned).filter((k) => low.includes(" " + k + " ")).sort((a, b) => b.length - a.length)[0];
    if (learnedHit) return { category: ex().learned[learnedHit], source: "learned", word: learnedHit };
    // built-in list, longest phrase wins
    let best = null;
    const W = V.ledgerWords || {};
    Object.keys(W).forEach((c) => W[c].forEach((p) => {
      if (low.includes(" " + p + " ") && (!best || p.length > best.word.length)) best = { category: c, source: "list", word: p };
    }));
    // a category you created yourself, named in the note ("45 cat food" → "Cat Food" if it exists)
    if (!best) {
      const own = categories().find((c) => c !== OTHERS && low.includes(" " + c.toLowerCase() + " "));
      if (own) return { category: own, source: "learned", word: own.toLowerCase() };
    }
    return best || { category: OTHERS, source: "none", word: "" };
  }

  // remember a correction: the whole note, plus its first distinctive word.
  // "cat food" → Pets learns "cat food" and "cat", not "food" (so lunch "food" stays Dining).
  // If the wrong guess came from an earlier correction of yours, that one is overwritten.
  function learn(parsed, category) {
    if (!parsed || !category) return;
    const phrase = parsed.note.toLowerCase().replace(/[^a-z0-9' ]+/g, " ").replace(/\s+/g, " ").trim();
    if (phrase) ex().learned[phrase] = category;
    const w = words(parsed.note).find((x) => x !== parsed.catWord && !(parsed.catWord || "").split(" ").includes(x));
    if (w) ex().learned[w] = category;
    if (parsed.catSource === "learned" && parsed.catWord && ex().learned[parsed.catWord]) ex().learned[parsed.catWord] = category;
    commit();
  }


  // ---------- categories + colours ----------
  // Each category keeps one colour from the validated dark palette, given the first time it's shown.
  // Past 7 categories (and "Other") are neutral grey. Names are always shown next to colours.
  const SLOTS = ["#3987e5", "#d95926", "#199e70", "#c98500", "#d55181", "#0ca30c", "#9085e9"];
  const GREY = "#7d86ad";
  function colorOf(cat) {
    if (!cat || cat === OTHERS) return GREY;
    const cc = ex().catColor;
    if (cc[cat] == null || cc[cat] < 0) {
      const used = Object.values(cc);
      const free = SLOTS.findIndex((c, i) => !used.includes(i));
      if (free < 0) return GREY;
      cc[cat] = free;
      write(cur(), true);
    }
    return SLOTS[cc[cat]];
  }
  // the parser's word-list categories (MONETA's names) + any you've used
  function categories() {
    const set = new Set(Object.keys(V.ledgerWords || {}));
    set.add(OTHERS);
    cur().transactions.forEach((t) => { if (t.type === "expense" && t.category) set.add(t.category); });
    return [...set].sort();
  }

  // ---------- expenses (MONETA "Spending" entries) ----------
  const toCents = (rm) => Math.round(Number(rm) * 100);
  const toExp = (t) => ({
    id: t.id, date: t.date, amount: t.amount / 100, category: t.category || OTHERS, note: t.note || "",
    payment: t.payment || "", receipt: t.receipt || null, created: t.seq, billId: t.bill || null, worth: t.worth || ""
  });
  const expenses = () => cur().transactions.filter((t) => t.type === "expense");
  const todayIso = () => iso(new Date());
  function add(p) {
    if (!p || !(p.amount > 0)) return null;
    const s = cur();
    const date = p.date && p.date <= todayIso() ? p.date : todayIso(); // MONETA never records the future
    const t = {
      id: uid(), seq: Math.max(0, ...s.transactions.map((x) => x.seq || 0)) + 1, type: "expense", date,
      amount: toCents(p.amount), account: MAIN, to: "", goal: "", category: p.category || OTHERS, note: p.note || "",
      bill: "", occurrence: "", payment: p.payment || "", receipt: p.receipt || null
    };
    s.transactions.push(t);
    write(s);
    return toExp(t);
  }
  function update(id, fields) {
    const s = cur(), t = s.transactions.find((x) => x.id === id);
    if (!t) return null;
    const f = Object.assign({}, fields);
    if ("amount" in f) f.amount = toCents(f.amount);
    if ("date" in f && !(f.date && f.date <= todayIso())) delete f.date;
    Object.assign(t, f);
    write(s);
    return toExp(t);
  }
  function remove(id) {
    const s = cur(), t = s.transactions.find((x) => x.id === id);
    s.transactions = s.transactions.filter((x) => x.id !== id);
    if (t && t.receipt) delReceipt(t.receipt);
    write(s);
  }
  const get = (id) => { const t = cur().transactions.find((x) => x.id === id); return t ? toExp(t) : null; };
  const all = () => expenses().map(toExp);
  const inMonth = (y, m) => all().filter((e) => { const d = fromIso(e.date); return d.getFullYear() === y && d.getMonth() === m; });

  // ---------- bills (read side, for Valerie's reminders) ----------
  // same dates MONETA uses: occurrence i of a bill, unpaid = no Spending entry for that bill + date
  function occurrence(b, i) {
    if (b.frequency === "once") return i === 0 ? b.start : null;
    if (b.frequency === "weekly") return iso(addDays(fromIso(b.start), i * 7));
    const d = fromIso(b.start); let y = d.getFullYear(), m = d.getMonth();
    if (b.frequency === "monthly") m += i; else y += i;
    return iso(new Date(y, m, Math.min(d.getDate(), new Date(y, m + 1, 0).getDate())));
  }
  const billOut = (b) => ({ id: b.id, name: b.name, amount: b.amount / 100, category: b.category, every: b.frequency, done: false });
  function billsDue(fromS, toS) {
    const s = cur(), out = [];
    s.bills.forEach((b) => {
      for (let i = 0; i < 5000; i++) {
        const due = occurrence(b, i);
        if (!due || due > toS || (b.end && due > b.end)) break;
        if (due >= fromS && !s.transactions.some((t) => t.bill === b.id && t.occurrence === due)) out.push({ bill: billOut(b), due });
        if (b.frequency === "once") break;
      }
    });
    return out.sort((a, b) => a.due.localeCompare(b.due) || a.bill.name.localeCompare(b.bill.name));
  }
  // a bill is "done" when nothing is left to pay (paid one-off, or ended and all paid)
  const bills = () => cur().bills.map((b) => {
    const o = billOut(b);
    const ended = b.frequency === "once" || (b.end && b.end < todayIso());
    o.done = !!ended && !billsDue("0000-01-01", "9999-12-31").some((x) => x.bill.id === b.id);
    return o;
  });

  // ---------- limits ----------
  // monthly spending limit lives in MONETA Settings; category caps are MONETA's monthly budgets
  function catCap(cat) {
    const b = cur().budgets.find((x) => x.category === cat && x.period === "monthly");
    return b ? b.amount / 100 : null;
  }
  function setMonthlyCap(v) { const s = cur(); s.settings.monthlyCap = v > 0 ? toCents(v) : 0; write(s); }

  // ---------- receipts (files, via VILLAGE.store) ----------
  // photos are shrunk first (~200 KB, still readable) so the cloud copy stays small; PDFs kept as they are
  const putReceipt = async (file) => {
    const small = await shrinkPhoto(file);
    return V.store.files.put("r" + uid(), { blob: small, name: file.name, type: small.type || file.type });
  };
  const TARGET = 220 * 1024, MAXSIDE = 1600;
  async function shrinkPhoto(file) {
    if (!/^image\/(jpeg|png|webp|bmp|heic|heif)$/i.test(file.type || "")) return file;
    let img;
    try { img = await createImageBitmap(file); } catch (e) { return file; }  // can't read it: keep original
    if (Math.max(img.width, img.height) <= MAXSIDE && file.size <= TARGET) { img.close && img.close(); return file; }
    const cv = document.createElement("canvas");
    const g = cv.getContext("2d");
    let out = null;
    // try smaller sizes only if a very busy photo is still too big (most receipts stop at the first)
    for (const side of [MAXSIDE, 1200, 900]) {
      const k = Math.min(1, side / Math.max(img.width, img.height));
      cv.width = Math.round(img.width * k); cv.height = Math.round(img.height * k);
      g.fillStyle = "#fff"; g.fillRect(0, 0, cv.width, cv.height);  // transparent PNG → white, not black
      g.drawImage(img, 0, 0, cv.width, cv.height);
      for (const q of [0.82, 0.72, 0.62, 0.52]) {
        out = await new Promise((res) => cv.toBlob(res, "image/jpeg", q));
        if (out && out.size <= TARGET) break;
      }
      if (out && out.size <= TARGET) break;
    }
    img.close && img.close();
    return out && out.size < file.size ? out : file;
  }
  const getReceipt = (id) => V.store.files.get(id);
  const delReceipt = (id) => V.store.files.del(id);


  V.ledger = {
    KEY, OTHERS, MAIN, parse, learn, add, update, remove, get, all, inMonth, categories, colorOf,
    get monthlyCap() { const c = cur().settings.monthlyCap; return c > 0 ? c / 100 : null; }, setMonthlyCap, catCap,
    get moneyOn() { return !!cur().settings.money; },
    bills, billsDue,
    putReceipt, getReceipt, delReceipt,
    iso, fromIso, dateLabel: (s) => dateLabel(s, new Date()),
    on: (fn) => listeners.push(fn), notify, blank, fix,
    // money people owe you (MONETA "Owed to you"): open items, in RM
    owed: () => (ex().owed || []).filter((o) => !o.back).map((o) => ({ ...o, amount: o.amount / 100 })),
    // Valerie's weekly check-in: which week (Monday's date) she last did it
    get checkinWeek() { return ex().checkin || ""; },
    markCheckin(week) { const s = cur(); s.extra.checkin = week; write(s, true); }
  };
})();
