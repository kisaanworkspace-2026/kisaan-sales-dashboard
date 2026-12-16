/* Page: B2B Stores. Store = shop with at least one B2B order.
   A store is identified by its source_user_id (one id per shop, whatever phone or spelling is used).
   New store = first order (any type) within the last 60 days of data. Lapsed = no B2B order for N days. Low variety = buys only a few distinct products. */
Pages.stores = (() => {
  const NEW_DAYS = 60;
  let els = {}, last = null, statusF = store.get('storestatus', 'period'), lapseGap = store.get('lapse', 45), maxItems = store.get('maxitems', 4);
  let curTo = 0;                                                  // end of the selected dates (days since the lapse rules are measured)
  /** last B2B order per store on or before day `to` (-1e9 = none). Uses the store grouping, so sibling accounts count as one store. */
  function lastToDay(D, to, GR) { const lt = new Float64Array(GR.n).fill(-1e9); for (let k = 0; k < D.nOrders; k++) { const d = D.oDay[k]; if (d > to) continue; const c = GR.g[D.oCust[k]]; if (GR.b2b[c] && d > lt[c]) lt[c] = d; } return lt; }
  const b2b = D => D._b2b || (D._b2b = D.dict.type.map(t => t.toLowerCase() === 'b2b'));
  const typeName = (D, c) => D.hasST ? groups(D).tname[c] : '';
  /* ---- Compare stores (Phase 18): 2 to 7 stores side by side, same numbers as the store profile ---- */
  let cmpSel = [], cmpQ = '', cmpOpen = false;
  const CMP_MAX = 7, CMP_COLORS = ['#1f8a5b', '#2563eb', '#d97706', '#9333ea', '#dc2626', '#0891b2', '#64748b'];
  function cmpData(from, to, gids) {
    const D = Store.D, GR = groups(D), is = b2b(D), sel = F.mask(from, to, 0), idx = new Map(gids.map((g, j) => [g, j])), nd = to - from + 1, seenO = new Uint8Array(D.nOrders);
    const S = gids.map(g => ({ g, name: GR.label[g], rev: 0, ord: 0, units: 0, first: Infinity, last: -Infinity, month: new Map(), week: new Float64Array(Math.ceil(nd / 7)), prod: new Map(), r30: 0, p30: 0 }));
    const cut30 = to - 29, cut60 = to - 59;
    for (let i = 0; i < D.n; i++) {
      if (!sel[i] || !is[D.type[i]]) continue;
      const j = idx.get(GR.g[D.cust[i]]); if (j == null) continue;
      const s = S[j], day = D.day[i], p = D.prod[i], q = D.qty[i];
      s.units += q; s.first = Math.min(s.first, day); s.last = Math.max(s.last, day);
      s.prod.set(p, (s.prod.get(p) || 0) + q);
      const k = D.oi[i];
      if (!seenO[k]) {
        seenO[k] = 1; const v = D.oTotal[k], d = dt(day);
        s.rev += v; s.ord++; s.week[Math.min(s.week.length - 1, Math.floor((day - from) / 7))] += v;
        const mk = d.getUTCFullYear() * 12 + d.getUTCMonth(); s.month.set(mk, (s.month.get(mk) || 0) + v);
        if (day >= cut30) s.r30 += v; else if (day >= cut60) s.p30 += v;
      }
    }
    return S;
  }
  /* store search: every typed word must appear in the name or phone; list has checkboxes, max 7 picked */
  function cmpMatches(q) {
    const D = Store.D, GR = groups(D), words = q.toLowerCase().split(/\s+/).filter(Boolean), out = [];
    for (let g = 0; g < GR.n; g++) {
      if (!GR.b2b[g]) continue;
      if (words.length && !words.every(w => GR.search[g].includes(w))) continue;
      out.push(g);
    }
    return out.sort((a, b) => GR.label[a].localeCompare(GR.label[b]));
  }
  function cmpRemove(g) { const j = cmpSel.indexOf(g); if (j >= 0) cmpSel.splice(j, 1); }
  function renderChips() {
    const GR = groups(Store.D);
    els.cmpChips.replaceChildren(...cmpSel.map((g, j) => h('span', { class: 'cmp-chip', style: { '--cc': CMP_COLORS[j] } }, h('i', { class: 'cmp-dot' }), GR.label[g], h('button', { type: 'button', class: 'cmp-x', 'aria-label': 'Remove ' + GR.label[g], onclick: () => { cmpRemove(g); renderPicker(); renderResults(); } }, '✕'))));
    els.cmpCount.textContent = cmpSel.length + ' of ' + CMP_MAX + ' selected' + (cmpSel.length < 2 ? ' · pick at least 2' : '');
    els.cmpClear.disabled = !cmpSel.length;
  }
  function renderList() {
    const GR = groups(Store.D);
    els.cmpPanel.hidden = !cmpOpen;
    els.cmpIn.setAttribute('aria-expanded', String(cmpOpen));
    if (!cmpOpen) return;
    const found = cmpMatches(cmpQ), shown = found.slice(0, 80), full = cmpSel.length >= CMP_MAX;
    const addable = found.filter(g => !cmpSel.includes(g)).slice(0, CMP_MAX - cmpSel.length);
    els.cmpHead.textContent = found.length ? `${found.length} store${found.length === 1 ? '' : 's'} match` + (found.length > 80 ? ' · showing first 80, type more to narrow' : '') : 'No store matches. Try fewer words.';
    els.cmpAll.disabled = full || !addable.length;
    els.cmpAll.textContent = addable.length ? `Select all shown (${addable.length})` : 'Select all shown';
    els.cmpRows.replaceChildren(...shown.map(g => {
      const on = cmpSel.includes(g), dis = !on && full;
      const cb = h('input', { type: 'checkbox', checked: on, disabled: dis, onchange: e => { if (e.target.checked) { if (!cmpSel.includes(g) && cmpSel.length < CMP_MAX) cmpSel.push(g); } else cmpRemove(g); renderPicker(); renderResults(); } });
      return h('label', { class: 'cmp-row' + (on ? ' on' : '') + (dis ? ' dis' : '') }, cb, h('span', { class: 'cmp-name' }, GR.label[g]), h('span', { class: 'cmp-meta' }, GR.phone[g] || ''));
    }));
  }
  function renderPicker() {
    if (!els.cmpIn) {
      els.cmpIn = h('input', { type: 'search', class: 'cmp-q', placeholder: 'Search stores, e.g. Punjab Imports', autocomplete: 'off', spellcheck: 'false', role: 'combobox', 'aria-controls': 'cmp-panel', 'aria-label': 'Search stores to compare',
        oninput: e => { cmpQ = e.target.value; cmpOpen = true; renderList(); },
        onfocus: () => { cmpOpen = true; renderList(); },
        onkeydown: e => { if (e.key === 'Escape') { cmpOpen = false; renderList(); } } });
      els.cmpHead = h('span', { class: 'cmp-head' });
      els.cmpAll = h('button', { type: 'button', class: 'btn', onclick: () => { const add = cmpMatches(cmpQ).filter(g => !cmpSel.includes(g)).slice(0, CMP_MAX - cmpSel.length); add.forEach(g => cmpSel.push(g)); renderPicker(); renderResults(); } }, 'Select all shown');
      els.cmpRows = h('div', { class: 'cmp-rows' });
      els.cmpPanel = h('div', { id: 'cmp-panel', class: 'cmp-panel', role: 'listbox', 'aria-multiselectable': 'true', hidden: true }, h('div', { class: 'cmp-phead' }, els.cmpHead, els.cmpAll,
        h('button', { type: 'button', class: 'btn ghost', onclick: () => { cmpOpen = false; renderList(); } }, 'Close')), els.cmpRows);
      els.cmpCount = h('span', { class: 'cmp-count', 'aria-live': 'polite' });
      els.cmpClear = h('button', { type: 'button', class: 'btn ghost', onclick: () => { cmpSel = []; renderPicker(); renderResults(); } }, 'Clear all');
      els.cmpChips = h('div', { class: 'cmp-chips' });
      els.cmpWrap = h('div', { class: 'cmp-wrap' }, h('div', { class: 'cmp-bar' }, els.cmpIn, els.cmpCount, els.cmpClear), els.cmpPanel);
      els.cmpPick.replaceChildren(els.cmpWrap, els.cmpChips);
      document.addEventListener('mousedown', e => { if (cmpOpen && els.cmpWrap && !els.cmpWrap.contains(e.target)) { cmpOpen = false; renderList(); } });
    }
    if (els.cmpIn.value !== cmpQ) els.cmpIn.value = cmpQ;
    renderChips(); renderList();
  }
  function renderResults() {
    const D = Store.D, { from, to } = F.range();
    if (cmpSel.length < 2) {
      els.cmpTable.replaceChildren(h('p', { class: 'mut cmp-hint' }, cmpSel.length ? 'Pick at least one more store to compare.' : 'Search above and tick 2 to 7 stores to see them side by side.'));
      els.cmpChart.replaceChildren(); els.cmpProd.replaceChildren(); return;
    }
    const S = cmpData(from, to, cmpSel), tot = S.reduce((a, s) => a + s.rev, 0), cols = S.map((s, j) => ({ s, c: CMP_COLORS[j] }));
    const fmtM = m => new Date(Date.UTC(Math.floor(m / 12), m % 12, 1)).toLocaleString('en-AU', { month: 'short', year: 'numeric', timeZone: 'UTC' });
    const best = s => { let b = null, w = null; for (const [m, v] of s.month) { if (!b || v > b[1]) b = [m, v]; if (!w || v < w[1]) w = [m, v]; } return { b, w }; };
    const dot = c => h('i', { class: 'cmp-dot', style: { '--cc': c } });
    const row = (label, f) => h('tr', null, h('th', { scope: 'row' }, label), cols.map(({ s }) => h('td', { class: 'r' }, f(s))));
    const arrow = s => { if (!s.p30) return s.r30 ? h('span', { class: 'delta good' }, '▲ new') : '—'; const d = (s.r30 - s.p30) / s.p30; return h('span', { class: 'delta ' + (d >= 0 ? 'good' : 'bad') }, (d >= 0 ? '▲ ' : '▼ ') + pct(Math.abs(d))); };
    els.cmpTable.replaceChildren(h('div', { class: 'scrollx' }, h('table', { class: 'lines cmp-t' },
      h('thead', null, h('tr', null, h('th', null, 'Measure'), cols.map(({ s, c }) => h('th', { class: 'r' }, dot(c), UI.storeLink(firstCust(s.g), s.name, true))))),
      h('tbody', null,
        row('Revenue', s => h('b', null, money0(s.rev))), row('Share of selected stores', s => pct(tot ? s.rev / tot : 0)), row('Orders', s => fmtInt(s.ord)),
        row('Avg order', s => s.ord ? money0(s.rev / s.ord) : '—'), row('Units', s => fmtInt(s.units)),
        row('First order (in range)', s => s.ord ? dLong(s.first) : '—'), row('Last order (in range)', s => s.ord ? dLong(s.last) : '—'),
        row('Last 30 days vs previous 30', arrow),
        row('Best month', s => { const b = best(s).b; return b ? `${fmtM(b[0])} · ${money0(b[1])}` : '—'; }),
        row('Weakest month', s => { const w = best(s).w; return w && s.month.size > 1 ? `${fmtM(w[0])} · ${money0(w[1])}` : '—'; })))));
    // weekly revenue, one line per store, full width
    const partialWk = (to - from + 1) % 7 !== 0; const W = 960, H = 260, M = 44, nb = Math.max(...S.map(s => s.week.length)), ymax = Math.max(1, ...S.flatMap(s => Array.from(s.week)));
    const px = b => M + (nb > 1 ? b * (W - 2 * M) / (nb - 1) : 0), py = v => H - M - (v / ymax) * (H - 2 * M);
    const svg = s('svg', { viewBox: `0 0 ${W} ${H}`, width: '100%', class: 'chart cmp-chart', role: 'img', 'aria-label': 'Weekly revenue by store' },
      [0, 0.5, 1].map(f => s('line', { x1: M, x2: W - M, y1: H - M - f * (H - 2 * M), y2: H - M - f * (H - 2 * M), class: 'grid' })),
      [0, 0.5, 1].map(f => s('text', { x: M - 8, y: H - M - f * (H - 2 * M) + 4, class: 'ax', 'text-anchor': 'end' }, moneyC(f * ymax))),
      cols.map(({ s: st, c }) => s('polyline', { points: Array.from(st.week).map((v, b) => px(b) + ',' + py(v)).join(' '), fill: 'none', stroke: c, 'stroke-width': 2.5, 'stroke-linejoin': 'round' })),
      cols.map(({ s: st, c }) => s('g', null, Array.from(st.week).map((v, b) => s('circle', { cx: px(b), cy: py(v), r: 4, fill: c }, s('title', null, `${st.name} · week of ${dLong(from + b * 7)}: ${money0(v)}`))))),
      [...Array(nb).keys()].filter(b => b % Math.ceil(nb / 8) === 0).map(b => s('text', { x: px(b), y: H - M + 18, class: 'ax', 'text-anchor': 'middle' }, dShort(from + b * 7) + (partialWk && b === nb - 1 ? '*' : ''))));
    els.cmpChart.replaceChildren(h('h4', { class: 'cmp-h' }, 'Weekly revenue'), h('p', { class: 'mut cmp-cap' }, 'Each point is the revenue for the 7 days that start on the date below it. Hover a point to see its value.' + (partialWk ? ' * The last week is partial (only the days in the selected dates).' : '')), svg,
      h('div', { class: 'cmp-legend' }, cols.map(({ s: st, c }) => h('span', null, dot(c), st.name))));
    // units per product and store
    const prods = new Map(); S.forEach((st, j) => st.prod.forEach((u, p) => { if (!prods.has(p)) prods.set(p, new Float64Array(S.length)); prods.get(p)[j] += u; }));
    const plist = [...prods.entries()].sort((a, b) => b[1].reduce((x, y) => x + y, 0) - a[1].reduce((x, y) => x + y, 0)).slice(0, 40);
    els.cmpProd.replaceChildren(h('h4', { class: 'cmp-h' }, 'Units by product'), plist.length ? h('div', { class: 'scrollx' }, h('table', { class: 'lines heat' }, h('thead', null, h('tr', null, h('th', null, 'Product'), cols.map(({ s: st, c }) => h('th', { class: 'r' }, dot(c), st.name)))),
      h('tbody', null, plist.map(([p, u]) => h('tr', null, h('td', { class: 'strong' }, D.dict.prod[p]), Array.from(u, v => h('td', { class: 'r' }, v ? fmtInt(v) : '·'))))))) : h('p', { class: 'mut' }, 'No products in the selected dates.'));
  }
  function renderCompare() {                                    // each part on its own, so one failure never blanks the whole card
    try { renderPicker(); } catch (e) { console.error(e); els.cmpPick.replaceChildren(h('p', { class: 'warn' }, 'Store search could not load: ' + (e && e.message || e))); }
    try { renderResults(); } catch (e) { console.error(e); els.cmpTable.replaceChildren(h('p', { class: 'warn' }, 'Comparison could not be built: ' + (e && e.message || e))); }
  }
  const firstCust = g => { const D = Store.D, GR = groups(D); if (!firstCust._m || firstCust._D !== D) { firstCust._D = D; firstCust._m = new Map(); for (let c = 0; c < D.custName.length; c++) { const q = GR.g[c]; if (!firstCust._m.has(q)) firstCust._m.set(q, c); } } return firstCust._m.get(g); };
  /** a store is NEW from the first full month after the sheet's first day (no earlier history exists) */
  function newFromDay(D) { const d = dt(D.minDay); return Math.round(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1) / 864e5); }
  function firstOrder(D) {
    if (D._bf) return D._bf;
    const G = groups(D), f = new Int32Array(G.n).fill(1e9);
    for (let k = 0; k < D.nOrders; k++) { const c = G.g[D.oCust[k]]; if (G.b2b[c] && D.oDay[k] < f[c]) f[c] = D.oDay[k]; }
    return D._bf = f;
  }
  const slots = D => D._slot || (D._slot = (() => { const is = b2b(D), G = groups(D), sl = new Int32Array(G.n).fill(-1); let n = 0; for (let i = 0; i < D.n; i++) { const q = G.g[D.cust[i]]; if (is[D.type[i]] && sl[q] < 0) sl[q] = n++; } return { sl, n }; })());
  const groups = D => D._grp || (D._grp = (() => {
    const is = b2b(D), m = new Map(), nc = D.custName.length, g = new Int32Array(nc), norm = x => String(x || '').toLowerCase().replace(/\s+/g, ' ').trim();
    for (let c = 0; c < nc; c++) { const key = D.custId[c]; g[c] = m.has(key) ? m.get(key) : (m.set(key, m.size), m.size - 1); }
    const n = m.size, first = new Int32Array(n).fill(-1), phones = Array.from({ length: n }, () => []);
    for (let c = 0; c < nc; c++) { const q = g[c]; if (first[q] < 0) first[q] = c; phones[q].push(...D.custPhonesAll[c]); }
    const b = new Uint8Array(n); for (let i = 0; i < D.n; i++) if (is[D.type[i]]) b[g[D.cust[i]]] = 1;
    const G = { g, n, b2b: b, label: Array.from(first, c => D.custLabel[c]), phone: Array.from(first, c => D.custPhonesAll[c].slice(0, 3).join(', ') + (D.custPhonesAll[c].length > 3 ? ' +' + (D.custPhonesAll[c].length - 3) : '')),
      tname: Array.from(first, c => D.hasST ? D.cTypeName[c] : ''), st: Int16Array.from(first, c => D.hasST ? D.cST[c] : 0) };
    G.search = G.label.map((l, q) => (l + ' ' + phones[q].join(' ')).toLowerCase()); return G; })());
  function compute(from, to) {
    const D = Store.D, is = b2b(D), bf = firstOrder(D), cut = newFromDay(D), sel = F.mask(from, to, 0), GR = groups(D), nc = GR.n, np = D.dict.prod.length, nd = to - from + 1, nst = D.stAll.length || 1, SL = slots(D), sl = SL.sl, ns = SL.n || 1;
    const A = { rev: new Float64Array(nc), ord: new Int32Array(nc), city: new Uint16Array(nc), cityOrd: new Int32Array(D.dict.city.length), stores: [], revNew: 0, revOld: 0, newCount: 0,
      sl, seen: new Uint8Array(ns * np), nProd: new Int32Array(nc), units: new Float64Array(ns * np), prodU: new Float64Array(np), pen: new Int32Array((nst + 1) * np), peers: new Int32Array(nst + 1), gpen: new Int32Array(np),
      revDay: new Float64Array(nd), ordDay: new Float64Array(nd), nd };
    const seenO = new Uint8Array(D.nOrders);
    for (let i = 0; i < D.n; i++) {
      if (!sel[i] || !is[D.type[i]]) continue;
      const k = D.oi[i], c = GR.g[D.cust[i]], p = D.prod[i], t = D.hasST ? GR.st[c] : 0;
      A.units[sl[c] * np + p] += D.qty[i]; A.prodU[p] += D.qty[i];
      if (!A.seen[sl[c] * np + p]) { A.seen[sl[c] * np + p] = 1; A.nProd[c]++; A.pen[t * np + p]++; A.gpen[p]++; }
      if (!seenO[k]) {
        seenO[k] = 1; const v = D.oTotal[k], di = D.day[i] - from;
        if (A.ord[c] === 0) { A.stores.push(c); A.city[c] = D.oCity[k]; A.peers[t]++; if (bf[c] >= Math.max(cut, from) && bf[c] <= to) A.newCount++; }
        A.ord[c]++; A.rev[c] += v; A.cityOrd[D.oCity[k]]++; A.revDay[di] += v; A.ordDay[di]++;
        if (bf[c] >= Math.max(cut, from) && bf[c] <= to) A.revNew += v; else A.revOld += v;
      }
    }
    A.total = A.revNew + A.revOld; A.cut = cut; A.np = np;
    // store types: revenue per type ignoring the store-type filter so every type stays selectable
    if (D.hasST) {
      const s2 = F.mask(from, to, 1, true), seen2 = new Uint8Array(D.nOrders); A.tRev = new Float64Array(nst); A.tOrd = new Int32Array(nst); A.tStores = new Int32Array(nst); const sc = new Uint8Array(nc);
      for (let i = 0; i < D.n; i++) { if (!s2[i] || !is[D.type[i]]) continue; const k = D.oi[i], c = GR.g[D.cust[i]], t = GR.st[c]; if (!seen2[k]) { seen2[k] = 1; A.tRev[t] += D.oTotal[k]; A.tOrd[t]++; if (!sc[c]) { sc[c] = 1; A.tStores[t]++; } } }
    }
    // every B2B store, whole history, ANY order type, NO date / city / product / weekday filters: last order must be the real last order in the Sheet
    const G = GR, L = new Map();
    /* all dates, but the global filters apply (product, city, order type, weekday, customer search, region) */
    const selA = F.mask(D.minDay, D.maxDay, 0), doneO = new Uint8Array(D.nOrders);
    for (let i = 0; i < D.n; i++) {
      if (!selA[i]) continue; const k = D.oi[i]; if (doneO[k]) continue; doneO[k] = 1;
      const g = G.g[D.oCust[k]]; if (!G.b2b[g]) continue;
      const e = L.get(g) || L.set(g, { c: g, last: -1e9, first: 1e9, n: 0, rev: 0, city: 0 }).get(g);
      e.n++; e.rev += D.oTotal[k]; if (D.oDay[k] >= e.last) { e.last = D.oDay[k]; e.city = D.oCity[k]; } if (D.oDay[k] < e.first) e.first = D.oDay[k];
    }
    A.lapsedAll = [...L.values()]; return A;
  }
  function missingFor(A, c) {                                     // popular products among similar stores that this store does not buy
    const D = Store.D, np = A.np, t = D.hasST ? groups(D).st[c] : 0, useType = A.peers[t] >= 5, base = useType ? A.pen.subarray(t * np, (t + 1) * np) : A.gpen, peers = useType ? A.peers[t] : A.stores.length, out = [];
    for (let p = 0; p < np; p++) if (!A.seen[A.sl[c] * np + p] && base[p] / peers >= .1) out.push([p, base[p] / peers]);
    return out.sort((a, b) => b[1] - a[1]);
  }
  function openStore(r) {
    const D = Store.D, A = last, c = r.c, np = A.np, bought = [], miss = missingFor(A, c);
    for (let p = 0; p < np; p++) if (A.seen[A.sl[c] * np + p]) bought.push([p, A.units[A.sl[c] * np + p]]); bought.sort((a, b) => b[1] - a[1]);
    const kv = (l, v) => h('div', { class: 'dkv' }, h('span', null, l), h('b', null, v));
    UI.drawer(UI.storeLink(c), 'Phone ' + groups(D).phone[c], h('div', null,
      h('div', { class: 'kvs' }, kv('Store type', typeName(D, c) || '—'), kv('City', D.dict.city[A.city[c]] || '—'), kv('Orders in period', fmtInt(A.ord[c])), kv('Revenue in period', money0(A.rev[c])), kv('Different products bought', bought.length)),
      h('h4', null, 'Buys now (units)'), h('table', { class: 'lines' }, h('tbody', null, bought.map(([p, u]) => h('tr', null, h('td', null, D.dict.prod[p]), h('td', { class: 'r' }, fmtInt(u)))))),
      h('h4', null, `Not buying yet – popular with similar ${D.hasST ? typeName(D, c).toLowerCase() + 's' : 'stores'}`), miss.length ? h('table', { class: 'lines' }, h('tbody', null, miss.map(([p, f]) => h('tr', null, h('td', null, D.dict.prod[p]), h('td', { class: 'r' }, pct(f, 0) + ' of stores buy'))))) : h('div', { class: 'empty' }, 'Nothing missing – this store already buys the popular products')));
  }
  function openLapsed(e) {
    const D = Store.D, kv = (l, v) => h('div', { class: 'dkv' }, h('span', null, l), h('b', null, v)), gapAvg = e.n > 1 ? Math.round((e.last - e.first) / (e.n - 1)) : null;
    UI.drawer(UI.storeLink(e.c), 'Phone ' + groups(D).phone[e.c], h('div', { class: 'kvs' }, kv('Store type', typeName(D, e.c) || '—'), kv('City', D.dict.city[e.city] || '—'), kv('Last order', dLong(e.last)), kv('Days since last order', D.maxDay - e.last), kv('Typical gap between orders', gapAvg == null ? '—' : gapAvg + ' days'), kv('Orders (all time)', fmtInt(e.n)), kv('Revenue (all time)', money0(e.rev))));
  }
  function update() {
    try { update2(); } catch (e) { console.error(e); els.kpis.replaceChildren(h('div', { class: 'warn' }, 'B2B Stores could not be built: ' + (e && e.message || e))); }
    renderCompare();
  }
  function update2() {
    const D = Store.D, { from, to } = F.range(), A = last = compute(from, to), bf = firstOrder(D), nd = to - from + 1, np = A.np;
    els.sub.textContent = `${dLong(from)} – ${dLong(to)}` + (F.isActive() ? ' · filtered' : '');
    const GR = groups(D), qq = F.st.q.trim().toLowerCase(), pass = g => (!F.st.stypes.size || F.st.stypes.has(GR.tname[g])) && (!qq || GR.search[g].includes(qq));
    const base = A.lapsedAll.filter(e => pass(e.c) && !D.custSold[e.c]);      // sold stores are not in not-ordering alerts                                   // store-level filters only (store type, customer search)
    const newCut = A.cut, kp = (o, tip, fn) => { const k = UI.kpi(o); k.classList.add('clickable'); k.title = tip; k.onclick = fn; return k; };
    const goList = st => { statusF = st; store.set('storestatus', st); update(); els.listCard.scrollIntoView({ behavior: 'smooth', block: 'start' }); els.listCard.classList.remove('flash'); void els.listCard.offsetWidth; els.listCard.classList.add('flash'); };
    const lt = lastToDay(D, to, GR), isNew = c => bf[c] < 1e9 && bf[c] >= Math.max(newCut, from) && bf[c] <= to, notOrd = c => lt[c] > -1e9 && to - lt[c] >= lapseGap;
    curTo = to; base.forEach(e => { e.lt = lt[e.c]; });
    const status = e => notOrd(e.c) ? 'Not ordering' : isNew(e.c) ? 'New' : 'Active';
    const lapsed = base.filter(e => notOrd(e.c)).sort((a, b) => b.rev - a.rev);
    const rowsAll = base.map(e => ({ e, c: e.c, st: status(e), po: A.ord[e.c], pr: A.rev[e.c] }));
    const rowsList = rowsAll.filter(x => statusF === 'all' ? true : statusF === 'period' ? x.po > 0 : statusF === 'new' ? isNew(x.c) && x.po > 0 : x.st === 'Not ordering').sort((a, b) => b.pr - a.pr || b.e.rev - a.e.rev);
    els.list.update(rowsList);
    [...els.statusSeg.querySelectorAll('button')].forEach(b => b.classList.toggle('on', b.dataset.v === statusF));
    els.listSub.textContent = { period: 'Stores that placed at least one B2B order in the selected period', new: 'Stores whose first B2B order is in the selected dates (new from ' + dLong(newFromDay(Store.D)) + ')', lapsed: 'Stores with no B2B order for ' + lapseGap + '+ days, counted up to the end of the selected dates', all: 'Every B2B store in the Sheet, including stores with no order in the period' }[statusF] + ' · ' + fmtInt(rowsList.length) + ' stores';
    els.kpis.replaceChildren(
      kp({ label: 'Total B2B stores', value: fmtInt(A.stores.length), hint: 'ordered in period' }, 'Click to list the stores that ordered in this period', () => goList('period')),
      kp({ label: 'Total revenue', value: money0(A.total), hint: 'new + existing stores' }, 'Click to list these stores sorted by revenue', () => goList('period')),
      kp({ label: 'Revenue – new stores only', value: money0(A.revNew), hint: A.total ? pct(A.revNew / A.total, 0) + ' of revenue' : '' }, 'Click to list the new stores', () => goList('new')),
      kp({ label: 'New stores', value: fmtInt(A.newCount), hint: 'first B2B order in the selected dates' }, 'Click to list the new stores', () => goList('new')),
      kp({ label: `Not ordered ${lapseGap}+ days`, value: fmtInt(lapsed.length), hint: money0(lapsed.reduce((s, e) => s + e.rev, 0)) + ' all-time revenue' }, 'Click to list the stores that stopped ordering', () => goList('lapsed')));
    // store types
    if (D.hasST) {
      const ids = Array.from({ length: D.stAll.length }, (_, t) => t).filter(t => A.tRev[t] > 0).sort((a, b) => A.tRev[b] - A.tRev[a]);
      Charts.hbar(els.types, ids.map(t => ({ key: D.stAll[t], label: D.stAll[t], value: A.tRev[t], sub: fmtInt(A.tStores[t]) + ' stores · ' + fmtInt(A.tOrd[t]) + ' orders', color: 'var(--c1)' })), { fmt: moneyC, tipFmt: money0, valueName: 'Revenue', selected: F.st.stypes, onClick: it => F.toggle('stypes', it.key) });
    } else els.types.replaceChildren(h('div', { class: 'empty' }, 'Add a "StoreTypes" tab to the Google Sheet (bus_name, city, code_value) to see store types.'));
    // revenue over time
    const g = nd < 45 ? 1 : nd < 190 ? 7 : 30, x = [], rv = [], od = [];
    for (let d = 0; d < nd; d += g) { let r = 0, o = 0; for (let j = d; j < Math.min(nd, d + g); j++) { r += A.revDay[j]; o += A.ordDay[j]; } x.push(from + d); rv.push(r); od.push(o); }
    Charts.trend(els.trend, { x, a: { name: 'Revenue', data: rv, fmt: money2, axis: moneyC }, b: { name: 'Orders', data: od, fmt: fmtInt }, label: i => (g === 1 ? '' : 'From ') + dLong(x[i]), tick: i => dShort(x[i]) });
    // new stores opened
    const monthly = nd > 190, key = d => monthly ? monthStart(d) : weekStart(d), cnt = new Map(), warm = D.minDay + 7;
    for (const c of A.stores) { const d = bf[c]; if (d >= from && d <= to && d >= warm) cnt.set(key(d), (cnt.get(key(d)) || 0) + 1); }
    const items = []; for (let d = key(Math.max(from, warm)); d <= to; d = monthly ? monthStart(d + 32) : d + 7) items.push({ key: d, label: monthly ? MON[dt(d).getUTCMonth()] : dShort(d), fullLabel: (monthly ? 'Month of ' : 'Week of ') + dLong(d), value: cnt.get(d) || 0 });
    Charts.columns(els.opened, items, { fmt: fmtInt, valueName: 'New stores', color: 'var(--c3)' });
    Charts.donut(els.mix, [{ key: 'n', label: 'New stores', value: A.revNew, color: 'var(--c3)' }, { key: 'e', label: 'Existing stores', value: A.revOld, color: 'var(--c1)' }], { fmt: money0, valueName: 'Revenue', center: moneyC(A.total), centerLabel: 'revenue' });
    const topC = Array.from({ length: A.cityOrd.length }, (_, y) => y).filter(y => A.cityOrd[y] > 0).sort((a, b) => A.cityOrd[b] - A.cityOrd[a]).slice(0, 12);
    Charts.hbar(els.city, topC.map(y => ({ key: D.dict.city[y], label: D.dict.city[y] || '(unknown)', value: A.cityOrd[y], color: 'var(--c2)' })), { fmt: fmtInt, valueName: 'Orders', selected: F.st.cities, onClick: it => F.toggle('cities', it.key) });
    const topP = Array.from({ length: np }, (_, p) => p).filter(p => A.prodU[p] > 0).sort((a, b) => A.prodU[b] - A.prodU[a]).slice(0, 12);
    Charts.hbar(els.prod, topP.map(p => ({ key: D.dict.prod[p], label: D.dict.prod[p], value: A.prodU[p], sub: fmtInt(A.gpen[p]) + ' stores buy it' })), { fmt: fmtInt, valueName: 'Units', selected: F.st.prods, onClick: it => F.toggle('prods', it.key) });
    els.tbl.update(A.stores.filter(c => bf[c] >= A.cut).sort((a, b) => A.rev[b] - A.rev[a]));
    els.lapsed.update(lapsed);
    const low = A.stores.filter(c => A.nProd[c] >= 1 && A.nProd[c] <= maxItems).map(c => ({ c, miss: missingFor(A, c) })).sort((a, b) => A.rev[b.c] - A.rev[a.c]);
    els.low.update(low);
    els.lowSub.textContent = `${fmtInt(low.length)} of ${fmtInt(A.stores.length)} stores in the period buy ${maxItems} or fewer different products`;
    [els.lapseSeg, els.itemSeg].forEach(sg => sg.querySelectorAll('button').forEach(b => b.classList.toggle('on', +b.dataset.v === (sg === els.lapseSeg ? lapseGap : maxItems))));
    els.warm.textContent = `"New" = the store's first B2B order falls in the selected dates and is after the first month of data (new from ${dLong(newFromDay(D))}). Stores that ordered before that are "existing", because the sheet has no earlier history; the first 7 days are left out of the "opened" graph. "Not ordered" counts from the latest date in the data across the whole history. "Missing products" are products bought by at least 10% of similar stores (same store type) that this store has not ordered in the selected period.`;
  }
  function mount(root) {
    els.cmpIn = null;                                          // the picker is rebuilt in the new page element (after a data reload the old one was detached)
    const D = Store.D, bf = () => firstOrder(D), seg = (vals, cur, set, suf) => h('div', { class: 'seg' }, vals.map(v => h('button', { type: 'button', 'data-v': v, onclick: () => { set(v); update(); } }, v + suf)));
    els.sub = h('span'); els.kpis = h('div', { class: 'kpis k5' }); els.cmpPick = h('div'); els.cmpTable = h('div'); els.cmpChart = h('div'); els.cmpProd = h('div'); els.types = h('div'); els.trend = h('div'); els.mix = h('div'); els.opened = h('div'); els.city = h('div'); els.prod = h('div'); els.warm = h('div', { class: 'note' }); els.lowSub = h('span');
    els.lapseSeg = seg([30, 45, 60, 90], lapseGap, v => { lapseGap = v; store.set('lapse', v); }, 'd'); els.itemSeg = seg([3, 4, 5, 6], maxItems, v => { maxItems = v; store.set('maxitems', v); }, '');
    const T = c => typeName(D, c), sr = { placeholder: 'Search store…', text: c => groups(D).search[c] };
    els.listSub = h('span'); els.statusSeg = h('div', { class: 'seg' }, [['period', 'Ordered in period'], ['new', 'New'], ['lapsed', 'Not ordering'], ['all', 'All stores']].map(([v, t]) => h('button', { type: 'button', 'data-v': v, onclick: () => { statusF = v; store.set('storestatus', v); update(); } }, t)));
    const badge = x => h('span', { class: 'sbadge ' + (x.st === 'Not ordering' ? 'bad' : x.st === 'New' ? 'new' : 'ok') }, x.st), dY = d => dShort(d) + ' ' + dt(d).getUTCFullYear();
    els.list = UI.table({ pageSize: 25, rows: [], onRow: x => openLapsed(x.e), csvName: 'b2b-stores.csv', search: { placeholder: 'Search store or phone…', text: x => groups(D).search[x.c] }, cols: [
      { label: 'Store', get: x => UI.storeLink(x.c), val: x => groups(D).label[x.c], csv: x => groups(D).label[x.c], cls: () => 'strong', val: x => groups(D).label[x.c] }, ...(D.hasST ? [{ label: 'Type', get: x => T(x.c), val: x => T(x.c) }] : []), { label: 'City', get: x => D.dict.city[x.e.city], val: x => D.dict.city[x.e.city] },
      { label: 'First order', get: x => dY(x.e.first), val: x => x.e.first, csv: x => dISO(x.e.first) }, { label: 'Last order (to end date)', get: x => dY(x.e.lt), val: x => x.e.lt, csv: x => dISO(x.e.lt) },
      { label: 'Days since', align: 'r', get: x => curTo - x.e.lt, val: x => curTo - x.e.lt },
      { label: 'Orders (period)', align: 'r', get: x => fmtInt(x.po), val: x => x.po }, { label: 'Revenue (period)', align: 'r', get: x => money0(x.pr), val: x => x.pr, csv: x => x.pr.toFixed(2) },
      { label: 'Avg order', align: 'r', get: x => x.po ? money0(x.pr / x.po) : '—', val: x => x.po ? x.pr / x.po : 0, csv: x => x.po ? (x.pr / x.po).toFixed(2) : '' },
      { label: 'Orders (all time)', align: 'r', get: x => fmtInt(x.e.n), val: x => x.e.n }, { label: 'Status', get: badge, val: x => x.st, csv: x => x.st }] });
    els.tbl = UI.table({ pageSize: 10, rows: [], onRow: c => UI.goStore(c), csvName: 'new-stores.csv', search: sr, cols: [
      { label: 'Store', get: c => UI.storeLink(c), val: c => groups(D).label[c], csv: c => groups(D).label[c], cls: () => 'strong' }, ...(D.hasST ? [{ label: 'Type', get: T }] : []), { label: 'City', get: c => D.dict.city[last.city[c]] },
      { label: 'First order', get: c => dShort(bf()[c]), val: c => bf()[c], csv: c => dISO(bf()[c]) }, { label: 'Orders', align: 'r', get: c => fmtInt(last.ord[c]), val: c => last.ord[c] },
      { label: 'Revenue', align: 'r', get: c => money0(last.rev[c]), val: c => last.rev[c], csv: c => last.rev[c].toFixed(2) }] });
    els.lapsed = UI.table({ pageSize: 10, rows: [], onRow: openLapsed, csvName: 'stores-not-ordering.csv', search: { placeholder: 'Search store…', text: e => groups(D).search[e.c] }, cols: [
      { label: 'Store', get: e => UI.storeLink(e.c), val: e => groups(D).label[e.c], csv: e => groups(D).label[e.c], cls: () => 'strong', val: e => groups(D).label[e.c] }, ...(D.hasST ? [{ label: 'Type', get: e => T(e.c), val: e => T(e.c) }] : []), { label: 'City', get: e => D.dict.city[e.city], val: e => D.dict.city[e.city] },
      { label: 'Last order (to end date)', get: e => dLong(e.lt), val: e => e.lt, csv: e => dISO(e.lt) }, { label: 'Days since', align: 'r', get: e => curTo - e.lt, val: e => curTo - e.lt },
      { label: 'Usual gap', align: 'r', get: e => e.n > 1 ? Math.round((e.last - e.first) / (e.n - 1)) + 'd' : '—', val: e => e.n > 1 ? (e.last - e.first) / (e.n - 1) : 1e9 },
      { label: 'Orders', align: 'r', get: e => fmtInt(e.n), val: e => e.n }, { label: 'All-time revenue', align: 'r', get: e => money0(e.rev), val: e => e.rev, csv: e => e.rev.toFixed(2) }] });
    const miss = r => missingFor(last, r.c).slice(0, 6).map(([p, f]) => D.dict.prod[p] + ' (' + pct(f, 0) + ')').join(', ');
    els.low = UI.table({ pageSize: 10, rows: [], onRow: openStore, csvName: 'stores-low-variety.csv', search: { placeholder: 'Search store…', text: r => groups(D).search[r.c] }, cols: [
      { label: 'Store', get: r => UI.storeLink(r.c), val: r => groups(D).label[r.c], csv: r => groups(D).label[r.c], cls: () => 'strong', val: r => groups(D).label[r.c] }, ...(D.hasST ? [{ label: 'Type', get: r => T(r.c), val: r => T(r.c) }] : []), { label: 'City', get: r => D.dict.city[last.city[r.c]], val: r => D.dict.city[last.city[r.c]] },
      { label: 'Items', align: 'r', get: r => last.nProd[r.c], val: r => last.nProd[r.c] }, { label: 'Orders', align: 'r', get: r => fmtInt(last.ord[r.c]), val: r => last.ord[r.c] },
      { label: 'Revenue', align: 'r', get: r => money0(last.rev[r.c]), val: r => last.rev[r.c], csv: r => last.rev[r.c].toFixed(2) },
      { label: 'Buys now', get: r => { const o = []; for (let p = 0; p < last.np; p++) if (last.seen[last.sl[r.c] * last.np + p]) o.push(D.dict.prod[p]); return o.join(', '); }, cls: () => 'wrap' },
      { label: 'Could also sell (share of similar stores)', get: miss, csv: miss, cls: () => 'wrap' }] });
    els.listCard = UI.card('All B2B stores', els.list, { span: 12, sub: els.listSub, tools: els.statusSeg });
    root.replaceChildren(h('div', { class: 'pagehead' }, h('h2', null, 'B2B Stores'), els.sub), els.kpis, h('div', { class: 'grid' }, els.listCard,
      UI.card('Compare stores', h('div', { class: 'cmp-body' }, els.cmpPick, els.cmpTable, els.cmpChart, els.cmpProd), { span: 12, sub: 'Search, tick 2 to 7 B2B stores, and compare them for the selected dates' }),
      UI.card('Store types', els.types, { span: 4, sub: 'B2B revenue · click a type to see its performance everywhere' }),
      UI.card('Revenue over time', els.trend, { span: 8, sub: 'Follows the selected store type, dates and filters' }),
      UI.card('New stores opened', els.opened, { span: 7, sub: 'Stores by date of their first B2B order' }),
      UI.card('Revenue: new vs existing stores', els.mix, { span: 5, sub: 'New = first B2B order falls in the selected dates' }),
      UI.card('B2B sales by city', els.city, { span: 6, sub: 'Number of orders · click a bar to filter' }),
      UI.card('Top products', els.prod, { span: 6, sub: 'Units sold to the selected stores · click to filter' }),
      UI.card('New stores', els.tbl, { span: 12, sub: 'Stores whose first B2B order falls in the selected dates' }),
      UI.card('Stores that have not ordered recently', els.lapsed, { span: 12, sub: 'No B2B order for the selected number of days · call them · click a row for details', tools: els.lapseSeg }),
      UI.card('Stores buying only a few products', els.low, { span: 12, sub: els.lowSub, tools: h('div', { class: 'tl' }, h('span', null, 'Max items'), els.itemSeg) }),
      UI.card('How these numbers are worked out', els.warm, { span: 12, cls: 'flat' })));
  }
  return { title: 'B2B Stores', mount, update };
})();
