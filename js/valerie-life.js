// Valerie's living world: moves her between the Finance room and the hub following
// VILLAGE.routine (routine.js). Works on both pages:
//  - Finance room (scene.exit): she walks out when her routine takes her away and
//    walks back in when it's Finance time again. While she's out, a note on her desk
//    says where she is + when she's back, with a "Call her" button.
//  - Hub (scene.doors): she shows up on the plaza streets, walks between building
//    doors and vanishes into the Gym / Atrium / Finance. A top-bar chip says where she is.
// Transitions wait while you're talking to her. Checked every few seconds.

(function () {
  const V = window.VILLAGE, R = V.routine, S = V.scene;
  const a = V.actors && V.actors.valerie;
  if (!R || !S || !a) return;
  const isHub = !!S.doors;
  const talking = () => document.body.classList.contains("talking") || document.body.classList.contains("dashing") || document.body.classList.contains("carrying");
  const leavePool = { plaza: "leavePlaza", atrium: "leaveAtrium", gym: "leaveGym" };
  let last = R.where().place, busy = false;

  // ---------- Finance room ----------
  let note = null;
  function makeNote() {
    const stage = document.getElementById("stage");
    const [, , W, H] = document.getElementById("hotspots").getAttribute("viewBox").split(/\s+/).map(Number);
    const at = S.notePos || S.nodes.seat;
    note = document.createElement("div");
    note.className = "away-note";
    note.style.left = (at[0] / W) * 100 + "%";
    note.style.top = ((at[1] - 70) / H) * 100 + "%";
    note.innerHTML = `<b>Valerie is out</b><span class="away-where"></span><br><button type="button">📞 Call her</button>`;
    note.querySelector("button").addEventListener("click", () => { R.callBack(); tick(true); });
    stage.appendChild(note);
  }
  function noteText(w) {
    note.querySelector(".away-where").textContent = w.place === "finance" ? "" :
      `She's ${w.label}. Back around ${R.time(w.back)}.`;
  }

  function financeTick(force) {
    const w = R.where();
    if (w.place !== "finance" && note) noteText(w);
    if (busy || (talking() && !force)) return;
    if (w.place === "finance" && !a.present) {
      note.hidden = true;
      a.enter(S.exit, "seat");
      if (w.called) a.bubble("calledBack");
    } else if (w.place !== "finance" && a.present) {
      busy = true;
      a.bubble(leavePool[w.place] || "bye");
      setTimeout(() => a.leave(S.exit, () => { busy = false; noteText(R.where()); note.hidden = false; }), 1500);
    }
    last = w.place;
  }

  // ---------- Hub ----------
  let chip = null;
  function makeChip() {
    const right = document.querySelector(".topbar-right");
    chip = document.createElement("span");
    chip.className = "life-chip";
    chip.innerHTML = `<i></i><span></span>`;
    right.prepend(chip);
  }
  function chipText(w) {
    chip.querySelector("span").textContent = "Valerie: " + w.label + (w.back && w.place !== "plaza" ? " · back at Finance ~" + R.time(w.back) : "");
  }
  function hubTick() {
    const w = R.where();
    chipText(w);
    if (busy || talking() || w.place === last) return;
    const from = last, to = w.place;
    last = to;
    busy = true;
    const done = () => { busy = false; };
    if (from !== "plaza") a.enter(S.doors[from]);             // she comes out of the building she was in
    if (to === "plaza") { done(); return; }                    // …and stays on the plaza (her routine there)
    a.leave(S.doors[to], done);                                // …or walks over to the next door and goes in
  }

  function tick(force) { if (isHub) hubTick(); else financeTick(force); }

  // ---------- start: put her where the routine says ----------
  const w0 = R.where();
  if (isHub) {
    document.body.classList.add("hubview");
    makeChip();
    chipText(w0);
    if (w0.place === "plaza") {
      const spots = (S.activities.valerie || []).map((x) => x.place);
      a.placeAt(spots[Math.floor(Math.random() * spots.length)]);
    } else a.hide();
  } else {
    makeNote();
    if (w0.place === "finance") note.hidden = true;
    else { a.hide(); noteText(w0); }
  }
  // test a time of day with ?time=12:15 in the page address (routine.js); the top-bar dropdown was removed (director 2026-12-04)
  // …and keep it when going back to the plaza
  { const t = /[?&]time=[^&]+/.exec(location.search), back = document.querySelector(".plaza-btn");
    if (t && back) back.href = "index.html?" + t[0].slice(1); }

  setInterval(tick, 4000);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) tick(); });
  V.life = { tick };
})();
