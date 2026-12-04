// Hub (Central Plaza) as a scene for actors2d.js. Art pixels of hub-concept.webp (1678 x 937).
// Nodes sit on the street ring around the hologram platform; door nodes are where
// residents appear from / vanish into a building (no interiors for Gym / Atrium yet).
// Measured from a grid overlay on the art, 2026-12-02.

window.VILLAGE = window.VILLAGE || {};
window.VILLAGE.scene = {
  actorHeight: 46,          // was 34 (too small, director 2026-12-03); a bit taller than the crowd extras (38–40) so she stands out
  light: [
    { maxY: 9999, rims: [{ from: "below", color: "#38e8ff", amt: 0.45 },       // street neon
                         { from: [824, 470], color: "#7fe9ff", amt: 0.35 }] }   // plaza hologram
  ],
  walkable: [
    [[490, 400], [640, 405], [824, 340], [1010, 405], [1240, 395], [1250, 420], [1100, 540],
     [1010, 650], [824, 720], [640, 650], [550, 540], [480, 420]]
  ],
  blocked: [
    [[620, 536], [824, 410], [1030, 546], [824, 645]]       // hologram platform (railed)
  ],
  nodes: {
    finDoor:  [504, 410],
    atrDoor:  [814, 306],
    gymDoor:  [1238, 402],
    nw:       [650, 425],
    T:        [824, 360],
    ne:       [1000, 425],
    gymSt:    [1140, 440],
    L:        [574, 526],
    R:        [1074, 526],
    sw:       [660, 632],
    B:        [824, 700],
    se:       [990, 632]
  },
  links: [
    ["finDoor", "nw"], ["nw", "T"], ["T", "atrDoor"], ["T", "ne"], ["ne", "gymSt"], ["gymSt", "gymDoor"],
    ["nw", "L"], ["L", "sw"], ["sw", "B"], ["B", "se"], ["se", "R"], ["R", "ne"]
  ],
  // extra spots for the crowd only (Valerie keeps the ring above), so extras spread over the
  // whole hub: south road + grates, Coming Soon fronts, west street to Finance, under the Atrium.
  // Measured from a grid overlay, 2026-12-04.
  crowdNodes: {
    s1: [828, 790], s2: [832, 850],          // south road between the Coming Soon buildings (kept off the frame edge)
    gW: [650, 835], gE: [965, 840],          // grate floors either side of it
    cs1: [700, 760], cs2: [950, 745],        // street beside Coming Soon 1 / 2
    cs1d: [620, 795], cs2d: [1000, 790],     // at their doors (CS1 screens, CS2 porch)
    w1: [420, 418], w2: [520, 470],          // street in front of Finance
    n1: [730, 330], n2: [920, 330]           // under the Atrium
  },
  crowdLinks: [
    ["B", "s1"], ["s1", "s2"], ["s2", "gW"], ["s2", "gE"],
    ["sw", "cs1"], ["cs1", "gW"], ["se", "cs2"], ["cs2", "gE"],
    ["cs1", "cs1d"], ["cs1d", "gW"], ["cs2", "cs2d"], ["cs2d", "gE"],
    ["nw", "w2"], ["L", "w2"], ["w2", "w1"],
    ["T", "n1"], ["T", "n2"]
  ],
  // crowd home zones (director 2026-12-04: "stop circling the square"): floor areas the extras
  // wander freely inside (random points, straight lines). Each extra has a home zone, sometimes
  // visits another (travelling via its entry node + the links above), then goes home.
  // weight = share of the extras who live there. Polygons convex, measured from a grid overlay.
  crowdZones: {
    south:   { entry: "s1",    weight: 3, poly: [[760, 720], [890, 720], [980, 780], [1050, 860], [620, 860], [680, 790]] },
    plazaS:  { entry: "B",     weight: 1, poly: [[690, 650], [960, 650], [960, 690], [690, 690]] },
    finance: { entry: "w2",    weight: 2, poly: [[400, 405], [520, 410], [600, 440], [560, 480], [480, 480], [400, 440]] },
    atrium:  { entry: "n2",    weight: 2, poly: [[700, 315], [940, 315], [960, 345], [690, 345]] },
    east:    { entry: "gymSt", weight: 1, poly: [[1060, 420], [1180, 430], [1180, 460], [1060, 455]] },
    plazaW:  { entry: "L",     weight: 1, poly: [[560, 500], [620, 480], [640, 560], [590, 580]] },
    plazaE:  { entry: "R",     weight: 1, poly: [[1030, 480], [1090, 500], [1060, 580], [1010, 560]] },
    cs1:     { entry: "cs1d",  weight: 1, poly: [[600, 770], [680, 750], [700, 800], [640, 830], [590, 810]] },
    cs2:     { entry: "cs2d",  weight: 1, poly: [[960, 760], [1030, 780], [1040, 810], [990, 825], [955, 800]] }
  },
  // plaza things to do (no sitting: she stands, looks around, has lunch / coffee)
  activities: {
    valerie: [
      { place: "T",  anim: "stand",  dir: "back",         face: "back",  dur: [12, 20], weight: 2, does: "watch" },
      { place: "L",  anim: "stand",  dir: "threeQuarter", face: "right", dur: [10, 16], weight: 2, does: "coffee" },
      { place: "R",  anim: "stand",  dir: "threeQuarter", face: "left",  dur: [10, 16], weight: 2, does: "lunch" },
      { place: "B",  anim: "ledger", dir: "front",        face: "front", dur: [10, 16], weight: 2, does: "think" },
      { place: "sw", anim: "stand",  dir: "front",        face: "front", dur: [8, 12],  weight: 1, does: "stroll" },
      { place: "se", anim: "stand",  dir: "front",        face: "front", dur: [8, 12],  weight: 1, does: "stroll" }
    ]
  },
  start: { valerie: "T" },
  doors: { finance: "finDoor", atrium: "atrDoor", gym: "gymDoor" }
};
