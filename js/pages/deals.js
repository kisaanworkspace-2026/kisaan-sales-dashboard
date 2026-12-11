/* Page: Special Deals. Own data source (a=deals) and own date / deal / store controls. Weeks run Monday to Sunday. */
Pages.deals = (() => {
  let D = null, root, st = { deal: 'all', store: 'all', from: '', to: '', preset: 'all', open: {} }, err = '', t0 = 0, loadedAt = 0;
  const DAY = 864e5, MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const toT = s => Date.parse(s + 'T00:00:00Z'), iso = t => new Date(t).toISOString().slice(0, 10);
  const monOf = s => { const dow = (new Date(toT(s)).getUTCDay() + 6) % 7; return iso(toT(s) - dow * DAY); };
  const dLabel = t => { const d = new Date(t); return d.getUTCDate() + ' ' + MON[d.getUTCMonth()]; };
  const wkLabel = w => dLabel(toT(w)) + ' – ' + dLabel(toT(w) + 6 * DAY);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const kgF = v => (Math.round(v * 10) / 10).toLocaleString('en-AU') + ' kg';
  const usd = v => '$' + Math.round(v).toLocaleString('en-AU');
  const nm = id => (D.names && D.names[id]) || id;
  const info = t => `<span class="tip" title="${esc(t)}">ⓘ</span>`;
  function readCache() { try { const j = JSON.parse(localStorage.getItem('ksd_deals') || 'null'); return j && j.deals ? j : null; } catch (e) { return null; } }
  async function load() {
    t0 = Date.now();
    let pin = ''; try { pin = localStorage.getItem('ksd_pin') || ''; } catch (e) { }
    const r = await fetch(CFG.API_URL + (CFG.API_URL.includes('?') ? '&' : '?') + 'a=deals&k=' + encodeURIComponent(pin));
    const j = await r.json(); if (j.error) throw new Error(j.error); D = j; loadedAt = Date.now(); err = '';
    try { localStorage.setItem('ksd_deals', JSON.stringify(j)); } catch (e) { }
    if (!st.from) { st.from = D.deals.reduce((m, d) => (d.start && (!m || d.start < m) ? d.start : m), '') || D.lastDay; st.to = D.lastDay || D.asOf; }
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
    return { weeks, rows };
  }
  function kpis(c) {
    const k = c.rows.reduce((a, r) => ({ kg: a.kg + r.kgTot, rev: a.rev + r.revenue, met: a.met + r.metCount, sc: a.sc + r.scoredCount, stores: a.stores + r.d.ids.length }), { kg: 0, rev: 0, met: 0, sc: 0, stores: 0 });
    const card = (l, v, s, t) => `<div class="kpi" title="${esc(t)}"><div class="kl">${l}</div><div class="kv">${v}</div><div class="ks">${s}</div></div>`;
    return `<div class="kpis">${card('Deals shown', c.rows.length, 'open or dated in range', 'Number of deals that match the filters')}${card('Stores', k.stores, 'on these deals', 'Stores listed on the deals shown')}${card('Kg bought', kgF(k.kg), 'in selected dates', 'Total B2B kg of the deal product bought by the deal stores in the selected dates')}${card('Weeks met', k.sc ? Math.round(k.met / k.sc * 100) + '%' : '–', k.met + ' of ' + k.sc + ' full weeks', 'Share of completed weeks where the commitment was reached. The current, unfinished week is not counted.')}${card('Revenue Generated', usd(k.rev), 'kg × $/kg from commitment', 'Kg bought × the $/kg stated in the commitment (for example $10 per kg). Not profit: costs are not included.')}</div>`;
  }
  function chart(c) {
    const W = 760, H = 250, M = { l: 52, r: 12, t: 14, b: 44 }, n = c.weeks.length || 1;
    const tot = c.weeks.map((w, i) => c.rows.reduce((a, r) => a + r.wk[i].shownKg, 0));
    const com = c.weeks.map((w, i) => c.rows.reduce((a, r) => a + (r.wk[i].active ? (r.d.scope === 'each' ? r.d.min * r.shown.length : r.d.min) : 0), 0));
    const ymax = Math.max(1, ...tot, ...com) * 1.1, iw = W - M.l - M.r, ih = H - M.t - M.b, bw = Math.max(6, Math.min(54, iw / n * .55));
    const py = v => M.t + ih - v / ymax * ih, px = i => M.l + (i + .5) * iw / n;
    let s = `<svg viewBox="0 0 ${W} ${H}" width="100%" class="chart" role="img">`;
    for (let g = 0; g <= 4; g++) { const v = ymax * g / 4; s += `<line x1="${M.l}" x2="${W - M.r}" y1="${py(v)}" y2="${py(v)}" stroke="var(--line)"/><text x="${M.l - 8}" y="${py(v) + 4}" text-anchor="end" font-size="11" fill="var(--mut)">${Math.round(v)}</text>`; }
    s += `<text x="14" y="${M.t + ih / 2}" transform="rotate(-90 14 ${M.t + ih / 2})" text-anchor="middle" font-size="11" fill="var(--mut)">kg</text>`;
    let line = '';
    c.weeks.forEach((w, i) => {
      const allMet = c.rows.length && c.rows.every(x => x.wk[i].met) , prog = c.rows.some(x => x.wk[i].progress);
      const col = prog ? 'var(--mut)' : (allMet ? 'var(--good)' : 'var(--bad)');
      const lbl = wkLabel(w), tip = `${lbl}\nBought: ${kgF(tot[i])}\nCommitment: ${kgF(com[i])}${prog ? '\n(week still running)' : (allMet ? '\nAll commitments met' : '\nSome commitments missed')}`;
      line += (i ? 'L' : 'M') + px(i) + ' ' + py(com[i]) + ' ';
      s += `<rect data-week="${w}" x="${px(i) - bw / 2}" y="${py(tot[i])}" width="${bw}" height="${Math.max(0, py(0) - py(tot[i]))}" rx="3" fill="${col}" opacity="${st.from === w ? 1 : .85}" style="cursor:pointer"><title>${esc(tip)}</title></rect>`;
      s += `<text x="${px(i)}" y="${H - 24}" text-anchor="middle" font-size="11" fill="var(--ink)">${dLabel(toT(w))}</text><text x="${px(i)}" y="${H - 9}" text-anchor="middle" font-size="10" fill="var(--mut)">to ${dLabel(toT(w) + 6 * DAY)}</text>`;
    });
    if (c.weeks.length > 1) s += `<path d="${line}" fill="none" stroke="var(--c2)" stroke-width="2" stroke-dasharray="6 4"/>`;
    c.weeks.forEach((w, i) => { s += `<circle cx="${px(i)}" cy="${py(com[i])}" r="3.5" fill="var(--c2)"><title>Commitment ${kgF(com[i])}</title></circle><text x="${px(i)}" y="${py(com[i]) - 8}" text-anchor="middle" font-size="11" font-weight="600" fill="var(--c2)">${Math.round(com[i])}</text>`; });
    s += '</svg>';
    const legend = `<div class="legend"><span><i style="background:var(--good)"></i>All met</span><span><i style="background:var(--bad)"></i>Missed</span><span><i style="background:var(--mut)"></i>Week running</span><span><i class="dash"></i>Commitment</span></div>`;
    return `<div class="card"><div class="ch">Weekly kg bought vs commitment ${info('Bars show the kg bought each week by the deal stores. The dashed line is the commitment. Click a bar to focus on that week.')}</div><div class="cs">Click a bar to focus on that week.</div>${s}${legend}</div>`;
  }
  function siblings(r, c) {
    const head = c.weeks.map(w => `<th title="${esc(wkLabel(w))}">${dLabel(toT(w))}</th>`).join('');
    const rows = r.shown.map((id, k) => {
      const tot = r.wk.reduce((a, x) => a + (x.active ? (x.storeKg[k] || 0) : 0), 0);
      const cells = r.wk.map(x => {
        const v = x.storeKg[k] || 0, cls = !x.active ? 'off' : x.progress ? 'prog' : r.d.scope === 'each' ? (v >= r.d.min ? 'ok' : 'bad') : '';
        return `<td class="${cls}" title="${wkLabel(x.w)}: ${x.active ? Math.round(v) + ' kg' : 'not active'}">${x.active ? Math.round(v) : '–'}</td>`;
      }).join('');
      return `<tr><td class="sname"><a href="#/store/${encodeURIComponent(id)}" class="slink" data-store="${esc(id)}" title="Open full store history">${esc(nm(id))}</a></td>${cells}<td class="tot">${kgF(tot)}</td></tr>`;
    }).join('');
    return `<div class="sibs"><div class="sibhead">${r.shown.length} stores · ${r.d.scope === 'each' ? 'each store must reach ' + r.d.min + ' kg a week (green = met, red = missed)' : 'all stores combined must reach ' + r.d.min + ' kg a week'} · click a store to open its history</div><div class="tw"><table class="sub"><tr><th>Store</th>${head}<th>Total</th></tr>${rows}</table></div></div>`;
  }
  function table(c) {
    if (!c.rows.length) return '<div class="card">No deals match these filters.</div>';
    const head = c.weeks.map(w => `<th title="${esc(wkLabel(w))}">${dLabel(toT(w))}</th>`).join('');
    const body = c.rows.map(r => {
      const cells = r.wk.map(x => {
        const cls = !x.active ? 'off' : x.progress ? 'prog' : x.met ? 'ok' : 'bad';
        const t = !x.active ? 'Deal not active this week' : x.progress ? 'Week still running' : x.met ? 'Commitment met' : 'Commitment missed';
        return `<td class="${cls}" title="${wkLabel(x.w)}: ${t}">${x.active ? Math.round(x.shownKg) : '–'}</td>`;
      }).join('');
      const open = st.open[r.d.i] ? `<tr class="subrow"><td colspan="${c.weeks.length + 6}">${siblings(r, c)}</td></tr>` : '';
      const remark = esc(r.d.text);
      return `<tr class="drow" data-deal="${r.d.i}"><td class="pname"><span class="pl" title="Click to show the sibling stores">${st.open[r.d.i] ? '▾ ' : '▸ '}${esc(r.d.parent)}</span><details class="rem"><summary title="Show the full commitment">ⓘ</summary><div>${remark}</div></details><div class="mut">${r.d.ids.length} store(s) · ${r.d.scope === 'each' ? 'each store' : 'all stores'}</div></td><td>${esc(r.d.product)}</td><td title="Minimum weekly kg from the Min. Quantity column">${r.d.min} kg/wk</td>${cells}<td title="Completed weeks where the commitment was reached, out of completed weeks in range">${r.scoredCount ? r.metCount + '/' + r.scoredCount : '–'}</td><td>${kgF(r.kgTot)}</td><td title="Kg × $/kg from the commitment">${usd(r.revenue)}</td></tr>${open}`;
    }).join('');
    return `<div class="card"><div class="ch">Weekly orders by deal ${info('Each cell is kg bought that week (Mon to Sun). Green = commitment met, red = missed, grey = week still running, – = deal not active. Click a row to see each store.')}</div><div class="cs">Click a deal row to see each store's kg. Hover a parent name to read its commitment.</div><div class="tw"><table class="dt"><tr><th>Parent company</th><th>Product</th><th>Commitment</th>${head}<th>Weeks met ${info('Completed weeks where the commitment was reached, out of completed weeks in the range. The current week is not counted.')}</th><th>Kg</th><th>Revenue Generated ${info('Kg bought × $/kg from the commitment. Not profit.')}</th></tr>${body}</table></div></div>`;
  }
  function controls() {
    const deals = D.deals.map((d, i) => `<option value="${i}" ${st.deal === String(i) ? 'selected' : ''}>${esc(d.parent)}</option>`).join('');
    const stores = [...new Set(D.deals.flatMap(d => d.ids))].sort((a, b) => nm(a).localeCompare(nm(b))).map(id => `<option value="${id}" ${st.store === id ? 'selected' : ''}>${esc(nm(id))}</option>`).join('');
    const opts = [['4W', 4], ['8W', 8], ['12W', 12], ['All', 0]];
    const seg = `<div class="seg">${opts.map(([k, n]) => `<button data-preset="${n}" class="${st.preset === String(n) ? 'on' : ''}">${k}</button>`).join('')}</div>`;
    return `<div class="dfilt"><label>Parent company<select id="dsDeal"><option value="all">All deals</option>${deals}</select></label><label>Store<select id="dsStore"><option value="all">All stores</option>${stores}</select></label><label>From<input type="date" id="dsFrom" value="${st.from}"></label><label>To<input type="date" id="dsTo" value="${st.to}"></label>${seg}</div>`;
  }
  function paint() {
    if (err) { root.innerHTML = `<div class="card">${esc(err)}</div>`; return; }
    if (!D) { root.innerHTML = `<div class="card loading"><div class="spin"></div><div><b>Reading the sales sheet…</b><div class="mut">The first load can take 10–20 seconds. Later visits are faster.</div></div></div>`; return; }
    const c = calc();
    root.innerHTML = `<div class="pagehead"><h2>Special deals for stores</h2><span>Commitments from the "Special Deals for Stores" tab · weeks Mon–Sun</span></div>${controls()}${kpis(c)}${chart(c)}${table(c)}`;
    root.querySelector('#dsDeal').onchange = e => { st.deal = e.target.value; paint(); };
    root.querySelector('#dsStore').onchange = e => { st.store = e.target.value; paint(); };
    root.querySelector('#dsFrom').onchange = e => { st.from = e.target.value; st.preset = 'custom'; paint(); };
    root.querySelector('#dsTo').onchange = e => { st.to = e.target.value; st.preset = 'custom'; paint(); };
    root.querySelectorAll('[data-preset]').forEach(b => b.onclick = () => {
      const n = +b.dataset.preset, last = D.lastDay || D.asOf; st.preset = String(n); st.to = last;
      st.from = n ? iso(toT(last) - (n * 7 - 1) * DAY) : D.deals.reduce((m, d) => (d.start && (!m || d.start < m) ? d.start : m), '') || last; paint();
    });
    root.querySelectorAll('rect[data-week]').forEach(r => r.onclick = () => { st.from = r.dataset.week; st.to = iso(toT(r.dataset.week) + 6 * DAY); st.preset = 'custom'; paint(); });
    root.querySelectorAll('.drow').forEach(r => r.onclick = e => { if (e.target.closest('details')) return; st.open[r.dataset.deal] = !st.open[r.dataset.deal]; paint(); });
    root.querySelectorAll('details.rem').forEach(d => d.addEventListener('click', e => e.stopPropagation()));
    root.querySelectorAll('.slink').forEach(a => a.onclick = () => { try { sessionStorage.setItem('ksd_back', '#/deals'); } catch (e) { } });
  }
  return {
    mount(el) { root = el; root.className = 'deals'; paint(); },
    async update() { if (!D) { const c = readCache(); if (c) { D = c; paint(); } } if (!D || Date.now() - loadedAt > 30000) { try { await load(); } catch (e) { if (!D) err = 'Could not load special deals: ' + e.message; } } paint(); },
    async reload() { try { await load(); } catch (e) { err = 'Could not load special deals: ' + e.message; } paint(); }
  };
})();
