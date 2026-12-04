// Valerie's daily routine (living world). Pure clock maths: the same time gives the
// same answer on every page, so the hub and the Finance room always agree.
//
// Base day (minutes after midnight). Each boundary moves by up to ±JITTER minutes,
// seeded by the date, so every day is a little different but stays the same all day.
// "Call her" keeps her in the Finance room until the end of the slot she was called from.

window.VILLAGE = window.VILLAGE || {};

(function () {
  const V = window.VILLAGE;
  const BASE = [
    [0,        "finance"],
    [11 * 60 + 40, "plaza"],    // lunch
    [13 * 60,  "finance"],
    [15 * 60 + 30, "atrium"],   // meeting
    [16 * 60 + 15, "finance"],
    [18 * 60,  "gym"],
    [19 * 60 + 15, "plaza"],    // evening stroll
    [19 * 60 + 45, "finance"]
  ];
  const JITTER = 10;
  const LABEL = { finance: "in the Finance Building", plaza: "on the plaza", atrium: "at the Atrium", gym: "at the Trainer Gym" };
  const KEY = "aicity.valerie.called";

  // small seeded random from the date (same numbers all day)
  function seeded(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    return function () {
      h = (h + 0x6d2b79f5) | 0;
      let t = Math.imul(h ^ (h >>> 15), 1 | h);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const dayKey = (d) => d.getFullYear() + "-" + (d.getMonth() + 1) + "-" + d.getDate();

  // today's slots as [{ start: Date, end: Date, place }]
  function day(d) {
    const r = seeded("valerie " + dayKey(d));
    const mid = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    const starts = BASE.map(([m], i) => (i === 0 ? 0 : m + Math.round((r() * 2 - 1) * JITTER)));
    return BASE.map(([, place], i) => ({
      place,
      start: new Date(mid.getTime() + starts[i] * 60000),
      end: new Date(mid.getTime() + (i + 1 < BASE.length ? starts[i + 1] : 24 * 60) * 60000)
    }));
  }

  // testing aid: V.routine.offset = minutes to shift the clock (0 = real time)
  const clock = () => new Date(Date.now() + (V.routine ? V.routine.offset || 0 : 0) * 60000);

  // "Call her" is saved as "start-end" of the away slot she was called from, and only counts inside
  // that window. Test links (?time=) keep it in this page only, so a test never sticks to real life
  // (bug 2026-12-04: a test Call her at 12:15 kept her inside on every later test link).
  let memCalled = "";  // this page only (test mode, or browser storage blocked)
  const testing = () => !!(V.routine && V.routine.offset);
  function calledUntil(now) {
    let v = memCalled;
    if (!testing()) v = V.store.get(KEY) || v;
    const [a, b] = String(v).split("-").map(Number);
    return b && now.getTime() >= a && now.getTime() < b ? b : 0;
  }

  // where is she now? → { place, label, slot, back (Date she's due in Finance, if away), called }
  function where(now) {
    now = now || clock();
    const slots = day(now);
    const slot = slots.find((s) => now >= s.start && now < s.end) || slots[slots.length - 1];
    const called = calledUntil(now);
    if (called && slot.place !== "finance") return { place: "finance", label: LABEL.finance, slot, called: true };
    const back = slot.place === "finance" ? null : slot.end;
    return { place: slot.place, label: LABEL[slot.place], slot, back };
  }

  // "Call her": back to Finance until the end of the current away slot
  function callBack() {
    const w = where();
    if (w.place === "finance") return;
    memCalled = w.slot.start.getTime() + "-" + w.slot.end.getTime();
    if (!testing()) V.store.set(KEY, memCalled);
  }

  const time = (d) => d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });

  // testing: add ?time=12:00 to the page address to pretend it's that time of day
  let offset = 0;
  const m = /[?&]time=(\d{1,2}):(\d{2})/.exec(location.search);
  if (m) { const n = new Date(); offset = (+m[1] * 60 + +m[2]) - (n.getHours() * 60 + n.getMinutes()); }

  V.routine = { where, callBack, day, time, clock, LABEL, offset };
})();
