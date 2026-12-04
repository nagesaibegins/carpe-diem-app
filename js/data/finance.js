// Finance Building — interior zones (2D concept-art view).
// Same shape as buildings.js entries so the shared 2D spotlight view can
// read them. Polygons are in interior-art pixels (image is 2000 x 1116).
//
// `panelBody` = placeholder text until each station's real feature is built.

window.VILLAGE = window.VILLAGE || {};
window.VILLAGE.tagMinY = 250; // keep hover tags for upstairs stations below the top bar

// ---------- Characters in this room ----------
// Floor points (feet positions, art pixels) joined by walkable links. Characters
// walk along links between places and do an activity at each place.
window.VILLAGE.scene = {
  actorHeight: 180,         // character height in art pixels
  // Room light on characters. Their own colours are never darkened or tinted:
  // the room only adds a thin rim of light on the edges facing a light source.
  // `from`: a light point [x, y] (rim on the side facing it) or "below".
  light: [
    { maxY: 600, rims: [{ from: [1003, 272], color: "#ffb35c", amt: 0.55 },     // desk lamp
                        { from: "below", color: "#9b6bff", amt: 0.25 }] },        // purple deck edge
    { maxY: 9999, rims: [{ from: "below", color: "#38e8ff", amt: 0.5 },          // cyan floor neon
                         { from: [1105, 860], color: "#38e8ff", amt: 0.35 }] }    // hologram pad
  ],
  // where characters can stand (dropping a character snaps them onto these)
  walkable: [
    // upper deck (Director's room), bounded by the back wall and the railing
    [[470, 372], [600, 345], [1090, 335], [1250, 350], [1420, 385], [1700, 425], [1700, 480],
     [1520, 470], [1300, 452], [1234, 434], [774, 475], [465, 418]],
    // report floor
    [[470, 850], [560, 812], [1250, 800], [1450, 815], [1610, 860], [1430, 920], [1000, 1000],
     [960, 1005], [480, 880]]
  ],
  stairs: ["stairsTop", "stairsBot"],      // dropped near the stairs → lands on the steps
  // floor taken up by furniture (can't stand or walk straight through it)
  blocked: [
    [[718, 366], [1062, 360], [1062, 382], [985, 396], [810, 418], [718, 386]]   // desk
  ],
  // seats: drop a character in this box (feet position) and they sit down
  seats: [
    { place: "seat", box: [785, 290, 895, 405] }
  ],
  nodes: {
    desk:      [1135, 405],
    railing:   [1045, 440],
    deckMid:   [1215, 420],
    vault:     [1445, 425],
    stairsTop: [1300, 445],
    stairsBot: [1545, 880],
    floorR:    [1440, 905],
    report:    [1170, 805],
    pad:       [1105, 890],
    deskSide:  [1080, 350],   // gap between desk and filing cabinets
    behindDesk:[905, 360],    // behind the desk, desk hides her lower half
    frontDesk: [885, 442],    // lane between desk front and railing
    leftDeck:  [705, 428],
    shelf:     [610, 392],    // ledger shelf + plant, back-left of the deck
    seat:      [839, 388]     // centred on her chair (chair ≈ x 812–870); feet under the desk
  },
  links: [
    ["desk", "railing"], ["desk", "deckMid"], ["deckMid", "vault"], ["deckMid", "stairsTop"],
    ["vault", "stairsTop"], ["stairsTop", "stairsBot"], ["stairsBot", "floorR"],
    ["floorR", "report"], ["floorR", "pad"], ["report", "pad"],
    ["desk", "deskSide"], ["deskSide", "behindDesk"], ["railing", "frontDesk"],
    ["frontDesk", "leftDeck"], ["leftDeck", "shelf"], ["behindDesk", "seat"]
  ],
  slow: [["stairsTop", "stairsBot"]],   // links walked more slowly (stairs)
  // activities: where, which animation (anim + dir from characters.js), which way she
  // faces (mirrors side-facing art), how long (s), how often (weight), what the room does
  activities: {
    valerie: [
      { place: "seat",    anim: "sit",    dir: "threeQuarter", face: "right", dur: [25, 40], weight: 5, does: "work",   room: "screens" },
      { place: "desk",    anim: "ledger", dir: "side",  face: "left",  dur: [10, 16], weight: 2, does: "files",  room: "screens" },
      { place: "shelf",   anim: "ledger", dir: "back",  face: "left",  dur: [7, 11],  weight: 2, does: "ledger" },
      { place: "vault",   anim: "ledger", dir: "back",  face: "right", dur: [6, 10],  weight: 2, does: "file",   room: "vault" },
      { place: "railing", anim: "stand",  dir: "front", face: "front", dur: [8, 12],  weight: 2, does: "coffee" },
      { place: "report",  anim: "stand",  dir: "back",  face: "back",  dur: [8, 13],  weight: 2, does: "report", room: "report" },
      { place: "pad",     anim: "ledger", dir: "front", face: "front", dur: [7, 11],  weight: 1, does: "think",  room: "pad" }
    ]
  },
  start: { valerie: "seat" },
  exit: "floorR",           // where she walks out of the room (living world, valerie-life.js)

  // Foreground objects that hide characters standing behind them.
  // A character is behind an object when her feet are above (smaller y than)
  // the object's floor line at her x. The object's shape is then cut out of
  // her drawing, so the room art (with its glow effects) shows through.
  occluders: [
    { name: "desk",
      floor: [[718, 386], [810, 418], [985, 396], [1062, 382]],
      poly: [[719,321],[745,299],[792,297],[799,311],[810,305],[819,311],[890,305],[937,291],[965,287],
             [980,294],[982,275],[985,252],[1025,252],[1030,275],[1018,292],[1020,302],[1060,319],
             [1061,377],[985,392],[810,416],[720,385]] },
    { name: "railing",
      floor: [[465, 418], [774, 475], [1234, 434]],             // post bottoms
      bar: [[459, 371], [771, 440], [1237, 396]], barUp: 5, barDown: 4,
      posts: [465, 574, 671, 774, 884, 1002, 1140, 1234], postW: 14, postCap: 8 },
    { name: "stairRail",                                         // near-side handrail of the stairs
      floor: [[1232, 445], [1493, 826]],
      bar: [[1232, 399], [1493, 781]], barUp: 5, barDown: 5,
      posts: [1238, 1490], postW: 12, postCap: 8 }
  ]
};

window.VILLAGE.hotspots = [
  // ---------- Top zone: Finance Director's Room ----------
  {
    id: "director-desk",
    name: "Director's Desk",
    purpose: "Talk to Valerie: log, report or ask.",
    color: "#ffb84d",
    status: "active",
    talk: "valerie", // clicking the desk talks to Valerie instead of opening a panel
    view2d: {
      hotspot: [[680,140],[1005,128],[1005,270],[1075,290],[1075,400],[960,425],[715,412],[690,285]]
    }
  },
  {
    id: "vault",
    name: "Receipt & Ledger Vault",
    purpose: "Your filed receipts and their images.",
    color: "#ffb84d",
    status: "active",
    open: "vault", // opens the Finance console tab (js/dashboard.js)
    view2d: {
      hotspot: [[1095,118],[1385,135],[1605,158],[1610,420],[1525,445],[1330,415],[1095,372]]
    }
  },

  // ---------- Bottom zone: Report Section ----------
  {
    id: "report-wall",
    name: "Spending Report Wall",
    purpose: "Live total. Click for the overview: caps, chart, recent entries.",
    color: "#38e8ff",
    status: "active",
    open: "overview", // opens the Finance console tab (js/dashboard.js)
    view2d: {
      hotspot: [[565,555],[1245,532],[1245,688],[575,725]]
    }
  },
  {
    id: "terminal-categories",
    name: "Category Terminal",
    purpose: "Spending by category: share, vs last month, trends, top items.",
    color: "#38e8ff",
    status: "active",
    open: "categories", // opens the Finance console tab (js/dashboard.js)
    view2d: {
      hotspot: [[650,725],[835,700],[862,745],[815,825],[700,825],[652,790]]
    }
  },
  {
    id: "terminal-timeline",
    name: "Timeline Terminal",
    purpose: "Every entry you ever logged, in one table.",
    color: "#38e8ff",
    status: "active",
    open: "timeline", // opens the Finance console tab (js/dashboard.js)
    view2d: {
      hotspot: [[955,690],[1135,675],[1160,725],[1130,790],[1000,795],[955,760]]
    }
  },
  {
    id: "holo-pad",
    name: "Total Spending Hologram",
    purpose: "Budget core: fills as you spend. Click for today / week / left.",
    color: "#38e8ff",
    status: "active",
    open: "core", // opens the Finance console tab (js/dashboard.js)
    view2d: {
      hotspot: [[825,850],[900,815],[1040,815],[1100,855],[1040,900],[880,902]]
    }
  },
  {
    id: "receipt-drawers",
    name: "Stored Receipts",
    purpose: "Open the receipt vault.",
    color: "#38e8ff",
    status: "active",
    open: "vault", // opens the Finance console tab (js/dashboard.js)
    view2d: {
      hotspot: [[425,615],[510,600],[525,700],[520,810],[440,820],[425,720]]
    }
  }
];
