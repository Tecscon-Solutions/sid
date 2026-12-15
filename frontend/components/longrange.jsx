/* ============================================================
   Long-range Forecast — quarterly / half-yearly / yearly predictions.

   Since Oct 2026 every monthly ledger upload also writes 4 quarterly,
   2 half-yearly and 1 yearly forecast into forecast_predictions
   (grain = 'quarterly' | 'halfyearly' | 'yearly', year_month holds a range
   label such as '2027-01_to_2027-03'). The period containing the uploaded
   month is skipped, so which periods exist changes every month: the page
   always builds its columns from the labels in the data, never from a fixed
   calendar. Only is_latest rows feed the main view; older versions are read
   for one item at a time in its "how the forecast changed" panel.

   pred_closing_balance is the average predicted closing balance over the
   period's months. actual_closing_balance stays null until every month of
   the period has been uploaded; null is shown as pending, never as 0.
   ============================================================ */
const LR_GRAINS = [
  { id: 'quarterly', label: 'Quarterly', n: 4 },
  { id: 'halfyearly', label: 'Half-yearly', n: 2 },
  { id: 'yearly', label: 'Yearly', n: 1 },
];
const LR_MONTHS = ['', 'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

// '2027-01_to_2027-03' -> { name: 'Q1 2027', span: 'Jan – Mar 2027' }
function lrPeriodLabel(ym, grain) {
  const m = String(ym || '').match(/^(\d{4})-(\d{2})_to_(\d{4})-(\d{2})$/);
  if (!m) return { name: ym || '—', span: '' };
  const y1 = +m[1], m1 = +m[2], y2 = +m[3], m2 = +m[4];
  const span = `${LR_MONTHS[m1]} – ${LR_MONTHS[m2]} ${y2}${y1 !== y2 ? ` (from ${y1})` : ''}`;
  if (grain === 'quarterly') return { name: `Q${Math.floor((m1 - 1) / 3) + 1} ${y1}`, span };
  if (grain === 'halfyearly') return { name: `H${m1 <= 6 ? 1 : 2} ${y1}`, span };
  return { name: y1 === y2 ? `${y1}` : `${y1}–${y2}`, span };
}
function lrUploadLabel(u) {
  const m = String(u || '').match(/^(\d{4})-(\d{2})$/);
  return m ? `${LR_MONTHS[+m[2]]} ${m[1]}` : (u || '—');
}

/* Sample rows in the real schema, for looking at the page before the
   quarterly step is live. Built from the monthly items so names and costs
   are real; the balances are NOT model output and the page says so. */
function lrSampleRows(allData) {
  const items = {};
  let upload = null;
  (allData || []).forEach(d => {
    if (d.actualClosingBal != null && (!upload || d.period > upload)) upload = d.period;
    const it = items[d.itemCode] || (items[d.itemCode] = { code: d.itemCode, desc: d.description, isHV: d.isHV, bal: null, period: '', low: d.lowCost, avg: d.avgCost, high: d.highCost });
    if (d.predictedClosingBal != null && d.period >= it.period) { it.bal = d.predictedClosingBal; it.period = d.period; }
  });
  if (!upload) upload = (allData || []).reduce((mx, d) => (d.period > mx ? d.period : mx), '2026-10');
  const [uy, um] = upload.split('-').map(Number);
  const pad = n => String(n).padStart(2, '0');
  const range = (y, m, len) => { const e = m + len - 1; return `${y}-${pad(m)}_to_${y + Math.floor((e - 1) / 12)}-${pad(((e - 1) % 12) + 1)}`; };
  const periods = { quarterly: [], halfyearly: [], yearly: [] };
  let y = uy, q = Math.floor((um - 1) / 3) + 1;
  for (let i = 0; i < 4; i++) { q++; if (q > 4) { q = 1; y++; } periods.quarterly.push(range(y, (q - 1) * 3 + 1, 3)); }
  y = uy; let h = um <= 6 ? 1 : 2;
  for (let i = 0; i < 2; i++) { h++; if (h > 2) { h = 1; y++; } periods.halfyearly.push(range(y, h === 1 ? 1 : 7, 6)); }
  periods.yearly.push(range(uy + 1, 1, 12));
  const rows = [];
  Object.values(items).forEach(it => {
    if (it.bal == null) return;
    let hsh = 0; for (const ch of it.code) hsh = (hsh * 31 + ch.charCodeAt(0)) >>> 0;
    const drift = ((hsh % 81) - 40) / 1000; // -4% .. +4% per period
    Object.entries(periods).forEach(([grain, list]) => list.forEach((ym, i) => {
      const p = Math.max(0, Math.round(it.bal * (1 + drift * (i + 1))));
      const cost = r => (it.isHV && r != null ? p * r : null);
      rows.push({ item_code: it.code, item_description: it.desc, is_high_value: it.isHV ? 1 : 0, grain, year_month: ym, is_latest: true, upload_year_month: upload,
        pred_closing_balance: p, actual_closing_balance: null, low_cost: it.low, avg_cost: it.avg, high_cost: it.high,
        pred_cost_min: cost(it.low), pred_cost_avg: cost(it.avg), pred_cost_max: cost(it.high) });
    }));
  });
  return rows;
}

// Rows kept for the session, so coming back to the page is instant.
const lrCache = { state: null };

/* Every row matching `filter`, the first page with a row count and the rest in parallel. */
async function lrFetchAll(client, filter) {
  const PAGE = 1000;
  const page = (from, withCount) => filter(client.from('forecast_predictions').select('*', withCount ? { count: 'exact' } : undefined))
    .order('year_month').order('item_code').order('id').range(from, from + PAGE - 1);
  const first = await page(0, true);
  if (first.error) return { error: first.error };
  const rest = [];
  for (let from = PAGE; from < (first.count || 0); from += PAGE) rest.push(page(from, false));
  const pages = await Promise.all(rest);
  const bad = pages.find(r => r.error);
  if (bad) return { error: bad.error };
  return { rows: [...(first.data || []), ...pages.flatMap(r => r.data || [])] };
}

/* The current forecast (is_latest rows) plus the periods that are already
   over. A finished period is never in the latest upload, because each upload
   skips the period it falls in, so its actuals only exist on older versions.
   For those the page shows the last forecast made before the period began,
   next to the actual. */
async function lrLoad(client) {
  const grains = LR_GRAINS.map(g => g.id);
  const latest = await lrFetchAll(client, q => q.in('grain', grains).eq('is_latest', true));
  if (latest.error) {
    // 42703 = the grain / is_latest columns are not in the database yet
    return latest.error.code === '42703' ? { status: 'notlive', rows: [] } : { status: 'error', rows: [], message: latest.error.message };
  }
  const done = await lrFetchAll(client, q => q.in('grain', grains).not('actual_closing_balance', 'is', null));
  if (done.error) return { status: 'error', rows: [], message: done.error.message };

  // One row per grain / period / item. Latest: the newest upload, in case two are ever flagged.
  const newer = (a, b) => (a.upload_year_month || '') > (b.upload_year_month || '') || ((a.upload_year_month || '') === (b.upload_year_month || '') && (a.run_id || 0) > (b.run_id || 0));
  const pick = {};
  latest.rows.forEach(r => { const k = r.grain + '|' + r.year_month + '|' + r.item_code; if (!pick[k] || newer(r, pick[k])) pick[k] = r; });
  const latestPeriods = new Set(latest.rows.map(r => r.grain + '|' + r.year_month));
  // Finished periods: the newest upload made before the period started (else the oldest one).
  const before = {};
  done.rows.forEach(r => {
    const pk = r.grain + '|' + r.year_month;
    if (latestPeriods.has(pk)) return;
    const start = String(r.year_month).slice(0, 7), k = pk + '|' + r.item_code, cur = before[k];
    const ok = (r.upload_year_month || '') < start;
    if (!cur) { before[k] = { r, ok }; return; }
    if (ok && (!cur.ok || newer(r, cur.r))) before[k] = { r, ok };
    else if (!ok && !cur.ok && newer(cur.r, r)) before[k] = { r, ok };
  });
  // Keep the most recent finished periods only: 4 quarters, 2 halves, 1 year.
  const keep = {};
  LR_GRAINS.forEach(g => {
    const ps = [...new Set(Object.values(before).filter(x => x.r.grain === g.id).map(x => x.r.year_month))].sort();
    ps.slice(-g.n).forEach(p => (keep[g.id + '|' + p] = true));
  });
  const finished = Object.values(before).filter(x => keep[x.r.grain + '|' + x.r.year_month]).map(x => ({ ...x.r, _finished: true }));
  const rows = [...Object.values(pick), ...finished];
  return { status: rows.length ? 'ready' : 'empty', rows };
}

function LongRangePage({ allData, catOf, cat, priceOf }) {
  const fmtNum = v => (v == null ? '—' : (Math.round(v) || 0).toLocaleString('en-US'));
  const [state, setState] = React.useState(() => lrCache.state || { status: 'loading', rows: [] }); // loading | ready | notlive | empty | error
  const [sample, setSample] = React.useState(false);
  const [grain, setGrain] = React.useState('quarterly');
  const [measure, setMeasure] = React.useState('units'); // units | cost
  const [hvOnly, setHvOnly] = React.useState(false);
  const [q, setQ] = React.useState('');
  const [sortBy, setSortBy] = React.useState(null); // period label, or null = item name
  const [itemSel, setItemSel] = React.useState(null);
  const [reload, setReload] = React.useState(0);
  const [mode, setMode] = React.useState('ahead'); // ahead = forecast periods to come | past = a past year, actual vs predicted
  const [pastYear, setPastYear] = React.useState(null);

  const client = React.useMemo(() => getSupabaseClient(), []);
  const refresh = () => { lrCache.state = null; setSample(false); setState({ status: 'loading', rows: [] }); setReload(n => n + 1); };

  React.useEffect(() => {
    if (lrCache.state) return; // already loaded this session
    if (!client) { setState({ status: 'error', rows: [], message: 'Supabase is not configured.' }); return; }
    let cancelled = false;
    (async () => {
      const next = await lrLoad(client);
      if (next.status === 'ready') lrCache.state = next; // an empty or not-live answer is asked again next visit
      if (!cancelled) setState(next);
    })();
    return () => { cancelled = true; };
  }, [client, reload]);

  // the header's category picker: keep only that category's items (catOf: ITEM_CODE -> { category })
  const rows = React.useMemo(() => {
    let r = sample ? lrSampleRows(allData) : state.rows;
    if (catOf && cat) r = r.filter(x => (catOf[String(x.item_code || '').toUpperCase()] || {}).category === cat);
    // rental cost for the whole period: average balance x weekly rate x weeks in the period
    // (the price list's rates are per week, Sonu 15 Dec)
    const weeksIn = ym => {
      const m = String(ym || '').match(/^(\d{4})-(\d{2})_to_(\d{4})-(\d{2})$/);
      if (!m) return null;
      return Math.round((new Date(+m[3], +m[4], 1) - new Date(+m[1], +m[2] - 1, 1)) / 86400000) / 7; // whole days, safe across clock changes
    };
    if (priceOf) r = r.map(x => {
      const p = priceOf[String(x.item_code || '').toUpperCase()], rate = p ? p.price : null, wk = weeksIn(x.year_month);
      const v = rate != null && wk != null && x.pred_closing_balance != null ? +x.pred_closing_balance * rate * wk : null;
      return { ...x, pred_cost_min: v, pred_cost_avg: v, pred_cost_max: v };
    });
    return r;
  }, [sample, state.rows, allData, catOf, cat, priceOf]);
  const grainsPresent = React.useMemo(() => LR_GRAINS.filter(g => rows.some(r => r.grain === g.id)), [rows]);
  React.useEffect(() => {
    if (grainsPresent.length && !grainsPresent.some(g => g.id === grain)) setGrain(grainsPresent[0].id);
  }, [grainsPresent, grain]);

  const view = React.useMemo(() => {
    const gr = rows.filter(r => r.grain === grain);
    const periods = [...new Set(gr.map(r => r.year_month))].sort();
    const uploads = [...new Set(gr.filter(r => !r._finished).map(r => r.upload_year_month).filter(Boolean))].sort();
    const items = {};
    gr.forEach(r => {
      const it = items[r.item_code] || (items[r.item_code] = { code: r.item_code, desc: r.item_description || r.item_code, isHV: !!r.is_high_value, by: {} });
      it.by[r.year_month] = r;
    });
    const totals = periods.map(p => {
      const ps = gr.filter(r => r.year_month === p);
      const withActual = ps.filter(r => r.actual_closing_balance != null);
      const sum = (a, k) => a.reduce((s, r) => s + (r[k] == null ? 0 : +r[k]), 0);
      return {
        period: p, finished: ps.some(r => r._finished), from: ps[0] && ps[0].upload_year_month, items: ps.length, pred: sum(ps, 'pred_closing_balance'),
        costAvg: sum(ps, 'pred_cost_avg'), costMin: sum(ps, 'pred_cost_min'), costMax: sum(ps, 'pred_cost_max'), costItems: ps.filter(r => r.pred_cost_avg != null).length,
        actualCount: withActual.length, predOfActual: sum(withActual, 'pred_closing_balance'), actual: sum(withActual, 'actual_closing_balance'),
      };
    });
    return { periods, upload: uploads[uploads.length - 1], items: Object.values(items), totals };
  }, [rows, grain]);

  const list = React.useMemo(() => {
    let a = view.items;
    if (hvOnly) a = a.filter(x => x.isHV);
    if (measure === 'cost') a = a.filter(x => Object.values(x.by).some(r => r.pred_cost_avg != null));
    const s = q.trim().toLowerCase();
    if (s) a = a.filter(x => (x.desc + ' ' + x.code).toLowerCase().includes(s));
    const key = measure === 'cost' ? 'pred_cost_avg' : 'pred_closing_balance';
    const val = (x, p) => { const r = x.by[p]; return r && r[key] != null ? +r[key] : -1; };
    a = a.slice().sort(sortBy ? (x, y) => val(y, sortBy) - val(x, sortBy) : (x, y) => (x.desc < y.desc ? -1 : x.desc > y.desc ? 1 : 0));
    return a;
  }, [view, hvOnly, measure, q, sortBy]);

  /* ---------- past year: average predicted vs average actual closing balance ----------
     Built from the monthly forecasts that have actuals, the same "average closing
     balance per period" the forecast columns use. Only months with an actual count,
     so a period that is still running (Q4 before December is in) shows its months so far. */
  const pastYears = React.useMemo(() => [...new Set((allData || []).filter(d => d.actualClosingBal != null && d.predictedClosingBal != null).map(d => String(d.period).slice(0, 4)))].sort().reverse(), [allData]);
  const py = pastYears.includes(pastYear) ? pastYear : pastYears[0];
  const past = React.useMemo(() => {
    const keyOf = p => { const mo = +String(p).slice(5, 7); return grain === 'quarterly' ? `Q${Math.ceil(mo / 3)}` : grain === 'halfyearly' ? `H${mo <= 6 ? 1 : 2}` : 'Y'; };
    const order = grain === 'quarterly' ? ['Q1', 'Q2', 'Q3', 'Q4'] : grain === 'halfyearly' ? ['H1', 'H2'] : ['Y'];
    const span = grain === 'quarterly' ? 3 : grain === 'halfyearly' ? 6 : 12;
    const items = {}, months = {};
    (allData || []).forEach(d => {
      if (!py || String(d.period).slice(0, 4) !== py || d.actualClosingBal == null || d.predictedClosingBal == null) return;
      const k = keyOf(d.period);
      (months[k] || (months[k] = new Set())).add(d.period);
      const it = items[d.itemCode] || (items[d.itemCode] = { code: d.itemCode, desc: d.description || d.itemCode, isHV: !!d.isHV, by: {} });
      const c = it.by[k] || (it.by[k] = { p: 0, a: 0, n: 0 });
      c.p += +d.predictedClosingBal; c.a += +d.actualClosingBal; c.n++;
    });
    const list = Object.values(items);
    list.forEach(it => Object.values(it.by).forEach(c => { c.pred = c.p / c.n; c.act = c.a / c.n; }));
    const periods = order.filter(k => months[k]);
    const totals = periods.map(k => {
      let p = 0, a = 0, n = 0;
      list.forEach(it => { const c = it.by[k]; if (c) { p += c.pred; a += c.act; n++; } });
      const ms = [...months[k]].sort();
      return { k, pred: p, act: a, items: n, months: ms.length, from: ms[0], to: ms[ms.length - 1] };
    });
    return { periods, items: list, totals, span };
  }, [allData, grain, py]);
  const pastName = k => (k === 'Y' ? `${py}` : `${k} ${py}`);
  const pastList = React.useMemo(() => {
    let a = past.items;
    if (hvOnly) a = a.filter(x => x.isHV);
    const s = q.trim().toLowerCase();
    if (s) a = a.filter(x => (x.desc + ' ' + x.code).toLowerCase().includes(s));
    // a period header sorts by the size of the miss there, biggest first
    const gap = (x, k) => { const c = x.by[k]; return c ? Math.abs(c.act ? (c.pred - c.act) / c.act : c.pred ? 1 : 0) : -1; };
    return a.slice().sort(sortBy && past.periods.includes(sortBy) ? (x, y) => gap(y, sortBy) - gap(x, sortBy) : (x, y) => (x.desc < y.desc ? -1 : x.desc > y.desc ? 1 : 0));
  }, [past, hvOnly, q, sortBy]);

  /* ---------- states before there is anything to show ---------- */
  if (mode === 'ahead' && state.status === 'loading' && !sample) {
    return <div style={{ padding: 48, textAlign: 'center', color: 'var(--text-3)', fontSize: 13 }}>Loading quarterly, half-yearly and yearly forecasts…</div>;
  }
  if (mode === 'ahead' && !sample && state.status !== 'ready') {
    const msg = state.status === 'notlive'
      ? 'The quarterly, half-yearly and yearly forecasts are not in the database yet. They appear here by themselves after the first ledger upload once the new forecast step is live.'
      : state.status === 'empty'
        ? 'No quarterly, half-yearly or yearly forecasts yet. They are written with each monthly ledger upload and appear here after the next one.'
        : `Could not load the long-range forecasts: ${state.message || 'unknown error'}`;
    return (
      <div style={{ padding: '56px 24px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14, textAlign: 'center' }}>
        <div style={{ maxWidth: 520, color: 'var(--text-2)', fontSize: 13.5, lineHeight: 1.6 }}>{msg}</div>
        {client && (
          <button onClick={refresh} style={{ padding: '7px 14px', borderRadius: 8, border: '1px solid var(--border)', background: '#fff', color: 'var(--text-2)', fontWeight: 600, fontSize: 12, cursor: 'pointer', fontFamily: 'var(--font)' }}>
            Try again
          </button>
        )}
        {(allData || []).length > 0 && (
          <button onClick={() => setSample(true)} style={{ padding: '7px 14px', borderRadius: 8, border: '1px solid var(--accent)', background: '#fff', color: 'var(--accent)', fontWeight: 600, fontSize: 12, cursor: 'pointer', fontFamily: 'var(--font)' }}>
            Preview the layout with sample numbers
          </button>
        )}
      </div>
    );
  }

  /* ---------- styles, matching the other table pages ---------- */
  const pill = active => ({
    padding: '5px 12px', borderRadius: 7, fontSize: 12, fontWeight: 600, cursor: 'pointer', fontFamily: 'var(--font)',
    border: '1px solid', borderColor: active ? 'var(--accent)' : 'var(--border)',
    background: active ? 'rgba(79,70,229,.06)' : '#fff', color: active ? 'var(--accent)' : 'var(--text-2)',
  });
  const th = align => ({ padding: '8px 10px', textAlign: align || 'left', fontSize: 10, fontWeight: 600, color: 'var(--text-2)', textTransform: 'uppercase', letterSpacing: '.05em', borderBottom: '2px solid var(--border)', whiteSpace: 'nowrap', position: 'sticky', top: 0, zIndex: 2, background: '#FAFBFC' });
  const td = align => ({ padding: '7px 10px', textAlign: align || 'left', fontSize: 11, borderBottom: '1px solid #F3F4F6', whiteSpace: 'nowrap' });
  const tag = (text, color, bg) => <span style={{ fontSize: 9.5, fontWeight: 700, letterSpacing: '.04em', textTransform: 'uppercase', color, background: bg, padding: '2px 6px', borderRadius: 5 }}>{text}</span>;
  const pctDiff = (pred, act) => (act ? Math.round(((pred - act) / act) * 100) : pred ? 100 : 0);
  const g = LR_GRAINS.find(x => x.id === grain);

  const gapCol = d => (Math.abs(d) <= 10 ? '#059669' : Math.abs(d) <= 50 ? '#D97706' : '#DC2626');
  const modeBar = (
    <div style={{ display: 'flex', gap: 6, padding: 3, borderRadius: 9, background: '#F3F4F6' }}>
      {[['ahead', 'Forecast ahead'], ['past', 'Past: actual vs predicted']].map(([k, t]) => (
        <button key={k} onClick={() => { setMode(k); setSortBy(null); }}
          style={{ padding: '5px 12px', borderRadius: 7, fontSize: 12, fontWeight: 700, cursor: 'pointer', fontFamily: 'var(--font)', border: 'none', background: mode === k ? '#fff' : 'transparent', color: mode === k ? 'var(--accent)' : 'var(--text-2)', boxShadow: mode === k ? '0 1px 3px rgba(0,0,0,.08)' : 'none' }}>{t}</button>
      ))}
    </div>
  );

  if (mode === 'past') {
    const exportPast = () => {
      const head = ['Item Code', 'Item', 'High Value', ...past.periods.flatMap(k => [`${pastName(k)} avg predicted`, `${pastName(k)} avg actual`, `${pastName(k)} difference %`, `${pastName(k)} months`])];
      const body = pastList.map(x => [x.code, x.desc, x.isHV ? 'Yes' : 'No', ...past.periods.flatMap(k => {
        const c = x.by[k];
        return c ? [Math.round(c.pred), Math.round(c.act), pctDiff(c.pred, c.act), c.n] : ['', '', '', ''];
      })]);
      downloadCsv([head, ...body], `${grain}_${py}_actual_vs_predicted.csv`);
    };
    return (
      <div style={{ display: 'flex', flexDirection: 'column', height: '100%', overflow: 'hidden', padding: '14px 24px 14px' }}>
        <div style={{ display: 'flex', gap: 14, alignItems: 'center', flexWrap: 'wrap', marginBottom: 10, flexShrink: 0 }}>
          {modeBar}
          <div style={{ display: 'flex', gap: 6 }}>
            {LR_GRAINS.map(x => <button key={x.id} onClick={() => { setGrain(x.id); setSortBy(null); }} style={pill(grain === x.id)}>{x.label}</button>)}
          </div>
          <div style={{ display: 'flex', gap: 6 }}>
            {pastYears.map(y => <button key={y} onClick={() => { setPastYear(y); setSortBy(null); }} style={pill(py === y)}>{y}</button>)}
          </div>
          <div style={{ fontSize: 12, color: 'var(--text-3)', lineHeight: 1.5 }}>Average predicted vs average actual closing balance, from the monthly forecasts that have actuals</div>
        </div>

        {!past.periods.length ? (
          <div style={{ padding: 48, textAlign: 'center', color: 'var(--text-3)', fontSize: 13 }}>No months with actuals yet.</div>
        ) : (
          <>
            <div style={{ display: 'grid', gridTemplateColumns: `repeat(${Math.max(past.totals.length, 1)}, minmax(0, 1fr))`, gap: 8, marginBottom: 12, flexShrink: 0 }}>
              {past.totals.map(t => {
                const d = pctDiff(t.pred, t.act), part = t.months < past.span;
                return (
                  <div key={t.k} style={{ background: '#fff', border: '1px solid var(--border)', borderRadius: 10, padding: '10px 14px', minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, justifyContent: 'space-between' }}>
                      <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--text)', whiteSpace: 'nowrap' }}>{pastName(t.k)}</span>
                      {part ? tag(`${t.months} of ${past.span} months`, '#B45309', '#FFFBEB') : tag('Actuals in', '#047857', '#ECFDF5')}
                    </div>
                    <div style={{ fontSize: 10.5, color: 'var(--text-3)', marginTop: 1 }}>{lrUploadLabel(t.from)}{t.to !== t.from ? ` – ${lrUploadLabel(t.to)}` : ''}</div>
                    <div style={{ display: 'flex', gap: 14, alignItems: 'baseline', marginTop: 6, flexWrap: 'wrap' }}>
                      <div><div style={{ fontSize: 19, fontWeight: 700, color: 'var(--accent)', fontFamily: 'var(--mono)' }}>{fmtNum(t.pred)}</div><div style={{ fontSize: 10.5, color: 'var(--text-3)' }}>predicted</div></div>
                      <div><div style={{ fontSize: 19, fontWeight: 700, color: 'var(--text)', fontFamily: 'var(--mono)' }}>{fmtNum(t.act)}</div><div style={{ fontSize: 10.5, color: 'var(--text-3)' }}>actual</div></div>
                      <div style={{ marginLeft: 'auto', fontSize: 15, fontWeight: 700, fontFamily: 'var(--mono)', color: gapCol(d) }}>{d > 0 ? '+' : ''}{d}%</div>
                    </div>
                    <div style={{ fontSize: 10.5, color: 'var(--text-3)', marginTop: 2 }}>average units across {fmtNum(t.items)} items</div>
                  </div>
                );
              })}
            </div>

            <div style={{ display: 'flex', gap: 14, alignItems: 'center', flexWrap: 'wrap', marginBottom: 12, flexShrink: 0 }}>
              <input value={q} onChange={e => setQ(e.target.value)} placeholder="Search code or description…"
                style={{ flex: '0 0 260px', padding: '7px 12px', borderRadius: 8, border: '1px solid var(--border)', fontSize: 12, fontFamily: 'var(--font)', outline: 'none' }} />
              <button onClick={() => setHvOnly(v => !v)} style={pill(hvOnly)}>★ HV only</button>
              <span style={{ fontSize: 11, color: 'var(--text-3)' }}>Click a period to sort by the biggest difference. Difference = predicted vs actual, as a % of actual.</span>
              <div style={{ marginLeft: 'auto', display: 'flex', gap: 10, alignItems: 'center' }}>
                <span style={{ fontSize: 11, color: 'var(--text-3)' }}>{pastList.length.toLocaleString('en-US')} item{pastList.length === 1 ? '' : 's'}</span>
                <button onClick={exportPast} disabled={!pastList.length} style={{ ...pill(false), color: 'var(--accent)', borderColor: 'var(--accent)' }}>Download CSV</button>
              </div>
            </div>

            <div className="h-scroller" style={{ flex: 1, minHeight: 0, overflow: 'auto', background: '#fff', border: '1px solid var(--border)', borderRadius: 12 }}>
              <table style={{ borderCollapse: 'collapse', width: '100%' }}>
                <thead>
                  <tr>
                    <th style={{ ...th(), cursor: 'pointer' }} onClick={() => setSortBy(null)}>Item{!sortBy && ' ↓'}</th>
                    {past.periods.map(k => (
                      <th key={k} style={{ ...th('right'), cursor: 'pointer' }} onClick={() => setSortBy(k)} title="Click to sort by the biggest difference">
                        {pastName(k)}{sortBy === k && ' ↓'}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {pastList.slice(0, 1000).map(x => (
                    <tr key={x.code}>
                      <td style={{ ...td(), whiteSpace: 'normal' }}>
                        <div style={{ fontWeight: 600, color: 'var(--text)', fontSize: 12 }}>{x.isHV && <span style={{ color: 'var(--accent)' }}>★ </span>}{x.desc}</div>
                        <div style={{ fontSize: 10, color: 'var(--text-3)', fontFamily: 'var(--mono)' }}>{x.code}</div>
                      </td>
                      {past.periods.map(k => {
                        const c = x.by[k], d = c ? pctDiff(c.pred, c.act) : null;
                        return (
                          <td key={k} style={{ ...td('right'), fontFamily: 'var(--mono)' }}>
                            {c ? (
                              <>
                                <div style={{ fontWeight: 700, color: 'var(--text)' }}>{fmtNum(c.pred)} <span style={{ fontSize: 10, fontWeight: 400, color: 'var(--text-3)' }}>pred</span></div>
                                <div style={{ fontSize: 10.5, color: 'var(--text-2)' }}>{fmtNum(c.act)} <span style={{ color: 'var(--text-3)' }}>actual</span> <span style={{ fontWeight: 700, color: gapCol(d) }}>{d > 0 ? '+' : ''}{d}%</span></div>
                              </>
                            ) : <span style={{ color: 'var(--text-3)' }}>—</span>}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                  {pastList.length === 0 && <tr><td colSpan={past.periods.length + 1} style={{ padding: 40, textAlign: 'center', color: 'var(--text-3)' }}>No items match the filters</td></tr>}
                  {pastList.length > 1000 && <tr><td colSpan={past.periods.length + 1} style={{ padding: 12, textAlign: 'center', color: 'var(--text-3)', fontSize: 11 }}>Showing 1,000 of {pastList.length.toLocaleString('en-US')}. Search to narrow, or download the CSV for all.</td></tr>}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    );
  }

  const exportCsv = () => {
    const cost = measure === 'cost', key = cost ? 'pred_cost_avg' : 'pred_closing_balance';
    const head = ['Item Code', 'Item', 'High Value', ...view.periods.flatMap(p => {
      const n = lrPeriodLabel(p, grain).name;
      return cost ? [`${n} predicted rental cost (${CURRENCY})`] : [`${n} predicted balance`, `${n} actual balance`];
    })];
    const body = list.map(x => [x.code, x.desc, x.isHV ? 'Yes' : 'No', ...view.periods.flatMap(p => {
      const r = x.by[p], v = r && r[key] != null ? Math.round(r[key]) : '';
      return cost ? [v] : [v, r && r.actual_closing_balance != null ? Math.round(r.actual_closing_balance) : ''];
    })]);
    downloadCsv([head, ...body], `${grain}_forecast_from_${view.upload || 'latest'}${measure === 'cost' ? '_cost' : ''}.csv`);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', overflow: 'hidden', padding: '14px 24px 14px' }}>
      {sample && (
        <div style={{ flexShrink: 0, marginBottom: 10, padding: '8px 12px', borderRadius: 8, background: '#FFFBEB', border: '1px solid #FDE68A', color: '#92400E', fontSize: 12, display: 'flex', gap: 10, alignItems: 'center' }}>
          <b>Sample numbers.</b> Items and costs are real, the balances are made up to show the layout. The real forecasts replace them once they are in the database.
          <button onClick={() => setSample(false)} style={{ ...pill(false), marginLeft: 'auto', padding: '3px 10px' }}>Hide sample</button>
        </div>
      )}

      <div style={{ display: 'flex', gap: 14, alignItems: 'center', flexWrap: 'wrap', marginBottom: 10, flexShrink: 0 }}>
        {modeBar}
        <div style={{ display: 'flex', gap: 6 }}>
          {LR_GRAINS.map(x => (
            <button key={x.id} onClick={() => { setGrain(x.id); setSortBy(null); }} disabled={!grainsPresent.some(p => p.id === x.id)} style={{ ...pill(grain === x.id), opacity: grainsPresent.some(p => p.id === x.id) ? 1 : 0.4 }}>{x.label}</button>
          ))}
        </div>
        <div style={{ fontSize: 12, color: 'var(--text-3)', lineHeight: 1.5 }}>
          From the <b style={{ color: 'var(--text-2)' }}>{lrUploadLabel(view.upload)}</b> upload · {(() => { const f = view.totals.filter(t => t.finished).length, n = view.periods.length - f; return `${f ? `${f} finished and ` : ''}next ${n} ${g.label.toLowerCase()} period${n === 1 ? '' : 's'}`; })()}, average closing balance per period
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: `repeat(${Math.max(view.totals.length, 1)}, minmax(0, 1fr))`, gap: 8, marginBottom: 12, flexShrink: 0 }}>
        {view.totals.map(t => {
          const lab = lrPeriodLabel(t.period, grain);
          const done = t.actualCount > 0;
          const d = done ? pctDiff(t.predOfActual, t.actual) : null;
          return (
            <div key={t.period} style={{ background: '#fff', border: '1px solid var(--border)', borderRadius: 10, padding: '10px 14px', minWidth: 0 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, justifyContent: 'space-between' }}>
                <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--text)', whiteSpace: 'nowrap' }}>{lab.name}</span>
                {t.finished ? tag('Finished', '#047857', '#ECFDF5') : done ? tag('Actuals in', '#047857', '#ECFDF5') : tag('Forecast only', '#6B7280', '#F3F4F6')}
              </div>
              <div style={{ fontSize: 10.5, color: 'var(--text-3)', marginTop: 1 }}>{lab.span}{t.finished && t.from ? ` · forecast from ${lrUploadLabel(t.from)}` : ''}</div>
              <div style={{ fontSize: 20, fontWeight: 700, color: 'var(--accent)', fontFamily: 'var(--mono)', marginTop: 6 }}>
                {measure === 'cost' ? fmtNum(t.costAvg) : fmtNum(t.pred)}
              </div>
              <div style={{ fontSize: 10.5, color: 'var(--text-3)', marginTop: 1 }}>
                {measure === 'cost' ? `rental cost in ${CURRENCY} across ${fmtNum(t.costItems)} items with a rate` : `predicted units across ${fmtNum(t.items)} items`}
              </div>
              {done && (
                <div style={{ fontSize: 10.5, marginTop: 4, color: 'var(--text-2)' }}>
                  Actual {fmtNum(t.actual)} on {fmtNum(t.actualCount)} items · <span style={{ color: Math.abs(d) <= 10 ? '#059669' : '#D97706', fontWeight: 600 }}>{d > 0 ? '+' : ''}{d}%</span>
                </div>
              )}
            </div>
          );
        })}
      </div>

      <div style={{ display: 'flex', gap: 14, alignItems: 'center', flexWrap: 'wrap', marginBottom: 12, flexShrink: 0 }}>
        <input value={q} onChange={e => setQ(e.target.value)} placeholder="Search code or description…"
          style={{ flex: '0 0 260px', padding: '7px 12px', borderRadius: 8, border: '1px solid var(--border)', fontSize: 12, fontFamily: 'var(--font)', outline: 'none' }} />
        <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
          <span style={{ fontSize: 10, fontWeight: 600, color: 'var(--text-3)', textTransform: 'uppercase', letterSpacing: '.06em' }}>Show</span>
          <button onClick={() => setMeasure('units')} style={pill(measure === 'units')}>Units</button>
          <button onClick={() => setMeasure('cost')} style={pill(measure === 'cost')} title={`Rental cost for the whole period: predicted average balance x weekly rental rate x weeks in the period, in ${CURRENCY}. Items with no rate are left out.`}>Rental cost ({CURRENCY})</button>
        </div>
        <button onClick={() => setHvOnly(v => !v)} style={pill(hvOnly)}>★ HV only</button>
        <div style={{ marginLeft: 'auto', display: 'flex', gap: 10, alignItems: 'center' }}>
          <span style={{ fontSize: 11, color: 'var(--text-3)' }}>{list.length.toLocaleString('en-US')} item{list.length === 1 ? '' : 's'}</span>
          {!sample && <button onClick={refresh} title="Read the forecasts from the database again" style={pill(false)}>Refresh</button>}
          <button onClick={exportCsv} disabled={!list.length} style={{ ...pill(false), color: 'var(--accent)', borderColor: 'var(--accent)' }}>Download CSV</button>
        </div>
      </div>

      <div className="h-scroller" style={{ flex: 1, minHeight: 0, overflow: 'auto', background: '#fff', border: '1px solid var(--border)', borderRadius: 12 }}>
        <table style={{ borderCollapse: 'collapse', width: '100%' }}>
          <thead>
            <tr>
              <th style={{ ...th(), cursor: 'pointer' }} onClick={() => setSortBy(null)}>Item{!sortBy && ' ↓'}</th>
              {view.periods.map(p => {
                const lab = lrPeriodLabel(p, grain);
                return (
                  <th key={p} style={{ ...th('right'), cursor: 'pointer' }} onClick={() => setSortBy(p)} title={`${lab.span} · click to sort`}>
                    {lab.name}{sortBy === p && ' ↓'}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {list.slice(0, 1000).map(x => (
              <tr key={x.code} onClick={() => setItemSel(x.code)} style={{ cursor: 'pointer' }}
                onMouseEnter={e => (e.currentTarget.style.background = '#FAFBFC')} onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}>
                <td style={{ ...td(), whiteSpace: 'normal' }}>
                  <div style={{ fontWeight: 600, color: 'var(--text)', fontSize: 12 }}>{x.isHV && <span style={{ color: 'var(--accent)' }}>★ </span>}{x.desc}</div>
                  <div style={{ fontSize: 10, color: 'var(--text-3)', fontFamily: 'var(--mono)' }}>{x.code}</div>
                </td>
                {view.periods.map(p => {
                  const r = x.by[p];
                  const v = r ? (measure === 'cost' ? r.pred_cost_avg : r.pred_closing_balance) : null;
                  const act = r && measure === 'units' ? r.actual_closing_balance : null;
                  const d = act != null ? pctDiff(+r.pred_closing_balance, +act) : null;
                  return (
                    <td key={p} style={{ ...td('right'), fontFamily: 'var(--mono)' }}>
                      <div style={{ fontWeight: 700, color: v == null ? 'var(--text-3)' : 'var(--text)' }}>{fmtNum(v)}</div>
                      {act != null && <div style={{ fontSize: 10, color: 'var(--text-3)' }}>actual {fmtNum(act)} <span style={{ color: Math.abs(d) <= 10 ? '#059669' : '#D97706' }}>{d > 0 ? '+' : ''}{d}%</span></div>}
                    </td>
                  );
                })}
              </tr>
            ))}
            {list.length === 0 && <tr><td colSpan={view.periods.length + 1} style={{ padding: 40, textAlign: 'center', color: 'var(--text-3)' }}>No items match the filters</td></tr>}
            {list.length > 1000 && <tr><td colSpan={view.periods.length + 1} style={{ padding: 12, textAlign: 'center', color: 'var(--text-3)', fontSize: 11 }}>Showing 1,000 of {list.length.toLocaleString('en-US')}. Search to narrow, or download the CSV for all.</td></tr>}
          </tbody>
        </table>
      </div>

      {itemSel && <LongRangeItemModal code={itemSel} grain={grain} view={view} client={client} sample={sample} onClose={() => setItemSel(null)} />}
    </div>
  );
}

/* One item: its periods side by side, and how each period's forecast moved
   across past uploads (read on demand: every version, not only is_latest). */
function LongRangeItemModal({ code, grain, view, client, sample, onClose }) {
  const fmtNum = v => (v == null ? '—' : (Math.round(v) || 0).toLocaleString('en-US'));
  const item = view.items.find(x => x.code === code);
  const [hist, setHist] = React.useState(null); // { [year_month]: [{upload, pred, actual}] }
  React.useEffect(() => {
    const onKey = e => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  React.useEffect(() => {
    let cancelled = false;
    if (sample || !client) {
      // Sample: three earlier uploads drifting toward today's value.
      const h = {};
      view.periods.forEach(p => {
        const cur = item && item.by[p] ? +item.by[p].pred_closing_balance : null;
        if (cur == null) return;
        h[p] = [0.9, 0.95, 1.02, 1].map((k, i) => ({ upload: `v${i + 1}`, pred: Math.round(cur * k), actual: null }));
      });
      setHist(h);
      return;
    }
    (async () => {
      const { data, error } = await client.from('forecast_predictions')
        .select('year_month, upload_year_month, run_id, pred_closing_balance, actual_closing_balance')
        .eq('grain', grain).eq('item_code', code).order('upload_year_month').order('run_id');
      if (cancelled) return;
      if (error) { setHist({}); return; }
      const h = {};
      (data || []).forEach(r => {
        const pts = h[r.year_month] || (h[r.year_month] = []);
        const pt = { upload: r.upload_year_month, pred: r.pred_closing_balance, actual: r.actual_closing_balance };
        if (pts.length && pts[pts.length - 1].upload === pt.upload) pts[pts.length - 1] = pt; // a re-run of the same upload replaces it
        else pts.push(pt);
      });
      setHist(h);
    })();
    return () => { cancelled = true; };
  }, [code, grain, client, sample]);

  if (!item) return null;
  const vals = view.periods.map(p => (item.by[p] ? +item.by[p].pred_closing_balance : null));
  const acts = view.periods.map(p => (item.by[p] && item.by[p].actual_closing_balance != null ? +item.by[p].actual_closing_balance : null));
  const max = Math.max(1, ...vals.filter(v => v != null), ...acts.filter(v => v != null));
  const W = 560, H = 170, padL = 8, padB = 36, bw = Math.min(70, (W - padL) / Math.max(view.periods.length, 1) - 18);

  const spark = (pts) => {
    const ys = pts.flatMap(p => [p.pred, p.actual]).filter(v => v != null);
    if (pts.length < 2 || !ys.length) return <span style={{ fontSize: 11, color: 'var(--text-3)' }}>{pts.length === 1 ? 'first forecast of this period' : '—'}</span>;
    const lo = Math.min(...ys), hi = Math.max(...ys), sw = 150, sh = 30, sx = i => (i / (pts.length - 1)) * sw, sy = v => sh - 3 - ((v - lo) / Math.max(hi - lo, 1)) * (sh - 6);
    const line = pts.map((p, i) => `${i ? 'L' : 'M'}${sx(i).toFixed(1)},${sy(p.pred).toFixed(1)}`).join(' ');
    const act = pts.find(p => p.actual != null);
    return (
      <svg width={sw} height={sh} style={{ display: 'block' }}>
        {act && <line x1={0} x2={sw} y1={sy(act.actual)} y2={sy(act.actual)} stroke="#059669" strokeDasharray="3 3" strokeWidth={1} />}
        <path d={line} fill="none" stroke="var(--accent)" strokeWidth={1.6} />
        {pts.map((p, i) => <circle key={i} cx={sx(i)} cy={sy(p.pred)} r={2.2} fill="var(--accent)"><title>{`${lrUploadLabel(p.upload)} upload: ${fmtNum(p.pred)}`}</title></circle>)}
      </svg>
    );
  };

  return (
    <div onClick={onClose} style={{ position: 'fixed', inset: 0, background: 'rgba(17,24,39,.45)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24 }}>
      <div onClick={e => e.stopPropagation()} className="h-scroller" style={{ background: '#fff', borderRadius: 14, width: 'min(720px, 94vw)', maxHeight: '90vh', overflow: 'auto', boxShadow: '0 24px 64px rgba(0,0,0,.25)' }}>
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12, padding: '14px 18px', borderBottom: '1px solid var(--border)', position: 'sticky', top: 0, background: '#fff', zIndex: 3 }}>
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: 15, fontWeight: 700, color: 'var(--text)' }}>{item.isHV && <span style={{ color: 'var(--accent)' }}>★ </span>}{item.desc}</div>
            <div style={{ fontSize: 11, color: 'var(--text-3)', fontFamily: 'var(--mono)', marginTop: 2 }}>{item.code} · {LR_GRAINS.find(g => g.id === grain).label.toLowerCase()} forecast from the {lrUploadLabel(view.upload)} upload</div>
          </div>
          <button onClick={onClose} title="Close" style={{ flexShrink: 0, width: 30, height: 30, borderRadius: 7, border: '1px solid var(--border)', background: '#fff', cursor: 'pointer', color: 'var(--text-2)', fontSize: 15 }}>×</button>
        </div>
        <div style={{ padding: '16px 18px' }}>
          <svg viewBox={`0 0 ${W} ${H}`} style={{ width: '100%', display: 'block' }}>
            {view.periods.map((p, i) => {
              const slot = (W - padL) / view.periods.length, cx = padL + slot * i + slot / 2, v = vals[i], a = acts[i];
              const y = v => H - padB - (v / max) * (H - padB - 18);
              return (
                <g key={p}>
                  {v != null && <rect x={cx - bw / 2} y={y(v)} width={bw} height={H - padB - y(v)} rx={4} fill="rgba(79,70,229,.18)" stroke="var(--accent)" />}
                  {v != null && <text x={cx} y={y(v) - 5} textAnchor="middle" fontSize="11" fontWeight="700" fill="#111827" fontFamily="var(--mono)">{fmtNum(v)}</text>}
                  {a != null && <line x1={cx - bw / 2 - 4} x2={cx + bw / 2 + 4} y1={y(a)} y2={y(a)} stroke="#059669" strokeWidth={2.5} />}
                  <text x={cx} y={H - padB + 16} textAnchor="middle" fontSize="11" fontWeight="600" fill="#374151">{lrPeriodLabel(p, grain).name}</text>
                  <text x={cx} y={H - padB + 29} textAnchor="middle" fontSize="9.5" fill="#9CA3AF">{a != null ? `actual ${fmtNum(a)}` : 'forecast only'}</text>
                </g>
              );
            })}
          </svg>
          <div style={{ fontSize: 10.5, color: 'var(--text-3)', margin: '4px 0 16px' }}>Bars: predicted average closing balance, in units. Green line: actual, once every month of the period is in.</div>

          <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-2)', textTransform: 'uppercase', letterSpacing: '.05em', marginBottom: 6 }}>How the forecast changed</div>
          <div style={{ fontSize: 11, color: 'var(--text-3)', marginBottom: 8 }}>Each dot is one monthly upload that forecast the period, oldest on the left{sample ? ' (sample)' : ''}.</div>
          {hist == null ? <div style={{ fontSize: 12, color: 'var(--text-3)' }}>Loading…</div> : (
            <table style={{ borderCollapse: 'collapse', width: '100%' }}>
              <tbody>
                {view.periods.map(p => {
                  const pts = hist[p] || [];
                  const first = pts[0], last = pts[pts.length - 1];
                  return (
                    <tr key={p}>
                      <td style={{ padding: '6px 0', fontSize: 12, fontWeight: 600, width: 90, borderBottom: '1px solid #F3F4F6' }}>{lrPeriodLabel(p, grain).name}</td>
                      <td style={{ padding: '6px 0', borderBottom: '1px solid #F3F4F6' }}>{spark(pts)}</td>
                      <td style={{ padding: '6px 0', fontSize: 11, color: 'var(--text-2)', textAlign: 'right', fontFamily: 'var(--mono)', borderBottom: '1px solid #F3F4F6' }}>
                        {pts.length > 1 ? `${fmtNum(first.pred)} → ${fmtNum(last.pred)} over ${pts.length} uploads` : pts.length === 1 ? fmtNum(first.pred) : '—'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
window.LongRangePage = LongRangePage;
