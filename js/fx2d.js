// 2D hub ambient effects (Packs 1–3): tower windows, light flowing along
// the neon floor strips, building life, sky traffic. Drawn on one canvas that
// sits between the concept art and the hover/spotlight layer.
// Camera drift, mouse parallax and fog are CSS (see style.css).
// Everything stops when motion is switched off (VILLAGE.setMotion).

(function () {
  const V = window.VILLAGE;
  const F = V.fx2d;
  const W = 1678, H = 937;
  const canvas = document.getElementById("fx");
  const ctx = canvas.getContext("2d");
  const stage = document.getElementById("stage");
  const cam = document.getElementById("cam");

  const rand = (a, b) => a + Math.random() * (b - a);
  const TAU = Math.PI * 2;

  // ---------- sizing (crisp on high-DPI screens) ----------
  let scale = 1;
  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(stage.clientWidth * dpr);
    canvas.height = Math.round(stage.clientHeight * dpr);
    scale = canvas.width / W;
  }
  new ResizeObserver(resize).observe(stage);
  resize();

  // ---------- neon strip map (traced from the art: only the real floor strips) ----------
  const stripMask = new Image();
  stripMask.src = "assets/neon-mask.png";
  const strips = document.createElement("canvas");
  strips.width = W / 2;
  strips.height = H / 2;
  const sctx = strips.getContext("2d");

  // ---------- state ----------
  const sparks = [];
  const smoke = [];
  const atriumStars = [];
  const cars = [];
  let nextCar = 2;
  const signs = {
    finance: { on: true, next: rand(2, 6) },
    soon1: { on: true, next: rand(0.5, 2) },
    soon2: { on: true, next: rand(4, 9) }
  };

  // ---------- helpers ----------
  function glow(x, y, r, color, alpha) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color);
    g.addColorStop(1, "transparent");
    ctx.globalAlpha = alpha;
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  function poly(pts) {
    ctx.beginPath();
    pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.closePath();
  }
  function toggleSign(s, dt, onRange, offRange) {
    s.next -= dt;
    if (s.next <= 0) {
      s.on = !s.on;
      s.next = s.on ? rand(...onRange) : rand(...offRange);
    }
  }
  // Sign flicker = brightness only (a soft glow that cuts out for a moment).
  // Never draws dark shapes, so it can't leave holes in the art.
  function signGlow(pts, color, on, strength) {
    if (!on) return;
    const cx = pts.reduce((a, p) => a + p[0], 0) / pts.length;
    const cy = pts.reduce((a, p) => a + p[1], 0) / pts.length;
    const r = Math.max(...pts.map((p) => Math.hypot(p[0] - cx, p[1] - cy))) * 1.1;
    ctx.globalCompositeOperation = "lighter";
    glow(cx, cy, r, color, strength);
    ctx.globalCompositeOperation = "source-over";
  }

  // ---------- Pack 1: atmosphere — soft smoke ----------
  // One pre-rendered puff, reused for every particle (cheap to draw).
  const puff = document.createElement("canvas");
  puff.width = puff.height = 64;
  (function () {
    const p = puff.getContext("2d");
    const g = p.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, "rgba(200,200,235,0.9)");
    g.addColorStop(0.5, "rgba(170,170,215,0.4)");
    g.addColorStop(1, "rgba(150,150,200,0)");
    p.fillStyle = g;
    p.fillRect(0, 0, 64, 64);
  })();

  function drawSmoke(dt) {
    for (const s of F.smoke) {
      if (Math.random() < dt * s.rate) {
        smoke.push({
          x: s.x + rand(-s.spread, s.spread), y: s.y,
          vx: rand(-4, 4) + s.drift, vy: -rand(8, 16) * s.lift,
          r: rand(8, 14) * s.size, grow: rand(10, 18) * s.size,
          t: 0, life: rand(4, 7), a: s.alpha
        });
      }
    }
    for (let i = smoke.length - 1; i >= 0; i--) {
      const p = smoke[i];
      p.t += dt;
      if (p.t > p.life) { smoke.splice(i, 1); continue; }
      p.x += (p.vx + Math.sin(p.t * 0.9 + i) * 3) * dt;
      p.y += p.vy * dt;
      const k = p.t / p.life;
      const r = p.r + p.grow * k;
      ctx.globalAlpha = p.a * Math.sin(k * Math.PI); // fade in, then out
      ctx.drawImage(puff, p.x - r, p.y - r, r * 2, r * 2);
    }
    ctx.globalAlpha = 1;
  }

  // ---------- Pack 2: light flowing along the neon strips ----------
  // Bands of light ripple outward from the plaza. They are masked by the
  // traced strip map, so the light only ever appears on the real strips.
  const STRIP = { cx: 840, cy: 520, speed: 140, gap: 320, band: 120, maxR: 1050 };
  function drawStrips(t) {
    if (!stripMask.complete || !stripMask.naturalWidth) return;
    const s = 0.5; // strip canvas is half resolution
    sctx.globalCompositeOperation = "source-over";
    sctx.clearRect(0, 0, strips.width, strips.height);
    sctx.drawImage(stripMask, 0, 0, strips.width, strips.height);
    // keep only the strip pixels inside the moving bands
    sctx.globalCompositeOperation = "destination-in";
    const g = sctx.createRadialGradient(STRIP.cx * s, STRIP.cy * s, 0, STRIP.cx * s, STRIP.cy * s, STRIP.maxR * s);
    const head0 = (t * STRIP.speed) % STRIP.gap;
    const stops = [];
    for (let head = head0; head < STRIP.maxR + STRIP.band; head += STRIP.gap) {
      const a = head - STRIP.band, b = head, c = head + 10;
      stops.push([a, 0], [b - 18, 0.85], [b, 1], [c, 0]);
    }
    let lastPos = -1;
    g.addColorStop(0, "rgba(255,255,255,0)");
    for (const [r, alpha] of stops) {
      const pos = Math.min(1, Math.max(0, r / STRIP.maxR));
      if (pos <= lastPos) continue;
      g.addColorStop(pos, "rgba(255,255,255," + alpha + ")");
      lastPos = pos;
    }
    sctx.fillStyle = g;
    sctx.fillRect(0, 0, strips.width, strips.height);
    // whiten the lit part so it reads as a bright light moving over the colored strip
    sctx.globalCompositeOperation = "source-atop";
    sctx.fillStyle = "rgba(255,255,255,0.6)";
    sctx.fillRect(0, 0, strips.width, strips.height);
    // add onto the scene: soft wide glow, then the sharp strip twice for punch
    ctx.globalCompositeOperation = "lighter";
    ctx.filter = "blur(" + (10 * scale).toFixed(1) + "px)";
    ctx.drawImage(strips, 0, 0, W, H);
    ctx.filter = "none";
    ctx.drawImage(strips, 0, 0, W, H);
    ctx.drawImage(strips, 0, 0, W, H);
    ctx.globalCompositeOperation = "source-over";
  }

  // ---------- Pack 3: building life ----------
  function drawPlaza(t) {
    const P = F.plaza;
    ctx.globalCompositeOperation = "lighter";
    glow(P.glow[0], P.glow[1], P.glow[2], "#38e8ff", 0.2 + 0.12 * Math.sin(t * 1.6));
    ctx.shadowColor = "#38e8ff";
    ctx.shadowBlur = 14 * scale;
    // rings rising through the hologram
    ctx.strokeStyle = "#7ff3ff";
    for (let i = 0; i < 3; i++) {
      const k = ((t * 0.32 + i / 3) % 1);
      const lerp = (a, b) => a + (b - a) * k;
      const [bx, by, brx, bry] = P.bottom, [tx, ty, trx, try_] = P.top;
      ctx.globalAlpha = Math.sin(k * Math.PI) * 0.95;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(lerp(bx, tx), lerp(by, ty), lerp(brx, trx), lerp(bry, try_), 0, 0, TAU);
      ctx.stroke();
    }
    ctx.shadowBlur = 0;
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
  }

  function drawAtrium(t, dt) {
    const A = F.atrium;
    ctx.globalCompositeOperation = "lighter";
    glow(A.glow[0], A.glow[1], A.glow[2], "#e58bff", 0.22 + 0.14 * Math.sin(t * 2.2));
    if (Math.random() < dt * 22) {
      const a = rand(0, TAU), r = Math.sqrt(Math.random());
      atriumStars.push({ x: A.center[0] + Math.cos(a) * A.rx * r, y: A.center[1] + Math.sin(a) * A.ry * r, t: 0, life: rand(0.5, 1.1), s: rand(3, 6) });
    }
    ctx.strokeStyle = "#fff";
    ctx.lineWidth = 1.2;
    for (let i = atriumStars.length - 1; i >= 0; i--) {
      const s = atriumStars[i];
      s.t += dt;
      if (s.t > s.life) { atriumStars.splice(i, 1); continue; }
      const k = Math.sin((s.t / s.life) * Math.PI);
      ctx.globalAlpha = k;
      ctx.beginPath();
      ctx.moveTo(s.x - s.s * k, s.y); ctx.lineTo(s.x + s.s * k, s.y);
      ctx.moveTo(s.x, s.y - s.s * k); ctx.lineTo(s.x, s.y + s.s * k);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
  }

  function drawGym(t) {
    const G = F.gym;
    const [tl, tr, br, bl] = G.holo;
    // scan line sweeping down then up the body hologram
    const k = (Math.sin(t * 1.3) + 1) / 2;
    const lx = tl[0], ly = tl[1] + (bl[1] - tl[1]) * k;
    const rx = tr[0], ry = tr[1] + (br[1] - tr[1]) * k;
    ctx.save();
    poly(G.holo);
    ctx.clip();
    ctx.globalCompositeOperation = "lighter";
    const g = ctx.createLinearGradient(0, ly - 14, 0, ly + 4);
    g.addColorStop(0, "transparent");
    g.addColorStop(1, "#5ff6ff");
    ctx.globalAlpha = 0.35;
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(lx, ly - 16); ctx.lineTo(rx, ry - 16); ctx.lineTo(rx, ry); ctx.lineTo(lx, ly);
    ctx.fill();
    ctx.globalAlpha = 0.9;
    ctx.strokeStyle = "#bffcff";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(lx, ly); ctx.lineTo(rx, ry);
    ctx.stroke();
    ctx.restore();

    ctx.globalCompositeOperation = "lighter";
    // heartbeat: double pulse every ~1.1s
    const hb = t % 1.1;
    const beat = Math.max(0, 1 - Math.abs(hb - 0.1) / 0.1) + 0.7 * Math.max(0, 1 - Math.abs(hb - 0.32) / 0.1);
    glow(G.heart[0], G.heart[1], 22, "#ff5fa2", 0.15 + 0.6 * beat);
    // rooftop pool ripples
    ctx.strokeStyle = "#7ff3ff";
    ctx.lineWidth = 1.2;
    for (let i = 0; i < 2; i++) {
      const r = ((t * 0.5 + i / 2) % 1);
      ctx.globalAlpha = (1 - r) * 0.5;
      ctx.beginPath();
      ctx.ellipse(G.pool[0], G.pool[1], 6 + r * 34, 2 + r * 11, 0, 0, TAU);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
  }

  function drawFinance(t, dt) {
    const Fi = F.finance;
    // green sign: steady soft glow with a rare quick flicker
    toggleSign(signs.finance, dt, [3, 8], [0.05, 0.15]);
    signGlow(Fi.sign, "#3dff8a", signs.finance.on, 0.28 + 0.06 * Math.sin(t * 3));
    // helipad landing light: slow pulse
    ctx.globalCompositeOperation = "lighter";
    glow(Fi.helipad[0], Fi.helipad[1], 30, "#ffcf6b", 0.12 + 0.1 * Math.max(0, Math.sin(t * 1.4)));
    ctx.globalCompositeOperation = "source-over";
  }

  function drawSoon1(t, dt) {
    const S = F.soon1;
    // half-broken sign: glitchy stutter
    toggleSign(signs.soon1, dt, [0.4, 2.5], [0.04, 0.2]);
    signGlow(S.sign, "#38e8ff", signs.soon1.on, 0.3);
    ctx.globalCompositeOperation = "lighter";
    glow(S.warn[0], S.warn[1], 16, "#ff2a3a", Math.sin(t * 4) > 0 ? 0.9 : 0.1);
    ctx.globalCompositeOperation = "source-over";
  }

  function drawSoon2(t, dt) {
    const S = F.soon2;
    toggleSign(signs.soon2, dt, [5, 12], [0.05, 0.12]);
    signGlow(S.sign, "#c56bff", signs.soon2.on, 0.25);
    ctx.globalCompositeOperation = "lighter";
    // furnace flicker
    const fl = 0.35 + 0.2 * Math.sin(t * 9) + 0.15 * Math.sin(t * 23 + 1);
    glow(S.furnace[0], S.furnace[1], 70, "#ff8a2a", fl);
    // sparks
    if (Math.random() < dt * 18) {
      sparks.push({ x: S.furnace[0] + rand(-30, 30), y: S.furnace[1] - 10, vx: rand(-12, 12), vy: rand(-70, -35), t: 0, life: rand(0.8, 1.8) });
    }
    for (let i = sparks.length - 1; i >= 0; i--) {
      const s = sparks[i];
      s.t += dt;
      if (s.t > s.life) { sparks.splice(i, 1); continue; }
      s.x += (s.vx + Math.sin(s.t * 6) * 8) * dt;
      s.y += s.vy * dt;
      ctx.globalAlpha = 1 - s.t / s.life;
      ctx.fillStyle = s.t < s.life * 0.4 ? "#fff1a8" : "#ff9a3a";
      ctx.fillRect(s.x, s.y, 2.2, 2.2);
    }
    ctx.globalAlpha = 1;
    // slow lamp blink
    S.lamps.forEach(([x, y], i) => glow(x, y, 12, "#ff4466", 0.3 + 0.5 * Math.max(0, Math.sin(t * 1.5 + i * 2))));
    ctx.globalCompositeOperation = "source-over";
  }

  function drawCars(dt) {
    nextCar -= dt;
    if (nextCar <= 0) {
      const dir = Math.random() < 0.5 ? 1 : -1;
      const y = rand(F.sky.y[0], F.sky.y[1]);
      const isDrone = false; // drones removed per director; cars only
      cars.push({
        x: dir > 0 ? -40 : W + 40, y, dir, drone: isDrone,
        v: isDrone ? rand(40, 60) : rand(70, 130),
        size: 0.7 + (y - F.sky.y[0]) / (F.sky.y[1] - F.sky.y[0]) * 0.5,
        glow: ["#38e8ff", "#ff4fd8", "#c56bff"][(Math.random() * 3) | 0],
        bob: rand(0, TAU)
      });
      nextCar = rand(3, 8);
    }
    for (let i = cars.length - 1; i >= 0; i--) {
      const c = cars[i];
      c.x += c.v * c.dir * dt;
      c.bob += dt * 2;
      if (c.x < -60 || c.x > W + 60) { cars.splice(i, 1); continue; }
      const y = c.y + Math.sin(c.bob) * 1.5;
      const s = c.size;
      if (c.drone) {
        ctx.globalCompositeOperation = "lighter";
        glow(c.x, y, 6 * s, "#ff3355", Math.sin(c.bob * 4) > 0 ? 0.9 : 0.3);
        ctx.globalCompositeOperation = "source-over";
        continue;
      }
      ctx.globalCompositeOperation = "lighter";
      // headlight beam
      const hx = c.x + 12 * s * c.dir;
      const beam = ctx.createLinearGradient(hx, y, hx + 60 * s * c.dir, y);
      beam.addColorStop(0, "#dff6ff");
      beam.addColorStop(1, "transparent");
      ctx.globalAlpha = 0.25;
      ctx.fillStyle = beam;
      ctx.beginPath();
      ctx.moveTo(hx, y - 1); ctx.lineTo(hx + 60 * s * c.dir, y - 8 * s); ctx.lineTo(hx + 60 * s * c.dir, y + 8 * s); ctx.lineTo(hx, y + 1);
      ctx.fill();
      ctx.globalAlpha = 1;
      glow(c.x, y + 5 * s, 16 * s, c.glow, 0.45); // underglow
      ctx.globalCompositeOperation = "source-over";
      ctx.fillStyle = "#151832";
      ctx.fillRect(c.x - 12 * s, y - 3 * s, 24 * s, 6 * s);
      ctx.fillRect(c.x - 6 * s * c.dir - 4 * s, y - 6 * s, 9 * s, 3 * s);
      ctx.globalCompositeOperation = "lighter";
      glow(hx, y, 5 * s, "#ffffff", 0.9);
      glow(c.x - 12 * s * c.dir, y, 4 * s, "#ff2244", 0.9);
      ctx.globalCompositeOperation = "source-over";
    }
  }

  // ---------- main loop ----------
  let running = false, last = 0, t = 0, raf = 0;
  function frame(now) {
    if (!running) return;
    const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
    last = now;
    t += dt;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(scale, 0, 0, scale, 0, 0);

    drawSmoke(dt);
    drawStrips(t);
    drawPlaza(t);
    drawAtrium(t, dt);
    drawGym(t);
    drawFinance(t, dt);
    drawSoon1(t, dt);
    drawSoon2(t, dt);
    drawCars(dt);

    raf = requestAnimationFrame(frame);
  }

  // ---------- mouse parallax (camera moves slightly against the mouse) ----------
  function onMove(e) {
    const nx = e.clientX / window.innerWidth - 0.5;
    const ny = e.clientY / window.innerHeight - 0.5;
    cam.style.setProperty("--px", (-nx * 14).toFixed(1) + "px");
    cam.style.setProperty("--py", (-ny * 9).toFixed(1) + "px");
  }

  // ---------- motion on/off ----------
  V.setMotion = function (on) {
    document.body.classList.toggle("calm", !on);
    if (on && !running) {
      running = true;
      last = performance.now();
      raf = requestAnimationFrame(frame);
      window.addEventListener("mousemove", onMove);
    } else if (!on) {
      running = false;
      cancelAnimationFrame(raf);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      window.removeEventListener("mousemove", onMove);
      cam.style.setProperty("--px", "0px");
      cam.style.setProperty("--py", "0px");
    }
  };

  // ---------- motion toggle button ----------
  const btn = document.getElementById("motionBtn");
  let pref = null;
  pref = V.store.get("village.motion");
  const reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let motionOn = pref ? pref === "on" : !reduce;

  function apply() {
    V.setMotion(motionOn);
    btn.textContent = motionOn ? "Motion: On" : "Motion: Off";
    btn.setAttribute("aria-pressed", String(motionOn));
  }
  btn.addEventListener("click", () => {
    motionOn = !motionOn;
    V.store.set("village.motion", motionOn ? "on" : "off");
    apply();
  });
  apply();
})();
