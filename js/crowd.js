// Plaza crowd: background extras wandering the whole hub (home zones + free walking + chats).
// One canvas over the hub art (below the residents). Each extra: pick a random
// node → walk there along the scene links → stand (idle or its action) → repeat.
// Reads VILLAGE.crowd (types + who is out) and VILLAGE.scene (nodes, links).
// Motion Off (body.calm): everyone stands still.

(function () {
  const V = window.VILLAGE, S = V.scene, C = V.crowd;
  if (!S || !C || !document.getElementById("hub")) return;
  const stage = document.getElementById("stage");
  const W = 1678, H = 937;
  const rand = (a, b) => a + Math.random() * (b - a);
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

  const cv = document.createElement("canvas");
  cv.id = "crowd";
  cv.setAttribute("aria-hidden", "true");
  stage.insertBefore(cv, document.getElementById("hotspots"));
  const ctx = cv.getContext("2d");
  let scale = 1;
  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    cv.width = Math.round(stage.clientWidth * dpr);
    cv.height = Math.round(stage.clientHeight * dpr);
    scale = cv.width / W;
  }
  new ResizeObserver(resize).observe(stage);
  resize();

  // load every strip once
  const imgs = {};
  Object.values(C.types).forEach((t) => ["walk", "idle", "act"].forEach((k) => {
    if (!imgs[t[k].src]) { const im = new Image(); im.src = t[k].src; imgs[t[k].src] = im; }
  }));

  // graph from the scene links + crowd-only spots (doors excluded: extras never use them)
  const N = Object.assign({}, S.nodes, S.crowdNodes || {});
  const nbr = {};
  S.links.concat(S.crowdLinks || []).forEach(([a, b]) => { (nbr[a] = nbr[a] || []).push(b); (nbr[b] = nbr[b] || []).push(a); });
  const ring = Object.keys(nbr).filter((n) => !/Door$/.test(n));
  function path(from, to) {             // breadth-first, ring nodes only
    const prev = { [from]: null }, q = [from];
    while (q.length) {
      const n = q.shift();
      if (n === to) break;
      (nbr[n] || []).forEach((m) => { if (!(m in prev) && ring.includes(m)) { prev[m] = n; q.push(m); } });
    }
    const out = [];
    for (let n = to; n && n !== from; n = prev[n]) out.unshift(n);
    return out;
  }
  const jitter = (p) => [p[0] + rand(-10, 10), p[1] + rand(-6, 6)];   // don't all stand on the same pixel

  // ---- home zones: free walking inside a floor polygon, visits elsewhere, little chats ----
  const Z = S.crowdZones;
  const zoneNames = Object.keys(Z);
  function inPoly(pt, poly) {
    let inside = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const [xi, yi] = poly[i], [xj, yj] = poly[j];
      if ((yi > pt[1]) !== (yj > pt[1]) && pt[0] < ((xj - xi) * (pt[1] - yi)) / (yj - yi) + xi) inside = !inside;
    }
    return inside;
  }
  function spotIn(zone, from) {                        // random floor point, preferably not right next to us
    const poly = Z[zone].poly;
    const xs = poly.map((q) => q[0]), ys = poly.map((q) => q[1]);
    let best = null;
    for (let k = 0; k < 40; k++) {
      const pt = [rand(Math.min(...xs), Math.max(...xs)), rand(Math.min(...ys), Math.max(...ys))];
      if (!inPoly(pt, poly)) continue;
      best = pt;
      if (!from || Math.hypot(pt[0] - from[0], pt[1] - from[1]) > 35) break;
    }
    return best || N[Z[zone].entry].slice();
  }
  // homes handed out by weight (south gets the most), in a shuffled order
  const homes = [];
  zoneNames.forEach((z) => { for (let k = 0; k < (Z[z].weight || 1); k++) homes.push(z); });
  homes.sort(() => Math.random() - 0.5);

  const people = C.people.map((type, i) => {
    const home = homes[i % homes.length];
    return { t: C.types[type], home, zone: home, visitLeft: 0, pos: spotIn(home), route: [], wait: rand(0, 5),
             anim: "idle", face: Math.random() < 0.5 ? 1 : -1, step: 0, chatWith: null };
  });

  function travel(p, to) {                             // walk out via our zone's entry, along the links, into the other zone
    const a = Z[p.zone].entry, b = Z[to].entry;
    const pts = [N[a].slice()].concat(path(a, b).map((n) => jitter(N[n])));
    pts.push(spotIn(to));
    p.route = pts.map((at) => ({ at }));
    p.zone = to;
  }
  function next(p) {
    p.chatWith = null;
    if (p.zone !== p.home && p.visitLeft <= 0) return travel(p, p.home);
    if (p.zone === p.home && Math.random() < 0.1) {   // pop over somewhere else for a bit
      const others = zoneNames.filter((z) => z !== p.home);
      p.visitLeft = 1 + Math.floor(rand(0, 3));
      return travel(p, pick(others));
    }
    if (p.zone !== p.home) p.visitLeft--;
    // walk up to someone standing in the same zone and chat
    if (Math.random() < 0.3) {
      const q = people.find((o) => o !== p && o.zone === p.zone && !o.route.length && o.wait > 3 && !o.chatWith);
      if (q) {
        const side = p.pos[0] < q.pos[0] ? -1 : 1;
        p.route = [{ at: [q.pos[0] + side * (q.t.size * 0.35 + p.t.size * 0.35), q.pos[1] + rand(-3, 3)] }];
        p.chatWith = q; q.chatWith = p;
        q.wait = Math.max(q.wait, 12);
        q.anim = "idle";
        return;
      }
    }
    p.route = [{ at: spotIn(p.zone, p.pos) }];
  }
  function arrive(p) {
    const q = p.chatWith;
    if (q) {                                           // face each other and talk a while
      p.face = q.pos[0] > p.pos[0] ? -1 : 1;
      q.face = -p.face;
      p.anim = "idle";
      p.wait = rand(8, 14);
      q.wait = Math.max(q.wait, p.wait);
    } else {
      p.anim = Math.random() < p.t.actChance ? "act" : "idle";
      p.wait = rand(p.t.pause[0], p.t.pause[1]);
    }
  }

  function update(p, dt) {
    if (p.wait > 0) { p.wait -= dt; if (p.wait <= 0) next(p); return; }
    const tgt = p.route[0];
    if (!tgt) return;
    p.anim = "walk";                                       // (also resumes after Motion Off)
    const dx = tgt.at[0] - p.pos[0], dy = tgt.at[1] - p.pos[1], d = Math.hypot(dx, dy);
    const mv = p.t.speed * dt;
    if (Math.abs(dx) > 1) p.face = dx > 0 ? -1 : 1;      // art faces left: mirror when going right
    if (d <= mv) {
      p.pos = tgt.at.slice(); p.route.shift();
      if (!p.route.length) arrive(p);                       // arrived: stand a while (or chat)
    } else {
      p.pos[0] += (dx / d) * mv; p.pos[1] += (dy / d) * mv;
      p.step += mv / p.t.stride;
    }
  }

  function draw(p) {
    const a = p.t[p.anim], im = imgs[a.src];
    if (!im.complete || !im.naturalWidth) return;
    const f = p.anim === "walk" ? Math.floor(p.step) % a.frames : 0;
    const k = (p.t.size / p.t.walk.feet) * scale;           // canvas px per sprite px (walk height = full size, so a crouch stays short)
    const w = a.fw * k, h = a.fh * k;
    const x = p.pos[0] * scale, y = p.pos[1] * scale;
    // soft contact shadow
    ctx.fillStyle = "rgba(0,0,0,.35)";
    ctx.beginPath(); ctx.ellipse(x, y, w * 0.32, w * 0.1, 0, 0, Math.PI * 2); ctx.fill();
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(p.face, 1);
    ctx.drawImage(im, f * a.fw, 0, a.fw, a.fh, -w / 2, -a.feet * k, w, h);
    ctx.restore();
  }

  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.1, (now - last) / 1000); last = now;
    const calm = document.body.classList.contains("calm");
    ctx.clearRect(0, 0, cv.width, cv.height);
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = "high";
    people.forEach((p) => { if (calm) { if (p.anim === "walk") p.anim = "idle"; } else update(p, dt); });
    people.slice().sort((a, b) => a.pos[1] - b.pos[1]).forEach(draw);   // lower on screen = in front
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  V.crowdPeople = people;   // for testing in the console
})();
