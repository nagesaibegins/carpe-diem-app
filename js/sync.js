// Cloud save (V1.1 step 3, 2026-12-04) — keeps PC and phone on the same data.
// Talks ONLY to api.github.com, ONLY to the director's private repo (default carpe-diem-data),
// ONLY while the app is open. Free, no card. Nothing runs in the background.
//
// How it works:
//   - every saved change (VILLAGE.store SYNCED keys) is already on this device at once (storage.js)
//   - ~1 s later the whole snapshot is uploaded as save.json in the private repo
//   - on open / when the app comes back to the front / every 2 min: download save.json; if another
//     device saved since, take its copy (or ask, if this device also has unsent changes)
//   - unsent changes survive closing the app (flag in aicity.sync.state) and go up on next open
//   - receipts (part 2): each file is its own file receipts/<id> in the repo (photos already shrunk by
//     ledger.js). Queue of uploads/deletes in aicity.sync.files survives closing. A receipt added on
//     another device is downloaded the first time it's opened here (storage.js files.get → setRemote).
//
// The access key is typed into the setup screen and kept in this browser only (aicity.sync.config,
// a DEVICE key in storage.js). It is never part of save.json and never leaves except to GitHub.
// Step 4 adds the passphrase lock (save.json encrypted before upload).

window.VILLAGE = window.VILLAGE || {};

(function () {
  const V = window.VILLAGE;
  const S = V.store;
  const API = "https://api.github.com";
  const FILE = "save.json";
  const DEFAULTS = { user: "nagesaibegins", repo: "carpe-diem-data" };
  const CFG = "aicity.sync.config";
  const STATE = "aicity.sync.state";

  const cfg = () => { const c = S.getJSON(CFG, null); return c && c.user && c.repo && c.token ? c : null; };
  const st = () => Object.assign({ sha: null, dirty: false, last: 0 }, S.getJSON(STATE, {}));
  const setSt = (p) => S.setJSON(STATE, Object.assign(st(), p));
  const FQ = "aicity.sync.files";
  const fq = () => Object.assign({ up: [], del: [], backfilled: false }, S.getJSON(FQ, {}));
  const setFq = (p) => S.setJSON(FQ, Object.assign(fq(), p));
  const filesPending = () => { const q = fq(); return q.up.length + q.del.length + (q.backfilled ? 0 : 1); };

  // ---------- GitHub API ----------
  const url = (c, path) => API + "/repos/" + encodeURIComponent(c.user) + "/" + encodeURIComponent(c.repo) + (path || "");
  const hdr = (c, extra) => Object.assign({
    Authorization: "Bearer " + c.token,
    Accept: "application/vnd.github+json",
    "X-GitHub-Api-Version": "2022-11-28"
  }, extra || {});

  function niceError(status, where) {
    if (status === 401) return "Access key not accepted (wrong, or expired). Make a new one and connect again.";
    if (status === 403) return "GitHub said no: the key needs \"Contents: Read and write\" on " + where + " (or too many tries, wait a minute).";
    if (status === 404) return "Repo not found, or the key can't see it. Check the username, repo name and the key's repo access.";
    return "GitHub error " + status + ". Try again later.";
  }
  async function call(c, path, opts) {
    let r;
    try { r = await fetch(url(c, path), Object.assign({ cache: "no-store" }, opts)); }
    catch (e) { const err = new Error(navigator.onLine === false ? "Offline — will save when you're back online." : "Can't reach GitHub right now."); err.offline = true; throw err; }
    return r;
  }

  // UTF-8 safe base64 (GitHub sends/receives file content as base64)
  function b64enc(str) {
    const bytes = new TextEncoder().encode(str);
    let bin = "";
    for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    return btoa(bin);
  }
  function b64dec(b) {
    const bin = atob(String(b).replace(/\s/g, ""));
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new TextDecoder().decode(bytes);
  }

  function bytesToB64(bytes) {
    let bin = "";
    for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    return btoa(bin);
  }

  // receipt file in the repo = "CDR1" + 4-byte header length + header JSON {name, type} + the file's bytes
  async function packReceipt(rec) {
    const head = new TextEncoder().encode(JSON.stringify({ name: rec.name || "receipt", type: rec.type || (rec.blob && rec.blob.type) || "" }));
    const data = new Uint8Array(await rec.blob.arrayBuffer());
    const out = new Uint8Array(8 + head.length + data.length);
    out.set([67, 68, 82, 49], 0);  // "CDR1"
    new DataView(out.buffer).setUint32(4, head.length);
    out.set(head, 8);
    out.set(data, 8 + head.length);
    return out;
  }
  function unpackReceipt(buf) {
    const u = new Uint8Array(buf);
    if (u.length < 8 || String.fromCharCode(u[0], u[1], u[2], u[3]) !== "CDR1") throw new Error("not a receipt file");
    const n = new DataView(u.buffer, u.byteOffset).getUint32(4);
    const head = JSON.parse(new TextDecoder().decode(u.subarray(8, 8 + n)));
    return { blob: new Blob([u.subarray(8 + n)], { type: head.type }), name: head.name, type: head.type };
  }
  const rpath = (id) => "/contents/receipts/" + encodeURIComponent(id);

  async function uploadReceipt(c, id) {
    const rec = await S.files.getLocal(id);
    if (!rec || !rec.blob) return;  // gone from this device: nothing to upload
    const bytes = await packReceipt(rec);
    const r = await call(c, rpath(id), {
      method: "PUT", headers: hdr(c, { "Content-Type": "application/json" }),
      body: JSON.stringify({ message: "Receipt " + id, content: bytesToB64(bytes) })
    });
    if (r.status === 422) return;  // already in the cloud (same id from the other device)
    if (!r.ok) throw new Error(niceError(r.status, c.repo));
  }
  async function deleteReceipt(c, id) {
    const r = await call(c, rpath(id), { headers: hdr(c) });
    if (r.status === 404) return;
    if (!r.ok) throw new Error(niceError(r.status, c.repo));
    const j = await r.json();
    const d = await call(c, rpath(id), {
      method: "DELETE", headers: hdr(c, { "Content-Type": "application/json" }),
      body: JSON.stringify({ message: "Remove receipt " + id, sha: j.sha })
    });
    if (!d.ok && d.status !== 404) throw new Error(niceError(d.status, c.repo));
  }
  async function downloadReceipt(id) {
    const c = cfg();
    if (!c) return null;
    const r = await call(c, rpath(id), { headers: hdr(c, { Accept: "application/vnd.github.raw+json" }) });
    if (r.status === 404) return null;
    if (!r.ok) throw new Error(niceError(r.status, c.repo));
    return unpackReceipt(await r.arrayBuffer());
  }
  S.files.setRemote(downloadReceipt);

  // work through the receipt queue (one at a time; stops on the first error, the rest wait)
  async function syncFiles(c) {
    if (!fq().backfilled) {  // first run: every receipt already on this device goes up once
      const ids = await S.files.keys();
      const q = fq();
      setFq({ up: [...new Set(q.up.concat(ids))], backfilled: true });
    }
    for (;;) {
      const q = fq();
      if (q.del.length) { const id = q.del[0]; await deleteReceipt(c, id); setFq({ del: fq().del.filter((x) => x !== id) }); continue; }
      if (q.up.length) { const id = q.up[0]; await uploadReceipt(c, id); setFq({ up: fq().up.filter((x) => x !== id) }); continue; }
      break;
    }
  }
  S.files.onFile((op, id) => {
    const q = fq();
    if (op === "put") setFq({ up: q.up.includes(id) ? q.up : q.up.concat(id), del: q.del.filter((x) => x !== id) });
    else setFq({ up: q.up.filter((x) => x !== id), del: q.del.includes(id) ? q.del : q.del.concat(id) });
    if (cfg()) { show("wait"); schedule(1000); }
  });

  async function getRemote(c) {
    const r = await call(c, "/contents/" + FILE, { headers: hdr(c) });
    if (r.status === 404) return null;
    if (!r.ok) throw new Error(niceError(r.status, c.repo));
    const j = await r.json();
    let text;
    if (j.encoding === "base64" && j.content) text = b64dec(j.content);
    else {  // over 1 MB GitHub leaves content empty: fetch the raw file
      const r2 = await call(c, "/contents/" + FILE, { headers: hdr(c, { Accept: "application/vnd.github.raw+json" }) });
      if (!r2.ok) throw new Error(niceError(r2.status, c.repo));
      text = await r2.text();
    }
    let file;
    try { file = JSON.parse(text); } catch (e) { throw new Error("save.json in the repo is damaged — not overwriting it. Tell Claude."); }
    return { sha: j.sha, file };
  }

  function buildBody(sha) {
    const saved = new Date().toISOString();
    const file = { app: "Carpe Diem - AI City", v: 1, saved, data: S.snapshot() };
    const body = { message: "Sync " + saved, content: b64enc(JSON.stringify(file)) };
    if (sha) body.sha = sha;
    return JSON.stringify(body);
  }
  async function putRemote(c, sha, keepalive) {
    const body = buildBody(sha);
    const r = await call(c, "/contents/" + FILE, {
      method: "PUT", headers: hdr(c, { "Content-Type": "application/json" }), body,
      keepalive: !!keepalive && body.length < 60000
    });
    if (r.status === 409 || r.status === 422) return { conflict: true };  // cloud changed under us
    if (!r.ok) throw new Error(niceError(r.status, c.repo));
    const j = await r.json();
    return { sha: j.content.sha };
  }

  // ---------- the sync loop ----------
  let rev = 0;          // bumps on every local change (to spot changes made during an upload)
  let busy = false, again = false, timer = null;
  let status = "off", message = "";
  let conflict = null;  // { remote, resolve } while waiting for the director to choose

  async function sync() {
    const c = cfg();
    if (!c) return show("off");
    if (busy) { again = true; return; }
    busy = true;
    show("busy");
    try {
      for (let tries = 0; tries < 3; tries++) {
        again = false;
        const s = st();
        const remote = await getRemote(c);
        let base = remote ? remote.sha : null;

        if (remote && remote.sha !== s.sha) {
          // another device saved since this one last synced
          if (s.dirty) {
            const pick = await askConflict(remote);
            if (pick === "later") { show("conflict"); return; }
            if (pick === "cloud") { S.applyRemote(remote.file.data || {}); setSt({ sha: remote.sha, dirty: false, last: Date.now() }); }
            // "device": keep this copy, upload over the cloud one below
          } else {
            S.applyRemote(remote.file.data || {});
            setSt({ sha: remote.sha, last: Date.now() });
          }
        }

        const now = st();
        const needUp = now.dirty || (!remote && Object.keys(S.snapshot()).length > 0);
        if (needUp) {
          const r0 = rev;
          const res = await putRemote(c, base);
          if (res.conflict) { again = true; continue; }
          setSt({ sha: res.sha, dirty: rev !== r0, last: Date.now() });
          if (rev !== r0) again = true;
        } else {
          setSt({ last: Date.now() });
        }
        if (!again) break;
      }
      await syncFiles(c);
      show(st().dirty || filesPending() ? "wait" : "ok");
    } catch (e) {
      show(e.offline ? "offline" : "error", e.message);
    } finally {
      busy = false;
      if (again && status !== "error" && status !== "conflict") schedule(500);
    }
  }
  function schedule(ms) { clearTimeout(timer); timer = setTimeout(sync, ms); }

  // every local change: flag it (survives closing the app), upload ~1 s later
  S.onChange(() => {
    rev++;
    setSt({ dirty: true });
    if (cfg()) { show("wait"); schedule(1000); }
  });

  // leaving / hiding the app: one last quick upload of unsent changes (phones may cut it short)
  function flush() {
    const c = cfg(), s = st();
    if (!c || !s.dirty || busy || status === "conflict") return;
    clearTimeout(timer);
    const r0 = rev;
    putRemote(c, s.sha, true).then((res) => {
      if (res && res.sha) setSt({ sha: res.sha, dirty: rev !== r0, last: Date.now() });
    }).catch(() => { /* next open retries */ });
  }
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") flush(); else sync();
  });
  window.addEventListener("pagehide", flush);
  window.addEventListener("online", () => sync());
  setInterval(() => { if (document.visibilityState === "visible" && status !== "conflict") sync(); }, 120000);

  // ---------- connect / disconnect ----------
  async function connect(user, repo, token) {
    const c = { user: user.trim(), repo: repo.trim(), token: token.trim() };
    if (!c.user || !c.repo || !c.token) throw new Error("Fill in all three boxes.");
    const r = await call(c, "", { headers: hdr(c) });
    if (!r.ok) throw new Error(niceError(r.status, c.repo));
    const j = await r.json();
    if (!j.private) throw new Error("This repo is PUBLIC. Make it private on GitHub first (Settings → Danger Zone → Change visibility). Not connected.");
    S.setJSON(CFG, c);
    // this device already has data → treat it as unsent, so a cloud copy never silently replaces it
    setSt({ sha: null, dirty: Object.keys(S.snapshot()).length > 0 });
    setFq({ backfilled: false });  // make sure every receipt on this device is in the cloud
    await sync();
  }
  function disconnect() {
    S.set(CFG, null);
    setSt({ sha: null });
    show("off");
  }

  // ---------- UI: cloud button + setup screen ----------
  const LABEL = {
    off: "Cloud: off", ok: "Saved", wait: "Saving…", busy: "Syncing…",
    offline: "Offline", error: "Sync error", conflict: "Choose copy"
  };
  const btn = document.createElement("button");
  btn.className = "motion-btn sync-btn";
  btn.id = "syncBtn";
  btn.type = "button";
  btn.innerHTML = '<i class="sync-dot"></i><span></span>';
  const right = document.querySelector(".topbar-right");
  if (right) right.insertBefore(btn, document.getElementById("motionBtn"));

  const box = document.createElement("div");
  box.className = "panel-backdrop sync-backdrop";
  box.hidden = true;
  box.innerHTML = '<section class="panel sync-panel" role="dialog" aria-modal="true" aria-labelledby="syncTitle">' +
    '<button class="panel-close" aria-label="Close">✕</button>' +
    '<p class="panel-tag">Cloud save · this device</p><h2 id="syncTitle">Cloud save</h2><div class="sync-body"></div></section>';
  document.body.appendChild(box);
  const body = box.querySelector(".sync-body");
  box.querySelector(".panel-close").addEventListener("click", () => { box.hidden = true; });
  box.addEventListener("click", (e) => { if (e.target === box) box.hidden = true; });
  btn.addEventListener("click", () => { render(); box.hidden = false; });

  const esc = (s) => String(s).replace(/[&<>"]/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[ch]));
  const when = (t) => t ? new Date(t).toLocaleString([], { dateStyle: "medium", timeStyle: "short" }) : "never";

  function show(s, msg) {
    status = s;
    message = msg || "";
    btn.dataset.state = s;
    btn.querySelector("span").textContent = LABEL[s] || s;
    btn.title = message || LABEL[s];
    if (!box.hidden) render();
  }

  function render() {
    const c = cfg();
    if (conflict) {
      const saved = conflict.remote.file && conflict.remote.file.saved;
      body.innerHTML =
        '<p>Another device saved to the cloud <b>(' + esc(when(saved)) + ')</b>, and this device also has changes that aren\'t uploaded yet.</p>' +
        '<p class="sync-note">Pick which copy to keep. The other one is replaced. (GitHub keeps every old version of save.json, so nothing is gone for good.)</p>' +
        '<div class="sync-actions">' +
        '<button class="panel-back" data-pick="cloud">Keep cloud copy</button>' +
        '<button class="panel-back" data-pick="device">Keep this device\'s copy</button>' +
        '<button class="panel-back sync-quiet" data-pick="later">Decide later</button></div>';
      body.querySelectorAll("[data-pick]").forEach((b) => b.addEventListener("click", () => {
        const done = conflict.resolve; conflict = null; box.hidden = true; done(b.dataset.pick);
      }));
      return;
    }
    if (!c) {
      const old = S.getJSON(CFG, {}) || {};
      body.innerHTML =
        '<p>Connect your private GitHub repo so this device shares your data with your other devices.</p>' +
        '<label class="sync-field">GitHub username<input name="user" autocomplete="off" spellcheck="false" value="' + esc(old.user || DEFAULTS.user) + '"></label>' +
        '<label class="sync-field">Data repo (must be private)<input name="repo" autocomplete="off" spellcheck="false" value="' + esc(old.repo || DEFAULTS.repo) + '"></label>' +
        '<label class="sync-field">Access key (token)<input name="token" type="password" autocomplete="off" spellcheck="false" placeholder="github_pat_…"></label>' +
        '<p class="sync-note">The key stays in this browser only. Never paste it into a chat.</p>' +
        '<p class="sync-error" hidden></p>' +
        '<div class="sync-actions"><button class="panel-back" data-act="connect">Connect</button></div>';
      const err = body.querySelector(".sync-error");
      body.querySelector('[data-act="connect"]').addEventListener("click", async (e) => {
        const b = e.currentTarget;
        b.disabled = true; b.textContent = "Connecting…"; err.hidden = true;
        try {
          await connect(body.querySelector('[name="user"]').value, body.querySelector('[name="repo"]').value, body.querySelector('[name="token"]').value);
          render();
        } catch (ex) {
          err.textContent = ex.message; err.hidden = false;
          b.disabled = false; b.textContent = "Connect";
        }
      });
      return;
    }
    const s = st();
    body.innerHTML =
      '<p class="sync-status" data-state="' + status + '"><i class="sync-dot"></i> ' + esc(LABEL[status] || status) + '</p>' +
      (message ? '<p class="sync-error">' + esc(message) + '</p>' : '') +
      '<p class="sync-note">Repo: <b>' + esc(c.user) + '/' + esc(c.repo) + '</b> (private)<br>Last synced: ' + esc(when(s.last)) +
      (s.dirty ? '<br>Changes waiting to upload.' : '') +
      (fq().up.length ? '<br>Receipts waiting to upload: ' + fq().up.length : '') + '</p>' +
      '<div class="sync-actions"><button class="panel-back" data-act="now">Sync now</button>' +
      '<button class="panel-back sync-quiet" data-act="off">Disconnect this device</button></div>' +
      '<p class="sync-note">Disconnect removes the key from this device only. Your data stays here and in the cloud.</p>';
    body.querySelector('[data-act="now"]').addEventListener("click", () => sync());
    body.querySelector('[data-act="off"]').addEventListener("click", () => {
      if (confirm("Remove the access key from this device? (Data is kept.)")) { disconnect(); render(); }
    });
  }

  function askConflict(remote) {
    return new Promise((resolve) => {
      conflict = { remote, resolve };
      show("conflict");
      render();
      box.hidden = false;
    });
  }

  V.sync = { now: sync, connect, disconnect, get status() { return status; } };
  show(cfg() ? "wait" : "off");
  if (cfg()) sync();
})();
