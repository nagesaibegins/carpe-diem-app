// Storage — the ONE place the app saves and loads data (V1.1 step 1, 2026-12-04).
// Every other file goes through VILLAGE.store; nothing else touches localStorage / IndexedDB.
// To move to another storage later (cloud sync, a real database), change only this file.
//
//   VILLAGE.store.get(key)            → saved text, or null
//   VILLAGE.store.set(key, text)      → save text (null/"" deletes)
//   VILLAGE.store.getJSON(key, fallback) / setJSON(key, value)
//   VILLAGE.store.onChange(fn)        → fn(key) after a SYNCED key changes (for cloud sync, step 2)
//   VILLAGE.store.snapshot()          → { key: text } of every synced key (the save.json data)
//   VILLAGE.store.applyRemote(data)   → write a downloaded snapshot (no onChange), then tell onRemote listeners
//   VILLAGE.store.onRemote(fn)        → fn(key) when a key was replaced by the cloud copy (pages refresh)
//   VILLAGE.store.files.put(id, rec) / get(id) / del(id)   → receipt pictures (IndexedDB)
//   VILLAGE.store.files.onFile(fn)    → fn("put"|"del", id) after a local put/delete (cloud sync)
//   VILLAGE.store.files.setRemote(fn) → fn(id) fetches a receipt missing here from the cloud (sync.js)
//
// Keys (one row per saved thing):
//   SYNCED — personal data, shared between devices once sync is built
//   DEVICE — per-device settings, never leave this browser

window.VILLAGE = window.VILLAGE || {};

(function () {
  const V = window.VILLAGE;

  const SYNCED = [
    "aicity.moneta.v1",       // Finance ledger = MONETA workspace (moneta.html + ledger.js adapter)
    "aicity.valerie.called"   // "Call her" away-slot window (routine.js)
  ];
  const DEVICE = [
    "village.motion",         // Motion On/Off button (fx2d.js, fx-room.js)
    "aicity.sync.config",     // GitHub username / repo / access key (sync.js) — NEVER synced
    "aicity.sync.state",      // last cloud version seen + "unsent changes" flag (sync.js)
    "aicity.sync.files"       // receipts waiting to upload / delete in the cloud (sync.js)
  ];

  const mem = {};  // fallback when browser storage is blocked: works for this page only
  const listeners = [];
  const remoteListeners = [];

  function get(key) {
    try { const v = localStorage.getItem(key); if (v != null) return v; } catch (e) { /* blocked */ }
    return key in mem ? mem[key] : null;
  }
  function set(key, text) {
    const del = text == null || text === "";
    if (del) delete mem[key]; else mem[key] = String(text);
    try { if (del) localStorage.removeItem(key); else localStorage.setItem(key, String(text)); } catch (e) { /* blocked */ }
    if (SYNCED.includes(key)) listeners.forEach((fn) => { try { fn(key); } catch (e) { console.error(e); } });
  }
  function getJSON(key, fallback) {
    const raw = get(key);
    if (raw == null) return fallback;
    try { return JSON.parse(raw); } catch (e) { return fallback; }
  }
  const setJSON = (key, value) => set(key, JSON.stringify(value));
  const onChange = (fn) => listeners.push(fn);
  function snapshot() {
    const out = {};
    SYNCED.forEach((k) => { const v = get(k); if (v != null) out[k] = v; });
    return out;
  }

  // cloud copy arrived (js/sync.js): overwrite synced keys without counting it as a local change
  function applyRemote(data) {
    const changed = [];
    SYNCED.forEach((k) => {
      const v = data && k in data ? data[k] : null;
      if ((get(k) || null) === v) return;
      if (v == null) delete mem[k]; else mem[k] = v;
      try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) { /* blocked */ }
      changed.push(k);
    });
    changed.forEach((k) => remoteListeners.forEach((fn) => { try { fn(k); } catch (e) { console.error(e); } }));
    return changed;
  }
  const onRemote = (fn) => remoteListeners.push(fn);

  // ---------- files (receipt pictures) — IndexedDB here, copied to the cloud by sync.js ----------
  const fileListeners = [];
  let remoteGet = null;
  const emitFile = (op, id) => fileListeners.forEach((fn) => { try { fn(op, id); } catch (e) { console.error(e); } });
  let dbp = null;
  function db() {
    if (!dbp) dbp = new Promise((res, rej) => {
      const r = indexedDB.open("aicity-receipts", 1);
      r.onupgradeneeded = () => r.result.createObjectStore("receipts");
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
    return dbp;
  }
  async function putLocal(id, rec) {
    const d = await db();
    await new Promise((res, rej) => {
      const tx = d.transaction("receipts", "readwrite");
      tx.objectStore("receipts").put(rec, id);
      tx.oncomplete = res; tx.onerror = () => rej(tx.error);
    });
    return id;
  }
  async function getLocal(id) {
    const d = await db();
    return new Promise((res) => {
      const r = d.transaction("receipts").objectStore("receipts").get(id);
      r.onsuccess = () => res(r.result || null); r.onerror = () => res(null);
    });
  }
  const files = {
    async put(id, rec) { await putLocal(id, rec); emitFile("put", id); return id; },
    // not on this device (added on another one)? fetch it from the cloud once and keep it here
    async get(id) {
      const rec = await getLocal(id);
      if (rec || !remoteGet) return rec;
      try {
        const got = await remoteGet(id);
        if (got) { await putLocal(id, got); return got; }
      } catch (e) { console.warn("receipt download failed", e); }
      return null;
    },
    async del(id) {
      try { const d = await db(); d.transaction("receipts", "readwrite").objectStore("receipts").delete(id); } catch (e) {}
      emitFile("del", id);
    },
    getLocal,
    async keys() {
      const d = await db();
      return new Promise((res) => {
        const r = d.transaction("receipts").objectStore("receipts").getAllKeys();
        r.onsuccess = () => res(r.result || []); r.onerror = () => res([]);
      });
    },
    onFile: (fn) => fileListeners.push(fn),
    setRemote: (fn) => { remoteGet = fn; }
  };

  V.store = { get, set, getJSON, setJSON, onChange, snapshot, applyRemote, onRemote, files, SYNCED, DEVICE };
})();
