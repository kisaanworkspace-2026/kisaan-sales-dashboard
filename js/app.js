/* App shell: navigation, filter bar, status, routing. */
const Pages = {};
/** Sidebar model: each page belongs to a group (hierarchy). `ds` = data set, `page` = page module when the id differs. */
const NAV_GROUPS = [
  { name: 'Local Sales', icon: 'M4 20V10M10 20V4M16 20v-8M2 20h20' }, { name: 'Interstate Sales', icon: 'M2 12l20-8-8 20-3-9z' }];
const NAV = [
  { grp: 'Local Sales', id: 'overview', title: 'Overview', icon: 'M3 13h8V3H3zm0 8h8v-6H3zm10 0h8V11h-8zm0-18v6h8V3z' },
  { grp: 'Local Sales', id: 'orders', title: 'Orders', icon: 'M4 6h16M4 12h16M4 18h10', line: true },
  { grp: 'Local Sales', id: 'customers', title: 'Customers', icon: 'M16 11a4 4 0 10-8 0 4 4 0 008 0zM4 21a8 8 0 0116 0', line: true },
  { grp: 'Local Sales', id: 'stores', title: 'B2B Stores', icon: 'M3 9l1.5-5h15L21 9M4 9v11h16V9M9 20v-6h6v6', line: true },
  { grp: 'Local Sales', id: 'products', title: 'Products', icon: 'M21 8l-9-5-9 5v8l9 5 9-5zM3 8l9 5 9-5M12 13v8', line: true },
  { grp: 'Local Sales', id: 'geography', title: 'Cities', icon: 'M12 21s7-6.2 7-11a7 7 0 10-14 0c0 4.8 7 11 7 11zM12 12a2 2 0 100-4 2 2 0 000 4z', line: true },
  { grp: 'Local Sales', id: 'deals', title: 'Special Deals', icon: 'M20 12V8H4v12h16v-4M4 8l8-5 8 5M16 14h.01', line: true },
  { grp: 'Local Sales', id: 'channels', title: 'B2B vs B2C', icon: 'M7 7h13M7 12h13M7 17h13M3 7h.01M3 12h.01M3 17h.01', line: true },
  { grp: 'Interstate Sales', id: 'i-overview', page: 'overview', ds: 'interstate', title: 'Overview', icon: 'M3 13h8V3H3zm0 8h8v-6H3zm10 0h8V11h-8zm0-18v6h8V3z' },
  { grp: 'Interstate Sales', id: 'i-orders', page: 'orders', ds: 'interstate', title: 'Orders', icon: 'M4 6h16M4 12h16M4 18h10', line: true },
  { grp: 'Interstate Sales', id: 'i-products', page: 'products', ds: 'interstate', title: 'Products', icon: 'M21 8l-9-5-9 5v8l9 5 9-5zM3 8l9 5 9-5M12 13v8', line: true },
  { grp: 'Interstate Sales', id: 'i-customers', page: 'customers', ds: 'interstate', title: 'Stores', icon: 'M16 11a4 4 0 10-8 0 4 4 0 008 0zM4 21a8 8 0 0116 0', line: true },
  { grp: 'Interstate Sales', id: 'i-cities', page: 'geography', ds: 'interstate', title: 'Cities', icon: 'M12 21s7-6.2 7-11a7 7 0 10-14 0c0 4.8 7 11 7 11zM12 12a2 2 0 100-4 2 2 0 000 4z', line: true },
];
/* ---- new-version popup ----
   APP_VERSION must equal VERSION in sw.js and "v" in version.json (tools/release.py bumps all three). The page asks version.json (never cached) at start,
   every 5 minutes and when the tab is opened again. If it differs, a popup asks the person to refresh; the button does what Ctrl+Shift+R does:
   clears the app-shell caches, unregisters the service worker, re-downloads every file bypassing the browser cache, and reloads. Data (IndexedDB) and the PIN are kept. */
const APP_VERSION = 'ksd-v55';
/* Shared idle nudge: glows the Refresh button, shows a label and a "●" tab-title badge.
   Keys: 'data' (sheet changed) and 'version' (new app version). Cleared with off(). */
const Nudge = (() => {
  const base = document.title, want = {};
  function paint() {
    const b = document.getElementById('refresh'), l = document.getElementById('nudge'), keys = Object.keys(want);
    if (b) b.classList.toggle('nudge', keys.length > 0);
    label(l, want.version ? 'version' : 'data');
    document.title = (keys.length ? '● ' : '') + base;
  }
  // "Ignore" hides the glow until the page is reloaded; a new upload (force) or a refresh still shows it again
  const ignored = {};
  function label(l, k) {
    if (!l) return;
    const txt = want.version ? 'New version available' : want.data ? 'New data is available' : '';
    l.replaceChildren(...(txt ? [txt, ' ', h('button', { type: 'button', class: 'nudge-x', title: 'Ignore until the page is reloaded', 'aria-label': 'Ignore this update', onclick: e => { e.stopPropagation(); ignored[k || 'data'] = true; delete want[k || 'data']; paint(); } }, '×')] : []));
  }
  function off(k) { delete want[k]; if (k === 'data') ignored.data = false; paint(); }
  return { on(k, force) { if (ignored[k] && !force) return; want[k] = true; paint(); }, off, has(k) { return !!want[k]; } };
})();
const Updater = (() => {
  let shown = false;
  async function hardRefresh(files) {
    try { await Promise.all((await caches.keys()).map(k => caches.delete(k))); } catch (e) { }
    try { await Promise.all((await navigator.serviceWorker.getRegistrations()).map(r => r.unregister())); } catch (e) { }
    try { await Promise.all(['./', ...(files || [])].map(f => fetch(f, { cache: 'reload' }).catch(() => { }))); } catch (e) { }
    location.reload();
  }
  function popup(j) {
    if (shown) return; shown = true; Nudge.on('version');
    const btn = h('button', { type: 'button', class: 'nvbtn nudge', onclick: () => { btn.disabled = true; btn.textContent = 'Refreshing…'; hardRefresh(j.files); } }, 'Refresh now');
    document.body.append(h('div', { class: 'nvback', role: 'alertdialog', 'aria-modal': 'true', 'aria-label': 'New version available' },
      h('div', { class: 'nvbox' }, h('div', { class: 'nvic' }, '🔄'), h('h3', null, 'New version available'),
        h('p', null, 'The dashboard has been updated. Please refresh to use the latest version. Your data and PIN are kept.'), h('div', { class: 'nvnotes-h' }, 'What\'s new'), h('ul', { class: 'nvnotes' }, (j.notes && j.notes.length ? j.notes : ['Improvements and fixes.']).map(n => h('li', null, n))), btn)));
    setTimeout(() => btn.focus(), 50);
  }
  let pending = null;
  async function check() {
    if (shown || !location.protocol.startsWith('http')) return;
    try { const r = await fetch('version.json?t=' + Date.now(), { cache: 'no-store' }); if (!r.ok) return; const j = await r.json(); if (j && j.v && j.v !== APP_VERSION) { if (document.hidden) { pending = j; Nudge.on('version'); } else popup(j); } } catch (e) { }
  }
  function start() {
    setTimeout(check, 3000); setInterval(check, 5 * 60 * 1000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) { if (pending) { const j = pending; pending = null; popup(j); } check(); } });
  }
  return { start, check, popup };
})();

const App = (() => {
  let current = null, mounted = {}, slicers = [], chips, dateBar, statusEl;
  const icon = (d, line) => s('svg', { viewBox: '0 0 24 24', width: 20, height: 20, fill: line ? 'none' : 'currentColor', stroke: line ? 'currentColor' : 'none', 'stroke-width': 1.8, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, s('path', { d }));

  const chev = () => s('svg', { viewBox: '0 0 24 24', width: 14, height: 14, fill: 'none', stroke: 'currentColor', 'stroke-width': 2.4, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', class: 'chev' }, s('path', { d: 'M6 9l6 6 6-6' }));
  function buildNav() {
    $('#nav').replaceChildren(...NAV_GROUPS.map(g => {
      const items = NAV.filter(n => n.grp === g.name), open = store.get('grp_' + g.name, true);
      const el = h('div', { class: 'ngrp' + (open ? ' open' : ''), 'data-g': g.name },
        h('button', { type: 'button', class: 'ghead', 'aria-expanded': String(open), 'data-label': g.name, onclick: () => { const o = el.classList.toggle('open'); store.set('grp_' + g.name, o); el.querySelector('.ghead').setAttribute('aria-expanded', String(o)); } }, icon(g.icon, true), h('span', null, g.name), chev()),
        h('div', { class: 'gitems' }, h('div', { class: 'gtitle' }, g.name), ...items.map(n => h('a', { href: '#/' + n.id, class: 'nav', 'data-id': n.id, 'data-label': n.title, title: g.name + ' › ' + n.title }, icon(n.icon, n.line), h('span', null, n.title)))));
      return el;
    }));
  }
  function markNav(id) {
    document.querySelectorAll('.nav').forEach(a => a.classList.toggle('on', a.dataset.id === id));
    document.querySelectorAll('.ngrp').forEach(g => { const on = !!g.querySelector('.nav.on'); g.classList.toggle('has-on', on); if (on) g.classList.add('open'); });
  }
  /** Refresh button: spinner, staged progress (download > unzip > build), disabled while running, result message with Retry. */
  let refreshing = false, creep = null, hideT = null;
  async function doRefresh(e) {
    if (e && e.preventDefault) e.preventDefault(); if (refreshing) return;
    const b = $('#refresh'), box = $('#rbox'), set = (t, p) => { $('#rlabel').textContent = t; $('#rpct').textContent = p == null ? '' : Math.round(p) + '%'; $('#rbar').style.width = (p || 0) + '%'; };
    const show = (cls, label, pctVis, retry) => { clearTimeout(hideT); box.hidden = false; box.className = 'rbox ' + cls; $('#rbarw').style.display = pctVis ? '' : 'none'; $('#rpct').style.display = pctVis ? '' : 'none'; $('#rretry').hidden = !retry; $('#rclose').hidden = pctVis; $('#rlabel').textContent = label; };
    refreshing = true; b.disabled = true; b.classList.add('spin'); b.setAttribute('aria-busy', 'true'); const t0 = performance.now(); show('run', 'Checking…', true); set('Checking…', 3);
    Store.onProgress = (t, p) => { clearInterval(creep); set(t, p); if (p === 10) { let v = 10; creep = setInterval(() => { v = Math.min(88, v + (88 - v) * .025); set(t + ' · ' + Math.round((performance.now() - t0) / 1000) + ' s', v); }, 250); } };   // server time is unknown: creep towards 58% while waiting
    try {
      if (!CFG.API_URL) { show('ok', 'Demo data – nothing to refresh from a Google Sheet', false); hideT = setTimeout(() => box.hidden = true, 5000); }
      else {
        await Store.refresh(true);                                 // every dataset (Local, Interstate, Special deals) in one request
        clearInterval(creep); set('Done', 100); await new Promise(r => setTimeout(r, 250));
        show('ok', `✓ Updated · ${fmtInt(Store.D.n)} rows · ${((performance.now() - t0) / 1000).toFixed(1)} s`, false); hideT = setTimeout(() => box.hidden = true, 6000);
      }
    } catch (err) { clearInterval(creep); show('err', '✕ Refresh failed: ' + (err && err.message || err), false, true); }
    Store.onProgress = null; refreshing = false; b.disabled = false; b.classList.remove('spin'); b.removeAttribute('aria-busy'); status();
  }
  function initShell() {
    $('#rretry').addEventListener('click', doRefresh); $('#rclose').addEventListener('click', () => $('#rbox').hidden = true);                                              // collapse toggle (desktop) and slide-over menu (mobile)
    const rail = v => { document.body.classList.toggle('rail', v); store.set('rail', v); const b = $('#railbtn'); b.setAttribute('aria-label', v ? 'Expand sidebar' : 'Collapse sidebar'); b.title = v ? 'Expand sidebar' : 'Collapse sidebar'; };
    rail(!!store.get('rail', false)); $('#railbtn').addEventListener('click', () => rail(!document.body.classList.contains('rail')));
    const menu = v => document.body.classList.toggle('menu-open', v);
    $('#menubtn').addEventListener('click', () => menu(!document.body.classList.contains('menu-open'))); $('#sback').addEventListener('click', () => menu(false));
    window.addEventListener('hashchange', () => menu(false)); document.addEventListener('keydown', e => { if (e.key === 'Escape') menu(false); });
  }

  let filtBadge = null, filtPanel = null;
  function buildFilters() {
    const D = Store.D, S = F.st; F.pruneUnknown(); F.prepare();
    const preset = (id, t) => h('button', { type: 'button', 'data-p': id, onclick: () => F.set({ preset: id }) }, t);
    const dFrom = h('input', { type: 'date', onchange: e => { const v = isoDay(e.target.value); if (!isNaN(v)) F.set({ preset: 'custom', from: v, to: Math.max(v, F.range().to) }); } });
    const dTo = h('input', { type: 'date', onchange: e => { const v = isoDay(e.target.value); if (!isNaN(v)) F.set({ preset: 'custom', to: v, from: Math.min(v, F.range().from) }); } });
    const mSel = h('select', { class: 'mselect', title: 'Pick a calendar month', onchange: e => { const a = +e.target.value; if (!a) return; const d = new Date(a * 864e5), b = Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0) / 864e5; F.set({ preset: 'custom', from: Math.max(a, Store.D.minDay), to: Math.min(b, Store.D.maxDay) }); } }, h('option', { value: 0 }, 'Month…'));
    { const s0 = new Date(Store.D.minDay * 864e5), e0 = Store.D.maxDay; for (let y = s0.getUTCFullYear(), m = s0.getUTCMonth(); Date.UTC(y, m, 1) / 864e5 <= e0; m++) { if (m > 11) { m = 0; y++; } mSel.append(h('option', { value: Date.UTC(y, m, 1) / 864e5 }, new Date(Date.UTC(y, m, 1)).toLocaleString('en-AU', { month: 'short', year: 'numeric', timeZone: 'UTC' }))); } }
    dateBar = h('div', { class: 'datebar' }, h('div', { class: 'seg' }, preset('7d', '7D'), preset('30d', '30D'), preset('90d', '90D'), preset('mtd', 'MTD'), preset('all', 'All')), mSel, dFrom, h('span', null, '→'), dTo);
    dateBar._in = [dFrom, dTo]; dateBar._avail = h('span', { class: 'avail' }); dateBar.append(dateBar._avail);
    const sl = (label, key, list, fmt) => UI.slicer({ label, selected: S[key], options: list.map((v, i) => ({ value: key === 'dows' ? i : v, label: fmt ? fmt(v) : v })).sort((a, b) => key === 'dows' ? a.value - b.value : a.label.localeCompare(b.label)), onToggle: v => F.toggle(key, v), onClear: () => { S[key].clear(); F.changed(); } });
    slicers = [sl('Order type', 'types', D.dict.type, t => t.toUpperCase()), sl('Product', 'prods', D.dict.prod), sl('City', 'cities', D.dict.city, c => c || '(unknown)'), ...(D.hasST ? [sl('Store type', 'stypes', D.stAll)] : []), ...(F.regionList().length ? [sl('Region', 'regions', F.regionList())] : []), sl('Weekday', 'dows', DOW)];
    const q = h('input', { type: 'search', class: 'custq', placeholder: 'Customer / phone…', value: S.q, oninput: e => { clearTimeout(q._t); q._t = setTimeout(() => F.set({ q: e.target.value }), 180); } });
    chips = h('div', { class: 'chips' });
    const views = h('div', { class: 'slicer' }), vb = h('button', { class: 'sbtn', type: 'button' }, h('span', null, 'Saved views'), h('i', { class: 'chev' })); let vp = null;
    const closeV = () => { vp && vp.remove(); vp = null; };
    vb.addEventListener('click', () => { if (vp) return closeV(); const list = store.get('views', []);
      vp = h('div', { class: 'spanel' }, h('div', { class: 'slist' }, list.length ? list.map((v, i) => h('div', { class: 'sopt' }, h('span', { style: { flex: 1, cursor: 'pointer' }, onclick: () => { F.apply(v.f); q.value = v.f.q || ''; closeV(); } }, v.name), h('button', { class: 'x', title: 'Delete', onclick: () => { list.splice(i, 1); store.set('views', list); closeV(); } }, '✕'))) : h('div', { class: 'empty' }, 'No saved views yet')),
        h('div', { class: 'sfoot' }, h('button', { type: 'button', onclick: () => { const n = prompt('Name this view (current filters and dates):'); if (n) { list.push({ name: n.trim(), f: F.snapshot() }); store.set('views', list); toast('View saved'); } closeV(); } }, '+ Save current'), h('button', { type: 'button', onclick: closeV }, 'Close')));
      views.append(vp); });
    views.append(vb);
    filtBadge = h('b', { class: 'fbadge' });
    const fp = h('div', { class: 'fpanel', hidden: true }, h('div', { class: 'fgrid' }, ...slicers, q), h('div', { class: 'fhint' }, 'Every filter applies to all pages. Active filters are listed under the bar.'));
    filtPanel = fp;
    const fb = h('button', { class: 'sbtn fbtn', type: 'button', 'aria-expanded': 'false', onclick: e => { e.stopPropagation(); fp.hidden = !fp.hidden; fb.setAttribute('aria-expanded', String(!fp.hidden)); } }, h('span', null, 'Filters'), filtBadge, h('i', { class: 'chev' }));
    if (!window._fCloser) { window._fCloser = e => { if (filtPanel && !filtPanel.hidden && !filtPanel.parentNode.contains(e.target)) { filtPanel.hidden = true; } }; document.addEventListener('click', window._fCloser); }
    $('#filters').replaceChildren(h('div', { class: 'frow' }, dateBar, h('span', { class: 'vsep' }), h('div', { class: 'fwrap' }, fb, fp), views, h('button', { class: 'btn clear', type: 'button', onclick: () => { q.value = ''; F.clear(); } }, 'Reset filters')), chips);
    syncFilters();
  }

  function syncFilters() {
    const S = F.st, D = Store.D, { from, to } = F.range();
    const cq = $('.custq'); if (cq && document.activeElement !== cq) cq.value = S.q;
    if (filtBadge) { const n = ['types', 'prods', 'cities', 'stypes', 'regions', 'dows'].reduce((s, k) => s + (S[k] ? S[k].size : 0), 0) + (S.q ? 1 : 0); filtBadge.textContent = n; filtBadge.hidden = !n; }
    dateBar.querySelectorAll('[data-p]').forEach(b => b.classList.toggle('on', b.dataset.p === S.preset));
    dateBar._in[0].value = dISO(from); dateBar._in[1].value = dISO(to);
    { const d0 = new Date(from * 864e5), mStart = Date.UTC(d0.getUTCFullYear(), d0.getUTCMonth(), 1) / 864e5, mEnd = Date.UTC(d0.getUTCFullYear(), d0.getUTCMonth() + 1, 0) / 864e5; const ms = dateBar.querySelector('.mselect'); if (ms) ms.value = (from === mStart && to === mEnd) ? String(mStart) : '0'; }
    dateBar._in.forEach(i => { i.min = dISO(D.minDay); i.max = dISO(D.maxDay); });
    const span = D.maxDay - D.minDay + 1;
    dateBar.querySelectorAll('[data-p]').forEach(b => { const need = { '7d': 7, '30d': 30, '90d': 90 }[b.dataset.p]; const off = need && span < need; b.disabled = !!off; b.title = off ? `Sheet only has ${span} day(s) of data` : ''; b.classList.toggle('off', !!off); });
    dateBar._avail.textContent = `Data available: ${dLong(D.minDay)} – ${dLong(D.maxDay)}`;
    slicers.forEach(x => x.refresh());
    const mk = (label, set, fmt, key) => [...set].map(v => h('span', { class: 'chip' }, label + ': ', h('b', null, fmt ? fmt(v) : v), h('button', { type: 'button', 'aria-label': 'Remove', onclick: () => F.toggle(key, v) }, '✕')));
    chips.replaceChildren(...mk('Type', S.types, t => t.toUpperCase(), 'types'), ...mk('Product', S.prods, null, 'prods'), ...mk('City', S.cities, c => c || '(unknown)', 'cities'), ...mk('Day', S.dows, d => DOW[d], 'dows'), ...mk('Store type', S.stypes, null, 'stypes'), ...mk('Region', S.regions, null, 'regions'));
    chips.style.display = chips.children.length ? '' : 'none';
  }

  /** header totals: Local + Interstate together once both are loaded */
  function totals() {
    const D = Store.D, m = Store.sets.main, i = Store.sets.interstate;
    if (!m || !i) return { n: D.n, orders: D.nOrders, maxDay: D.maxDay, meta: D.meta };
    const a = m.meta || {}, b = i.meta || {}, mn = [a.min, b.min].filter(x => x != null), mx = [a.max, b.max].filter(x => x != null);
    return { n: m.n + i.n, orders: m.nOrders + i.nOrders, maxDay: Math.max(m.maxDay, i.maxDay),
      meta: { rows: (a.rows || 0) + (b.rows || 0), sheetRows: a.sheetRows, min: mn.length ? Math.min(...mn) : null, max: mx.length ? Math.max(...mx) : null, check: a.check || b.check } };
  }
  /** What's new: every release with its date (history.json, written by tools/release.py) */
  /* ---------- sales CSV upload: adds the new order lines to the raw Google Sheet ---------- */
function parseCsv(text) {
  const rows = []; let row = [], f = '', q = false; text = String(text).replace(/^\uFEFF/, '');
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; }
    else if (c === '"') q = true;
    else if (c === ',') { row.push(f); f = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(f); rows.push(row); row = []; f = ''; }
    else f += c;
  }
  if (f !== '' || row.length) { row.push(f); rows.push(row); }
  return rows;
}
function openUpload() {
  const REQ = ['order_item_id', 'delivery_date', 'source_order_id', 'order_type'];
  const area = h('div');
  const file = h('input', { type: 'file', accept: '.csv,text/csv', onchange: e => { const f = e.target.files[0]; if (f) f.text().then(t => preview(t, f.name)).catch(err => { area.replaceChildren(h('p', { class: 'bad' }, 'Could not read the file: ' + err.message)); }); } });
  const body = h('div', { class: 'upl' }, h('p', { class: 'mut' }, 'Choose the CSV exported from Supabase. New order lines are added to the bottom of the raw Sheet1. Lines that are already in the sheet (same order_item_id) are overwritten with the values in this file.'), file, area);
  UI.drawer('Upload sales CSV', 'Adds new order lines to the raw Google Sheet', body);
  function preview(text, name) {
    const all = parseCsv(text), headers = (all[0] || []).map(x => x.trim());
    const miss = REQ.filter(r => headers.indexOf(r) < 0);
    if (miss.length) { area.replaceChildren(h('p', { class: 'bad' }, 'This file is missing: ' + miss.join(', ') + '. Export the sales query again.')); return; }
    const ki = headers.indexOf('order_item_id'), di = headers.indexOf('delivery_date'), ti = headers.indexOf('order_type');
    const seen = new Set(); let blank = 0, dupes = 0; const rows = [], types = {};
    all.slice(1).forEach(r => {
      if (r.length !== headers.length || r.every(x => x === '')) { blank++; return; }
      const k = r[ki].trim(); if (seen.has(k)) { dupes++; return; } seen.add(k);
      rows.push(r); types[r[ti]] = (types[r[ti]] || 0) + 1;
    });
    const dates = rows.map(r => r[di]).filter(Boolean).sort();
    if (!rows.length) { area.replaceChildren(h('p', { class: 'bad' }, 'No order lines found in ' + name + '.')); return; }
    const typeTxt = Object.keys(types).map(t => t + ' ' + types[t]).join(' · ');
    const go = h('button', { class: 'btn primary', type: 'button', onclick: () => send(headers, rows, go, log, fill, track) }, 'Add ' + rows.length.toLocaleString('en-AU') + ' lines to the raw sheet');
    const log = h('p', { class: 'mut' });
    const fill = h('div', { style: { height: '100%', width: '0%', background: 'var(--brand)', transition: 'width .3s' } });
    const track = h('div', { style: { height: '8px', background: 'var(--line)', borderRadius: '4px', overflow: 'hidden', margin: '6px 0 2px', display: 'none' } }, fill);
    area.replaceChildren(
      h('div', { class: 'kvs' }, h('div', null, h('b', null, 'File: '), name), h('div', null, h('b', null, 'Lines: '), rows.length.toLocaleString('en-AU') + (dupes ? ' (' + dupes + ' repeated inside the file, ignored)' : '') + (blank ? ' · ' + blank + ' blank lines ignored' : '')), h('div', null, h('b', null, 'Delivery dates: '), (dates[0] || '–') + ' to ' + (dates[dates.length - 1] || '–')), h('div', null, h('b', null, 'Order types: '), typeTxt)),
      h('p', { class: 'mut' }, 'Lines already in the sheet (same order_item_id) will be overwritten with these values.'), go, track, log);
  }
  async function send(headers, rows, btn, log, fill, track) {
    btn.disabled = true; track.style.display = ''; let added = 0, updated = 0, skipped = 0, last = '', total = 0;
    try {
      for (let i = 0; i < rows.length; i += 1000) {
        const done = Math.min(rows.length, i + 1000);
        log.textContent = 'Writing into the raw sheet: ' + done.toLocaleString('en-AU') + ' of ' + rows.length.toLocaleString('en-AU') + ' lines…';
        fill.style.width = Math.round((i / rows.length) * 100) + '%';
        const r = await Store.post({ action: 'append', headers, rows: rows.slice(i, i + 1000) });
        added += r.added; updated += r.updated; skipped += r.skipped; total = r.sheetRows; if (r.lastDate > last) last = r.lastDate;
      }
      log.replaceChildren(h('b', null, 'Done. ' + added.toLocaleString('en-AU') + ' new lines added, ' + updated.toLocaleString('en-AU') + ' existing lines overwritten' + (skipped ? ', ' + skipped.toLocaleString('en-AU') + ' repeated lines ignored' : '') + '. Latest delivery date: ' + (last || '–') + '. Sheet now has ' + total.toLocaleString('en-AU') + ' lines.'));
      fill.style.width = '100%';
      if (added || updated) { Nudge.on('data', true); toast('Sheet updated — press Refresh'); log.after(h('button', { class: 'btn primary', type: 'button', style: { marginTop: '10px' }, onclick: () => { UI.closeDrawer(); $('#refresh').click(); } }, 'Refresh dashboard now')); }
    } catch (e) {
      log.replaceChildren(h('span', { class: 'bad' }, 'Upload stopped: ' + e.message + '. Lines sent before this point are already saved; you can send the file again safely.'));
      btn.disabled = false;
    }
  }
}
async function openWhatsNew() {
    const body = h('div', null, h('p', { class: 'kv-hint' }, 'Loading history…'));
    UI.drawer("What's new", 'Every update, with the date it went live', body);
    try {
      const list = await (await fetch('history.json?t=' + Date.now(), { cache: 'no-store' })).json();
      body.replaceChildren(...list.map(e => h('div', { class: 'wn' },
        h('div', { class: 'wnh' }, h('b', null, e.v), h('span', { class: 'mut' }, ' · ' + (e.date ? new Date(e.date + 'T00:00:00').toLocaleDateString('en-AU', { day: 'numeric', month: 'short', year: 'numeric' }) : 'date not recorded'))),
        h('ul', { class: 'nvnotes' }, e.notes.map(n => h('li', null, n))))));
    } catch (e) { body.replaceChildren(h('p', { class: 'warn' }, 'Could not load the history. Check your connection and try again.')); }
  }
  function status() {
    const D = Store.D, ago = Math.max(0, Math.round((Date.now() - Store.loadedAt) / 60000)), T = totals();
    statusEl.replaceChildren(h('b', null, Store.mode === 'demo' ? 'DEMO DATA' : 'LIVE'), ` · ${fmtInt(T.n)} lines · ${fmtInt(T.orders)} orders · data to ${dLong(T.maxDay)}`, Store.mode === 'live' ? ` · synced ${ago < 1 ? 'just now' : ago + ' min ago'}` : '', ` · ${Math.round(Store.ms)} ms`);
    statusEl.title = Store.source; const w = D.w || {}, m = T.meta;
    if (m && m.rows) {
      statusEl.append(` · ${fmtInt(m.rows)} of ${fmtInt(m.sheetRows)} sheet rows · ${dShort(m.min)} to ${dShort(m.max)}`);
      let prev = 0; try { prev = +localStorage.getItem('ksd_rows_all') || 0; } catch (e) { }
      if (m.rows < prev) statusEl.append(h('span', { class: 'warn', title: 'The previous load had ' + fmtInt(prev) + ' rows. If rows were not deleted on purpose, check the Google Sheet.' }, ` · ⚠ ${fmtInt(prev - m.rows)} fewer rows than last time`));
      try { localStorage.setItem('ksd_rows_all', String(Math.max(m.rows, 0))); } catch (e) { }
    }
    if (w.repeats) statusEl.append(h('span', { title: 'Lines whose customer, order id and order item id were already in the sheet. Only the first copy is counted. Listed in the Sheet data check.' }, ` · ${fmtInt(w.repeats)} repeated lines ignored`));
    if (m && m.sheetRows > m.rows + (w.skipped || 0) + (w.repeats || 0) && w.skipped) statusEl.append(h('span', { class: 'warn', title: 'Rows with a missing order id or an unreadable date are skipped. Check the Sheet.' }, ` · ⚠ ${fmtInt(w.skipped)} rows skipped`));
    if (w.swapped) statusEl.append(h('span', { class: 'warn', title: 'Dates written day/month were read as month/day by Google Sheets. They were corrected automatically. Tip: File > Settings > Locale = Australia or India.' }, ` · ⚠ ${fmtInt(w.swapped)} dates auto-corrected`));
    const ck = D.check || (m && m.check); if (ck && ((ck.conflicts && ck.conflicts.length) || (ck.missing && ck.missing.length) || (ck.dupIds && ck.dupIds.length) || ck.noRegion || (ck.noTab && (ck.noTab.b2b || ck.noTab.other)) || ck.soldInSales || (ck.interNoSales && ck.interNoSales.length))) {
      const lines = [];
      if (ck.missing && ck.missing.length) lines.push('Missing tab: ' + ck.missing.join(', '));
      if (ck.conflicts && ck.conflicts.length) lines.push('In both Local and Interstate tabs (Interstate used): ' + ck.conflicts.join(', '));
      if (ck.dupIds && ck.dupIds.length) lines.push('Duplicate store ids: ' + ck.dupIds.join(', '));
      if (ck.noRegion) lines.push(fmtInt(ck.noRegion) + ' stores with no region (set as Local)');
      if (ck.noTab && (ck.noTab.b2b || ck.noTab.other)) lines.push('Not in any store tab: ' + fmtInt(ck.noTab.b2b || 0) + ' B2B (Unmapped), ' + fmtInt(ck.noTab.other || 0) + ' B2C (Website)');
      if (ck.soldInSales) lines.push(fmtInt(ck.soldInSales) + ' sold stores found in Sales');
      if (ck.interNoSales && ck.interNoSales.length) lines.push('Interstate stores with no sales: ' + ck.interNoSales.join(', ') + (ck.interNoSales.length >= 50 ? ' (first 50)' : ''));
      statusEl.append(h('span', { class: 'warn', title: lines.join('\n'), onclick: () => alert('Data check\n\n' + lines.join('\n')), style: 'cursor:pointer' }, ' · ⚠ data check: ' + lines.length + (lines.length === 1 ? ' item' : ' items')));
    }
    if (w.future) statusEl.append(h('span', { class: 'warn', title: 'These rows have a delivery date in the future; check the date column in the Sheet.' }, ` · ⚠ ${fmtInt(w.future)} rows dated in the future`));
  }

  async function ensureDs(ds) {
    if (Store.name === ds) return true;
    const sp = $('#splash'); sp.classList.remove('gone'); sp.querySelector('p').textContent = 'Loading ' + ds + ' data…';
    try { await Store.use(ds); } catch (e) { sp.querySelector('p').textContent = 'Could not load ' + ds + ' data: ' + e.message; return false; }
    F.useSet(ds); buildFilters(); status(); sp.classList.add('gone'); return true;
  }
  async function showStore(ds, id) {
    markNav(''); document.body.classList.add('noflt'); UI.closeDrawer();
    if (!await ensureDs(ds)) return;
    if (!Pages.profile) await new Promise((ok, no) => document.head.append(h('script', { src: 'js/pages/profile.js', onload: ok, onerror: no })));
    const from = sessionStorage.getItem('ksd_back'); sessionStorage.removeItem('ksd_back');
    UI.page = 'profile'; current = Pages.profile; Pages.profile.render($('#page'), id); window.scrollTo(0, 0);
    if (from) $('#page').prepend(h('div', { class: 'backbar' }, h('button', { class: 'btn', type: 'button', onclick: () => { location.hash = from; } }, '← Back to ' + (from.includes('deals') ? 'Special deals' : 'previous page'))));
  }
  async function show() {
    const sm = location.hash.match(/^#\/store\/(i-)?([^/?]+)/);
    if (sm) return showStore(sm[1] ? 'interstate' : 'main', decodeURIComponent(sm[2]));
    document.body.classList.remove('noflt');
    const id = (location.hash.match(/^#\/([\w-]+)/) || [, 'overview'])[1], nav = NAV.find(n => n.id === id && !n.soon && !n.group) || NAV[0], ds = nav.ds || 'main', page = nav.page || nav.id;
    markNav(nav.id); UI.page = nav.page || nav.id;
    document.body.classList.toggle('noflt', (nav.page || nav.id) === 'deals');   // this page has its own date and filter bar
    if (Store.name !== ds) {
      const sp = $('#splash'); sp.classList.remove('gone'); sp.querySelector('p').textContent = 'Loading ' + ds + ' data…';
      try { await Store.use(ds); } catch (e) { sp.querySelector('p').textContent = 'Could not load ' + ds + ' data: ' + e.message; return; }
      F.useSet(ds); buildFilters(); status(); sp.classList.add('gone');
    }
    const host = $('#page');
    if (!Store.D.n) { host.replaceChildren(h('div', { class: 'empty big' }, h('h3', null, 'No interstate data yet'), h('p', null, 'Add the "Interstate Stores" tab to the Google Sheet (see the sheet layout), then press refresh.'))); return; }
    if (!Pages[page]) await new Promise((ok, no) => document.head.append(h('script', { src: `js/pages/${page}.js`, onload: ok, onerror: no })));
    current = Pages[page];
    if (!mounted[page] || mounted[page].D !== Store.D) { const el = h('div'); current.mount(el); mounted[page] = { D: Store.D, el }; }
    host.replaceChildren(mounted[page].el);
    if (mounted[page].gen !== F.gen) { current.update(); mounted[page].gen = F.gen; }      // same filters + same data as last time: the page is already up to date
  }

  const rerender = rafOnce(() => { syncFilters(); if (current) { current.update(); for (const k in mounted) if (mounted[k].el.isConnected) mounted[k].gen = F.gen; } });

  return {
    async start() {
      const splash = $('#splash');
      const setSplash = (t, p) => { splash.querySelector('p').textContent = t; $('#sbar').style.width = (p || 0) + '%'; $('#spct').textContent = p == null ? '' : Math.round(p) + '%'; };
      let splashCreep = null;
      const splashProg = (t, p) => { clearInterval(splashCreep); setSplash(t, p); if (p === 10) { let v = 10; splashCreep = setInterval(() => { v = Math.min(58, v + (58 - v) * .06); setSplash(t, v); }, 250); } };   // server time is unknown: creep towards 58%
      Store.askPin = msg => new Promise(res => {                        // access PIN (kept on this device only)
        const inp = h('input', { type: 'password', placeholder: 'Access PIN', autocomplete: 'current-password' }), err = h('div', { class: 'pinerr' }, msg || ''), box = h('form', { class: 'pinbox', onsubmit: e => { e.preventDefault(); if (!inp.value.trim()) return; box.remove(); res(inp.value); } },
          h('img', { src: 'assets/icon-192.png', alt: '' }), h('h3', null, 'Kisaan Sales Dashboard'), h('p', null, 'Enter the access PIN to open the dashboard.'), inp, err, h('button', { type: 'submit' }, 'Open'));
        document.body.append(box); setTimeout(() => inp.focus(), 50);
      });
      try {
        Store.onProgress = splashProg;
        await Store.init(t => setSplash(t, 0));
        Store.onProgress = null; clearInterval(splashCreep);
      } catch (e) { splash.querySelector('p').textContent = 'Could not load data: ' + e.message + '. If this keeps happening check API_URL in js/config.js and that the Web App is deployed.'; console.error(e); return; }
      buildNav(); initShell(); buildFilters(); statusEl = $('#status'); status();
      Store.onNewData(() => Nudge.on('data'));                              // a background version check found a change
      F.onChange(rerender);
      Store.onData((D, first) => { mounted = {}; Nudge.off('data'); buildFilters(); status(); show(); toast('Data updated'); });
      window.addEventListener('hashchange', show);
      $('#refresh').addEventListener('click', doRefresh);
      $('#upload').addEventListener('click', openUpload);
      $('#whatsnew').addEventListener('click', e => { e.preventDefault(); openWhatsNew(); });
      $('#fver').textContent = APP_VERSION;
      $('#theme').addEventListener('click', () => { const t = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'; document.documentElement.dataset.theme = t; store.set('theme', t); });
      $('#print').addEventListener('click', () => window.print());
      if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => { });
      setInterval(status, 60000); Updater.start();
      const dataNudge = async () => { if (document.hidden || refreshing || Nudge.has('data')) return; if (await Store.newer()) Nudge.on('data'); };
      setInterval(dataNudge, 60 * 1000);   // cheap a=ver check: the Refresh button glows within a minute of a sheet change
      document.addEventListener('visibilitychange', () => { if (!document.hidden) dataNudge(); });
      await show(); splash.classList.add('gone');
    }
  };
})();
function toast(msg) { const t = h('div', { class: 'toast' }, msg); document.body.append(t); setTimeout(() => t.classList.add('out'), 2200); setTimeout(() => t.remove(), 2700); }

/** Order panel with Back (previous order you looked at), Previous / Next (in the list it was opened from). ctx = array of order indexes in list order. */
UI._oh = [];
UI._dstack = []; UI._inOrder = false;                              // drawers to return to (customer -> order -> Back)
UI.openOrder = (k, ctx) => { if (!$('#drawer').classList.contains('open')) UI._dstack = []; else if (!UI._inOrder) UI._dstack.push([...$('#drawer').childNodes]); UI._oh = []; showOrder(k, Array.isArray(ctx) || ctx instanceof Int32Array ? Array.from(ctx) : null, false); };
function showOrder(k, ctx, push, from) {
  UI._inOrder = true;
  const D = Store.D, a = D.oStart[k], b = D.oStart[k + 1], c = D.oCust[k];
  if (push && from != null) UI._oh.push({ k: from, ctx });
  const lines = []; for (let i = a; i < b; i++) lines.push(i);
  const kv = (l, v) => h('div', { class: 'dkv' }, h('span', null, l), h('b', null, v)), ix = ctx ? ctx.indexOf(k) : -1, go = j => showOrder(ctx[j], ctx, true, k);
  const nav = h('div', { class: 'onav' },
    h('button', { class: 'btn', type: 'button', disabled: !UI._oh.length && !UI._dstack.length, onclick: () => { if (UI._oh.length) { const p = UI._oh.pop(); showOrder(p.k, p.ctx, false); } else { const nodes = UI._dstack.pop(); UI._inOrder = false; $('#drawer').replaceChildren(...nodes); } } }, '‹ Back'),
    ctx && ix >= 0 ? h('button', { class: 'btn', type: 'button', disabled: ix <= 0, onclick: () => go(ix - 1) }, '← Previous') : null,
    ctx && ix >= 0 ? h('span', { class: 'mut' }, `${ix + 1} of ${ctx.length}`) : null,
    ctx && ix >= 0 ? h('button', { class: 'btn', type: 'button', disabled: ix >= ctx.length - 1, onclick: () => go(ix + 1) }, 'Next →') : null);
  UI.drawer('Order #' + D.oId[k], dLong(D.oDay[k]), h('div', null, nav,
    h('div', { class: 'kvs' }, kv('Customer', UI.storeLink(c)), kv('Phone', D.rawPhone[D.rawCust[a]]), kv('Type', UI.pill(D.dict.type[D.oType[k]], D.oType[k])), kv('Address', (D.dict.addr[D.addr[a]] + ', ' + D.dict.city[D.oCity[k]]).replace(/^, /, '')), kv('Order total', money2(D.oTotal[k]))),
    h('table', { class: 'lines' }, h('thead', null, h('tr', null, h('th', null, 'Product'), h('th', { class: 'r' }, 'Qty'))),
      h('tbody', null, lines.map(i => h('tr', null, h('td', null, D.dict.prod[D.prod[i]]), h('td', { class: 'r' }, D.qty[i])))), h('tfoot', null, h('tr', null, h('td', null, 'Total units'), h('td', { class: 'r' }, fmtInt(D.oUnits[k])))))));
}
{ const t = store.get('theme', matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'); document.documentElement.dataset.theme = t; }
document.addEventListener('DOMContentLoaded', App.start);
