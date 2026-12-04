// LED display text — glowing 14-segment characters drawn by code (no font file).
// Unlit segments stay faintly visible like a real display. Slanted for a cyberpunk feel.
//
//   VILLAGE.led("RM 393.00", { color: "#38e8ff", height: 48 })  → <svg> markup string
// Supports 0-9, A-Z, space . , : - + / % and RM-style money strings.

window.VILLAGE = window.VILLAGE || {};

(function () {
  const W = 60, H = 100, T = 9;            // cell size + segment thickness
  const L = 6, R = 54, TOP = 6, MID = 50, BOT = 94, C = 30;

  // a segment between two points, drawn as a pointed bar (hexagon)
  function bar(x1, y1, x2, y2, t) {
    t = t || T;
    const dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy);
    const ux = dx / len, uy = dy / len, nx = -uy, ny = ux;
    const g = 2.2;                         // gap at each end
    const ax = x1 + ux * g, ay = y1 + uy * g, bx = x2 - ux * g, by = y2 - uy * g;
    const h = t / 2;
    const p = [
      [ax, ay], [ax + ux * h + nx * h, ay + uy * h + ny * h], [bx - ux * h + nx * h, by - uy * h + ny * h],
      [bx, by], [bx - ux * h - nx * h, by - uy * h - ny * h], [ax + ux * h - nx * h, ay + uy * h - ny * h]
    ];
    return p.map((q) => q[0].toFixed(1) + "," + q[1].toFixed(1)).join(" ");
  }
  // diagonals: inset so they don't touch the frame
  const D = 9;
  const SEG = {
    a: bar(L, TOP, R, TOP), d: bar(L, BOT, R, BOT),
    f: bar(L, TOP, L, MID), e: bar(L, MID, L, BOT), b: bar(R, TOP, R, MID), c: bar(R, MID, R, BOT),
    g1: bar(L, MID, C, MID), g2: bar(C, MID, R, MID),
    i: bar(C, TOP, C, MID), l: bar(C, MID, C, BOT),
    h: bar(L + D, TOP + D, C - 3, MID - 6, 7), j: bar(R - D, TOP + D, C + 3, MID - 6, 7),
    k: bar(C - 3, MID + 6, L + D, BOT - D, 7), m: bar(C + 3, MID + 6, R - D, BOT - D, 7)
  };
  const ALL = Object.keys(SEG);
  const MAP = {
    "0": "a b c d e f j k", "1": "b c j", "2": "a b g1 g2 e d", "3": "a b c d g2", "4": "f g1 g2 b c",
    "5": "a f g1 g2 c d", "6": "a f g1 g2 e c d", "7": "a b c", "8": "a b c d e f g1 g2", "9": "a b c d f g1 g2",
    A: "a b c e f g1 g2", B: "a b c d g2 i l", C: "a d e f", D: "a b c d i l", E: "a d e f g1 g2", F: "a e f g1",
    G: "a c d e f g2", H: "b c e f g1 g2", I: "a d i l", J: "b c d e", K: "e f g1 j m", L: "d e f",
    M: "b c e f h j", N: "b c e f h m", O: "a b c d e f", P: "a b e f g1 g2", Q: "a b c d e f m", R: "a b e f g1 g2 m",
    S: "a f g1 g2 c d", T: "a i l", U: "b c d e f", V: "e f k j", W: "b c e f k m", X: "h j k m", Y: "h j l", Z: "a j k d",
    "-": "g1 g2", "+": "g1 g2 i l", "/": "j k", "%": "j k f c", "<": "j m", ">": "h k", "=": "g1 g2 d", "_": "d", "'": "i"
  };
  const NARROW = { ".": 1, ",": 1, ":": 1, " ": 1 };

  V().led = function (text, o) {
    o = o || {};
    const color = o.color || "#38e8ff";
    const hgt = o.height || 40;
    const dim = o.dim != null ? o.dim : 0.09;
    const s = String(text).toUpperCase();
    let x = 0, out = "";
    for (const ch of s) {
      if (NARROW[ch]) {
        if (ch === "." || ch === ",") out += `<rect x="${x + 4}" y="${BOT - 6}" width="10" height="10" rx="2" class="on"/>` + (ch === "," ? `<polygon points="${x + 6},${BOT + 4} ${x + 14},${BOT + 4} ${x + 6},${BOT + 14}" class="on"/>` : "");
        if (ch === ":") out += `<rect x="${x + 4}" y="28" width="10" height="10" rx="2" class="on"/><rect x="${x + 4}" y="66" width="10" height="10" rx="2" class="on"/>`;
        x += ch === " " ? 30 : 20;
        continue;
      }
      const lit = new Set((MAP[ch] || "").split(" "));
      out += `<g transform="translate(${x} 0)">` + ALL.map((k) =>
        `<polygon points="${SEG[k]}" class="${lit.has(k) ? "on" : "off"}"/>`).join("") + "</g>";
      x += W + 12;
    }
    const w = Math.max(1, x - 12 + 14);        // + room for the slant
    const pos = o.x != null ? ` x="${o.x}" y="${o.y || 0}"` : "";
    const pxW = (w / (H + 16)) * hgt;
    return `<svg class="led"${pos} viewBox="-4 -4 ${w} ${H + 16}" width="${pxW.toFixed(1)}" height="${hgt}" role="img" aria-label="${s.replace(/"/g, "")}" style="--led:${color};--led-dim:${dim}">
      <g transform="skewX(-8) translate(14 0)">${out}</g></svg>`;
  };

  function V() { return window.VILLAGE; }
})();
