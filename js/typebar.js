// Phone typing bar (V1.1 step 7 fix, 2026-12-04).
// Sideways phone + keyboard = almost no screen left, and boxes at the bottom (Valerie's chat,
// the console) end up behind the keyboard, so you can't see what you type (director bug).
// Fix: on touch-only screens, tapping any text box opens a bar pinned to the TOP of the screen
// with its own copy of the box. What you type there goes straight into the real box (same events,
// so live previews and saving work as before). Enter = same as Enter in the real box. Valerie's
// "I understood…" preview is shown under it. Closing: Enter, ✓, tapping outside, or hiding the keyboard.

(function () {
  const touchOnly = window.matchMedia && window.matchMedia("(hover: none) and (pointer: coarse)").matches;
  if (!touchOnly) return;

  const TYPES = /^(text|search|number|email|url|tel|password)$/;
  const typeable = (el) => el && !el.readOnly && !el.disabled &&
    (el.tagName === "TEXTAREA" || (el.tagName === "INPUT" && TYPES.test(el.type || "text")));

  const bar = document.createElement("div");
  bar.className = "typebar";
  bar.hidden = true;
  bar.innerHTML = '<div class="tb-row"><input class="tb-in" autocomplete="off" spellcheck="false">' +
    '<button class="tb-ok" type="button" aria-label="Done">✓</button></div><div class="tb-preview" aria-live="polite"></div>';
  document.body.appendChild(bar);
  const mirror = bar.querySelector(".tb-in");
  const prev = bar.querySelector(".tb-preview");

  let real = null, startValue = "", watch = null, shrunk = false, closing = false;

  function open(el) {
    real = el;
    startValue = el.value;
    mirror.type = el.type === "number" ? "number" : (el.type === "password" ? "password" : "text");
    mirror.inputMode = el.inputMode || (el.type === "number" ? "decimal" : "");
    mirror.placeholder = el.placeholder || el.getAttribute("aria-label") || "";
    mirror.step = el.step || ""; mirror.min = el.min || "";
    mirror.value = el.value;
    // show the box's live preview (Log New: "I understood RM 45 · Groceries…")
    const pv = el.closest(".lb-entry") && el.closest(".lb-entry").querySelector(".lb-preview");
    if (watch) watch.disconnect();
    const copy = () => {
      prev.textContent = pv ? pv.innerText.replace(/·?\s*click to change/gi, "").split(/\n+/).map((t) => t.trim()).filter(Boolean).join(" · ") : "";
      prev.hidden = !prev.textContent;
    };
    copy();
    if (pv) { watch = new MutationObserver(copy); watch.observe(pv, { childList: true, subtree: true, characterData: true }); }
    bar.hidden = false;
    shrunk = false;
    mirror.focus({ preventScroll: true });
    const n = mirror.value.length;
    try { mirror.setSelectionRange(n, n); } catch (e) { /* number inputs */ }
  }

  function close() {
    if (!real || closing) return;
    closing = true;
    const el = real;
    real = null;
    bar.hidden = true;
    if (watch) { watch.disconnect(); watch = null; }
    if (el.isConnected && el.value !== startValue) el.dispatchEvent(new Event("change", { bubbles: true }));
    mirror.blur();
    closing = false;
  }

  // typing → real box (fires the same "input" event the box listens to)
  mirror.addEventListener("input", () => {
    if (!real) return;
    real.value = mirror.value;
    real.dispatchEvent(new Event("input", { bubbles: true }));
  });
  // Enter → the real box's Enter (e.g. Log to Ledger), then close
  mirror.addEventListener("keydown", (e) => {
    if (e.key !== "Enter" || !real) return;
    e.preventDefault();
    const el = real;
    close();
    el.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", code: "Enter", bubbles: true, cancelable: true }));
  });
  bar.querySelector(".tb-ok").addEventListener("pointerdown", (e) => { e.preventDefault(); close(); });
  mirror.addEventListener("blur", () => setTimeout(() => { if (document.activeElement !== mirror) close(); }, 0));

  // tapping a text box anywhere opens the bar instead
  document.addEventListener("focusin", (e) => {
    const el = e.target;
    if (el === mirror || closing || !typeable(el) || bar.contains(el)) return;
    open(el);
  });

  // keyboard hidden with the phone's back button (no blur happens) → close the bar too
  if (window.visualViewport) {
    const vv = window.visualViewport;
    vv.addEventListener("resize", () => {
      if (!real) return;
      if (vv.height < window.innerHeight * 0.8) shrunk = true;
      else if (shrunk) close();
    });
  }
})();
