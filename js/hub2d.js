// 2D hub view (Option A): concept art + clickable building hotspots.
// Reads VILLAGE.buildings and calls VILLAGE.openBuilding. When we move to
// the 3D voxel hub, this file is replaced; data and panels stay.
//
// Hover effect = "spotlight": the rest of the city dims, the hovered
// building brightens with feathered edges, and a hologram tag floats above.
// Touch (phone, V1.1 step 5): one tap enters, same as a click.
// Phones are landscape only: upright shows a full-screen "turn sideways" cover.

(function () {
  const V = window.VILLAGE;
  const NS = "http://www.w3.org/2000/svg";
  const svg = document.getElementById("hotspots");
  // Art size comes from the SVG viewBox, so building interiors can reuse this view.
  const [, , W, H] = svg.getAttribute("viewBox").split(/\s+/).map(Number);
  // Hub uses the building list; an interior page sets VILLAGE.hotspots instead.
  const spots = V.hotspots || V.buildings;
  const holo = document.getElementById("tooltip");
  const beacon = document.getElementById("beacon");
  const imgSrc = document.querySelector(".stage img").getAttribute("src");

  function el(tag, attrs, parent) {
    const n = document.createElementNS(NS, tag);
    for (const k in attrs) n.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(n);
    return n;
  }

  // ---------- spotlight layers ----------
  const defs = el("defs", {}, svg);
  const soft = el("filter", { id: "soft", x: "-20%", y: "-20%", width: "140%", height: "140%" }, defs);
  el("feGaussianBlur", { stdDeviation: "22" }, soft);

  // dim mask: everything dims except the hovered building
  const dimMask = el("mask", { id: "dimMask", maskUnits: "userSpaceOnUse", x: 0, y: 0, width: W, height: H }, defs);
  el("rect", { width: W, height: H, fill: "white" }, dimMask);
  const dimHole = el("polygon", { fill: "black", filter: "url(#soft)" }, dimMask);

  // focus mask: only the hovered building, feathered
  const focusMask = el("mask", { id: "focusMask", maskUnits: "userSpaceOnUse", x: 0, y: 0, width: W, height: H }, defs);
  const focusShape = el("polygon", { fill: "white", filter: "url(#soft)" }, focusMask);

  const dim = el("rect", { class: "dim", width: W, height: H, mask: "url(#dimMask)" }, svg);
  const focus = el("image", { class: "focus", href: imgSrc, width: W, height: H, mask: "url(#focusMask)" }, svg);
  const glow = el("polygon", { class: "glow", filter: "url(#soft)" }, svg);

  // ---------- hologram tag ----------
  function showFocus(b, poly) {
    const pts = poly.getAttribute("points");
    dimHole.setAttribute("points", pts);
    focusShape.setAttribute("points", pts);
    glow.setAttribute("points", pts);
    glow.style.setProperty("--c", b.color);
    svg.classList.add("has-focus");

    const box = poly.getBBox();
    holo.style.left = ((box.x + box.width / 2) / W) * 100 + "%";
    // tagMinY keeps the tag on screen for spots near the top of the art
    holo.style.top = (Math.max(box.y, V.tagMinY || 70) / H) * 100 + "%";
    holo.style.setProperty("--c", b.color);
    holo.innerHTML = "";
    const code = document.createElement("span");
    code.className = "holo-code";
    code.textContent = b.status === "coming-soon" ? "// under construction" : "// " + b.id;
    const name = document.createElement("strong");
    name.textContent = b.name;
    const sub = document.createElement("small");
    sub.textContent = b.status === "coming-soon" ? "Purpose not decided yet" : b.purpose;
    holo.append(code, name, sub);
    holo.hidden = false;
    // short screens (phone sideways): keep the tag below the top bar and inside the screen
    holo.style.margin = "0";
    holo.classList.remove("show");  // measure the resting position, not a half-played entrance animation
    const r = holo.getBoundingClientRect();
    const bar = document.querySelector(".topbar");
    const minTop = (bar ? bar.getBoundingClientRect().bottom : 0) + 4;
    const dy = r.top < minTop ? minTop - r.top : 0;
    const dx = r.left < 4 ? 4 - r.left : (r.right > innerWidth - 4 ? innerWidth - 4 - r.right : 0);
    holo.style.margin = dy + "px 0 0 " + dx + "px";
    beacon.style.left = holo.style.left;
    beacon.style.top = holo.style.top;
    beacon.style.setProperty("--c", b.color);
    // restart entrance animation
    holo.classList.remove("show");
    beacon.classList.remove("show");
    void holo.offsetWidth;
    holo.classList.add("show");
    beacon.classList.add("show");
  }

  function clearFocus() {
    svg.classList.remove("has-focus");
    holo.classList.remove("show");
    beacon.classList.remove("show");
  }

  const touchOnly = window.matchMedia && window.matchMedia("(hover: none) and (pointer: coarse)").matches;

  let usingKeys = false;  // last input was the keyboard (Tab) rather than mouse/touch
  document.addEventListener("keydown", (e) => { if (e.key === "Tab") usingKeys = true; }, true);
  document.addEventListener("pointerdown", () => { usingKeys = false; }, true);

  // ---------- hotspots ----------
  spots.forEach((b) => {
    const poly = el("polygon", {
      points: b.view2d.hotspot.map((p) => p.join(",")).join(" "),
      class: "hotspot",
      tabindex: "0",
      role: "button",
      "aria-label": b.name
    }, svg);

    // Buildings with an interior page (b.enter) go inside; others open a panel.
    const open = () => {
      clearFocus();
      if (b.enter) window.location.href = b.enter + ((/[?&]time=[^&]+/.exec(location.search) || [""])[0].replace(/^&/, "?"));   // keep a ?time= test going inside
      else if (b.talk && V.talkTo) V.talkTo(b.talk);
      else if (b.open && V.openStation) V.openStation(b.open); // Finance console tab / holo pad readout
      else V.openBuilding(b);
    };
    // spotlight + name tag = mouse hover only. On a phone a tap fakes "hover" that never ends,
    // so the tag stayed stuck after closing a panel (director bug 2026-12-04) → no hover on touch.
    if (!touchOnly) {
      poly.addEventListener("mouseenter", () => showFocus(b, poly));
      // keyboard Tab only: closing a panel puts focus back on the spot, which left the tag stuck on PC too
      poly.addEventListener("focus", () => { if (usingKeys) showFocus(b, poly); });
      poly.addEventListener("mouseleave", clearFocus);
      poly.addEventListener("blur", clearFocus);
    }
    poly.addEventListener("click", open);  // one tap / click enters (director 2026-12-04: no tap-to-preview)
    poly.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); open(); }
    });
  });

  // ---------- phones ----------
  // Director 2026-12-04: portrait is back. No orientation lock: the phone's own rotation decides.
  // Upright plaza = fills the screen top to bottom, swipe left/right (CSS). Browser tab: first tap goes full screen.
  const hint = document.querySelector(".hint");
  if (touchOnly && hint) hint.textContent = hint.textContent.replace(/^Hover a (\w+) · click to (\w+)/, "Tap a $1 to $2");
  if (touchOnly) {
    try { if (screen.orientation && screen.orientation.unlock) screen.orientation.unlock(); } catch (e) {}
    const installed = window.matchMedia("(display-mode: fullscreen), (display-mode: standalone)").matches;
    if (!installed && document.documentElement.requestFullscreen) {
      const goFull = () => {
        document.removeEventListener("pointerdown", goFull, true);
        if (!document.fullscreenElement) document.documentElement.requestFullscreen({ navigationUI: "hide" }).catch(() => {});
      };
      document.addEventListener("pointerdown", goFull, true);
    }
    // rooms: no upright layout yet → upright shows a "turn sideways" cover (CSS: body.interior only)
    const cover = document.createElement("div");
    cover.className = "rotate-cover";
    cover.innerHTML = '<span class="rotate-ic">⟳</span><strong>Turn your phone sideways</strong>' +
      "<small>The upright room view is coming next.</small>" +
      '<a class="rotate-back" href="index.html">← Back to plaza</a>';
    document.body.appendChild(cover);
  }

  // upright plaza: start the swipe view centred (and re-centre whenever the phone turns upright)
  const hub = document.getElementById("hub");
  const upright = window.matchMedia("(orientation: portrait)");
  function centre() {
    if (!document.body.classList.contains("is-hub") || !upright.matches) return;
    hub.scrollLeft = (hub.scrollWidth - hub.clientWidth) / 2;
  }
  requestAnimationFrame(centre);
  window.addEventListener("load", centre);
  if (upright.addEventListener) upright.addEventListener("change", () => requestAnimationFrame(centre));
})();
