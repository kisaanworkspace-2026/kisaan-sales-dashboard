/* Page: Special Deals. Own data source (a=deals); own date/deal/store controls. Weeks run Monday to Sunday. */
Pages.deals = (() => {
  let D = null, root, st = { deal: 'all', store: 'all', from: '', to: '', open: {} }, err = '';
  const DAY = 864e5, toT = s => Date.parse(s + 'T00:00:00Z'), iso = t => new Date(t).toISOString().slice(0, 10);
  const monOf = s => { const dow = (new Date(toT(s)).getUTCDay() + 6) % 7; return iso(toT(s) - dow * DAY); };
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const kgF = v => (Math.round(v * 10) / 10).toLocaleString('en-AU') + ' kg';
  const usd = v => '$' + Math.round(v).toLocaleString('en-AU');
  const nm = id => (D.names && D.names[id]) || id;
  async function load() {
    let pin = ''; try { pin = localStorage.getItem('ksd_pin') || ''; } catch (e) { }
    const r = await fetch(CFG.API_URL + (CFG.API_URL.includes('?') ? '&' : '?') + 'a=deals&k=' + encodeURIComponent(pin));
    const j = await r.json(); if (j.error) throw new Error(j.error); D = j;
    if (!st.from) st.from = D.deals.reduce((m, d) => (d.start && (!m || d.start < m) ? d.start : m), '') || D.lastDay;
    if (!st.to) st.to = D.lastDay || D.asOf;
  }
  function calc() {
    const last = D.lastDay || D.asOf, from = st.from, to = st.to;
    const weeks = []; for (let m = toT(monOf(from)); m <= toT(to); m += 7 * DAY) weeks.push(iso(m));
    const kg = {}; D.rows.forEach(([di, id, day, q]) => { const k = di + '|' + id + '|' + monOf(day); kg[k] = (kg[k] || 0) + q; });
    const deals = D.deals.map((d, i) => ({ ...d, i })).filter(d => (st.deal === 'all' || String(d.i) === st.deal) && (st.store === 'all' || d.ids.includes(st.store)));
    const rows = deals.map(d => {
      const shown = st.store === 'all' ? d.ids : [st.store];
      const wk = weeks.map(w => {
        const wEnd = iso(toT(w) + 6 * DAY), active = (!d.start || d.start <= wEnd) && (!d.end || d.end >= w);
        const perStore = d.ids.map(id => kg[d.i + '|' + id + '|' + w] || 0), parentKg = perStore.reduce((a, b) => a + b, 0);
        const met = d.scope === 'each' ? d.ids.every((id, k) => perStore[k] >= d.min) : parentKg >= d.min;
        return { w, active, parentKg, shownKg: shown.reduce((a, id) => a + (kg[d.i + '|' + id + '|' + w] || 0), 0), met, progress: wEnd > last, storeKg: shown.map(id => kg[d.i + '|' + id + '|' + w] || 0) };
      });
      const scored = wk.filter(x => x.active && !x.progress);
      return { d, wk, kgTot: wk.reduce((a, x) => a + (x.active ? x.parentKg : 0), 0), revenue: wk.reduce((a, x) => a + (x.active ? x.parentKg * d.price : 0), 0), metCount: scored.filter(x => x.met).length, scoredCount: scored.length, shown };
    });
    return { weeks, rows, last };
  }
  function kpis(c) {
    const k = c.rows.reduce((a, r) => ({ kg: a.kg + r.kgTot, rev: a.rev + r.revenue, met: a.met + r.metCount, sc: a.sc + r.scoredCount, stores: a.stores + r.d.ids.length }), { kg: 0, rev: 0, met: 0, sc: 0, stores: 0 });
    const card = (l, v, s) => `<div class="kpi"><div class="kl">${l}</div><div class="kv">${v}</div><div class="ks">${s}</div></div>`;
    return `<div class="kpis">${card('Deals shown', c.rows.length, 'open or dated in range')}${card('Stores', k.stores, 'on these deals')}${card('Kg bought', kgF(k.kg), 'in selected dates')}${card('Weeks met', k.sc ? Math.round(k.met / k.sc * 100) + '%' : '–', k.met + ' of ' + k.sc + ' full weeks')}${card('Charge revenue', usd(k.rev), 'kg × $/kg in commitment')}</div>`;
  }
  function chart(c) {
    const W = 760, H = 230, M = { l: 50, r: 10, t: 10, b: 26 }, n = c.weeks.length || 1;
    const tot = c.weeks.map((w, i) => c.rows.reduce((a, r) => a + r.wk[i].shownKg, 0));
    const com = c.weeks.map((w, i) => c.rows.reduce((a, r) => a + (r.wk[i].active ? (r.d.scope === 'each' ? r.d.min * r.shown.length : r.d.min) : 0), 0));
    const ymax = Math.max(1, ...tot, ...com) * 1.1, iw = W - M.l - M.r, ih = H - M.t - M.b, bw = Math.max(4, iw / n * .6);
    const py = v => M.t + ih - v / ymax * ih, px = i => M.l + (i + .5) * iw / n;
    let s = `<svg viewBox="0 0 ${W} ${H}" width="100%" class="chart" role="img">`;
    for (let g = 0; g <= 4; g++) { const v = ymax * g / 4; s += `<line x1="${M.l}" x2="${W - M.r}" y1="${py(v)}" y2="${py(v)}" stroke="var(--line)"/><text x="${M.l - 6}" y="${py(v) + 4}" text-anchor="end" font-size="10" fill="var(--mut)">${Math.round(v)}</text>`; }
    c.weeks.forEach((w, i) => {
      const r = c.rows.length ? c.rows.every(x => x.wk[i].met) : false, prog = c.rows.some(x => x.wk[i].progress);
      const col = prog ? 'var(--mut)' : (r ? 'var(--good)' : 'var(--bad)'), sel = st.from === w && st.to === iso(toT(w) + 6 * DAY);
      s += `<rect data-week="${w}" x="${px(i) - bw / 2}" y="${py(tot[i])}" width="${bw}" height="${Math.max(0, py(0) - py(tot[i]))}" fill="${col}" opacity="${sel ? 1 : .8}" style="cursor:pointer"><title>${w}: ${kgF(tot[i])} vs ${kgF(com[i])} commitment</title></rect>`;
      s += `<circle cx="${px(i)}" cy="${py(com[i])}" r="3" fill="var(--c2)"><title>Commitment ${kgF(com[i])}</title></circle>`;
      if (n <= 16 || i % Math.ceil(n / 12) === 0) s += `<text x="${px(i)}" y="${H - 8}" text-anchor="middle" font-size="10" fill="var(--mut)">${w.slice(5)}</text>`;
    });
    return `<div class="card"><div class="ch">Weekly kg vs commitment</div><div class="cs">Green = all commitments met · red = missed · grey = week in progress · blue dot = commitment. Click a bar to see that week.</div>${s}</svg></div>`;
  }
  function table(c) {
    if (!c.rows.length) return '<div class="card">No deals match these filters.</div>';
    const head = c.weeks.map(w => `<th>${w.slice(5)}</th>`).join('');
    const body = c.rows.map((r, ri) => {
      const cells = r.wk.map(x => {
        const shown = x.shownKg, cls = !x.active ? 'off' : x.progress ? 'prog' : x.met ? 'ok' : 'bad';
        return `<td class="${cls}" title="${x.active ? (x.met ? 'Met' : 'Not met') : 'Deal not active'}">${x.active ? Math.round(shown) : '–'}</td>`;
      }).join('');
      const open = st.open[r.d.i] ? `<tr><td colspan="${c.weeks.length + 6}"><table class="sub"><tr><th>Store</th>${head}</tr>${r.shown.map((id, k) => `<tr><td>${esc(nm(id))}</td>${r.wk.map(x => `<td>${x.active ? Math.round(x.storeKg[k] || 0) : '–'}</td>`).join('')}</tr>`).join('')}</table></td></tr>` : '';
      return `<tr class="drow" data-deal="${r.d.i}"><td><b>${esc(r.d.parent)}</b><div class="mut">${r.d.ids.length} store(s) · ${esc(r.d.scope === 'each' ? 'each store' : 'all stores')}</div></td><td>${esc(r.d.product)}</td><td>${r.d.min} kg/wk</td>${cells}<td>${r.scoredCount ? r.metCount + '/' + r.scoredCount : '–'}</td><td>${kgF(r.kgTot)}</td><td>${usd(r.revenue)}</td></tr>${open}`;
    }).join('');
    return `<div class="card"><div class="ch">Weekly orders by deal</div><div class="cs">Cells show kg bought that week (Mon–Sun). Green = commitment met, red = missed, grey = week still running. Click a deal to see each store.</div><div class="tw"><table class="dt"><tr><th>Parent company</th><th>Product</th><th>Commitment</th>${head}<th>Weeks met</th><th>Kg</th><th>Charge $</th></tr>${body}</table></div></div>`;
  }
  function controls() {
    const deals = D.deals.map((d, i) => `<option value="${i}" ${st.deal === String(i) ? 'selected' : ''}>${esc(d.parent)}</option>`).join('');
    const stores = [...new Set(D.deals.flatMap(d => d.ids))].sort((a, b) => nm(a).localeCompare(nm(b))).map(id => `<option value="${id}" ${st.store === id ? 'selected' : ''}>${esc(nm(id))}</option>`).join('');
    const presets = [['4', 4], ['8', 8], ['12', 12], ['all', 0]].map(([k, n]) => `<button data-preset="${n}">${k === 'all' ? 'All' : k + ' wks'}</button>`).join('');
    return `<div class="dfilt"><label>Parent company<select id="dsDeal"><option value="all">All deals</option>${deals}</select></label><label>Store<select id="dsStore"><option value="all">All stores</option>${stores}</select></label><label>From<input type="date" id="dsFrom" value="${st.from}"></label><label>To<input type="date" id="dsTo" value="${st.to}"></label><div class="dpre">${presets}</div></div>`;
  }
  function paint() {
    if (err) { root.innerHTML = `<div class="card">${esc(err)}</div>`; return; }
    if (!D) { root.innerHTML = '<div class="card">Loading special deals…</div>'; return; }
    const c = calc();
    root.innerHTML = `<div class="pagehead"><h2>Special deals for stores</h2><span>Commitments from the "Special Deals for Stores" tab · weeks Mon–Sun</span></div>${controls()}${kpis(c)}${chart(c)}${table(c)}`;
    root.querySelector('#dsDeal').onchange = e => { st.deal = e.target.value; paint(); };
    root.querySelector('#dsStore').onchange = e => { st.store = e.target.value; paint(); };
    root.querySelector('#dsFrom').onchange = e => { st.from = e.target.value; paint(); };
    root.querySelector('#dsTo').onchange = e => { st.to = e.target.value; paint(); };
    root.querySelectorAll('[data-preset]').forEach(b => b.onclick = () => { const n = +b.dataset.preset, last = D.lastDay || D.asOf; st.to = last; st.from = n ? iso(toT(last) - (n * 7 - 1) * DAY) : D.deals.reduce((m, d) => (d.start && (!m || d.start < m) ? d.start : m), '') || last; paint(); });
    root.querySelectorAll('rect[data-week]').forEach(r => r.onclick = () => { st.from = r.dataset.week; st.to = iso(toT(r.dataset.week) + 6 * DAY); paint(); });
    root.querySelectorAll('.drow').forEach(r => r.onclick = () => { st.open[r.dataset.deal] = !st.open[r.dataset.deal]; paint(); });
  }
  return {
    mount(el) { root = el; root.className = 'deals'; paint(); },
    async update() { if (!D) { try { await load(); } catch (e) { err = 'Could not load special deals: ' + e.message; } } paint(); }
  };
})();
