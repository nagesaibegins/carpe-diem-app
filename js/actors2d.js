// 2D actors: characters living in a scene (building interior now, hub later).
// Reads VILLAGE.characters (who + animations) and VILLAGE.scene (floor points,
// links, walkable floor, seats, room light, activities, foreground occluders).
//
// Each character is drawn on its own canvas:
//  - true colours: the room only adds a thin rim of light on the edges that face
//    a light source (nothing is darkened or tinted), plus a soft contact shadow
//    and a faint wet-floor reflection
//  - sharp: every animation is pre-scaled (in halving steps) to the exact size
//    it is shown at, then drawn 1:1
//  - smooth: walking eases in/out, and switching animation or direction cross-fades
//  - hidden by objects it stands behind (desk, railing, stair rail)
//
// Routine: do an activity at a place → pick the next one (weighted, never the
// same twice) → walk there along the links → repeat.
// Mouse: a quick click talks to the character. Click-and-hold (or drag) picks
// them up; drop them anywhere: on a seat they sit, near an activity spot they do
// it, anywhere else they land on the nearest floor, grumble, and stay a while.
// Motion Off (body.calm) freezes the routine (carrying still works).

(function () {
  const V = window.VILLAGE;
  const S = V.scene;
  if (!S || !V.characters) return;
  const stage = document.getElementById("stage");
  const [, , W, H] = document.getElementById("hotspots").getAttribute("viewBox").split(/\s+/).map(Number);
  const TAU = Math.PI * 2;
  const rand = (a, b) => a + Math.random() * (b - a);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const h = S.actorHeight;
  // canvas box (see .actor-canvas in style.css): 0.96h wide × 1.9h tall, feet at 1.4h
  const BOX_H = 1.9, FEET_AT = 1.4;
  const FADE = 0.16;          // cross-fade time (s) when the animation or facing changes
  const LIFT = 22;            // how high (art px) a carried character hangs above the floor

  V.actors = {};
  // what the room should react to (fx-room.js eases toward these, 0–1)
  V.roomFx = V.roomFx || { screens: 0, vault: 0, report: 0, pad: 0 };

  // ---------- small helpers ----------
  function hexA(hex, a) {
    const n = parseInt(hex.slice(1), 16);
    return "rgba(" + (n >> 16) + "," + ((n >> 8) & 255) + "," + (n & 255) + "," + a + ")";
  }
  function glow(x, cx, cy, r, color, a) {
    if (a <= 0) return;
    const g = x.createRadialGradient(cx, cy, 0, cx, cy, r);
    g.addColorStop(0, hexA(color, Math.min(1, a)));
    g.addColorStop(1, hexA(color, 0));
    x.fillStyle = g;
    x.beginPath();
    x.arc(cx, cy, r, 0, TAU);
    x.fill();
  }
  const canvas = (w, h2) => { const c = document.createElement("canvas"); c.width = Math.max(1, w); c.height = Math.max(1, h2); return c; };

  // ---------- floor geometry ----------
  // y of a polyline at x (clamped to its ends)
  function lineY(pts, x) {
    if (x <= pts[0][0]) return pts[0][1];
    for (let i = 1; i < pts.length; i++) {
      const [x0, y0] = pts[i - 1], [x1, y1] = pts[i];
      if (x <= x1) return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0);
    }
    return pts[pts.length - 1][1];
  }
  function inPoly(p, poly) {
    let inside = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const [xi, yi] = poly[i], [xj, yj] = poly[j];
      if ((yi > p[1]) !== (yj > p[1]) && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) inside = !inside;
    }
    return inside;
  }
  function nearestOnSeg(p, a, b) {
    const dx = b[0] - a[0], dy = b[1] - a[1];
    const t = clamp(((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1), 0, 1);
    return [a[0] + dx * t, a[1] + dy * t];
  }
  const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  function centroid(poly) {
    return poly.reduce((s, p) => [s[0] + p[0] / poly.length, s[1] + p[1] / poly.length], [0, 0]);
  }
  // nearest point just inside a polygon (pulled a few px toward its middle)
  function nearestInside(p, poly, inset) {
    let best = null, bd = 1e9;
    for (let i = 0; i < poly.length; i++) {
      const q = nearestOnSeg(p, poly[i], poly[(i + 1) % poly.length]);
      const d = dist(p, q);
      if (d < bd) { bd = d; best = q; }
    }
    const c = centroid(poly), l = dist(best, c) || 1;
    return [best[0] + ((c[0] - best[0]) / l) * inset, best[1] + ((c[1] - best[1]) / l) * inset];
  }
  const walkable = S.walkable || [];
  const blocked = S.blocked || [];
  const stairA = S.stairs && S.nodes[S.stairs[0]], stairB = S.stairs && S.nodes[S.stairs[1]];
  const onFloor = (p) => !blocked.some((b) => inPoly(p, b)) &&
    (walkable.some((z) => inPoly(p, z)) || (stairA && dist(p, nearestOnSeg(p, stairA, stairB)) < 14));
  // where a dropped character actually lands
  function landingSpot(p) {
    if (onFloor(p)) return p;
    const options = [];
    blocked.forEach((b) => {
      if (!inPoly(p, b)) return;
      // pushed out of the furniture: nearest edge, then a little further out
      let best = null, bd = 1e9;
      for (let i = 0; i < b.length; i++) {
        const q = nearestOnSeg(p, b[i], b[(i + 1) % b.length]);
        if (dist(p, q) < bd) { bd = dist(p, q); best = q; }
      }
      const c = centroid(b), l = dist(best, c) || 1;
      options.push([best[0] + ((best[0] - c[0]) / l) * 10, best[1] + ((best[1] - c[1]) / l) * 10]);
    });
    walkable.forEach((z) => options.push(nearestInside(p, z, 8)));
    if (stairA) options.push(nearestOnSeg(p, stairA, stairB));
    const ok = options.filter(onFloor);
    const list = ok.length ? ok : options;
    return list.reduce((a, b) => (dist(p, a) <= dist(p, b) ? a : b));
  }
  V.floor = { onFloor, landingSpot };

  // can you walk in a straight line from a to b without leaving the floor?
  function clearLine(a, b) {
    const n = Math.ceil(dist(a, b) / 12);
    for (let i = 1; i < n; i++) {
      const t = i / n;
      if (!onFloor([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t])) return false;
    }
    return true;
  }

  // ---------- path finding over the scene's floor links ----------
  const nbrs = {};
  S.links.forEach(([a, b]) => { (nbrs[a] = nbrs[a] || []).push(b); (nbrs[b] = nbrs[b] || []).push(a); });
  const isSlow = (a, b) => (S.slow || []).some(([x, y]) => (x === a && y === b) || (x === b && y === a));
  function route(from, to) {
    const prev = { [from]: null }, q = [from];
    while (q.length) {
      const n = q.shift();
      if (n === to) break;
      (nbrs[n] || []).forEach((m) => { if (!(m in prev)) { prev[m] = n; q.push(m); } });
    }
    const path = [];
    for (let n = to; n != null; n = prev[n]) path.unshift(n);
    return path[0] === from ? path : [from, to];
  }
  // from any floor point: the nearest node you can walk straight to
  function entryNode(p) {
    const names = Object.keys(S.nodes).filter((n) => nbrs[n]);
    names.sort((a, b) => dist(p, S.nodes[a]) - dist(p, S.nodes[b]));
    return names.find((n) => clearLine(p, S.nodes[n])) || names[0];
  }

  // ---------- occluder shapes (art pixels) ----------
  const occluders = (S.occluders || []).map((o) => {
    const shapes = [];
    if (o.poly) shapes.push(o.poly);
    if (o.bar) {
      shapes.push(o.bar.map(([x, y]) => [x, y - o.barUp]).concat(o.bar.slice().reverse().map(([x, y]) => [x, y + o.barDown])));
      (o.posts || []).forEach((px) => {
        const top = lineY(o.bar, px) - o.postCap, bot = lineY(o.floor, px) + 2, w = o.postW / 2;
        shapes.push([[px - w, top], [px + w, top], [px + w, bot], [px - w, bot]]);
      });
    }
    return { floor: o.floor, shapes };
  });

  // ---------- sprite sheets ----------
  function makeSheets(c) {
    const out = {};
    Object.entries(c.anims).forEach(([anim, dirs]) => {
      Object.entries(dirs).forEach(([dir, p]) => {
        const img = new Image();
        img.src = p.src;
        const sh = Object.assign({}, p, { key: anim + "." + dir, img });
        Object.defineProperty(sh, "fw", { get: () => p.fw || img.naturalWidth });
        out[anim + "." + dir] = sh;
      });
    });
    return out;
  }

  // ---------- lighting (full size, cached) ----------
  // Rim light: the part of the silhouette whose neighbour toward the light is
  // empty → a thin edge band facing the light. Added on top ("lighter"), so the
  // character's own colours stay exactly as drawn.
  function zoneFor(y) { return S.light.find((l) => y <= l.maxY) || S.light[S.light.length - 1]; }
  function rimDirs(zone, x) {
    return zone.rims.map((r) => (r.from === "below" ? "b" : r.from[0] < x ? "l" : "r")).join("");
  }
  const litCache = new Map();
  function lit(sh, zone, dirs, mirror) {
    const ck = sh.key + "|" + S.light.indexOf(zone) + dirs + "|" + mirror;
    if (litCache.has(ck)) return litCache.get(ck);
    const fw = sh.fw, fh = sh.fh, n = sh.frames;
    const base = canvas(fw * n, fh), bx = base.getContext("2d");
    for (let i = 0; i < n; i++) {
      const ox = i * fw;
      bx.save();
      if (mirror) { bx.translate(ox + fw, 0); bx.scale(-1, 1); bx.drawImage(sh.img, ox, 0, fw, fh, 0, 0, fw, fh); }
      else bx.drawImage(sh.img, ox, 0, fw, fh, ox, 0, fw, fh);
      bx.restore();
    }
    const out = canvas(base.width, fh), ox2 = out.getContext("2d");
    ox2.drawImage(base, 0, 0);
    const d = Math.max(2, Math.round(sh.ref * 0.013));
    zone.rims.forEach((r, i) => {
      const dir = dirs[i];
      const dx = dir === "l" ? d : dir === "r" ? -d : 0, dy = dir === "b" ? -d : 0;
      const rim = canvas(base.width, fh), rx = rim.getContext("2d");
      rx.drawImage(base, 0, 0);
      rx.globalCompositeOperation = "source-in";
      rx.fillStyle = r.color;
      rx.fillRect(0, 0, rim.width, fh);
      rx.globalCompositeOperation = "destination-out";
      rx.drawImage(base, dx, dy);
      const soft = canvas(base.width, fh), sx = soft.getContext("2d");
      sx.filter = "blur(" + (d * 0.45) + "px)";
      sx.drawImage(rim, 0, 0);
      sx.filter = "none";
      sx.globalCompositeOperation = "destination-in";
      sx.drawImage(base, 0, 0);
      ox2.globalCompositeOperation = "lighter";
      ox2.globalAlpha = r.amt;
      ox2.drawImage(soft, 0, 0);
      ox2.globalAlpha = 1;
    });
    // a touch of contact darkness right at the soles (grounds her on the floor)
    ox2.globalCompositeOperation = "source-atop";
    const g = ox2.createLinearGradient(0, sh.feet - sh.ref * 0.05, 0, sh.feet);
    g.addColorStop(0, "rgba(0,0,8,0)");
    g.addColorStop(1, "rgba(0,0,8,0.35)");
    ox2.fillStyle = g;
    ox2.fillRect(0, sh.feet - sh.ref * 0.05, out.width, sh.ref * 0.05 + 2);
    ox2.globalCompositeOperation = "source-over";
    litCache.set(ck, out);
    return out;
  }

  // ---------- exact-size copies (sharp) ----------
  function downscale(src, sx, sy, sw, sh2, dw, dh) {
    dw = Math.max(1, dw); dh = Math.max(1, dh);   // a 0 size made the halving loop below run forever (page froze)
    let c = canvas(sw, sh2);
    c.getContext("2d").drawImage(src, sx, sy, sw, sh2, 0, 0, sw, sh2);
    while (c.width / 2 >= dw && c.height / 2 >= dh) {
      const n = canvas(Math.round(c.width / 2), Math.round(c.height / 2)), nx = n.getContext("2d");
      nx.imageSmoothingQuality = "high";
      nx.drawImage(c, 0, 0, n.width, n.height);
      c = n;
    }
    const o = canvas(dw, dh), ox = o.getContext("2d");
    ox.imageSmoothingQuality = "high";
    ox.drawImage(c, 0, 0, dw, dh);
    return o;
  }
  const sizedCache = new Map();
  function sized(sh, zone, dirs, mirror, ks) {
    const ck = sh.key + "|" + S.light.indexOf(zone) + dirs + "|" + mirror + "|" + Math.round(ks * 2000);
    if (sizedCache.has(ck)) return sizedCache.get(ck);
    const full = lit(sh, zone, dirs, mirror);
    const fw = Math.round(sh.fw * ks), fh = Math.round(sh.fh * ks), feet = sh.feet * ks;
    const strip = canvas(fw * sh.frames, fh), x = strip.getContext("2d");
    for (let i = 0; i < sh.frames; i++) x.drawImage(downscale(full, i * sh.fw, 0, sh.fw, sh.fh, fw, fh), i * fw, 0);
    // wet-floor reflection: each frame flipped about its feet line, faded out
    const R = Math.max(1, Math.round(sh.ref * ks * 0.42));
    const refl = canvas(strip.width, R), rx = refl.getContext("2d");
    for (let i = 0; i < sh.frames; i++) {
      rx.save();
      rx.beginPath();
      rx.rect(i * fw, 0, fw, R);
      rx.clip();
      rx.translate(0, feet);
      rx.scale(1, -1);
      rx.drawImage(strip, i * fw, 0, fw, fh, i * fw, 0, fw, fh);
      rx.restore();
    }
    rx.globalCompositeOperation = "destination-in";
    const fg = rx.createLinearGradient(0, 0, 0, R);
    fg.addColorStop(0, "rgba(0,0,0,0.22)");
    fg.addColorStop(1, "rgba(0,0,0,0)");
    rx.fillStyle = fg;
    rx.fillRect(0, 0, refl.width, R);
    const out = { strip, refl, fw, fh, feet, R };
    if (sizedCache.size > 120) sizedCache.clear();
    sizedCache.set(ck, out);
    return out;
  }

  // ---------- create each character ----------
  Object.keys(S.start || {}).forEach((id) => {
    const c = V.characters[id];
    if (!c) return;
    const sheets = makeSheets(c);

    const el = document.createElement("div");
    el.className = "actor";
    el.style.setProperty("--c", c.color);
    el.style.height = (h / H) * 100 + "%";
    el.tabIndex = 0;
    el.setAttribute("role", "button");
    el.setAttribute("aria-label", "Talk to " + c.name + ", " + c.role + " (hold and drag to move her)");
    const cv = document.createElement("canvas");
    cv.className = "actor-canvas";
    const sayEl = document.createElement("div");
    sayEl.className = "actor-say";
    const tag = document.createElement("div");
    tag.className = "actor-tag";
    const code = document.createElement("span");
    code.className = "holo-code";
    const name = document.createElement("strong");
    name.textContent = c.name;
    tag.append(code, name);
    el.append(cv, sayEl, tag);
    stage.appendChild(el);
    const ctx = cv.getContext("2d");

    const a = {
      el, char: c,
      node: S.start[id],
      pos: S.nodes[S.start[id]].slice(),
      mode: "act", act: null, actLeft: 0, animT: 0,
      path: [], seg: 0, segT: 0, vel: 0,
      anim: "stand", dir: "front", face: "front", walkSet: "walk",
      step: 0, hover: false, resume: null,
      lift: 0, swing: 0, swingV: 0, grab: [0, 0], lastX: 0,
      steam: [], t: rand(0, 10),
      shown: null, prev: null, fade: 1
    };
    V.actors[id] = a;

    // ---------- speech bubble ----------
    let sayTimer = 0;
    function bubble(pool) {
      if (!V.say) return;
      sayEl.textContent = V.say(id, pool);
      sayEl.classList.add("show");
      clearTimeout(sayTimer);
      sayTimer = setTimeout(() => sayEl.classList.remove("show"), 2800);
    }
    a.bubble = bubble;

    // ---------- routine ----------
    const acts = (S.activities && S.activities[id]) || [];
    function pickNext() {
      const pool = acts.filter((x) => !a.act || x.place !== a.act.place);
      let r = Math.random() * pool.reduce((s, x) => s + x.weight, 0);
      for (const x of pool) { r -= x.weight; if (r <= 0) return x; }
      return pool[0];
    }
    function doingLabel(d) {
      return { work: "working", files: "going through files", file: "filing receipts", coffee: "coffee break",
               ledger: "checking the ledgers", report: "checking the report wall", think: "reviewing the totals",
               annoyed: "annoyed", lunch: "lunch break", watch: "people-watching", stroll: "stretching her legs" }[d] || c.role.toLowerCase();
    }
    function startAct(act) {
      if (act.exit) { finishExit(); return; }
      a.act = act;
      a.mode = "act";
      a.actLeft = rand(act.dur[0], act.dur[1]);
      a.animT = rand(0, 3);
      a.anim = act.anim; a.dir = act.dir; a.face = act.face;
      a.node = act.place && S.nodes[act.place] ? act.place : null;
      code.textContent = "// " + doingLabel(act.does);
    }
    function walkTo(act) {
      let from = a.node;
      if (!from || dist(a.pos, S.nodes[from]) > 2) {
        // off the node network (she was carried somewhere): walk to the nearest node first
        from = "_" + id;
        S.nodes[from] = a.pos.slice();
        const entry = entryNode(a.pos);
        a.path = [from].concat(route(entry, act.place));
      } else {
        a.path = route(from, act.place);
      }
      a.next = act;
      a.seg = 0;
      a.segT = 0;
      a.vel = 0;
      a.mode = "walk";
      a.act = null;
      a.walkSet = Math.random() < (c.abacusWalkChance || 0) ? "walkAbacus" : "walk";
      a.anim = a.walkSet;
      code.textContent = a.walkSet === "walkAbacus" ? "// counting on the move" : "// on the move";
    }
    // pick the walk direction + facing from the walking direction
    function faceDir(dx, dy) {
      const ax = Math.abs(dx), ay = Math.abs(dy);
      a.dir = ay < ax * 0.45 ? "side" : dy > 0 ? "down" : "up";
      if (ax > 0.5) a.face = dx < 0 ? "left" : "right";
    }
    const mirrorFor = (faces, want) => (faces === "left" && want === "right") || (faces === "right" && want === "left");

    const first = acts.find((x) => x.place === a.node) || acts[0];
    if (first) startAct(first);

    // ---------- coming and going (valerie-life.js drives this) ----------
    // present = she is in this scene. leave(node) walks her to an exit node and fades
    // her out; enter(node, place) fades her in at a node and walks to `place` (or her routine).
    a.present = true;
    let onGone = null;
    function setShown(on) {
      a.present = on;
      el.hidden = !on;
      if (on && !calmNow()) { el.classList.remove("fade-in"); void el.offsetWidth; el.classList.add("fade-in"); }
    }
    const calmNow = () => document.body.classList.contains("calm");
    function finishExit() {
      a.mode = "gone";
      el.classList.add("fade-out");
      setTimeout(() => { el.classList.remove("fade-out"); setShown(false); const cb = onGone; onGone = null; if (cb) cb(); }, calmNow() ? 0 : 600);
    }
    a.leave = function (node, cb) {
      if (!a.present) { if (cb) cb(); return; }
      onGone = cb || null;
      if (a.mode === "talk") a.setTalking(false);
      if (a.mode === "carried" || a.mode === "land") { el.classList.remove("carried"); document.body.classList.remove("carrying"); a.lift = 0; a.node = null; }
      if (calmNow()) { finishExit(); return; }   // Motion Off: no walking, she just goes
      walkTo({ place: node, exit: true });
      code.textContent = "// heading out";
    };
    a.enter = function (node, place) {
      a.pos = S.nodes[node].slice();
      a.node = node;
      a.lift = 0;
      setShown(true);
      const act = (place && acts.find((x) => x.place === place)) || pickNext();
      if (!act) return;
      if (calmNow()) { a.pos = S.nodes[act.place].slice(); startAct(act); } else walkTo(act);
    };
    a.placeAt = function (place) {        // already there (page just opened)
      const act = acts.find((x) => x.place === place) || acts[0];
      a.pos = S.nodes[act.place].slice();
      setShown(true);
      startAct(act);
    };
    a.hide = function () { setShown(false); a.mode = "gone"; };

    function pathLeft() {
      let d = 0;
      for (let i = a.seg; i < a.path.length - 1; i++) d += dist(S.nodes[a.path[i]], S.nodes[a.path[i + 1]]);
      return d - a.segT * dist(S.nodes[a.path[a.seg]], S.nodes[a.path[a.seg + 1]] || S.nodes[a.path[a.seg]]);
    }

    function update(dt, calm) {
      a.fade = Math.min(1, a.fade + dt / FADE);
      if (a.mode === "carried") {
        a.lift += (LIFT - a.lift) * Math.min(1, dt * 12);
        a.animT += dt;
        // pendulum swing from how fast she's being moved
        const vx = (a.pos[0] - a.lastX) / Math.max(dt, 0.001);
        a.lastX = a.pos[0];
        const target = clamp(-vx * 0.0011, -0.45, 0.45);
        a.swingV += ((target - a.swing) * 60 - a.swingV * 7) * dt;
        a.swing += a.swingV * dt;
        if (Math.abs(vx) > 30) a.face = vx < 0 ? "left" : "right";
        return;
      }
      if (a.mode === "land") {
        a.lift = Math.max(0, a.lift - dt * 160);
        a.swing *= Math.max(0, 1 - dt * 10);
        if (a.lift <= 0) afterLanding();
        return;
      }
      a.swing *= Math.max(0, 1 - dt * 8);
      if (calm || a.mode === "talk" || a.mode === "gone") return;
      a.t += dt;
      if (a.mode === "act") {
        a.animT += dt;
        a.actLeft -= dt;
        if (a.actLeft <= 0 && acts.length > 1) walkTo(pickNext());
        return;
      }
      // walking: ease in at the start, ease out near the end
      const from = S.nodes[a.path[a.seg]], to = S.nodes[a.path[a.seg + 1]];
      if (!to) { a.node = a.path[a.path.length - 1]; a.pos = S.nodes[a.node].slice(); startAct(a.next); return; }
      a.vel = Math.min(1, a.vel + dt * 3.5);
      const ease = Math.min(1, 0.3 + pathLeft() / 45);
      const dx = to[0] - from[0], dy = to[1] - from[1];
      const len = Math.hypot(dx, dy) || 1;
      const speed = c.walkSpeed * a.vel * ease * (isSlow(a.path[a.seg], a.path[a.seg + 1]) ? 0.7 : 1);
      a.segT += (speed * dt) / len;
      a.step += (speed * dt) / (c.stride || 30);   // legs move exactly as far as she travels (no sliding)
      faceDir(dx, dy);
      if (a.segT >= 1) {
        a.seg++;
        a.segT = 0;
        a.pos = to.slice();
        a.node = a.path[a.seg];
      } else {
        a.pos = [from[0] + dx * a.segT, from[1] + dy * a.segT];
      }
    }

    // ---------- talking: stop, turn to you, resume afterwards ----------
    a.setTalking = function (on) {
      if (on && a.mode !== "talk" && a.mode !== "carried" && a.mode !== "land") {
        a.resume = { mode: a.mode, anim: a.anim, dir: a.dir, face: a.face };
        a.mode = "talk";
        if (a.anim !== "sit") { a.anim = "stand"; a.dir = "front"; a.face = "front"; }
        el.classList.add("speaking");
      } else if (!on && a.mode === "talk") {
        Object.assign(a, a.resume);
        el.classList.remove("speaking");
      }
    };

    // ---------- carrying ----------
    function toArt(e) {
      const r = stage.getBoundingClientRect();
      return [((e.clientX - r.left) / r.width) * W, ((e.clientY - r.top) / r.height) * H];
    }
    function pickUp(e) {
      if (a.mode === "talk") return false;
      const p = toArt(e);
      a.grab = [a.pos[0] - p[0], a.pos[1] - p[1]];
      a.mode = "carried";
      a.act = null;
      a.lastX = a.pos[0];
      a.anim = "walk"; a.dir = "down";     // legs kicking while she dangles
      code.textContent = "// put me down!";
      el.classList.add("carried");
      document.body.classList.add("carrying");
      bubble("pickedUp");
      return true;
    }
    function moveCarried(e) {
      const p = toArt(e);
      a.pos = [clamp(p[0] + a.grab[0], 0, W), clamp(p[1] + a.grab[1], 0, H)];
    }
    let dropInfo = null;
    function drop() {
      el.classList.remove("carried");
      document.body.classList.remove("carrying");
      const seat = (S.seats || []).find((s) => a.pos[0] >= s.box[0] && a.pos[0] <= s.box[2] && a.pos[1] >= s.box[1] && a.pos[1] <= s.box[3]);
      if (seat) {
        a.pos = S.nodes[seat.place].slice();
        dropInfo = { seat };
      } else {
        const spot = landingSpot(a.pos);
        dropInfo = { moved: dist(spot, a.pos) };
        a.pos = spot;
      }
      a.node = null;
      a.mode = "land";
    }
    function afterLanding() {
      a.lift = 0;
      const info = dropInfo || {};
      dropInfo = null;
      if (info.seat) {
        const act = acts.find((x) => x.place === info.seat.place);
        if (act) { startAct(act); a.node = act.place; bubble("droppedSeat"); return; }
      }
      // dropped right on an activity spot → do that
      const near = acts.find((x) => dist(a.pos, S.nodes[x.place]) < 30);
      if (near) {
        a.pos = S.nodes[near.place].slice();
        startAct(near);
        bubble("dropped");
        return;
      }
      // anywhere else: stand there, annoyed, for a while; then back to the routine
      startAct({ anim: "stand", dir: "front", face: "front", dur: [10, 20], does: "annoyed" });
      bubble(info.moved > 40 ? "droppedOdd" : "dropped");
    }

    let press = null, holdTimer = 0;
    el.addEventListener("pointerdown", (e) => {
      if (e.button !== 0) return;
      e.preventDefault();
      el.focus({ preventScroll: true });
      press = { x: e.clientX, y: e.clientY, carrying: false, ev: e };
      el.setPointerCapture(e.pointerId);
      clearTimeout(holdTimer);
      holdTimer = setTimeout(() => {
        if (press && !press.carrying) {
          press.carrying = pickUp({ clientX: press.x, clientY: press.y });
          if (press.carrying) moveCarried(press.ev);
        }
      }, 260);
    });
    el.addEventListener("pointermove", (e) => {
      if (!press) return;
      press.ev = e;
      // grab point = where the button went down (not where the first move landed)
      if (!press.carrying && Math.hypot(e.clientX - press.x, e.clientY - press.y) > 6) press.carrying = pickUp({ clientX: press.x, clientY: press.y });
      if (press.carrying) moveCarried(e);
    });
    function release(e) {
      clearTimeout(holdTimer);
      if (!press) return;
      const wasCarrying = press.carrying;
      press = null;
      if (wasCarrying) { moveCarried(e); drop(); }
      else if (V.talkTo) V.talkTo(id);
    }
    el.addEventListener("pointerup", release);
    el.addEventListener("pointercancel", () => { clearTimeout(holdTimer); if (press && press.carrying) drop(); press = null; });
    el.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); V.talkTo && V.talkTo(id); }
    });
    el.addEventListener("mouseenter", () => (a.hover = true));
    el.addEventListener("mouseleave", () => (a.hover = false));
    el.addEventListener("focus", () => (a.hover = true));
    el.addEventListener("blur", () => (a.hover = false));

    // ---------- drawing ----------
    function size() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      cv.width = Math.round(cv.clientWidth * dpr);
      cv.height = Math.round(cv.clientHeight * dpr);
    }
    new ResizeObserver(size).observe(cv);
    size();

    function frameOf(sh) {
      if (sh.frames === 1) return 0;
      if (a.mode === "walk") return Math.floor(a.step * sh.frames / 2) % sh.frames;
      if (a.mode === "carried") return Math.floor(a.animT * 7) % sh.frames;
      if (a.mode === "talk" || a.mode === "land") return 0;
      const n = sh.frames, f = Math.floor(a.animT * (sh.fps || 2));
      if (n <= 2) return f % n;
      const cyc = 2 * n - 2, i = f % cyc;          // ping-pong: 0 1 2 3 2 1 …
      return i < n ? i : cyc - i;
    }

    function draw(calm) {
      el.style.left = (a.pos[0] / W) * 100 + "%";
      el.style.top = (a.pos[1] / H) * 100 + "%";
      el.style.zIndex = a.mode === "carried" ? 60 : 2 + Math.round(a.pos[1] / 100); // lower on screen = in front
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, cv.width, cv.height);

      const sh = sheets[a.anim + "." + a.dir] || sheets["stand.front"];
      if (!sh || !sh.img.complete || !sh.img.naturalWidth) return;
      const mirror = mirrorFor(sh.faces, a.face);
      const zone = zoneFor(a.pos[1]);
      const k = cv.height / (h * BOX_H);         // canvas px per art px
      const ks = (k * h) / sh.ref;                // canvas px per sprite px
      if (!(ks > 0.01) || !isFinite(ks)) return;  // canvas not laid out yet (e.g. just shown again): skip this frame
      const v = sized(sh, zone, rimDirs(zone, a.pos[0]), mirror, ks);
      const fx = Math.round(cv.width / 2), fy = Math.round(h * FEET_AT * k);
      const frame = frameOf(sh);

      // cross-fade when the animation or the facing changes
      const showKey = sh.key + mirror;
      if (a.shown && a.shown.key !== showKey) { a.prev = a.shown; a.fade = 0; }
      a.shown = { key: showKey, v, frame, sh };

      const onStairs = a.mode === "walk" && isSlow(a.path[a.seg], a.path[a.seg + 1]);
      const bob = onStairs && !calm ? Math.abs(Math.sin(a.step * Math.PI)) * 2 * k : 0;
      const lift = a.lift * k;

      // soft contact shadow (smaller and fainter while she's lifted)
      const sr = 0.24 * h * k * (1 - a.lift / (LIFT * 2.4));
      const sg = ctx.createRadialGradient(fx, fy, 0, fx, fy, sr);
      sg.addColorStop(0, "rgba(2,2,12," + (0.6 - a.lift / LIFT * 0.3) + ")");
      sg.addColorStop(1, "rgba(2,2,12,0)");
      ctx.save();
      ctx.translate(fx, fy);
      ctx.scale(1, 0.24);
      ctx.translate(-fx, -fy);
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.arc(fx, fy, sr, 0, TAU);
      ctx.fill();
      ctx.restore();

      function body(d, alpha) {
        const dx = Math.round(fx - d.v.fw / 2), dy = Math.round(fy - d.v.feet - lift - bob);
        const sx = d.frame * d.v.fw;
        ctx.globalAlpha = alpha;
        if (a.lift < 2) ctx.drawImage(d.v.refl, sx, 0, d.v.fw, d.v.R, dx, Math.round(fy - bob), d.v.fw, d.v.R);
        ctx.save();
        if (a.swing) {
          // swing around where she's held
          const px = fx - a.grab[0] * k, py = fy - lift - a.grab[1] * k;
          ctx.translate(px, py); ctx.rotate(a.swing); ctx.translate(-px, -py);
        }
        if (a.hover || a.mode === "talk" || a.mode === "carried") {
          ctx.shadowColor = c.color;
          ctx.shadowBlur = 8 * (k * h / 180);
        }
        ctx.drawImage(d.v.strip, sx, 0, d.v.fw, d.v.fh, dx, dy, d.v.fw, d.v.fh);
        ctx.restore();
        ctx.globalAlpha = 1;
        return { dx, dy };
      }
      const ease = a.fade * a.fade * (3 - 2 * a.fade);
      if (a.prev && a.fade < 1 && !calm) body(a.prev, 1 - ease);
      const at0 = body(a.shown, a.prev && a.fade < 1 && !calm ? ease : 1);

      // glows on her props (standing poses only; the other art has its own glow)
      if (sh.pts && a.fade >= 1) {
        const p = sh.pts;
        const at = (pt) => [at0.dx + (mirror ? 1 - pt[0] : pt[0]) * v.fw, at0.dy + pt[1] * v.fh];
        ctx.globalCompositeOperation = "lighter";
        const t = a.t, doing = a.act && a.mode === "act" ? a.act.does : "";
        if (p.glasses) {
          const [gx, gy] = at(p.glasses);
          glow(ctx, gx, gy, v.fw * 0.12, "#ff3344", calm ? 0.22 : 0.16 + 0.1 * Math.sin(t * 2.2) + (doing === "report" ? 0.1 : 0));
        }
        if (p.abacus) {
          const [ax, ay] = at(p.abacus);
          glow(ctx, ax, ay, v.fw * 0.25, "#ffb84d", calm ? 0.18 : 0.14 + 0.08 * Math.sin(t * 1.4));
        }
        if (p.cup && !calm && a.mode === "act") {
          const rate = doing === "coffee" ? 3 : 0.9;
          if (Math.random() < rate / 60) a.steam.push({ t: 0, life: rand(1.8, 2.8), dx: rand(-0.02, 0.02) });
          const [cx, cy] = at(p.cup);
          a.steam = a.steam.filter((s) => (s.t += 1 / 60) < s.life);
          a.steam.forEach((s) => {
            const q = s.t / s.life;
            glow(ctx, cx + (s.dx + Math.sin(q * 6) * 0.02) * v.fw, cy - q * v.fh * 0.16, v.fw * (0.05 + q * 0.07), "#d8d8f0", Math.sin(q * Math.PI) * 0.4);
          });
        }
        ctx.globalCompositeOperation = "source-over";
      }
      if (a.mode !== "act") a.steam.length = 0;

      // hide the parts behind foreground objects (desk, railing): cut their shapes
      // out of her drawing so the room art shows through
      if (a.mode === "carried") return;   // held up in front of everything
      ctx.globalCompositeOperation = "destination-out";
      ctx.fillStyle = "#000";
      occluders.forEach((o) => {
        if (a.pos[1] >= lineY(o.floor, a.pos[0]) - 1) return; // she is in front of it
        o.shapes.forEach((pts) => {
          ctx.beginPath();
          pts.forEach(([x, y], i) => {
            const px = fx + (x - a.pos[0]) * k, py = fy + (y - a.pos[1]) * k;
            if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py);
          });
          ctx.closePath();
          ctx.fill();
        });
      });
      ctx.globalCompositeOperation = "source-over";
    }

    a.update = update;
    a.draw = draw;
  });

  // ---------- one loop for everyone ----------
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    const calm = document.body.classList.contains("calm");
    const fx = { screens: 0, vault: 0, report: 0, pad: 0 };
    Object.values(V.actors).forEach((a) => {
      if (!a.present) return;
      a.update(dt, calm);
      a.draw(calm);
      if (a.mode === "act" && a.act && a.act.room) fx[a.act.room] = 1;
    });
    Object.assign(V.roomFx, fx);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
