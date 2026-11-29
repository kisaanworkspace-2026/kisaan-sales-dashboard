# Roadmap & how to continue in a NEW chat (keeps usage low)

Engine is done; every new page is ONE small file `js/pages/<id>.js` that registers `Pages.<id> = { title, mount(el), update() }`.
Pages get free: global filters (`F`), masks (`F.mask(from,to,slot)`), typed-array data (`Store.D`), charts (`Charts.trend/hbar/columns/donut/spark`), `UI.card/kpi/table/slicer/drawer/openOrder`.
To enable a page: delete `soon:` on its entry in `NAV` (js/app.js).

## Data model (Store.D)
Line level (n): day, oid, iid, type, prod, qty, amt, cust, city, addr, oi(order index).
Order level (nOrders): oTotal, oDay, oType, oCity, oCust, oId, oUnits, oStart (CSR to lines).
Customer level: custName/custPhone/custLabel/custSearch, cFirst, cLast, cOrders. Dictionaries in D.dict.{type,prod,city,addr,cust}.
Rules: revenue = sum of oTotal over distinct orders touched by the mask; product metrics = units + orders containing; see js/pages/overview.js compute().

## Phases (one chat each; paste "Continue the Kisaan Sales Dashboard from ROADMAP.md, build Phase N" + attach the zip)
- **2 Products (DONE)**: ranking table (units, orders, buyers, avg units/order, trend sparkline), product × order-type stacked bars, product trend over time, click row → drawer with top buyers.
- **3 Customers (DONE)**: new vs returning, inactive customers (days since last order), order frequency, top/bottom lists, customer drawer (order history, product mix).
- **4 Cities (DONE)**: city ranking table, revenue/orders/customers per city, city × product heat matrix.
- **5 B2B vs B2C (DONE)**: side-by-side KPIs, avg order value, weekday pattern, delivery calendar heatmap.
- **6 Polish (DONE: saved views, daily target line, insights strip, print, PWA manifest + sw.js, brand colours; sw.js VERSION must be bumped on each release)**: saved filter views, targets/goals line, print/PDF view, installable PWA (manifest + service worker), anomaly highlights (e.g. big drop vs last week).
- **7 Interstate Sales (DONE: sidebar group 'Interstate sales' reuses Overview/Orders/Products/Stores/Cities on a second dataset; Code.gs ?tab=interstate reads the 'Interstate' tab, or splits rows out of the main tab by the rules below if no such tab; per-dataset filters; empty state when no data. All phases complete.)**: the main sales export EXCLUDES interstate stores, so this page needs its own Google Sheet tab (same columns) and a second API payload (`?a=data&tab=interstate`, own cache key + IndexedDB key); reuse the same engine and page pattern.
  Interstate = rows matching EITHER rule (the main export's SQL is `AND o.shipping_city NOT IN (...) AND o.shipping_name NOT IN (...)`):
  - shipping_city in: Salisbury Plain, Bahrs Scrub, Seven Hills, New Town, Mowbray, Corio, Geelong, Armstrong Creek, Grovedale, Belmont, Charlemont, Norlane, Moolap, Drumcondra, Sebastopol, Lavington, Wodonga
  - shipping_name in: Sip N Shop Indian Mart Mildura, Nice Indian Store Mildura
  Keep this list in one config constant (js/config.js `INTERSTATE`) so it is easy to edit; if a single combined sheet is used later, split by these rules instead.
## Brand assets (in /assets, use in all pages and the Phase 6 PWA)
icon-192.png, icon-512.png, icon-maskable-512.png (PWA maskable), apple-touch-icon.png, kisaan-logo.jpg (full logo). Brand colours from the logo: forest green ~#1a4d2a and cow-brown ~#7a3515 (current UI accent is #1f7a5a; consider aligning in Phase 6).

## Bug-fix round 1 (DONE) – see sales-dashboard-bugs.md
1 & 3 date swap: Code.gs auto-detects day/month swapped dates (DATE_SWAP='auto'), corrects them and reports counts; status bar warns about swapped or future-dated rows. 2 calendar now counts orders. 4 date range clamped to the sheet's first/last date, picker min/max, disabled presets, "Data available" label. 5 new page "B2B Stores" (js/pages/stores.js). Code.gs must be redeployed (new version). sw.js VERSION = ksd-v8.

## Round 2 (DONE): B2B Stores page extended
Store types (global "Store type" filter, StoreTypes tab), stores not ordering for 30/45/60/90 days, stores buying only 3-6 products with the products they are missing (popular with similar store types), revenue-over-time and top products for the selected store type. sw.js VERSION = ksd-v9. Code.gs reads the StoreTypes tab (redeploy needed).


## Audit round (23 Nov 2026) - customer identity
- Problem: a shop ordering from several phone numbers counted as several customers (store counts, new stores, lapsed list, low-variety list all wrong).
- Fix (store.js decode): customers with at least one B2B order are merged by shop NAME; everyone else stays one customer per phone. Revenue totals are unchanged by this (checked: same totals before/after).
- Lapsed list counts ANY order type from the shop. Orders page / order drawer still show the phone actually used on that order (D.rawPhone/D.rawCust).
- B2B page memory: per-store tables sized by B2B stores only; page shows a red message instead of blank if it ever fails.

## Phase 8 done (25 Nov 2026)
- Code.gs rewritten: all columns by header, source_user_id key, interstate by named stores + user id, PIN check on every call, meta (row counts, first/last date, skipped rows).
- store.js: PIN prompt + saved on device, customer dictionary [id, name, phone, phones]. stores.js groups by user id (name merging removed).
- Verified on Sale_Data_01-04-26_to_25-11-26.xlsx: main revenue 10,243,639.77 / 52,350 orders / 4,785 customers; interstate 1,189,271.28 / 159 orders; total equals the xlsx total.
- Next: Phase 9 (B2B Stores page), see project doc sales-dashboard-next-phases.

## Phase 9 done (25 Nov 2026) - B2B Stores page
- New card "All B2B stores" (343 stores in the test data): search, sort, CSV, status badge (Active / New / Not ordering), view buttons Ordered in period / New / Not ordering / All stores. The 5 KPI cards are clickable and jump to this card with the matching view.
- "Not ordering" now uses the whole Sheet history and ANY order type; date, city, product, weekday and order-type filters do not touch it (only Store type and customer search do). Checked against pandas on the xlsx: 343 stores, 55 at 30d, 50 at 45d - identical.
- Rows open the store drawer; Phase 10 replaces it with the full store profile page.

## Phase 10 done (26 Nov 2026) - Store profile page
- Route `#/store/<source_user_id>` (interstate: `#/store/i-<id>`), file js/pages/profile.js, link helper `UI.storeLink(c)` used in all tables and drawers. The filter bar is hidden on the page (whole history).
- Order panel: Back (previous order viewed), Previous / Next (in the list it was opened from), counter. `UI.table` onRow now receives (row, sortedView).
- Sections: header, 9 KPIs, improvement ideas, trend (day/week/month/year), month and weekday charts, favourites, never-ordered vs similar stores (same store type if set, else all B2B or all B2C), product table with 30d-vs-previous-30d arrow, week/month day-by-product matrix, delivery calendar, order history.
- Product revenue is NOT available (order total is on one line only), so product weight = units.
- Tested vs pandas on the xlsx for 3 stores (Grocer-Eez, a 4-order B2B store, a 12-order B2C customer): KPIs 27/27, products, never-ordered shares, week matrix all PASS.
- Next: Phase 13.

## Phase 11 done (26 Nov 2026) - Sidebar, refresh progress, tooltips
- Sidebar: grouped (Sales, Customers, Products, Geography, Channels, Interstate sales), collapsible to icons (saved in localStorage `rail`), flyout labels when collapsed, active page highlighted, slide-over on mobile.
- Refresh: spinner, progress bar with % (Downloading, Unzipping, Building), disabled while loading, success message (rows + seconds), failure reason + Retry. Real download progress is unknown with Apps Script, so the bar creeps while waiting.
- Tooltips: js/help.js (`Help` keyed by slug, optional `page.` prefix); UI.kpi / UI.card / UI.table add an (i) icon; hover, tap, keyboard focus, Esc; clamped to the screen. A column can set `help:` to override its key.
- No calculation changed; Overview totals identical before and after. sw.js VERSION ksd-v18.
- Next: Phase 13.

## Phase 12 done (27 Nov 2026) - Products, clickable cards, performance arrows
- Products page already had: full product list (zero sales included), product x store-type matrix (Units / Orders / Order revenue switch; revenue is per order so rows overlap), "Not sold in period" list. Added row clicks (matrix row, top-products bar, not-sold row open the product panel).
- Performance arrow (`UI.perf`, shown by `UI.storeLink` in EVERY table/drawer): revenue of last 30 days of data vs the 30 days before, per customer/store, whole history, filters do not change it. Green ▲ % / red ▼ % / "▲ new" (no orders in previous 30) / "–" (none in either). Hover shows both figures, dates and the rule. `UI.storeLink(c, text, true)` hides it.
- Clicks: KPI tiles via `UI.kpi({onClick})` or `UI.wireKpis(box, [[fn, tip], ...])`; hover lift + pointer + tooltip hint. Overview, Customers, Cities, Products KPIs jump to (and flash) the matching card or open the page/product; Overview top-customers rows open the store profile; B2B new-stores rows open the profile; Channels type cards filter the dashboard to that order type.
- Tested: arrows 4,785/4,785 customers equal an independent calculation; sum of last-30 revenue = Overview 30d revenue; all KPI values on all pages unchanged; interstate arrows work; no console errors. sw.js ksd-v19.
- Next: Phase 13 (speed).

## Phase 13 done (28 Nov 2026) - Speed + new-version popup
- Worker: js/worker.js (+ shared js/decode.js) does unzip, JSON.parse and decode off the main thread and hands typed arrays back without copying. Falls back to the main thread if Workers are unavailable. store.js keeps `build(job)`.
- Cache: IndexedDB key `dec_<tab>` now holds the ready-to-use typed arrays (written by the worker, `DEC_FMT` in store.js - bump it when the shape of D changes). Reload = read arrays, no unzip/parse/decode. Old caches (`payload`, `payload_<tab>`) are still read once and converted.
- Fetching: `a=ver` is checked first; data is downloaded only when the version differs (unchanged).
- Filters: `F.mask` caches the last 8 row masks per filter state + dates (`F.gen` changes on any filter/data change). A page that is shown again with the same filters and data is not recalculated (app.js `mounted[page].gen`). Hidden pages never calculate.
- New-version popup: `APP_VERSION` (js/app.js) must equal `VERSION` (sw.js) and `v` in version.json. `python3 tools/release.py` bumps all three and writes the file list into version.json. The page checks version.json (never cached) 3 s after start, every 5 min and when the tab is shown again; if it differs a popup appears; its button clears the caches, unregisters the service worker, re-downloads every file with cache:'reload' and reloads (what Ctrl+Shift+R does). Data and PIN are kept.
- RELEASE CHECKLIST: change files -> `python3 tools/release.py` -> upload all files including version.json.
- Tools: tools/make_synthetic.py N out.json, tools/bench.js (see header).
- Measured (headless Chromium, 2 CPUs, synthetic rows; before -> after): 
  - 500k rows: first load 778 -> 758 ms; longest page freeze 289 -> 74 ms; reload from cache 469 -> 301 ms; page revisit 39 -> 18 ms.
  - 1M rows: first load 1320 -> 1382 ms; longest freeze 582 -> 105 ms; reload 892 -> 479 ms; page revisit 49 -> 19 ms.
  - Filter click: unchanged, 40-100 ms at 1M rows (one pass over the rows; the full-range click ~210 ms). First visit of a page 51-65 ms avg.
- Totals identical before/after: 500k = $47,473,362.83 / 244,912 orders; 1M = $95,021,920.21 / 488,925 orders; every KPI on every page equal; sample data KPIs equal to Phase 12. sw.js ksd-v20.
- Next: live check on the real Sheet; then new requirements.

## Phase 14 – Data foundation (ksd-v21)
- Apps Script (Code.gs, CODE_VERSION p14) reads every tab by header name; no hard-coded column positions beyond the alias list at the top. Tab names are settings (Sheet1, Local Stores, Interstate Stores, Multiple Owner Inactive).
- Store registry: Local Stores = region 0; Interstate Stores = region 2 (1 when its region says "regional"). Interstate wins when an id is in both tabs. Store type = the category column.
- Per-customer payload field `cs` = [region, type, sold]. Types: store category, `Unmapped` (B2B not in any tab), `Website` (B2C not in any tab). Sold = id in Multiple Owner Inactive.
- Scopes: Local dataset = region 0; Interstate dataset = Interstate + Regional.
- Data check (meta.check) shows in the status bar as "⚠ data check" and in a details popup: missing tabs, ids in both tabs, duplicate ids, no region, unmapped counts, sold stores found in Sales, Interstate stores with no sales.
- Page: js/decode.js reads `cs`; the old name-join is kept as a fallback. DEC_FMT = 2 (old caches ignored).
- Totals (workbook 26238789): Local $9,894,150.39 / 52,247 orders; Regional+Interstate $1,663,345.99 / 658 orders. Matches pandas exactly.
- Demo files rebuilt with tools/build_sample.py (anonymised, same rules, all three regions, sold stores, Website/Unmapped types).
- Known: Nepozi 299058 is in both store tabs; the sheet should remove one entry.
- Next: Phase 15 (pages follow the data).

## Phase 15 – pages follow the data (ksd-v22)
- Local Sales pages use the Local dataset only (region 0). Interstate Sales pages use Interstate + Regional.
- Interstate pages: Region filter (Interstate Store / Regional Store), shown only when that region exists in the data. Store type filter lists only types present in that dataset (Website / Unmapped only if present).
- "Regional stores" nav item removed (it is the Region filter now).
- Soldout badge on store names (lists, links) and in the profile header. Sold stores are excluded from the not-ordering list; their revenue stays in totals.
- Before / after (workbook 26238789):
  - Local Sales: before $10,368,225.10 / 52,746 orders → after $9,894,150.39 / 52,247 (−$474,074.71 / −499 regional orders).
  - Interstate Sales: before $1,189,271.28 / 159 orders → after $1,663,345.99 / 658 (+$474,074.71 / +499 regional).
  - All stores: unchanged $11,557,496.38 / 52,905.
  - Store counts before/after: to be read from the live sheet (not measured offline).
- Smoke test (headless, demo data): no console errors on Overview, Interstate Overview/Stores/Products, B2B Stores.
- Next: Phase 16 (look and layout).

## Phase 16 – look and layout (ksd-v23)
- Sidebar: two headings only, Local Sales and Interstate Sales (collapsible); all pages are submenu items. Active-item outline removed, thin scrollbar.
- B2B vs B2C: clicking an order-type card opens the list of all customers of that type in the selected dates (search, CSV, Soldout badge and 30-day arrow via storeLink, last order). Click again or Close to hide. Cards no longer filter the whole dashboard.
- Percent under 0.1% shows "<0.1%".
- Products: product × store type matrix scrolls inside its card with a sticky product column; cards no longer overlap.
- Not done: comb-like sparkline check on the last partial day (needs a look at live data).
- Next: Phase 17 (idle nudges).

## Phase 17 – idle nudges (ksd-v24)
- Shared Nudge helper (app.js): glows the Refresh button, shows a label next to it and a "● " tab-title badge. Keys: 'data' and 'version'.
- New data: every 5 minutes (not when the tab is hidden) and when the tab is shown again, Store.newer() checks a=ver (cheap). If the sheet changed, the Refresh button glows with "New data is available". Refreshing clears it.
- New version: when the tab is hidden at detection, the glow shows and the popup opens when the tab is shown again. The popup's "Refresh now" button glows too.
- Test: new-version path checked headless (popup, glow, label, title badge). New-data path needs the live Apps Script (demo has no a=ver), so check it live.
- Next: Phase 18 (store comparison).

## Phase 18 – store comparison (ksd-v25)
- B2B Stores → "Compare stores" card: type a store name, click to add (2 to 7 stores), ✕ to remove. Updates with the dates and filters.
- Side by side: revenue, share, orders, avg order, units, first and last order in range, last 30 days vs previous 30 (▲/▼ or "new"), best and weakest month.
- Weekly revenue chart with one line per store, and units per product for each store (top 40 products).
- Store names open the profile. Numbers come from the same rules as the store profile (order total once per order id).
- Phase 17 fix: the Refresh glow is now a bright green button with a pulsing ring, and the label is a green pill with a bouncing arrow.
- Next: Phase 19 (final QA and release).

## Phase 19 – final QA and release (ksd-v26)
- Compare stores UI rebuilt: one search box (every typed word must match the name or phone; spaces are kept while typing), a checkbox list of matching stores, "Select all shown" (adds up to 7), chips for the picked stores with ✕, "Clear all". Typing no longer redraws the results, so focus stays in the box.
- Compare layout: Numbers table full width, weekly revenue chart full width below it, then units by product.
- QA on workbook 26238789 (latest upload, 28 Nov 13:07):
  - Totals (Node harness = pandas): Local $9,894,150.39 / 52,247 orders; Regional + Interstate $1,663,345.99 / 658; all $11,557,496.38 / 52,905.
  - Data check: conflict 299058 (Interstate wins); 4 sold B2B stores Unmapped; 4,450 B2C Website; interstate stores with no sales 832044 and 862222.
  - Browser (demo copy of the same workbook): 12 pages, no console errors; Local status 52,247 orders, Interstate 658 orders.
  - Speed (500k rows, tools/bench.js): first load 710 ms (was 758), reload 255 ms (was 301). Filter timings within earlier range (max 142 ms on Overview, was 115).
- Open for Jagdeep: 111 orders have more than one non-zero total line. The totals above add them up, which matches the agreed figures. Confirm that this is correct.
- Still needs the live site: Code.gs redeploy, sheet paste, store count before/after, new-data glow.

## ksd-v27 – fixes and what's-new
- Refresh (Refresh button) reloads Local and Interstate data together.
- New stores: a store is new in the month of its first B2B order, counted only from the first full month of data (May 2026 onward, because the sheet starts 1 Apr 2026). Stores ordering in April are "existing". Pre-April history would let April new stores be counted.
- Compare stores weekly chart: week-start dates on the x-axis, a caption, hover values, and a note when the last week is partial.
- Update popup shows a "What's new" list, taken from RELEASE_NOTES.txt by tools/release.py (writes "notes" into version.json).
