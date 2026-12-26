/* Data layer. ONE model for every dataset (Local, Interstate, Special deals):
   - one version (a=ver) tells whether the Google Sheet changed in ANY tab;
   - one request (a=all) returns every dataset; the server caches it under that version;
   - the last result is kept in IndexedDB, so the dashboard opens instantly and checks the version in the background;
   - a change never replaces the screen by itself: the Refresh button glows "New data is available" and one click applies it.
   Exposes Store.D = the active dataset (Store.use switches between Local and Interstate with no network call). */
const Store = (() => {
  const FMT = 3;                                                  // bump when the shape of the saved data changes
  const IDB = { db: null };
  function idb() {
    return IDB.db || (IDB.db = new Promise(res => {
      try {
        const r = indexedDB.open('ksd', 1);
        r.onupgradeneeded = () => r.result.createObjectStore('kv');
        r.onsuccess = () => res(r.result);
        r.onerror = () => res(null);
      } catch (e) { res(null); }
    }));
  }
  const idbGet = async k => { const db = await idb(); if (!db) return null; return new Promise(r => { try { const q = db.transaction('kv').objectStore('kv').get(k); q.onsuccess = () => r(q.result || null); q.onerror = () => r(null); } catch (e) { r(null); } }); };
  const idbSet = async (k, v) => { const db = await idb(); if (!db) return; try { db.transaction('kv', 'readwrite').objectStore('kv').put(v, k); } catch (e) { } };

  const S = {
    D: null, name: 'main', sets: {}, deals: null, fest: [], v: '', loadedAt: 0, checkedAt: 0, ms: 0, source: '',
    mode: CFG.API_URL ? 'live' : 'demo', onProgress: null, emitStatus: null, askPin: null
  };
  const listeners = [], newListeners = [];
  S.onData = fn => listeners.push(fn);                             // fires when a NEW version has been applied
  S.onNewData = fn => newListeners.push(fn);                       // fires when the sheet is found changed (no data applied yet)
  S.emit = first => listeners.forEach(f => f(S.D, first));
  const prog = async (t, pct) => { S.onProgress && S.onProgress(t, pct); await new Promise(res => setTimeout(res, 0)); };   // lets the page paint each step

  /* ----- decode: Web Worker (unzip + JSON + tables off the main thread), main-thread fallback ----- */
  function finish(D) { D.typeColor = D.dict.type.map((t, i) => CFG.TYPE_COLORS[t] || CFG.PALETTE[(i + 4) % CFG.PALETTE.length]); return D; }
  const decode = p => finish(ksdDecode(p));
  let worker = null, wid = 0; const pend = new Map();
  function getWorker() {
    if (worker !== null) return worker;
    try {
      worker = new Worker('js/worker.js');
      worker.onmessage = e => { const m = e.data, q = pend.get(m.id); if (!q) return; pend.delete(m.id); m.error ? q.rej(new Error(m.error)) : q.res(m.D); };
      worker.onerror = () => { const q = [...pend.values()]; pend.clear(); worker = false; q.forEach(x => x.rej(new Error('worker'))); };
    } catch (e) { worker = false; }
    return worker;
  }
  async function gunzipB64(b64) {
    const bin = atob(b64), u = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
    return JSON.parse(await new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream('gzip'))).text());
  }
  async function build(job) {                                      // job = { gz | url | obj, v }
    const w = getWorker();
    if (w) { try { return finish(await new Promise((res, rej) => { const id = ++wid; pend.set(id, { res, rej }); w.postMessage(Object.assign({ id }, job)); })); } catch (e) { if (worker !== false) throw e; } }
    let p = job.obj;
    if (job.gz) p = await gunzipB64(job.gz); else if (job.url) p = await (await fetch(job.url)).json();
    if (job.v != null) p.v = job.v;
    return decode(p);
  }
  S.emptySet = () => decode({ v: 'empty', n: 0, dict: { type: [], prod: [], city: [], addr: [], cust: [] }, d: [], o: [], i: [], t: [], p: [], q: [], a: [], c: [], y: [], ad: [] });

  /* ----- API (PIN is sent with every request; never stored in the code) ----- */
  const PIN_KEY = 'ksd_pin', getPin = () => { try { return localStorage.getItem(PIN_KEY) || ''; } catch (e) { return ''; } }, setPin = v => { try { v ? localStorage.setItem(PIN_KEY, v) : localStorage.removeItem(PIN_KEY); } catch (e) { } };
  async function api(params) {
    for (let tries = 0; ; tries++) {
      const pin = getPin(), r = await fetch(CFG.API_URL + (CFG.API_URL.includes('?') ? '&' : '?') + params + '&k=' + encodeURIComponent(pin), { redirect: 'follow' });
      const j = await r.json();
      if (j.error === 'auth' || j.error === 'locked') {
        setPin('');
        if (!S.askPin || tries > 5) throw new Error(j.error === 'locked' ? 'Too many wrong PINs - try again in 10 minutes' : 'PIN required');
        const np = await S.askPin(j.error === 'locked' ? 'Too many wrong PINs. Try again in 10 minutes.' : (pin ? 'Wrong PIN, try again.' : ''));
        if (np == null) throw new Error('PIN required'); setPin(String(np).trim()); continue;
      }
      if (j.error) throw new Error(j.error);
      return j;
    }
  }

  /** POST to the Apps Script (used by the sales CSV upload). Same PIN handling as api(). */
  S.post = async body => {
    for (let tries = 0; ; tries++) {
      const pin = getPin();
      const r = await fetch(CFG.API_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(Object.assign({}, body, { k: pin })), redirect: 'follow' });
      const j = await r.json();
      if (j.error === 'auth' || j.error === 'locked') {
        setPin('');
        if (!S.askPin || tries > 5) throw new Error(j.error === 'locked' ? 'Too many wrong PINs - try again in 10 minutes' : 'PIN required');
        const np = await S.askPin(j.error === 'locked' ? 'Too many wrong PINs. Try again in 10 minutes.' : (pin ? 'Wrong PIN, try again.' : ''));
        if (np == null) throw new Error('PIN required'); setPin(String(np).trim()); continue;
      }
      if (j.error) throw new Error(j.error);
      return j;
    }
  };

  /* ----- apply one complete result (every dataset at once) ----- */
  async function apply(r, source) {
    const t0 = performance.now();
    await prog('Unzipping…', 40);
    const [m, i] = await Promise.all([build({ gz: r.main.gz, v: r.v }), build({ gz: r.interstate.gz, v: r.v })]);
    await prog('Building tables…', 85);
    S.sets = { main: m, interstate: i }; S.deals = r.deals || null; S.fest = r.festivals || []; S.v = r.v;
    S.D = S.sets[S.name] || m; S.loadedAt = Date.now(); S.checkedAt = S.loadedAt; S.source = source; S.ms = performance.now() - t0;
    idbSet('bundle', { fmt: FMT, v: r.v, savedAt: S.loadedAt, main: m, interstate: i, deals: S.deals, festivals: S.fest });
  }

  /** the sheet changed since the loaded data? (one cheap call, never throws) */
  S.newer = async () => {
    try {
      if (!CFG.API_URL || !S.v) return false;
      const { v } = await api('a=ver'); S.checkedAt = Date.now();
      return v !== S.v;
    } catch (e) { return false; }
  };

  Object.assign(S, {
    /** first screen: the saved data at once, then a background version check. Without saved data: one full load. */
    async init(setStatus) {
      if (!CFG.API_URL) {                                          // demo mode: bundled sample files
        S.sets.main = await build({ url: new URL(CFG.SAMPLE_URL, location.href).href });
        S.sets.interstate = await build({ url: new URL(CFG.SAMPLE_INTERSTATE_URL, location.href).href }).catch(() => S.emptySet());
        S.D = S.sets.main; S.v = 'demo'; S.source = 'Demo data (sample file)'; S.loadedAt = Date.now();
        return S.D;
      }
      const c = await idbGet('bundle');
      if (c && c.fmt === FMT && c.main) {
        S.sets = { main: c.main, interstate: c.interstate || S.emptySet() }; S.deals = c.deals || null; S.fest = c.festivals || []; S.v = c.v;
        S.D = S.sets[S.name]; S.source = 'Saved on this device'; S.loadedAt = c.savedAt || Date.now();
        S.newer().then(n => { if (n) newListeners.forEach(f => f()); });
        return S.D;
      }
      setStatus && setStatus('First load – fetching data…', 0);
      await S.refresh(false);                                     // server cache serves it when the sheet has not changed
      return S.D;
    },

    /** switch the active dataset ('main' | 'interstate'). No network: both are already loaded. */
    async use(name) { S.name = name; S.D = S.sets[name] || (S.sets[name] = S.emptySet()); return S.D; },

    /** Refresh button and the 'new data' prompt. force = ignore server caches. Emits only when something changed. */
    async refresh(force) {
      if (!CFG.API_URL) return false;
      const first = !S.D;
      if (!force && S.v && !(await S.newer())) return false;
      await prog('Downloading from Google Sheet…', 10);
      const r = await api('a=all' + (force ? '&force=1' : ''));
      if (!force && r.v === S.v) return false;
      await apply(r, 'Live from Google Sheet');
      S.emit(first);
      return true;
    }
  });
  return S;
})();
