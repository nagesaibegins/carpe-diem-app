// Log box — one text box to log an expense, with a live preview of what was
// understood (amount, category, date, note) before you save. The category in the
// preview can be changed; the ledger remembers your correction next time.
// After saving, a small card offers the only extras: receipt file + payment method.
//
//   VILLAGE.makeLogBox(container, { onSaved(expense), onDone(), autofocus })
// Used on the dashboard and inside Valerie's dialogue ("Log New").

window.VILLAGE = window.VILLAGE || {};

(function () {
  const V = window.VILLAGE;
  let n = 0;
  const money = (v) => "RM " + Number(v || 0).toLocaleString("en-MY", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  V.money = money;

  V.makeLogBox = function (host, opts) {
    opts = opts || {};
    const L = V.ledger;
    const id = "lb" + (++n);
    const root = document.createElement("div");
    root.className = "lb";
    root.innerHTML = `
      <div class="lb-entry">
        <div class="lb-row">
          <input class="lb-input" type="text" autocomplete="off" spellcheck="false"
            aria-label="What did you spend?" placeholder='e.g. "45 groceries at Jaya" or "rm12 grab yesterday"'>
          <button class="lb-go" type="button" disabled>Log to Ledger</button>
        </div>
        <div class="lb-preview" aria-live="polite">
          <span class="lb-hint">Type what you spent. I'll show what I understood before you save.</span>
        </div>
      </div>
      <div class="lb-after" hidden>
        <p class="lb-saved"></p>
        <div class="lb-extras">
          <label class="lb-btn lb-receipt">📎 <span>Add receipt</span>
            <input type="file" accept="image/*,application/pdf" hidden>
          </label>
          <span class="lb-pay" role="group" aria-label="Payment method"></span>
          <button class="lb-btn lb-done" type="button">Done</button>
        </div>
      </div>
      <datalist id="${id}-cats"></datalist>`;
    host.appendChild(root);

    const input = root.querySelector(".lb-input");
    const go = root.querySelector(".lb-go");
    const preview = root.querySelector(".lb-preview");
    const entry = root.querySelector(".lb-entry");
    const after = root.querySelector(".lb-after");
    const savedEl = root.querySelector(".lb-saved");
    const file = root.querySelector(".lb-receipt input");
    const fileLabel = root.querySelector(".lb-receipt span");
    const pay = root.querySelector(".lb-pay");
    const list = root.querySelector("datalist");

    let parsed = null, catOverride = null, lastExpense = null;

    function fillCats() {
      const names = new Set([...L.categories(), ...Object.keys(V.ledgerWords || {}), L.OTHERS]);
      list.innerHTML = [...names].sort().map((c) => `<option value="${esc(c)}">`).join("");
    }

    function render() {
      parsed = input.value.trim() ? L.parse(input.value) : null;
      if (!parsed) {
        preview.innerHTML = `<span class="lb-hint">Type what you spent. I'll show what I understood before you save.</span>`;
        go.disabled = true; return;
      }
      const cat = catOverride || parsed.category;
      const why = catOverride ? (catOverride === parsed.category ? "" : "your choice, I'll remember it")
        : parsed.catSource === "learned" ? `you picked this before for "${esc(parsed.catWord)}"`
        : parsed.catSource === "list" ? `from "${esc(parsed.catWord)}"`
        : "no match, change it if wrong";
      preview.innerHTML = `
        <span class="lb-chip ${parsed.amount ? "" : "lb-miss"}"><small>Amount</small>${parsed.amount ? money(parsed.amount) : "missing: add a number"}</span>
        <label class="lb-chip lb-catchip"><small>Category <em>· click to change</em></small>
          <span class="lb-catrow"><i class="lb-dot" style="background:${L.colorOf(cat)}"></i>
          <input class="lb-cat" list="${id}-cats" value="${esc(cat)}" aria-label="Category" spellcheck="false"></span></label>
        <span class="lb-chip"><small>Date</small>${esc(parsed.dateLabel)}</span>
        <span class="lb-chip lb-notechip"><small>Note</small>${parsed.note ? esc(parsed.note) : "<i>none</i>"}</span>
        ${why ? `<span class="lb-why">${why}</span>` : ""}`;
      const ci = preview.querySelector(".lb-cat");
      ci.addEventListener("input", () => { catOverride = ci.value.trim() || null; go.disabled = !parsed.amount || !(catOverride || parsed.category); });
      ci.addEventListener("change", () => { catOverride = tidy(ci.value) || null; render(); input.focus(); });
      ci.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); catOverride = tidy(ci.value) || null; commit(); } });
      go.disabled = !parsed.amount;
    }

    // "cat food" → "Cat Food"; matches an existing category regardless of case
    function tidy(v) {
      v = (v || "").trim().replace(/\s+/g, " ");
      if (!v) return "";
      const existing = [...L.categories(), ...Object.keys(V.ledgerWords || {}), L.OTHERS].find((c) => c.toLowerCase() === v.toLowerCase());
      return existing || v.replace(/\b[a-z]/g, (ch) => ch.toUpperCase());
    }

    function commit() {
      if (!parsed || !parsed.amount) return;
      const cat = tidy(catOverride) || parsed.category;
      if (catOverride && cat !== parsed.category) L.learn(parsed, cat);
      const e = L.add(Object.assign({}, parsed, { category: cat }));
      if (!e) return;
      lastExpense = e;
      input.value = ""; catOverride = null; render(); fillCats();
      savedEl.innerHTML = `✓ Logged <b>${money(e.amount)}</b> · <i class="lb-dot" style="background:${L.colorOf(e.category)}"></i>${esc(e.category)} · ${esc(L.dateLabel(e.date))}${e.note ? " · " + esc(e.note) : ""}<br><span>Add if you have it (optional):</span>`;
      fileLabel.textContent = "Add receipt";
      root.querySelector(".lb-receipt").classList.remove("on");
      pay.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", "false"));
      entry.hidden = true; after.hidden = false;
      root.querySelector(".lb-done").focus();
      if (opts.onSaved) opts.onSaved(e);
    }

    (V.ledgerPayments || []).forEach((p) => {
      const b = document.createElement("button");
      b.type = "button"; b.className = "lb-btn"; b.textContent = p; b.setAttribute("aria-pressed", "false");
      b.addEventListener("click", () => {
        if (!lastExpense) return;
        const on = b.getAttribute("aria-pressed") !== "true";
        pay.querySelectorAll("button").forEach((x) => x.setAttribute("aria-pressed", "false"));
        b.setAttribute("aria-pressed", String(on));
        L.update(lastExpense.id, { payment: on ? p : "" });
      });
      pay.appendChild(b);
    });

    file.addEventListener("change", async () => {
      const f = file.files[0];
      if (!f || !lastExpense) return;
      fileLabel.textContent = "Saving…";
      try {
        const rid = await L.putReceipt(f);
        L.update(lastExpense.id, { receipt: rid });
        fileLabel.textContent = "Receipt filed: " + (f.name.length > 22 ? f.name.slice(0, 20) + "…" : f.name);
        root.querySelector(".lb-receipt").classList.add("on");
      } catch (err) {
        fileLabel.textContent = "Couldn't save the file";
      }
      file.value = "";
    });

    function reset() {
      after.hidden = true; entry.hidden = false; lastExpense = null;
      input.focus();
      if (opts.onDone) opts.onDone();
    }
    root.querySelector(".lb-done").addEventListener("click", reset);

    input.addEventListener("input", () => { render(); });
    input.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); commit(); } });
    go.addEventListener("click", commit);

    fillCats();
    if (opts.autofocus) setTimeout(() => input.focus(), 0);
    return { root, focus: () => input.focus(), reset };
  };

  function esc(s) { return String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c])); }
  V.esc = esc;
})();
