// 2D building-interior ambient effects (currently the Finance room).
// Reads positions from VILLAGE.fxRoom. Same rules as the hub animation:
// effects only ADD light/haze, never paint dark shapes over the art.
// Motion On/Off shares the hub's saved setting.

(function () {
  const V = window.VILLAGE;
  const F = V.fxRoom;
  const canvas = document.getElementById("fx");
  const ctx = canvas.getContext("2d");
  const stage = document.getElementById("stage");
  const [, , W, H] = document.getElementById("hotspots").getAttribute("viewBox").split(/\s+/).map(Number);

  const rand = (a, b) => a + Math.random() * (b - a);
  const TAU = Math.PI * 2;

  // ---------- sizing ----------
  let scale = 1;
  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(stage.clientWidth * dpr);
    canvas.height = Math.round(stage.clientHeight * dpr);
    scale = canvas.width / W;
  }
  new ResizeObserver(resize).observe(stage);
  resize();

  // ---------- helpers ----------
  function glow(x, y, r, color, alpha) {
    if (alpha <= 0) return;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color);
    g.addColorStop(1, "transparent");
    ctx.globalAlpha = Math.min(1, alpha);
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

  // ---------- neon pulse: all traced neon brightens and fades together ----------
  // (director: moving light was too much; a simple pulse instead)
  const mask = new Image();
  mask.src = F.mask;

  function drawPulse(t) {
    if (!mask.complete || !mask.naturalWidth) return;
    const P = F.pulse;
    const k = (1 - Math.cos((t / P.period) * TAU)) / 2; // 0 → 1 → 0, smooth
    const a = P.min + (P.max - P.min) * k;
    ctx.globalCompositeOperation = "lighter";
    ctx.globalAlpha = a;
    ctx.filter = "blur(" + (8 * scale).toFixed(1) + "px)";
    ctx.drawImage(mask, 0, 0, W, H); // soft halo
    ctx.filter = "none";
    ctx.globalAlpha = a * 0.6;
    ctx.drawImage(mask, 0, 0, W, H); // the strips themselves
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
  }

  // ---------- room reacting to characters (actors2d.js sets VILLAGE.roomFx targets 0–1) ----------
  const B = { screens: 0, vault: 0, report: 0, pad: 0 };
  function easeBoost(dt) {
    const T = V.roomFx || {};
    for (const k in B) B[k] += ((T[k] || 0) - B[k]) * Math.min(1, dt * 1.2);
  }

  // ---------- hologram pad: glow, rising rings, light motes ----------
  const motes = [];
  function drawPad(t, dt) {
    const P = F.pad;
    glow(P.glow[0], P.glow[1], P.glow[2], "#38e8ff", 0.16 + 0.1 * Math.sin(t * 1.7) + 0.14 * B.pad);
    ctx.shadowColor = "#38e8ff";
    ctx.shadowBlur = 12 * scale;
    ctx.strokeStyle = "#8ff6ff";
    ctx.lineWidth = 2.5;
    const [bx, by, brx, bry] = P.bottom, [tx, ty, trx, try_] = P.top;
    for (let i = 0; i < 3; i++) {
      const k = (t * 0.35 + i / 3) % 1;
      const L = (a, b) => a + (b - a) * k;
      ctx.globalAlpha = Math.sin(k * Math.PI) * 0.85;
      ctx.beginPath();
      ctx.ellipse(L(bx, tx), L(by, ty), L(brx, trx), L(bry, try_), 0, 0, TAU);
      ctx.stroke();
    }
    ctx.shadowBlur = 0;
    ctx.globalAlpha = 1;
    // tiny motes drifting up the beam
    if (Math.random() < dt * 14) {
      motes.push({ x: bx + rand(-brx * 0.8, brx * 0.8), y: by - rand(0, 10), vy: -rand(25, 45), t: 0, life: rand(1.5, 3) });
    }
    ctx.fillStyle = "#c8fbff";
    for (let i = motes.length - 1; i >= 0; i--) {
      const m = motes[i];
      m.t += dt;
      if (m.t > m.life) { motes.splice(i, 1); continue; }
      m.y += m.vy * dt;
      m.x += Math.sin(m.t * 3 + i) * 6 * dt;
      ctx.globalAlpha = Math.sin((m.t / m.life) * Math.PI) * 0.9;
      ctx.fillRect(m.x, m.y, 2.2, 2.2);
    }
    ctx.globalAlpha = 1;
  }

  // ---------- wall holo screens: soft glow only ----------
  // (director: scan lines + spinning arc didn't match the art; removed)
  function drawScreens(t) {
    F.screens.forEach(([x0, y0, x1, y1], i) => {
      const w = x1 - x0, h = y1 - y0;
      glow(x0 + w / 2, y0 + h / 2, Math.max(w, h) * 0.8, "#38e8ff", 0.06 + 0.04 * Math.sin(t * 1.1 + i * 1.7) + 0.12 * B.screens);
    });
  }

  // ---------- warm lamp + vault shimmer ----------
  function drawWarm(t) {
    const [lx, ly] = F.lamp;
    const fl = 0.3 + 0.05 * Math.sin(t * 2.1) + 0.03 * Math.sin(t * 13.7);
    glow(lx, ly, 70, "#ffc566", fl);
    const [vx, vy] = F.vault;
    glow(vx, vy, 85, "#ffb84d", 0.1 + 0.08 * Math.max(0, Math.sin(t * 0.8)) + 0.16 * B.vault);
    // occasional glint sweeping across the vault wheel
    const k = (t % 7) / 1.2;
    if (k < 1) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(vx, vy, 62, 0, TAU);
      ctx.clip();
      const gx = vx - 80 + 160 * k;
      const g = ctx.createLinearGradient(gx - 25, 0, gx + 25, 0);
      g.addColorStop(0, "transparent");
      g.addColorStop(0.5, "rgba(255,230,170,0.45)");
      g.addColorStop(1, "transparent");
      ctx.fillStyle = g;
      ctx.fillRect(vx - 70, vy - 70, 140, 140);
      ctx.restore();
    }
  }

  // ---------- report wall: faint glow pulsing with the neon (no moving sweep) ----------
  function drawReportWall(t) {
    const P = F.pulse;
    const k = (1 - Math.cos((t / P.period) * TAU)) / 2;
    ctx.save();
    poly(F.reportWall);
    ctx.clip();
    ctx.globalAlpha = 0.03 + 0.05 * k + 0.07 * B.report;
    ctx.fillStyle = "#38e8ff";
    ctx.fillRect(560, 520, 700, 210);
    ctx.restore();
    ctx.globalAlpha = 1;
  }

  // ---------- console status lights ----------
  const blips = [];
  function drawConsoles(dt) {
    F.consoles.forEach(([x0, y0, x1, y1]) => {
      if (Math.random() < dt * 5) {
        blips.push({ x: rand(x0, x1), y: rand(y0, y1), t: 0, life: rand(0.3, 1.2), c: Math.random() < 0.75 ? "#7ff3ff" : "#ffcf6b" });
      }
    });
    for (let i = blips.length - 1; i >= 0; i--) {
      const b = blips[i];
      b.t += dt;
      if (b.t > b.life) { blips.splice(i, 1); continue; }
      glow(b.x, b.y, 9, b.c, Math.sin((b.t / b.life) * Math.PI) * 0.9);
    }
  }

  // ---------- main loop ----------
  let running = false, last = 0, t = 0, raf = 0;
  function frame(now) {
    if (!running) return;
    const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
    last = now;
    t += dt;
    easeBoost(dt);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    drawPulse(t);
    ctx.globalCompositeOperation = "lighter";
    drawReportWall(t);
    drawScreens(t);
    drawWarm(t);
    drawConsoles(dt);
    drawPad(t, dt);
    ctx.globalCompositeOperation = "source-over";
    raf = requestAnimationFrame(frame);
  }

  // ---------- mouse parallax (same feel as the hub: room shifts slightly against the mouse) ----------
  const cam = document.getElementById("cam");
  function onMove(e) {
    const nx = e.clientX / window.innerWidth - 0.5;
    const ny = e.clientY / window.innerHeight - 0.5;
    cam.style.setProperty("--px", (-nx * 14).toFixed(1) + "px");
    cam.style.setProperty("--py", (-ny * 9).toFixed(1) + "px");
  }

  function setMotion(on) {
    document.body.classList.toggle("calm", !on); // also stops character idle motion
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
  }

  // ---------- motion toggle (same saved setting as the hub) ----------
  const btn = document.getElementById("motionBtn");
  let pref = null;
  pref = V.store.get("village.motion");
  const reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let motionOn = pref ? pref === "on" : !reduce;
  function apply() {
    setMotion(motionOn);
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
