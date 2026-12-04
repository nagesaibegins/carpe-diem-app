// Finance ledger — the money data every Finance feature reads and writes.
// Saved through VILLAGE.store (js/storage.js): text data + receipt files.
// No network, no accounts. Use Export/Import on the dashboard for backups.
//
//   VILLAGE.ledger.parse(text)          → { amount, date, category, note, ... } (live preview)
//   VILLAGE.ledger.add(parsed)          → saved expense
//   VILLAGE.ledger.update(id, fields) / remove(id)
//   VILLAGE.ledger.learn(parsed, cat)   → remember your category correction
//   VILLAGE.ledger.on(fn)               → called after every change
//
// Used by the dashboard (js/dashboard.js) and by Valerie's "Log New" (js/dialogue.js).

window.VILLAGE = window.VILLAGE || {};

(function () {
  const V = window.VILLAGE;
  const KEY = "aicity.finance.v1";
  const OTHERS = "Others";

  // ---------- state ----------
  const blank = () => ({ v: 1, expenses: [], monthlyCap: null, catCaps: {}, learned: {}, catColor: {} });
  let state = Object.assign(blank(), V.store.getJSON(KEY, {}));

  const listeners = [];
  // the cloud copy replaced the ledger (another device saved): reload and redraw
  V.store.onRemote((k) => {
    if (k !== KEY) return;
    state = Object.assign(blank(), V.store.getJSON(KEY, {}));
    listeners.forEach((fn) => { try { fn(); } catch (e) { console.error(e); } });
  });
  function save() {
    V.store.setJSON(KEY, state);
    listeners.forEach((fn) => { try { fn(); } catch (e) { console.error(e); } });
  }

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
    if (state.learned[phrase]) return { category: state.learned[phrase], source: "learned", word: phrase };
    const learnedHit = Object.keys(state.learned).filter((k) => low.includes(" " + k + " ")).sort((a, b) => b.length - a.length)[0];
    if (learnedHit) return { category: state.learned[learnedHit], source: "learned", word: learnedHit };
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
    if (phrase) state.learned[phrase] = category;
    const w = words(parsed.note).find((x) => x !== parsed.catWord && !(parsed.catWord || "").split(" ").includes(x));
    if (w) state.learned[w] = category;
    if (parsed.catSource === "learned" && parsed.catWord && state.learned[parsed.catWord]) state.learned[parsed.catWord] = category;
    save();
  }

  // ---------- categories + colours ----------
  // A category gets a colour when it first reaches the dashboard's top 6 (claim),
  // and keeps it forever after (colour follows the category, never its rank).
  // The 7 slots are the validated dark categorical palette; a category without a
  // slot (and "Others") is neutral grey. Names are always shown next to colours.
  const SLOTS = ["#3987e5", "#d95926", "#199e70", "#c98500", "#d55181", "#0ca30c", "#9085e9"];
  const GREY = "#7d86ad";
  function colorOf(cat, claim) {
    if (cat === OTHERS) return GREY;
    if (state.catColor[cat] == null || state.catColor[cat] < 0) {
      if (claim !== "claim") return GREY;
      const used = Object.values(state.catColor);
      const free = SLOTS.findIndex((c, i) => !used.includes(i));
      if (free < 0) return GREY;
      state.catColor[cat] = free;
      V.store.setJSON(KEY, state);
    }
    return SLOTS[state.catColor[cat]];
  }
  function categories() {
    const set = new Set(state.expenses.map((e) => e.category));
    return [...set].sort();
  }

  // ---------- expenses ----------
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  function add(p) {
    if (!p || !p.amount) return null;
    const e = {
      id: uid(), date: p.date, amount: p.amount, category: p.category || OTHERS,
      note: p.note || "", payment: p.payment || "", receipt: p.receipt || null, created: Date.now()
    };
    state.expenses.push(e);
    save();
    return e;
  }
  function update(id, fields) {
    const e = state.expenses.find((x) => x.id === id);
    if (!e) return null;
    Object.assign(e, fields);
    save();
    return e;
  }
  function remove(id) {
    const e = state.expenses.find((x) => x.id === id);
    state.expenses = state.expenses.filter((x) => x.id !== id);
    if (e && e.receipt) delReceipt(e.receipt);
    save();
  }
  const get = (id) => state.expenses.find((x) => x.id === id) || null;
  const all = () => state.expenses.slice();
  const inMonth = (y, m) => state.expenses.filter((e) => { const d = fromIso(e.date); return d.getFullYear() === y && d.getMonth() === m; });

  // ---------- caps ----------
  function setMonthlyCap(v) { state.monthlyCap = v > 0 ? Math.round(v * 100) / 100 : null; save(); }
  function setCatCap(cat, v) { if (v > 0) state.catCaps[cat] = Math.round(v * 100) / 100; else delete state.catCaps[cat]; save(); }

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

  // ---------- backup ----------
  function exportJSON() {
    return JSON.stringify({ app: "AI City Finance", exported: new Date().toISOString(), data: state }, null, 2);
  }
  function importJSON(text) {
    const obj = JSON.parse(text);
    const data = obj.data || obj;
    if (!Array.isArray(data.expenses)) throw new Error("Not an AI City Finance backup.");
    const have = new Set(state.expenses.map((e) => e.id));
    let added = 0;
    data.expenses.forEach((e) => { if (!have.has(e.id)) { state.expenses.push(e); added++; } });
    if (data.monthlyCap) state.monthlyCap = data.monthlyCap;
    Object.assign(state.catCaps, data.catCaps || {});
    Object.assign(state.learned, data.learned || {});
    Object.keys(data.catColor || {}).forEach((c) => { if (state.catColor[c] == null) state.catColor[c] = data.catColor[c]; });
    save();
    return added;
  }

  V.ledger = {
    OTHERS, parse, learn, add, update, remove, get, all, inMonth, categories, colorOf,
    get monthlyCap() { return state.monthlyCap; }, setMonthlyCap,
    catCap: (c) => state.catCaps[c] || null, setCatCap,
    putReceipt, getReceipt, delReceipt, exportJSON, importJSON,
    iso, fromIso, dateLabel: (s) => dateLabel(s, new Date()),
    on: (fn) => listeners.push(fn)
  };
})();
