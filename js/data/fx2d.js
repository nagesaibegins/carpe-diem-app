// Positions for the 2D hub ambient effects, in concept-art pixels (1678 x 937).
// 2D-view only: the future 3D hub will animate real models instead.
// Measured against app/assets/hub-concept.webp on 2026-11-29.

window.VILLAGE = window.VILLAGE || {};

window.VILLAGE.fx2d = {
  // Pack 2 — neon floor strips are not listed here: they are traced from the
  // art into app/assets/neon-mask.png (strip pixels only, everything else transparent).

  // Pack 1 — soft smoke sources. rate = puffs/sec, spread = random x offset,
  // lift = rise speed, drift = sideways wind, size = puff size, alpha = opacity.
  smoke: [
    { x: 1435, y: 672, rate: 2.2, spread: 22, lift: 1.1, drift: 3,  size: 1.4, alpha: 0.42 }, // Coming Soon #2 furnace
    { x: 1530, y: 300, rate: 0.9, spread: 25, lift: 0.8, drift: 5,  size: 1.0, alpha: 0.3 }, // Trainer Gym rooftop fans
    { x: 200,  y: 520, rate: 0.7, spread: 30, lift: 0.7, drift: 4,  size: 1.1, alpha: 0.28 }, // Coming Soon #1 rooftop
    { x: 700,  y: 880, rate: 0.8, spread: 60, lift: 0.6, drift: 2,  size: 1.6, alpha: 0.22 }, // floor grate, left (steam)
    { x: 960,  y: 880, rate: 0.8, spread: 60, lift: 0.6, drift: -2, size: 1.6, alpha: 0.22 }  // floor grate, right (steam)
  ],


  // Pack 3 — building life
  plaza:   { bottom: [840,597,77,20], top: [838,436,105,35], glow: [840,515,150] },
  atrium:  { center: [905,165], rx: 40, ry: 85, glow: [905,160,90] },
  gym: {
    holo: [[1209,136],[1321,164],[1321,269],[1209,241]],  // body-scan billboard corners (TL, TR, BR, BL)
    heart: [1226,161],
    pool: [1505,240]
  },
  finance: {
    sign: [[241,122],[304,122],[304,171],[241,171]],
    helipad: [482,160]
  },
  soon1: {
    sign: [[330,560],[525,478],[531,520],[338,604]],
    warn: [143,520]
  },
  soon2: {
    sign: [[1163,474],[1366,555],[1359,611],[1160,520]],
    furnace: [1435,705],
    lamps: [[1417,589],[1553,615]]
  },

  // Pack 3 — sky lane for flying cars (y range, above the platform)
  sky: { y: [35,125] }
};
