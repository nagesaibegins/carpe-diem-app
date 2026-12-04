// Cyberpunk AI Village — building registry.
// This is the single source of truth for the hub. Both the 2D hub (now)
// and the future 3D voxel hub read from this list. Only `view2d` is
// specific to the 2D concept-art view; add `view3d` later for Option B.
//
// view2d.hotspot = polygon points in concept-art pixels (image is 1678 x 937).

window.VILLAGE = window.VILLAGE || {};

window.VILLAGE.buildings = [
  {
    id: "plaza",
    name: "Central Plaza",
    purpose: "The hub of the village. Everything connects here.",
    color: "#38e8ff",
    status: "active",
    view2d: {
      hotspot: [[640,470],[830,395],[1050,470],[1050,570],[850,655],[640,570]]
    }
  },
  {
    id: "finance",
    name: "Finance Building",
    purpose: "Your accounts and money.",
    color: "#ffb84d",
    status: "active",
    enter: "finance.html",
    view2d: {
      hotspot: [[150,175],[380,95],[595,190],[595,340],[430,455],[70,385],[80,300]]
    }
  },
  {
    id: "atrium",
    name: "The Atrium",
    purpose: "Meeting hall. All agents gather here to discuss updates.",
    color: "#c56bff",
    status: "active",
    view2d: {
      hotspot: [[690,55],[860,15],[1105,70],[1110,235],[985,335],[640,305],[645,180]]
    }
  },
  {
    id: "gym",
    name: "Trainer Gym",
    purpose: "Your personal trainer.",
    color: "#ff3b5c",
    status: "active",
    view2d: {
      hotspot: [[1125,200],[1300,105],[1600,195],[1605,400],[1420,495],[1115,415]]
    }
  },
  {
    id: "soon-1",
    name: "Coming Soon #1",
    purpose: "Purpose not decided yet.",
    color: "#38e8ff",
    status: "coming-soon",
    view2d: {
      hotspot: [[120,560],[350,478],[625,600],[635,765],[420,865],[95,745]]
    }
  },
  {
    id: "soon-2",
    name: "Coming Soon #2",
    purpose: "Purpose not decided yet.",
    color: "#c56bff",
    status: "coming-soon",
    view2d: {
      hotspot: [[1090,580],[1300,495],[1625,620],[1640,805],[1400,905],[985,805]]
    }
  }
];
