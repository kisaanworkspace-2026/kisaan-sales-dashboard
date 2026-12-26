/* Page: Products. Metrics are units / orders containing / buyers (order totals can't be split per product). */
Pages.products = (() => {
  let els = {}, last = null, mm = store.get('pmat', 'u'), mpage = 0; const MP = 20;   // matrix: 20 products per page
  const grpN = D => D.hasST ? D.stAll : D.dict.type, grpOf = (D, i) => D.hasST ? D.cST[D.cust[i]] : D.type[i];
  /** last sale of each product on or before the end of the selected dates (-1 = none) */
  const plastTo = (D, to) => { if (D._pt && D._pt.to === to) return D._pt.a; const a = new Int32Array(D.dict.prod.length).fill(-1); for (let i = 0; i < D.n; i++) if (D.day[i] <= to && D.day[i] > a[D.prod[i]]) a[D.prod[i]] = D.day[i]; D._pt = { to, a }; return a; };
  const plast = D => D._plast || (D._plast = (() => { const a = new Int32Array(D.dict.prod.length).fill(-1); for (let i = 0; i < D.n; i++) if (D.day[i] > a[D.prod[i]]) a[D.prod[i]] = D.day[i]; return a; })());
  function compute(from, to, slot) {
    const D = Store.D, np = D.dict.prod.length, nc = D.custName.length, nt = D.dict.type.length, nd = to - from + 1, sel = F.mask(from, to, slot), ng = grpN(D).length;
    const A = { mU: new Float64Array(np * ng), mO: new Int32Array(np * ng), mR: new Float64Array(np * ng), ng, mlast: new Int32Array(np).fill(-1), u: new Float64Array(np), o: new Int32Array(np), b: new Int32Array(np), lastO: new Int32Array(np).fill(-1), seen: new Uint8Array(np * nc),
      byType: new Float64Array(np * nt), day: new Float64Array(np * nd), nd, tot: 0, orders: 0 };
    const seenO = new Uint8Array(D.nOrders);
    for (let i = 0; i < D.n; i++) {
      if (!sel[i]) continue;
      const p = D.prod[i], q = D.qty[i], k = D.oi[i], c = D.cust[i];
      A.u[p] += q; A.tot += q; A.byType[p * nt + D.type[i]] += q; A.day[p * nd + D.day[i] - from] += q;
      const gi = p * ng + grpOf(D, i); A.mU[gi] += q;
      if (A.lastO[p] !== k) { A.lastO[p] = k; A.o[p]++; A.mO[gi]++; A.mR[gi] += D.oTotal[k]; }
      if (!A.seen[p * nc + c]) { A.seen[p * nc + c] = 1; A.b[p]++; }
      if (!seenO[k]) { seenO[k] = 1; A.orders++; }
    }
    return A;
  }
  /** stores of one store type that bought one product in the selected dates */
  function openStores(p, g) {
    const D = Store.D, { from, to } = F.range(), sel = F.mask(from, to, 0), cu = new Map();
    for (let i = 0; i < D.n; i++) { if (!sel[i] || D.prod[i] !== p || grpOf(D, i) !== g) continue; cu.set(D.cust[i], (cu.get(D.cust[i]) || 0) + D.qty[i]); }
    const list = [...cu].sort((a, b) => b[1] - a[1]), tot = list.reduce((s, x) => s + x[1], 0);
    UI.drawer(D.dict.prod[p] + ' · ' + grpN(D)[g], `${dLong(from)} – ${dLong(to)} · ${list.length.toLocaleString('en-AU')} stores · ${fmtInt(tot)} units`, h('div', null,
      h('table', { class: 'lines' }, h('thead', null, h('tr', null, h('th', null, 'Store'), h('th', { class: 'r' }, 'Units'), h('th', { class: 'r' }, 'Share'))),
        h('tbody', null, list.map(([c, u]) => h('tr', null, h('td', null, UI.storeLink(c)), h('td', { class: 'r' }, fmtInt(u)), h('td', { class: 'r' }, pct(u / tot))))))));
  }
  function openProduct(p) {
    const D = Store.D, { from, to } = F.range(), pr = F.prevRange(), sel = F.mask(from, to, 0), selP = pr ? F.mask(pr.from, pr.to, 1) : null, cu = new Map(), cp = new Map();
    for (let i = 0; i < D.n; i++) {
      if (D.prod[i] !== p) continue;
      if (sel[i]) cu.set(D.cust[i], (cu.get(D.cust[i]) || 0) + D.qty[i]);
      if (selP && selP[i]) cp.set(D.cust[i], (cp.get(D.cust[i]) || 0) + D.qty[i]);
    }
    const top = [...cu].sort((a, b) => b[1] - a[1]), name = D.dict.prod[p];
    // per store: units in the selected dates vs the same number of days before (green up / red down)
    const arrow = c => {
      const x = cu.get(c) || 0, y = cp.get(c) || 0;
      const tip = `Units in the selected dates: ${fmtInt(x)}\n` + (pr ? `Units in the same number of days before (${dLong(pr.from)} – ${dLong(pr.to)}): ${fmtInt(y)}` : 'No earlier period to compare with') + '\nChange = (selected − before) ÷ before.';
      if (!x && !y) return h('span', { class: 'parr flat', title: tip }, '–');
      if (y < 20) return h('span', { class: 'parr up', title: tip + '\nFewer than 20 units earlier, so no % is shown.' }, '▲ new');
      const d = (x - y) / y; return h('span', { class: 'parr ' + (d >= 0 ? 'up' : 'down'), title: tip }, (d >= 0 ? '▲ ' : '▼ ') + Math.round(Math.abs(d) * 100) + '%');
    };
    UI.drawer(name, `${dLong(from)} – ${dLong(to)}`, h('div', null,
      h('div', { class: 'kvs' }, h('div', { class: 'dkv' }, h('span', null, 'Units'), h('b', null, fmtInt(last.u[p]))), h('div', { class: 'dkv' }, h('span', null, 'Orders containing'), h('b', null, fmtInt(last.o[p]))), h('div', { class: 'dkv' }, h('span', null, 'Buyers'), h('b', null, fmtInt(last.b[p])))),
      h('button', { class: 'btn', style: { marginBottom: '14px' }, onclick: () => { F.toggle('prods', name); UI.closeDrawer(); } }, F.st.prods.has(name) ? 'Remove from filters' : 'Filter dashboard to this product'),
      h('table', { class: 'lines' }, h('thead', null, h('tr', null, h('th', null, 'Stores that bought it (' + top.length.toLocaleString('en-AU') + ')'), h('th', { class: 'r' }, 'Units'), h('th', { class: 'r', title: 'Selected dates compared with the same number of days before' }, 'vs before'))),
        h('tbody', null, top.map(([c, u]) => h('tr', null, h('td', null, UI.storeLink(c)), h('td', { class: 'r' }, fmtInt(u)), h('td', { class: 'r' }, arrow(c))))))));
  }
  function update() {
    const D = Store.D, { from, to } = F.range(), A = last = compute(from, to, 0), pr = F.prevRange(), P = pr ? compute(pr.from, pr.to, 1) : null, np = D.dict.prod.length, nt = D.dict.type.length, nd = A.nd;
    const ids = [], allIds = [], zero = []; for (let p = 0; p < np; p++) { allIds.push(p); if (A.u[p] > 0) ids.push(p); else zero.push(p); } ids.sort((a, b) => A.u[b] - A.u[a]); allIds.sort((a, b) => A.u[b] - A.u[a] || D.dict.prod[a].localeCompare(D.dict.prod[b])); els.ids = ids;
    els.sub.textContent = `${dLong(from)} – ${dLong(to)}` + (F.isActive() ? ' · filtered' : '');
    // manual redeliveries (items delivered again because of our mistake): units only, never sales
    const redel = ((D.meta && D.meta.redeliv) || []).reduce((s, x) => (x.d >= from && x.d <= to ? s + x.q : s), 0);
    const best = ids[0], avgU = A.orders ? A.tot / A.orders : 0, top3 = ids.slice(0, 3).reduce((s, p) => s + A.u[p], 0);
    els.kpis.replaceChildren(
      UI.kpi({ label: 'Products sold', value: fmtInt(ids.length), hint: 'of ' + np + ' in range' }),
      UI.kpi({ label: 'Units sold', value: fmtInt(A.tot), delta: P && P.tot ? (A.tot - P.tot) / P.tot : null, hint: 'full range' }),
      UI.kpi({ label: 'Avg units per day', value: fmtInt(A.nd ? A.tot / A.nd : 0), hint: 'across ' + fmtInt(A.nd) + ' days' }),
      UI.kpi({ label: 'Units per order', value: avgU.toFixed(1), hint: fmtInt(A.orders) + ' orders' }),
      UI.kpi({ label: 'Redelivered units', value: fmtInt(redel), hint: 'our mistake · not sales' }),
      UI.kpi({ label: 'Best seller', value: best != null ? D.dict.prod[best] : '—', hint: best != null ? fmtInt(A.u[best]) + ' units' : '' }));
    // units over time (all selected products)
    const g = nd < 45 ? 1 : nd < 190 ? 7 : 30, x = [], u = [], o = [];
    const dayU = new Float64Array(nd); for (const p of ids) for (let d = 0; d < nd; d++) dayU[d] += A.day[p * nd + d];
    for (let d = 0; d < nd; d += g) { let s = 0; for (let j = d; j < Math.min(nd, d + g); j++) s += dayU[j]; x.push(from + d); u.push(s); }
    Charts.trend(els.trend, { x, a: { name: 'Units', data: u, fmt: fmtInt, axis: compact }, b: { name: 'Units (bars)', data: u, fmt: fmtInt }, label: i => (g === 1 ? '' : 'From ') + dLong(x[i]), tick: i => dShort(x[i]) });
    // product x order type (stacked, top 10)
    const mx = Math.max(1, ...ids.slice(0, 10).map(p => A.u[p]));
    els.stack.replaceChildren(h('div', { class: 'stk' }, ids.slice(0, 10).map(p => h('div', { class: 'hrow' },
      h('div', { class: 'hl', title: D.dict.prod[p] + ' – click for top buyers', onclick: () => openProduct(p) }, D.dict.prod[p]),
      h('div', { class: 'ht', style: { display: 'flex', width: '100%' } }, h('div', { style: { display: 'flex', height: '100%', width: A.u[p] / mx * 100 + '%' } },
        Array.from({ length: nt }, (_, t) => { const v = A.byType[p * nt + t]; return v ? h('div', { style: { width: v / A.u[p] * 100 + '%', background: D.typeColor[t] }, title: D.dict.type[t].toUpperCase() + ': ' + fmtInt(v) }) : null; }))),
      h('div', { class: 'hv' }, fmtInt(A.u[p]))))),
      h('div', { class: 'legend row' }, D.dict.type.map((t, i) => h('span', { class: 'lg' }, h('i', { style: { background: D.typeColor[i] } }), t.toUpperCase()))));
    UI.wireKpis(els.kpis, [[() => UI.jump(els.tbl), 'Click: jump to the full product list'], [() => UI.jump(els.trend), 'Click: jump to units over time'], [() => UI.jump(els.stack), 'Click: jump to the top products chart'],
      [() => best != null && openProduct(best), 'Click: open the best seller (top buyers, filter)'], [() => UI.jump(els.stack), 'Click: jump to the top products chart']]);
    els.P = P;                                   // set BEFORE the table renders, so vs-prev uses this period's comparison
    els.tbl.update(allIds);
    // not sold in the period (last sale is all-time, so it ignores the date filter)
    const PL = plast(D); zero.sort((a, b) => PL[b] - PL[a]);
    els.zero.update(zero); 
    els.zn.textContent = zero.length ? zero.length + ' of ' + np + ' products' : 'every product sold';
    mpage = 0; renderMatrix();
  }
  function renderMatrix() {
    const D = Store.D, A = last, ids = els.ids || [], ng = A.ng, names = grpN(D), V = mm === 'u' ? A.mU : mm === 'o' ? A.mO : A.mR;
    const fm = mm === 'r' ? v => '$' + Math.round(v).toLocaleString('en-AU') : fmtInt;
    const cols = []; for (let g = 0; g < ng; g++) { let t = 0; for (const p of ids) t += V[p * ng + g]; if (t > 0 || !D.hasST) cols.push(g); }
    let mx = 0; for (const p of ids) for (const g of cols) mx = Math.max(mx, V[p * ng + g]);
    const rowTot = p => mm === 'u' ? A.u[p] : mm === 'o' ? A.o[p] : cols.reduce((s, g) => s + V[p * ng + g], 0);
    const th = (t, k) => h('th', { class: 'r' }, t, UI.info ? UI.info(t, 'col', k) : null);
    els.mtbl.replaceChildren(h('table', { class: 'lines heat' }, h('thead', null, h('tr', null, h('th', null, 'Product'), cols.map(g => h('th', { class: 'r' }, names[g])), th('Total', 'matrix-total'))),
      h('tbody', null, ids.slice(mpage * MP, mpage * MP + MP).map(p => h('tr', { class: 'click', title: 'Click for top buyers of ' + D.dict.prod[p], onclick: () => openProduct(p) }, h('td', { class: 'strong' }, D.dict.prod[p]), cols.map(g => { const v = V[p * ng + g]; return h('td', { class: 'r hc' + (v ? ' click' : ''), title: v ? 'Click: stores in this store type that bought it' : '', style: v ? { background: 'color-mix(in srgb, var(--c1) ' + Math.round(8 + 42 * v / mx) + '%, transparent)', cursor: 'pointer' } : { color: 'var(--mut)' }, onclick: v ? (e => { e.stopPropagation(); openStores(p, g); }) : null }, v ? fm(v) : '·'); }), h('td', { class: 'r strong' }, fm(rowTot(p)))))),
      mm === 'u' ? h('tfoot', null, h('tr', null, h('td', { class: 'strong' }, 'All products'), cols.map(g => { let t = 0; for (const p of ids) t += A.mU[p * ng + g]; return h('td', { class: 'r strong' }, fmtInt(t)); }), h('td', { class: 'r strong' }, fmtInt(A.tot)))) : null));
    const pages = Math.max(1, Math.ceil(ids.length / MP));
    els.mpager.replaceChildren(h('button', { class: 'btn', type: 'button', disabled: mpage === 0, onclick: () => { mpage--; renderMatrix(); } }, '‹ Prev'),
      h('span', null, `Products ${ids.length ? mpage * MP + 1 : 0}–${Math.min(ids.length, mpage * MP + MP)} of ${ids.length} · page ${mpage + 1} of ${pages}`),
      h('button', { class: 'btn', type: 'button', disabled: mpage >= pages - 1, onclick: () => { mpage++; renderMatrix(); } }, 'Next ›'));
    els.mseg.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.m === mm));
    els.mnote.textContent = (D.hasST ? 'Columns = store type (B2C customers are "Unmapped")' : 'Columns = order type') + (mm === 'r' ? ' · Order revenue = total of the orders that contain the product, so it is NOT split per product and rows overlap.' : mm === 'o' ? ' · Orders containing the product.' : ' · Units delivered.');
  }
  function mount(root) {
    const D = Store.D, dl = p => { const P = els.P; if (!P || !P.u[p]) return null; return (last.u[p] - P.u[p]) / P.u[p]; };
    els.sub = h('span'); els.kpis = h('div', { class: 'kpis' }); els.trend = h('div'); els.stack = h('div');
    els.tbl = UI.table({ pageSize: 15, rows: [], onRow: openProduct, csvName: 'products.csv', search: { placeholder: 'Search product…', text: p => D.dict.prod[p].toLowerCase() }, cols: [
      { label: 'Product', get: p => D.dict.prod[p], cls: () => 'strong' },
      { label: 'Units', align: 'r', get: p => fmtInt(last.u[p]), val: p => last.u[p], csv: p => last.u[p] },
      { label: 'Avg / day', align: 'r', get: p => (last.u[p] / last.nd).toFixed(1), val: p => last.u[p] / last.nd, csv: p => (last.u[p] / last.nd).toFixed(2) },
      { label: 'Share', align: 'r', get: p => last.tot ? pct(last.u[p] / last.tot) : '—', val: p => last.u[p], csv: p => (last.u[p] / last.tot).toFixed(4) },
      { label: 'Orders', align: 'r', get: p => fmtInt(last.o[p]), val: p => last.o[p], csv: p => last.o[p] },
      { label: 'Buyers', align: 'r', get: p => fmtInt(last.b[p]), val: p => last.b[p], csv: p => last.b[p] },
      { label: 'Units / order', align: 'r', get: p => last.o[p] ? (last.u[p] / last.o[p]).toFixed(1) : '—', val: p => last.o[p] ? last.u[p] / last.o[p] : -1 },
      { label: 'vs prev', align: 'r', get: p => { if (els.P && els.P.u[p] < 20 && last.u[p] > 0) return h('span', { class: 'delta good', title: 'Fewer than 20 units in the earlier period, so no % is shown' }, 'new'); const d = dl(p); return d == null ? '—' : h('span', { class: 'delta ' + (d >= 0 ? 'good' : 'bad') }, (d >= 0 ? '▲ ' : '▼ ') + pct(Math.abs(d))); }, val: p => dl(p) ?? -9, csv: p => dl(p) == null ? '' : dl(p).toFixed(4) },
      { label: 'Trend', get: p => Charts.spark(last.day.subarray(p * last.nd, (p + 1) * last.nd), 'var(--c2)'), val: p => last.u[p], csv: () => '' }] });
    els.mseg = h('div', { class: 'seg' }, [['u', 'Units'], ['o', 'Orders'], ['r', 'Order revenue']].map(([k, t]) => h('button', { type: 'button', 'data-m': k, onclick: () => { mm = k; store.set('pmat', k); renderMatrix(); } }, t)));
    els.mtbl = h('div', { class: 'scrollx' }); els.mpager = h('div', { class: 'mpager' }); els.mnote = h('div', { class: 'kv-hint', style: { fontSize: '12px', margin: '8px 0 0' } }); els.zn = h('span');
    els.zero = UI.table({ pageSize: 10, rows: [], onRow: openProduct, csvName: 'not-sold-in-period.csv', search: { placeholder: 'Search product…', text: p => D.dict.prod[p].toLowerCase() }, cols: [
      { label: 'Product', get: p => D.dict.prod[p], cls: () => 'strong' },
      { label: 'Last sold (to end date)', get: p => plastTo(D, F.range().to)[p] < 0 ? 'never' : dLong(plastTo(D, F.range().to)[p]), val: p => plastTo(D, F.range().to)[p], csv: p => plastTo(D, F.range().to)[p] < 0 ? '' : dLong(plastTo(D, F.range().to)[p]) },
      { label: 'Days since last sale', align: 'r', get: p => plastTo(D, F.range().to)[p] < 0 ? '—' : fmtInt(F.range().to - plastTo(D, F.range().to)[p]), val: p => plastTo(D, F.range().to)[p] < 0 ? -1 : F.range().to - plastTo(D, F.range().to)[p], csv: p => plastTo(D, F.range().to)[p] < 0 ? '' : F.range().to - plastTo(D, F.range().to)[p] }] });
    els.zeroCard = UI.card('Not sold in period', els.zero, { span: 12, sub: 'Products in the data with no units in the selected dates', tools: els.zn });
    root.replaceChildren(h('div', { class: 'pagehead' }, h('h2', null, 'Products'), els.sub), els.kpis,
      h('div', { class: 'grid' },
        UI.card('Units sold over time', els.trend, { span: 7 }),
        UI.card('Top 10 products by order type', els.stack, { span: 5, sub: 'Bar length = units · colours = order type' }),
        UI.card('Product × store type', h('div', null, els.mtbl, els.mpager, els.mnote), { span: 12, sub: 'Which kinds of store buy which product', tools: els.mseg }),
        els.zeroCard,
        UI.card('All products', els.tbl, { span: 12, sub: 'Every product in the data, including zero sales in the period · click a row for top buyers · revenue is per order, so products show units' })));
  }
  return { title: 'Products', mount, update };
})();
