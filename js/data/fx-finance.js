// Positions for the Finance room ambient effects, in interior-art pixels (2000 x 1116).
// 2D-view only. Measured from app/assets/finance-interior.jpg on 2026-11-30
// (neon pixels detected by color, then clustered).

window.VILLAGE = window.VILLAGE || {};

window.VILLAGE.fxRoom = {
  // Neon strips/pillars/stairs/report frame traced into this mask. Hologram pad
  // and wall screens are cut out of it (they have their own effects).
  mask: "assets/finance-neon-mask.png",
  // all traced neon pulses together: brightness goes min → max → min every `period` seconds
  pulse: { period: 4, min: 0.05, max: 0.45 },

  // Total Spending hologram pad (lower floor)
  pad: { bottom: [975, 870, 78, 22], top: [975, 770, 58, 16], glow: [975, 845, 150] },

  // wall holo screens on the command deck: [x0, y0, x1, y1]
  screens: [[690,183,757,273],[770,166,868,264],[878,150,988,248]],

  lamp: [1003, 272],               // desk lamp (warm flicker)
  vault: [1450, 288],              // vault door wheel (slow amber shimmer)

  // big report wall screen (inner area, lower floor)
  reportWall: [[578,570],[1232,545],[1232,668],[592,708]],

  // console screens: random small status lights blink inside these boxes
  consoles: [[690,690,830,740],[975,678,1130,716]]
};
