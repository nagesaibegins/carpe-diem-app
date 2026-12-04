// Character registry — every resident of AI City.
// View-independent: scenes decide where a character can go (see each scene's
// data file, e.g. finance.js → VILLAGE.scene). Built so more residents can be
// added later with the same fields.
//
// Animations are horizontal strips cut from the director's sprite sheets
// (originals in reference/). Every frame is fw × fh px with the feet at y=feet.
// `ref` = how many sprite px equal the character's full standing height, so all
// strips draw at the same size. `faces` = which way the art looks (it is
// mirrored for the other side). `fps` = frame speed for loops that play in place.

window.VILLAGE = window.VILLAGE || {};

(function () {
  const dir = "assets/characters/valerie/";
  const S = (file, fw, fh, feet, frames, faces, extra) =>
    Object.assign({ src: dir + file, fw, fh, feet, frames, faces, ref: 412 }, extra || {});

  window.VILLAGE.characters = {
    valerie: {
      id: "valerie",
      name: "Valerie",
      role: "Finance Director",
      home: "finance",
      color: "#ff3b4a",       // her accent (red glasses / trims)
      personality: "strict, sharp, tsundere — scolds you about spending, secretly cares",
      portrait: dir + "portrait.png",
      anims: {
        // walking (reference/valerie-walk-sheet-v2.webp): down = toward you (3/4), side, up = away (3/4)
        walk: {
          down: S("walk-down.png", 218, 429, 421, 4, "left"),
          side: S("walk-side.png", 232, 425, 417, 4, "left"),
          up:   S("walk-up.png",   228, 436, 428, 4, "left")
        },
        // walking while counting on the abacus (reference/valerie-abacus-walk-sheet.webp)
        walkAbacus: {
          down: S("abacus-down.png", 202, 430, 422, 4, "left"),
          side: S("abacus-side.png", 220, 432, 424, 4, "left"),
          up:   S("abacus-up.png",   218, 427, 419, 4, "left")
        },
        // sitting at her desk, typing (reference/valerie-sit-sheet.jpg, front row). threeQuarter =
        // frames 1 + 3 (3/4 angle), mirrored when cut so she faces right, toward the desk front.
        // front = frames 2 + 4 (straight on), kept for other rooms.
        sit: {
          threeQuarter: S("sit-threequarter.png", 202, 411, 403, 2, "right", { fps: 4 }),
          front: S("sit-front.png", 202, 411, 403, 2, "front", { fps: 4 })
        },
        // reading the ledger / files (reference/valerie-ledger-sheet.jpg). Back view uses
        // frame 1 only: frames 2–4 of that row are missing her long hair.
        ledger: {
          front: S("ledger-front.png", 240, 430, 422, 4, "front", { fps: 1.6 }),
          side:  S("ledger-side.png",  236, 415, 407, 4, "right", { fps: 1.6 }),
          back:  S("ledger-back.png",  212, 423, 415, 1, "right")
        },
        // standing still (cut from reference/valerie-character-sheet.webp). Glow points are
        // fractions of the frame (0–1) for her glasses, coffee cup and abacus.
        stand: {
          front: S("front.png", 0, 420, 414, 1, "front", { ref: 414,
            pts: { glasses: [0.53, 0.14], cup: [0.73, 0.33], abacus: [0.79, 0.55] } }),
          back:  S("back.png", 0, 420, 414, 1, "back", { ref: 414,
            pts: { cup: [0.09, 0.31], abacus: [0.2, 0.53] } }),
          threeQuarter: S("three-quarter.png", 0, 420, 414, 1, "left", { ref: 414,
            pts: { glasses: [0.3, 0.145], cup: [0.37, 0.31], abacus: [0.73, 0.57] } })
        }
      },
      walkSpeed: 78,          // art pixels per second
      stride: 24,             // art pixels per step (2 steps = 1 walk cycle)
      abacusWalkChance: 0.35  // how often she counts on the abacus while walking
    }
  };
})();
