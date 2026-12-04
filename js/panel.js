// Building panel — opens when a building is clicked.
// View-independent: the 2D hub and the future 3D hub both call
// VILLAGE.openBuilding(building). Each building's real module will
// replace the placeholder body in a later step.

(function () {
  const V = window.VILLAGE;
  const backdrop = document.getElementById("panelBackdrop");
  const panel = document.getElementById("panel");
  const tag = document.getElementById("panelTag");
  const title = document.getElementById("panelTitle");
  const purpose = document.getElementById("panelPurpose");
  const body = document.getElementById("panelBody");
  let lastFocus = null;

  V.openBuilding = function (b) {
    lastFocus = document.activeElement;
    panel.style.setProperty("--c", b.color);
    tag.textContent = b.status === "coming-soon" ? "Coming soon" : (V.hotspots ? "Station" : "Building");
    title.textContent = b.name;
    purpose.textContent = b.purpose;
    body.textContent = b.panelBody ? b.panelBody : b.status === "coming-soon"
      ? "This building is still under construction. Its purpose hasn't been decided yet."
      : "Interior coming in a later step. This is where the " + b.name + " module will live.";
    backdrop.hidden = false;
    document.getElementById("panelBack").focus();
  };

  V.closeBuilding = function () {
    backdrop.hidden = true;
    if (lastFocus) lastFocus.focus();
  };

  document.getElementById("panelClose").addEventListener("click", V.closeBuilding);
  document.getElementById("panelBack").addEventListener("click", V.closeBuilding);
  backdrop.addEventListener("click", (e) => { if (e.target === backdrop) V.closeBuilding(); });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !backdrop.hidden) V.closeBuilding();
  });
})();
