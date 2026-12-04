// Plaza crowd: background extras (not clickable, no names). Added 2 at a time.
// Strips cut from reference/crowd-*-sheet.webp (magenta keyed out, feet aligned).
// Every sprite faces down-left in the art; crowd.js mirrors it when walking right.
// size = standing height in hub art px (Valerie is 34). Robots ~1.5× people.

window.VILLAGE = window.VILLAGE || {};
(function () {
  const A = (name, fw, fh, n) => ({ src: "assets/crowd-" + name + ".png", fw, fh, feet: fh - 2, frames: n });
  window.VILLAGE.crowd = {
    types: {
      office: {
        size: 40, speed: 30, stride: 9,           // speed = art px / s, stride = art px per frame
        walk: A("office-walk", 75, 136, 8),
        idle: A("office-idle", 69, 138, 1),
        act:  A("office-act", 75, 136, 1),        // checking wrist screen
        actChance: 0.6, pause: [3, 8]             // seconds standing still at a spot
      },
      enforcer: {
        size: 60, speed: 20, stride: 10,
        walk: A("enforcer-walk", 113, 134, 7),
        idle: A("enforcer-idle", 94, 131, 1),
        act:  A("enforcer-act", 116, 122, 1),     // red scan beam
        actChance: 0.7, pause: [5, 10]
      },
      kid: {
        size: 38, speed: 34, stride: 9,
        walk: A("kid-walk", 75, 133, 8),
        idle: A("kid-idle", 67, 139, 1),
        act:  A("kid-act", 73, 137, 1),           // looking at phone
        actChance: 0.7, pause: [4, 9]
      },
      loader: {
        size: 62, speed: 16, stride: 11,          // heavy: slowest walker
        walk: A("loader-walk", 127, 145, 7),
        idle: A("loader-idle", 109, 141, 1),
        act:  A("loader-act", 127, 145, 1),       // carrying a big container
        actChance: 0.6, pause: [5, 10]
      },
      worker: {
        size: 40, speed: 26, stride: 9,
        walk: A("worker-walk", 81, 137, 8),
        idle: A("worker-idle", 68, 139, 1),
        act:  A("worker-act", 82, 126, 1),        // crouched, carrying a crate (shorter pose)
        actChance: 0.6, pause: [4, 8]
      },
      ronin: {
        size: 48, speed: 24, stride: 10,          // lean android, a head taller than people
        walk: A("ronin-walk", 105, 153, 7),
        idle: A("ronin-idle", 76, 153, 1),
        act:  A("ronin-act", 110, 152, 1),        // katana drawn
        actChance: 0.5, pause: [5, 10]
      },
      jogger: {
        size: 39, speed: 48, stride: 12,          // runs: fastest walker, short stops
        walk: A("jogger-walk", 76, 138, 8),
        idle: A("jogger-idle", 58, 137, 1),
        act:  A("jogger-act", 74, 134, 1),        // stretching / catching breath
        actChance: 0.6, pause: [2, 5]
      },
      hunter: {
        size: 48, speed: 22, stride: 9,           // tall coat android, slow and watchful
        walk: A("hunter-walk", 67, 142, 7),
        idle: A("hunter-idle", 61, 144, 1),
        act:  A("hunter-act", 79, 146, 1),        // scanning (signal waves)
        actChance: 0.7, pause: [5, 10]
      },
      nightlife: {
        size: 41, speed: 26, stride: 9,           // purple-haired clubber in a long coat
        walk: A("nightlife-walk", 72, 144, 8),
        idle: A("nightlife-idle", 62, 143, 1),
        act:  A("nightlife-act", 80, 140, 1),     // waving / chatting
        actChance: 0.6, pause: [4, 9]
      },
      sentinel: {
        size: 40, speed: 28, stride: 12,          // spider drone: low and wide (~1.15× its height)
        walk: A("sentinel-walk", 123, 108, 7),
        idle: A("sentinel-idle", 106, 108, 1),
        act:  A("sentinel-act", 119, 100, 1),     // crouched, scanning
        actChance: 0.6, pause: [3, 8]
      },
      courier: {
        size: 39, speed: 36, stride: 10,          // delivery rider with a big red backpack, in a hurry
        walk: A("courier-walk", 85, 135, 8),
        idle: A("courier-idle", 59, 136, 1),
        act:  A("courier-act", 82, 128, 1),       // knocking / handing over a parcel
        actChance: 0.6, pause: [2, 6]
      },
      repair: {
        size: 40, speed: 18, stride: 10,          // tracked repair bot: low and wide, slow
        walk: A("repair-walk", 119, 106, 7),
        idle: A("repair-idle", 90, 112, 1),
        act:  A("repair-act", 118, 105, 1),       // welding sparks
        actChance: 0.8, pause: [6, 12]
      },
      vendor: {
        size: 38, speed: 24, stride: 9,           // noodle vendor (extras sheet row 1: drawn smaller, size evens it out)
        walk: A("vendor-walk", 73, 127, 8),
        idle: A("vendor-idle", 55, 127, 1),
        act:  A("vendor-act", 93, 119, 1),        // holding out a steaming bowl
        actChance: 0.7, pause: [5, 10]
      },
      riot: {
        size: 56, speed: 18, stride: 11,          // riot unit with a shield; sheet walk frames 1 + 4–6 only (others lose the shield)
        walk: A("riot-walk", 100, 144, 4),
        idle: A("riot-idle", 110, 139, 1),        // = the shield-up pose (the sheet's idle has no shield)
        act:  A("riot-act", 110, 139, 1),
        actChance: 0.5, pause: [6, 12]
      },
      // last batch (director 2026-12-04: "all of them in one shot"); rows 2–5 of the extras sheet + robots row 8
      security: {
        size: 39, speed: 22, stride: 9,           // visor helmet guard, patrols slowly
        walk: A("security-walk", 64, 125, 8),
        idle: A("security-idle", 58, 126, 1),
        act:  A("security-act", 57, 125, 1),      // standing guard, hands together
        actChance: 0.6, pause: [6, 12]
      },
      tourist: {
        size: 38, speed: 22, stride: 9,           // yellow jacket + camera
        walk: A("tourist-walk", 63, 125, 8),
        idle: A("tourist-idle", 56, 129, 1),
        act:  A("tourist-act", 72, 127, 1),       // taking a holo photo
        actChance: 0.8, pause: [4, 9]
      },
      medic: {
        size: 39, speed: 28, stride: 9,           // white coat, tablet
        walk: A("medic-walk", 64, 128, 8),
        idle: A("medic-idle", 53, 130, 1),
        act:  A("medic-act", 74, 130, 1),         // reading a holo chart
        actChance: 0.6, pause: [4, 9]
      },
      skater: {
        size: 38, speed: 30, stride: 9,           // carries a hoverboard
        walk: A("skater-walk", 70, 123, 8),
        idle: A("skater-idle", 51, 121, 1),
        act:  A("skater-act", 90, 131, 1),        // riding the hoverboard (taller: board under the feet)
        actChance: 0.6, pause: [3, 7]
      },
      scrap: {
        size: 52, speed: 20, stride: 10,          // rusty scrap bot dragging cables
        walk: A("scrap-walk", 110, 160, 7),
        idle: A("scrap-idle", 83, 159, 1),
        act:  A("scrap-act", 127, 155, 1),        // sparking / scavenging
        actChance: 0.6, pause: [5, 10]
      }
    },
    // who is out on the plaza (one entry = one person)
    people: ["office", "enforcer", "kid", "loader", "worker", "ronin", "jogger", "hunter", "nightlife", "sentinel", "courier", "repair", "vendor", "riot",
             "security", "tourist", "medic", "skater", "scrap"]
  };
})();
