/* Charts v2 — comprehensive, multi-period ready */

/* ===== DONUT ===== */
function ActionDonut({ data, mode = 'predicted' }) {
  const act = (d) => fcAction(d, mode);
  const deliver = data.filter(d => act(d) === 'Deliver').length;
  const ret = data.filter(d => act(d) === 'Return').length;
  const nc = data.filter(d => act(d) === 'No Change').length;
  const total = data.length || 1;
  const [hov, setHov] = React.useState(null);
  const segs = [
    { label: 'Deliver', count: deliver, color: '#059669', pct: deliver / total },
    { label: 'Return', count: ret, color: '#DC2626', pct: ret / total },
    { label: 'No Change', count: nc, color: '#D97706', pct: nc / total },
  ];
  const r = 56, cx = 72, cy = 72, sw = 17, circ = 2 * Math.PI * r;

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 28 }}>
      <svg width={144} height={144} viewBox="0 0 144 144" style={{ flexShrink: 0 }}>
        <circle cx={cx} cy={cy} r={r} fill="none" stroke="#F3F4F6" strokeWidth={sw} />
        {(() => { let acc = 0; return segs.map((s, i) => { const start = acc; acc += s.pct; if (s.pct < .005) return null; const len = s.pct * circ - 2; return <circle key={i} cx={cx} cy={cy} r={r} fill="none" stroke={s.color} strokeWidth={hov === i ? sw + 5 : sw} strokeLinecap="round" strokeDasharray={`${len} ${circ - len}`} strokeDashoffset={-(start * circ)} style={{ transition: 'stroke-width .2s, opacity .2s', cursor: 'pointer', opacity: hov != null && hov !== i ? .65 : 1, transform: 'rotate(-90deg)', transformOrigin: `${cx}px ${cy}px` }} onMouseEnter={() => setHov(i)} onMouseLeave={() => setHov(null)} />; }); })()}
        <text x={cx} y={cy - 1} textAnchor="middle" dominantBaseline="central" fill="var(--text)" fontSize="24" fontWeight="800" fontFamily="var(--mono)">{total}</text>
        <text x={cx} y={cy + 15} textAnchor="middle" fill="var(--text-3)" fontSize="9">items</text>
      </svg>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        {segs.map((s, i) => (
          <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 9, opacity: hov != null && hov !== i ? .65 : 1, transition: 'opacity .15s', cursor: 'pointer' }}
            onMouseEnter={() => setHov(i)} onMouseLeave={() => setHov(null)}>
            <div style={{ width: 11, height: 11, borderRadius: 3, background: s.color }}></div>
            <div><div style={{ fontSize: 11, color: 'var(--text-3)', fontWeight: 500 }}>{s.label}</div><div style={{ fontSize: 16, fontWeight: 700, fontFamily: 'var(--mono)' }}>{s.count} <span style={{ fontSize: 11, color: 'var(--text-3)', fontWeight: 400 }}>({Math.round(s.pct * 100)}%)</span></div></div>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ===== TOP N HORIZONTAL BARS ===== */
function TopItemsBar({ data, action, maxItems = 15, color, mode = 'predicted' }) {
  const items = data.filter(d => fcAction(d, mode) === action)
    .map(d => ({ ...d, _q: fcQty(d, mode) }))
    .sort((a, b) => b._q - a._q).slice(0, maxItems);
  const maxQ = items.length ? (items[0]._q || 1) : 1;
  const [hIdx, setHIdx] = React.useState(null);
  if (!items.length) return <div style={{ padding: 24, color: 'var(--text-3)', fontSize: 13, textAlign: 'center' }}>No {action.toLowerCase()} items</div>;
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
      {items.map((item, i) => (
        <div key={item.itemCode + i} style={{ display: 'flex', alignItems: 'center', gap: 0, opacity: hIdx != null && hIdx !== i ? .65 : 1, transition: 'opacity .12s', height: 26, cursor: 'default' }}
          onMouseEnter={() => setHIdx(i)} onMouseLeave={() => setHIdx(null)}>
          <div style={{ width: 130, fontSize: 11, color: 'var(--text-2)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontWeight: 450, paddingRight: 8, textAlign: 'right', flexShrink: 0 }} title={item.description}>{item.description}</div>
          <div style={{ flex: 1, height: 18, borderRadius: 4, background: '#F3F4F6', overflow: 'hidden' }}>
            <div style={{ height: '100%', borderRadius: 4, width: `${(item._q || 0) / maxQ * 100}%`, background: color, transition: 'width .4s ease' }}></div>
          </div>
          <div style={{ width: 54, fontSize: 11, fontFamily: 'var(--mono)', color: 'var(--text)', textAlign: 'right', fontWeight: 600, paddingLeft: 6, flexShrink: 0 }}>{Math.round(item._q || 0).toLocaleString()}</div>
        </div>
      ))}
    </div>
  );
}

/* ===== HV vs STANDARD STACKED BAR ===== */
function HVBreakdown({ data, allData, mode = 'predicted' }) {
  // Dormant = the Dormant Items page's list (a year or more with no movement or
  // an unchanged count, from the full actual history). It is an extra bar: a
  // dormant item is also counted in its High Value or Standard bar.
  const dormantCodes = React.useMemo(() => {
    let latest = null;
    (allData || []).forEach(d => { if (d.actualClosingBal != null && (!latest || d.period > latest)) latest = d.period; });
    if (!latest || !window.computeDormantRuns) return null;
    const r = window.computeDormantRuns(allData, latest);
    return new Set([...r.zeroTxn, ...r.constCount].map(x => x.code));
  }, [allData]);
  const groups = [{ label: 'High Value', items: data.filter(d => d.isHV) }, { label: 'Standard', items: data.filter(d => !d.isHV) }];
  if (dormantCodes) groups.push({ label: 'Dormant', items: data.filter(d => dormantCodes.has(d.itemCode)) });
  const actions = ['Deliver', 'No Change', 'Return'];
  const colors = { Deliver: '#059669', 'No Change': '#D97706', Return: '#DC2626' };
  const maxStack = Math.max(...groups.map(g => g.items.length), 1);
  const barW = 72, chartH = 130, padL = 44, padT = 8, padB = 28;
  const svgW = padL + groups.length * (barW + 40) + 20, svgH = padT + chartH + padB;

  return (
    <div>
      <svg width="100%" height={svgH} viewBox={`0 0 ${svgW} ${svgH}`} style={{ overflow: 'visible' }}>
        {[0, .5, 1].map((p, i) => { const y = padT + chartH - chartH * p; return <g key={i}><line x1={padL - 4} y1={y} x2={svgW - 10} y2={y} stroke="#F3F4F6" /><text x={padL - 8} y={y + 3.5} textAnchor="end" fontSize="9" fill="var(--text-3)" fontFamily="var(--mono)">{Math.round(maxStack * p)}</text></g>; })}
        {groups.map((g, gi) => {
          const counts = actions.map(a => g.items.filter(d => fcAction(d, mode) === a).length);
          let y = padT + chartH;
          const x = padL + 10 + gi * (barW + 50);
          // Decide which side the small-count callout lives on (outside the chart)
          const calloutSide = gi === 0 ? 'left' : 'right';
          return (
            <g key={gi}>
              {counts.map((c, ci) => {
                if (c === 0) return null;
                const trueH = (c / maxStack) * chartH;
                // Force a minimum visible height so tiny slivers (e.g. 9 of 460) are still discernible
                const h = Math.max(trueH, 4);
                y -= h;
                const yMid = y + h / 2;
                const showInside = h > 16;
                const calloutX = calloutSide === 'right' ? x + barW + 6 : x - 6;
                const calloutAnchor = calloutSide === 'right' ? 'start' : 'end';
                const lineX1 = calloutSide === 'right' ? x + barW : x - 5;
                const lineX2 = calloutSide === 'right' ? x + barW + 4 : x;
                return (
                  <g key={ci}>
                    <rect x={x} y={y} width={barW} height={h} rx={ci === 2 ? 5 : 0} fill={colors[actions[ci]]} opacity={.85} />
                    {showInside ? (
                      <text x={x + barW / 2} y={yMid + 4} textAnchor="middle" fontSize="11" fontWeight="700" fill="#fff" fontFamily="var(--mono)">{c}</text>
                    ) : (
                      <g>
                        <line x1={lineX1} y1={yMid} x2={lineX2} y2={yMid} stroke={colors[actions[ci]]} strokeWidth={1} />
                        <text x={calloutX} y={yMid + 3.5} textAnchor={calloutAnchor} fontSize="10" fontWeight="700" fill="var(--text)" fontFamily="var(--mono)">{c}</text>
                      </g>
                    )}
                  </g>
                );
              })}
              <text x={x + barW / 2} y={padT + chartH + 16} textAnchor="middle" fontSize="11" fill="var(--text-2)" fontWeight="500">{g.label}</text>
            </g>
          );
        })}
      </svg>
      <div style={{ display: 'flex', gap: 16, justifyContent: 'center', marginTop: 2 }}>
        {actions.map(a => <div key={a} style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 11, color: 'var(--text-2)' }}><div style={{ width: 10, height: 10, borderRadius: 3, background: colors[a] }}></div>{a}</div>)}
      </div>
    </div>
  );
}

/* ===== CLOSING BALANCE PORTFOLIO ===== */
function ClosingBalancePortfolio({ data, mode = 'predicted' }) {
  const isActual = mode === 'actual';
  const prev = data.reduce((s, d) => s + (d.prevClosingBal || 0), 0);
  const cur = data.reduce((s, d) => s + (fcBal(d, mode) || 0), 0);
  const max = Math.max(prev, cur, 1);
  const fmtK = v => v >= 1e6 ? (v/1e6).toFixed(1)+'M' : v >= 1e3 ? Math.round(v/1e3)+'K' : Math.round(v);
  const w = 420, h = 110;
  const curLabel = isActual ? 'Actual Closing' : 'Predicted Closing';
  const curColor = isActual ? '#F59E0B' : 'var(--accent)';
  return (
    <div>
      <div style={{ fontSize: 11, color: 'var(--text-3)', marginBottom: 10 }}>Aggregate previous vs {isActual ? 'actual' : 'predicted'} closing balance for all filtered items.</div>
      <svg width="100%" height={h} viewBox={`0 0 ${w} ${h}`}>
        <text x={8} y={14} fontSize="10" fill="var(--text-3)" fontWeight="500">Previous Closing</text>
        <rect x={8} y={20} width={(prev/max)*(w-100)} height={32} rx={6} fill="#D1D5DB" />
        <text x={(prev/max)*(w-100)+16} y={42} fontSize="14" fontWeight="700" fill="var(--text-2)" fontFamily="var(--mono)">{fmtK(prev)}</text>
        <text x={8} y={72} fontSize="10" fill="var(--text-3)" fontWeight="500">{curLabel}</text>
        <rect x={8} y={78} width={(cur/max)*(w-100)} height={32} rx={6} fill={curColor} opacity=".75" />
        <text x={(cur/max)*(w-100)+16} y={100} fontSize="14" fontWeight="700" fill={curColor} fontFamily="var(--mono)">{fmtK(cur)}</text>
      </svg>
    </div>
  );
}


/* ===== ACTION FLOW BETWEEN PERIODS ===== */
function ActionFlowSankey({ janData, febData, fromPeriod, toPeriod, mode = 'predicted' }) {
  const janMap = {};
  janData.forEach(d => { janMap[d.itemCode] = fcAction(d, mode); });

  const actions = ['Deliver', 'Return', 'No Change'];
  const colors  = { Deliver: '#059669', Return: '#DC2626', 'No Change': '#D97706' };
  const bgLight  = { Deliver: 'rgba(5,150,105,.07)', Return: 'rgba(220,38,38,.06)', 'No Change': 'rgba(217,119,6,.07)' };
  const fmtP = p => { if (!p) return ''; const [y, m] = p.split('-'); const ns = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec']; return `${ns[parseInt(m)-1]} ${y}`; };

  // Build one group per "from" action: total + breakdown of where they went
  const groups = actions.map(from => {
    const total = janData.filter(d => fcAction(d, mode) === from).length;
    const breakdown = actions.map(to => ({
      to,
      count: febData.filter(d => janMap[d.itemCode] === from && fcAction(d, mode) === to).length,
      stayed: from === to,
    }));
    return { from, total, breakdown };
  }).filter(g => g.total > 0);

  const maxTotal = Math.max(...groups.map(g => g.total), 1);
  const totalChanged = groups.reduce((s, g) => s + g.breakdown.filter(b => !b.stayed).reduce((ss, b) => ss + b.count, 0), 0);
  const totalItems = groups.reduce((s, g) => s + g.total, 0);

  const fromLabel = fmtP(fromPeriod) || 'From';
  const toLabel   = fmtP(toPeriod)   || 'To';

  return (
    <div>
      {/* Summary line */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginBottom: 16, flexWrap: 'wrap' }}>
        <div style={{ fontSize: 12, color: 'var(--text-3)' }}>
          Items in <strong style={{ color: 'var(--text-2)' }}>{fromLabel}</strong> and where their forecast action moved to in <strong style={{ color: 'var(--text-2)' }}>{toLabel}</strong>
        </div>
        <div style={{ marginLeft: 'auto', display: 'flex', gap: 12 }}>
          <div style={{ textAlign: 'center' }}>
            <div style={{ fontSize: 18, fontWeight: 800, fontFamily: 'var(--mono)', color: totalChanged > 0 ? '#D97706' : '#059669', lineHeight: 1 }}>{totalChanged}</div>
            <div style={{ fontSize: 10, color: 'var(--text-3)', fontWeight: 600 }}>changed action</div>
          </div>
          <div style={{ textAlign: 'center' }}>
            <div style={{ fontSize: 18, fontWeight: 800, fontFamily: 'var(--mono)', color: 'var(--text)', lineHeight: 1 }}>{totalItems - totalChanged}</div>
            <div style={{ fontSize: 10, color: 'var(--text-3)', fontWeight: 600 }}>stayed same</div>
          </div>
        </div>
      </div>

      {/* Column headers */}
      <div style={{ display: 'grid', gridTemplateColumns: '110px 1fr', gap: 12, marginBottom: 6, paddingLeft: 4 }}>
        <div style={{ fontSize: 10, fontWeight: 700, color: 'var(--text-3)', textTransform: 'uppercase', letterSpacing: '.05em' }}>In {fromLabel}</div>
        <div style={{ fontSize: 10, fontWeight: 700, color: 'var(--text-3)', textTransform: 'uppercase', letterSpacing: '.05em' }}>Moved to in {toLabel}</div>
      </div>

      {/* One row per "from" action */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        {groups.map(g => {
          const stayedCount   = g.breakdown.find(b => b.stayed)?.count || 0;
          const changedCount  = g.total - stayedCount;
          const changedParts  = g.breakdown.filter(b => !b.stayed && b.count > 0);
          return (
            <div key={g.from} style={{ background: bgLight[g.from], borderRadius: 10, padding: '12px 14px', border: `1px solid ${colors[g.from]}22` }}>
              {/* Row header */}
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
                <span style={{ fontSize: 13, fontWeight: 700, color: colors[g.from], minWidth: 80 }}>{g.from}</span>
                <span style={{ fontSize: 12, color: 'var(--text-2)', fontFamily: 'var(--mono)', fontWeight: 600 }}>{g.total} items</span>
                {changedCount > 0
                  ? <span style={{ fontSize: 11, color: '#D97706', fontWeight: 600, background: 'rgba(217,119,6,.1)', padding: '2px 8px', borderRadius: 5 }}>⇌ {changedCount} changed</span>
                  : <span style={{ fontSize: 11, color: '#059669', fontWeight: 600, background: 'rgba(5,150,105,.1)', padding: '2px 8px', borderRadius: 5 }}>✓ all stayed</span>}
              </div>

              {/* Stacked proportion bar */}
              <div style={{ display: 'flex', height: 30, borderRadius: 6, overflow: 'hidden', width: `${(g.total / maxTotal) * 100}%`, minWidth: 60, marginBottom: 8 }}>
                {g.breakdown.filter(b => b.count > 0).map(b => {
                  const pct = (b.count / g.total) * 100;
                  return (
                    <div key={b.to} title={`${b.count} items → ${b.to}`}
                      style={{ width: `${pct}%`, background: colors[b.to], opacity: b.stayed ? 0.9 : 0.65,
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                        borderLeft: b.stayed ? 'none' : '2px solid rgba(255,255,255,0.4)',
                        transition: 'width .3s' }}>
                      {pct >= 6 && <span style={{ fontSize: 11, fontWeight: 800, color: '#fff', fontFamily: 'var(--mono)' }}>{b.count}</span>}
                    </div>
                  );
                })}
              </div>

              {/* Breakdown pills */}
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {g.breakdown.filter(b => b.count > 0).map(b => (
                  <span key={b.to} style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 11, fontWeight: 600,
                    color: colors[b.to], background: '#fff', border: `1px solid ${colors[b.to]}33`,
                    padding: '3px 9px', borderRadius: 20 }}>
                    {b.stayed
                      ? <span title="Same action as before">↺ Stayed {b.to}</span>
                      : <span>→ {b.to}</span>}
                    <span style={{ fontFamily: 'var(--mono)', fontWeight: 800 }}>{b.count}</span>
                    <span style={{ color: 'var(--text-3)', fontWeight: 400 }}>({Math.round(b.count / g.total * 100)}%)</span>
                  </span>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ===== BALANCE SCATTER ===== */
function BalanceScatter({ data }) {
  const items = data.filter(d => d.prevClosingBal != null && d.predictedClosingBal != null && (d.prevClosingBal > 0 || d.predictedClosingBal > 0));
  const maxVal = Math.max(...items.map(d => Math.max(d.prevClosingBal, d.predictedClosingBal)), 100);
  const w = 760, h = 360, pad = 50;
  const [hd, setHd] = React.useState(null);
  const ac = (a) => a === 'Deliver' ? '#059669' : a === 'Return' ? '#DC2626' : '#D97706';
  return (
    <div style={{ position: 'relative' }}>
      <div style={{ fontSize: 11, color: 'var(--text-3)', marginBottom: 8 }}>Each dot = one item. Above diagonal = balance increase (deliver). Below = decrease (return).</div>
      <svg width="100%" height={h + 20} viewBox={`0 0 ${w + 20} ${h + 20}`}>
        <line x1={pad} y1={10} x2={pad} y2={h - 4} stroke="#E5E7EB" /><line x1={pad} y1={h - 4} x2={w + 10} y2={h - 4} stroke="#E5E7EB" />
        <line x1={pad} y1={h - 4} x2={w - 10} y2={14} stroke="#E5E7EB" strokeDasharray="4,4" />
        <text x={w / 2 + pad / 2} y={h + 16} textAnchor="middle" fontSize="10" fill="var(--text-3)">Previous Balance</text>
        <text x={14} y={h / 2} textAnchor="middle" fontSize="10" fill="var(--text-3)" transform={`rotate(-90,14,${h / 2})`}>Predicted</text>
        {items.slice(0, 200).map((it, i) => {
          const x = pad + (it.prevClosingBal / maxVal) * (w - pad - 20);
          const y = h - 4 - (it.predictedClosingBal / maxVal) * (h - 18);
          return <circle key={i} cx={x} cy={y} r={hd === i ? 6 : it.isHV ? 4.5 : 3} fill={ac(it.predictedAction)} opacity={hd === i ? 1 : .4} style={{ transition: 'r .12s', cursor: 'pointer' }} onMouseEnter={() => setHd(i)} onMouseLeave={() => setHd(null)} />;
        })}
      </svg>
      {hd != null && items[hd] && <div style={{ position: 'absolute', top: 8, right: 8, background: '#fff', border: '1px solid var(--border)', borderRadius: 10, padding: '10px 14px', fontSize: 11, boxShadow: '0 4px 16px rgba(0,0,0,.08)', maxWidth: 200, zIndex: 5 }}>
        <div style={{ fontWeight: 700, marginBottom: 3 }}>{items[hd].description}</div>
        <div style={{ color: 'var(--text-3)' }}>Prev: {Math.round(items[hd].prevClosingBal).toLocaleString()} → Pred: {Math.round(items[hd].predictedClosingBal).toLocaleString()}</div>
      </div>}
    </div>
  );
}

/* ===== MODEL ACCURACY TABLE — wired to real MAPE summary ===== */
function ModelAccuracyTable({ periodGroups, modelLabel, allData, metric = 'mape', selected, onPick }) {
  const isApe = metric === 'ape';
  const metricLabel = isApe ? 'APE' : 'MAPE';
  // Per-period APE = mean of that month's individual item forecast errors (all
  // items + HV items). MAPE mode keeps the model's reported MAPE_Summary values.
  const apeByPeriod = React.useMemo(() => {
    const m = {};
    (allData || []).forEach(d => { if (d.ape == null) return; const k = d.period; if (!m[k]) m[k] = { all: [], hv: [] }; m[k].all.push(d.ape); if (d.isHV) m[k].hv.push(d.ape); });
    const out = {};
    Object.keys(m).forEach(k => { const a = m[k].all, h = m[k].hv; out[k] = { all: a.length ? a.reduce((s, v) => s + v, 0) / a.length : null, hv: h.length ? h.reduce((s, v) => s + v, 0) / h.length : null }; });
    return out;
  }, [allData]);
  // Filter to Monthly only — quarterly/half-yearly not used in this app
  const mapeData = (window.__MAPE_SUMMARY || []).filter(r => (r.model || '').toLowerCase().startsWith('month'));
  // Tighter cell sizing + smaller font so the table can fit a long list of
  // periods at the height of the chart next to it on Model Accuracy.
  const thS = { padding: '6px 10px', textAlign: 'left', fontSize: 10, fontWeight: 600, color: 'var(--text-2)', textTransform: 'uppercase', letterSpacing: '.06em', borderBottom: '2px solid var(--border)', background: '#FAFBFC', whiteSpace: 'nowrap', position: 'sticky', top: 0, zIndex: 1 };
  const tdS = { padding: '6px 10px', fontSize: 11, borderBottom: '1px solid #F3F4F6', whiteSpace: 'nowrap' };
  const mapeColor = (v) => v == null ? 'var(--text-3)' : v > 100 ? '#DC2626' : v > 50 ? '#D97706' : '#059669';

  // Latest month first (client asked) — sort a copy, the summary itself stays
  // oldest-first for the charts that read it.
  const rows = (mapeData.length > 0 ? mapeData : periodGroups.map(pg => ({
    period: pg.period, model: modelLabel || 'Forecast',
    mapeAll: null, mapeHV: null,
    itemsPredicted: pg.data.length,
    itemsDeliver: pg.data.filter(d => d.predictedAction === 'Deliver').length,
    itemsReturn: pg.data.filter(d => d.predictedAction === 'Return').length,
    tier: '—',
  }))).slice().sort((a, b) => String(b.period).localeCompare(String(a.period)));

  return (
    <div>
      <div style={{ fontSize: 11, color: 'var(--text-3)', marginBottom: 10 }}>
        {isApe
          ? 'Average APE (absolute % error) of each month’s individual item forecasts — all items and HV. Lower = better.'
          : 'Model accuracy summary from the MAPE_Summary sheet. Lower MAPE = better accuracy.'}
        {onPick && ' Click a month to see its outliers at the top.'}
      </div>
      {/* Both axes scroll. Height is matched to the Portfolio chart next to
          us (~340px usable: SVG padT 14 + cH 280 + padB 44 + chrome). */}
      <div className="h-scroller" style={{ borderRadius: 10, border: '1px solid var(--border)', maxHeight: 348, overflowY: 'auto' }}>
        <table style={{ borderCollapse: 'collapse', minWidth: '100%' }}>
          <thead>
            <tr>
              <th style={thS}>Period</th>
              <th style={thS}>Model</th>
              <th style={{ ...thS, textAlign: 'right' }}>{metricLabel} All (%)</th>
              <th style={{ ...thS, textAlign: 'right' }}>{metricLabel} HV (%)</th>
              <th style={{ ...thS, textAlign: 'right' }}>Predicted</th>
              <th style={{ ...thS, textAlign: 'right' }}>Deliver</th>
              <th style={{ ...thS, textAlign: 'right' }}>Return</th>
              <th style={thS}>Tier</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => {
              const ap = apeByPeriod[r.period];
              const eAll = isApe ? (ap ? ap.all : null) : r.mapeAll;
              const eHV = isApe ? (ap ? ap.hv : null) : r.mapeHV;
              return (
              <tr key={i} onClick={onPick && ap ? () => onPick(r.period) : undefined}
                style={{ cursor: onPick && ap ? 'pointer' : 'default', background: selected === r.period ? 'rgba(79,70,229,.06)' : 'transparent' }}>
                <td style={{ ...tdS, fontFamily: 'var(--mono)', fontWeight: 700, color: selected === r.period ? 'var(--accent)' : undefined }}>{r.period}</td>
                <td style={{ ...tdS, fontWeight: 500 }}>{r.model}</td>
                <td style={{ ...tdS, textAlign: 'right', fontFamily: 'var(--mono)', fontWeight: 700, color: mapeColor(eAll) }}>
                  {eAll != null ? eAll.toFixed(1) + '%' : '—'}
                </td>
                <td style={{ ...tdS, textAlign: 'right', fontFamily: 'var(--mono)', fontWeight: 700, color: mapeColor(eHV) }}>
                  {eHV != null ? eHV.toFixed(1) + '%' : '—'}
                </td>
                <td style={{ ...tdS, textAlign: 'right', fontFamily: 'var(--mono)', fontWeight: 600 }}>{r.itemsPredicted ?? '—'}</td>
                <td style={{ ...tdS, textAlign: 'right', fontFamily: 'var(--mono)', fontWeight: 600, color: '#059669' }}>{r.itemsDeliver ?? '—'}</td>
                <td style={{ ...tdS, textAlign: 'right', fontFamily: 'var(--mono)', fontWeight: 600, color: '#DC2626' }}>{r.itemsReturn ?? '—'}</td>
                <td style={tdS}>{r.tier}</td>
              </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* ===== APE OUTLIERS — which items pull a month's average APE up =====
   A month's APE is the plain average of its item errors, so one item whose
   actual balance fell to 2 (a 30-unit miss = 1500%) can outweigh 70 good
   ones. Pick a target average; the items with the largest errors are left out
   one by one until the rest meet it, and are listed as the outliers. The
   "Across all months" view runs the same rule on every month and lists the
   items that keep coming up, with a search for any one item. */
function apeOutliersOf(rows, target) {
  const s = rows.slice().sort((a, b) => b.ape - a.ape);
  const n = s.length;
  if (!n) return null;
  const total = s.reduce((t, d) => t + d.ape, 0);
  let sum = total, k = 0;
  while (k < n - 1 && sum / (n - k) > target) { sum -= s[k].ape; k++; }
  const asc = s.map(d => d.ape).reverse();
  const median = n % 2 ? asc[(n - 1) / 2] : (asc[n / 2 - 1] + asc[n / 2]) / 2;
  return { n, avg: total / n, after: sum / (n - k), k, out: s.slice(0, k), share: total ? (total - sum) / total * 100 : 0, median, total };
}

/* Which way an outlier missed: the actual came in above the forecast (+, the
   forecast was too low) or below it (−, the forecast was too high). */
function apeDirOf(d) {
  if (d.actualClosingBal == null || d.predictedClosingBal == null) return 'flat';
  const g = d.actualClosingBal - d.predictedClosingBal;
  return g > 0 ? 'up' : g < 0 ? 'down' : 'flat';
}
const APE_DIR = {
  up: { sign: '+', word: 'above', label: 'Actual above forecast', color: '#1D4ED8', bg: '#EFF6FF', border: '#BFDBFE' },
  down: { sign: '−', word: 'below', label: 'Actual below forecast', color: '#B91C1C', bg: '#FEF2F2', border: '#FECACA' },
  flat: { sign: '', word: 'on', label: 'On forecast', color: '#4B5563', bg: '#F3F4F6', border: '#E5E7EB' },
};

function ApeOutliers({ allData, month, onMonth }) {
  const [seg, setSeg] = React.useState('hv'); // hv | all
  const [target, setTarget] = React.useState(15);
  const [targetText, setTargetText] = React.useState('15');
  const [view, setView] = React.useState('month'); // month | months
  const [q, setQ] = React.useState('');
  const [span, setSpan] = React.useState(0); // across-months window: the last N months; 0 = every month
  React.useEffect(() => { if (month) setView('month'); }, [month]); // a month clicked in the APE Summary table or a month chip

  const rows = React.useMemo(() => (allData || []).filter(d => d.ape != null && (seg === 'all' || d.isHV)), [allData, seg]);
  const months = React.useMemo(() => [...new Set((allData || []).filter(d => d.ape != null).map(d => d.period))].sort().reverse(), [allData]);
  const m = months.includes(month) ? month : months[0];

  // The outlier rule run on every month, then gathered per item.
  const byMonth = React.useMemo(() => {
    const g = {};
    rows.forEach(d => { (g[d.period] || (g[d.period] = [])).push(d); });
    const out = {};
    Object.keys(g).forEach(p => { out[p] = apeOutliersOf(g[p], target); });
    return out;
  }, [rows, target]);
  const res = byMonth[m] || null;
  const win = React.useMemo(() => new Set(span ? months.slice(0, span) : months), [months, span]);

  const items = React.useMemo(() => {
    const it = {};
    rows.forEach(d => {
      if (!win.has(d.period)) return;
      const x = it[d.itemCode] || (it[d.itemCode] = { code: d.itemCode, desc: d.description || d.itemCode, isHV: d.isHV, checked: 0, hits: [] });
      x.checked++;
    });
    Object.entries(byMonth).forEach(([p, r]) => win.has(p) && (r ? r.out : []).forEach(d => it[d.itemCode].hits.push({ p, ape: d.ape, dir: apeDirOf(d) })));
    return Object.values(it).map(x => {
      x.hits.sort((a, b) => (a.p < b.p ? 1 : -1));
      x.avg = x.hits.length ? x.hits.reduce((s, h) => s + h.ape, 0) / x.hits.length : null;
      x.worst = x.hits.length ? Math.max(...x.hits.map(h => h.ape)) : null;
      x.up = x.hits.filter(h => h.dir === 'up').length;
      x.down = x.hits.filter(h => h.dir === 'down').length;
      return x;
    });
  }, [rows, byMonth, win]);
  const itemByCode = React.useMemo(() => Object.fromEntries(items.map(x => [x.code, x])), [items]);
  const across = React.useMemo(() => {
    const s = q.trim().toLowerCase();
    // An exact item code (typed, or from the "Outlier in" link) shows only that item.
    const exact = s && items.filter(x => x.code.toLowerCase() === s);
    const a = !s ? items.filter(x => x.hits.length) : exact.length ? exact : items.filter(x => (x.desc + ' ' + x.code).toLowerCase().includes(s));
    return a.slice().sort((x, y) => y.hits.length - x.hits.length || (y.avg || 0) - (x.avg || 0) || (x.desc < y.desc ? -1 : 1));
  }, [items, q]);
  const repeat = items.filter(x => x.hits.length >= 2).length;
  const ever = items.filter(x => x.hits.length).length;
  const top = items.reduce((b, x) => (!b || x.hits.length > b.hits.length ? x : b), null);

  const fmtPct = v => (v == null ? '—' : (v >= 100 ? Math.round(v).toLocaleString('en-US') : v.toFixed(1)) + '%');
  const fmtN = v => (v == null ? '—' : Math.round(v).toLocaleString('en-US'));
  const NS = ['', 'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const monLabel = p => { const [y, mo] = String(p || '').split('-'); return (NS[parseInt(mo)] || mo) + ' ' + y; };
  const monShort = p => { const [y, mo] = String(p || '').split('-'); return (NS[parseInt(mo)] || mo) + " '" + String(y).slice(2); };
  const col = v => (v > 100 ? '#DC2626' : v > 50 ? '#D97706' : '#059669');
  const pill = active => ({ padding: '4px 11px', borderRadius: 7, fontSize: 11.5, fontWeight: 600, cursor: 'pointer', fontFamily: 'var(--font)', border: '1px solid', borderColor: active ? 'var(--accent)' : 'var(--border)', background: active ? 'rgba(79,70,229,.06)' : '#fff', color: active ? 'var(--accent)' : 'var(--text-2)' });
  // A blank or 0 entry goes back to the last target instead of dropping almost every item.
  const setT = v => { const n = Math.round(Number(v)); const x = n >= 1 ? Math.min(500, n) : target; setTarget(x); setTargetText(String(x)); };
  const label = { fontSize: 10, fontWeight: 600, color: 'var(--text-3)', textTransform: 'uppercase', letterSpacing: '.06em' };
  const stat = (title, value, sub, color) => (
    <div style={{ flex: '1 1 0', minWidth: 150, background: '#FAFBFC', border: '1px solid var(--border)', borderRadius: 10, padding: '10px 14px' }}>
      <div style={label}>{title}</div>
      <div style={{ fontSize: 22, fontWeight: 700, fontFamily: 'var(--mono)', color: color || 'var(--text)', marginTop: 4 }}>{value}</div>
      <div style={{ fontSize: 11, color: 'var(--text-3)', marginTop: 2 }}>{sub}</div>
    </div>
  );
  const th = a => ({ padding: '7px 10px', textAlign: a || 'left', fontSize: 10, fontWeight: 600, color: 'var(--text-2)', textTransform: 'uppercase', letterSpacing: '.05em', borderBottom: '2px solid var(--border)', background: '#FAFBFC', whiteSpace: 'nowrap', position: 'sticky', top: 0, zIndex: 1 });
  const td = a => ({ padding: '7px 10px', textAlign: a || 'left', fontSize: 11.5, borderBottom: '1px solid #F3F4F6', whiteSpace: 'nowrap' });
  const itemCell = (code, desc, isHV) => (
    <td style={{ ...td(), whiteSpace: 'normal', minWidth: 180 }}>
      <div style={{ fontWeight: 600, color: 'var(--text)', fontSize: 12 }}>{isHV && <span style={{ color: 'var(--accent)' }}>★ </span>}{desc}</div>
      <div style={{ fontSize: 10, color: 'var(--text-3)', fontFamily: 'var(--mono)' }}>{code}</div>
    </td>
  );
  const whyOf = d => {
    const p = d.prevClosingBal, f = d.predictedClosingBal, a = d.actualClosingBal;
    const miss = f != null && a != null ? Math.abs(f - a) : null;
    let why = `Missed by ${fmtN(miss)} units`;
    if (a != null && a < 0 && a >= -20) why = `Actual is ${fmtN(a)}, just below zero, so a ${fmtN(miss)}-unit miss reads as ${fmtPct(d.ape)}`;
    else if (a != null && a < 0) why = `Actual is ${fmtN(a)}, below zero, forecast expected ${fmtN(f)}`;
    else if (a != null && a <= 20) why = `Actual only ${fmtN(a)}, so a ${fmtN(miss)}-unit miss reads as ${fmtPct(d.ape)}`;
    else if (p != null && f != null && a != null) {
      // Compare what the balance did (prev to actual) with what the forecast said (prev to pred).
      // A change within 10% of the largest of the three (at least 2 units) counts as "no change".
      const tol = Math.max(2, 0.1 * Math.max(Math.abs(p), Math.abs(f), Math.abs(a)));
      const mv = a - p, fm = f - p;
      const aFlat = Math.abs(mv) <= tol, fFlat = Math.abs(fm) <= tol;
      const fWord = `a ${fm > 0 ? 'rise' : 'drop'} to ${fmtN(f)}`;
      if (aFlat && !fFlat) why = (Math.round(mv) === 0 ? `Balance stayed at ${fmtN(a)}` : `Balance barely moved, ${fmtN(p)} to ${fmtN(a)}`) + `, forecast expected ${fWord}`;
      else if (!aFlat && fFlat) why = `Balance ${mv > 0 ? 'rose' : 'fell'} from ${fmtN(p)} to ${fmtN(a)}, a ${mv > 0 ? 'delivery' : 'return'} the forecast did not expect`;
      else if (!aFlat && (mv > 0) !== (fm > 0)) why = `Forecast expected ${fWord}, balance ${mv > 0 ? 'rose' : 'fell'} to ${fmtN(a)} instead`;
      else if (!aFlat) why = `Balance ${mv > 0 ? 'rose' : 'fell'} from ${fmtN(p)} to ${fmtN(a)}, forecast expected ${fmtN(f)}`;
    }
    return { miss, why };
  };
  const segName = seg === 'hv' ? 'high-value' : '';
  const nItems = n => (segName ? `${n} ${segName} items` : `${n} items`);
  const nMonths = Object.keys(byMonth).filter(p => win.has(p)).length;
  const winMonths = months.filter(p => win.has(p));
  const winText = winMonths.length ? `${monShort(winMonths[winMonths.length - 1])} to ${monShort(winMonths[0])}` : '';
  const r0 = v => (v == null ? '' : Math.round(v));
  const signed = v => (v == null ? '—' : (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(Math.round(v)).toLocaleString('en-US'));
  const legend = (
    <div style={{ display: 'flex', gap: 14, alignItems: 'center', flexWrap: 'wrap', fontSize: 11, color: 'var(--text-2)', marginBottom: 8 }}>
      {['up', 'down'].map(k => (
        <span key={k} style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          <span style={{ border: `1px solid ${APE_DIR[k].border}`, background: APE_DIR[k].bg, color: APE_DIR[k].color, borderRadius: 5, padding: '0 6px', fontWeight: 700, fontFamily: 'var(--mono)' }}>{APE_DIR[k].sign}</span>
          {APE_DIR[k].label}{k === 'up' ? ' (forecast too low)' : ' (forecast too high)'}
        </span>
      ))}
    </div>
  );
  const exportCsv = () => {
    if (view === 'month') {
      if (!res) return;
      const head = ['Month', 'Item Code', 'Item', 'High Value', 'Prev Bal', 'Pred. Bal', 'Actual Bal', 'Actual minus Pred.', 'Direction', 'APE %', 'Share of Month Error %', 'Outlier Months', 'Why'];
      const body = res.out.map(d => {
        const w = whyOf(d), x = itemByCode[d.itemCode];
        return [m, d.itemCode, d.description, d.isHV ? 'Yes' : 'No', r0(d.prevClosingBal), r0(d.predictedClosingBal), r0(d.actualClosingBal),
          d.actualClosingBal != null && d.predictedClosingBal != null ? r0(d.actualClosingBal - d.predictedClosingBal) : '', APE_DIR[apeDirOf(d)].label,
          d.ape.toFixed(1), (res.total ? d.ape / res.total * 100 : 0).toFixed(1), x ? `${x.hits.length} of ${x.checked}` : '', w.why];
      });
      const note = `Target APE ${target}%. ${monLabel(m)}, ${nItems(res.n)}: average APE ${res.avg.toFixed(1)}%, without these ${res.k} outliers ${res.after.toFixed(1)}%, median ${res.median.toFixed(1)}%.`;
      downloadCsv([[note], head, ...body], `ape_outliers_${m}_${seg}_target${target}.csv`);
    } else {
      const head = ['Item Code', 'Item', 'High Value', 'Months as Outlier', 'Months Actual Above Forecast', 'Months Actual Below Forecast', 'Months with Actuals', 'Outlier Months (APE %, actual vs forecast)', 'Avg APE When Outlier %', 'Worst APE %'];
      const body = across.map(x => [x.code, x.desc, x.isHV ? 'Yes' : 'No', x.hits.length, x.up, x.down, x.checked, x.hits.map(h => `${h.p} (${Math.round(h.ape)}%, ${APE_DIR[h.dir].word})`).join('; '),
        x.avg == null ? '' : x.avg.toFixed(1), x.worst == null ? '' : x.worst.toFixed(1)]);
      const note = `Target APE ${target}%, ${segName || 'all'} items. Outliers found month by month with the same rule, ${nMonths} months with actuals (${winText}).`;
      downloadCsv([[note], head, ...body], `repeat_outliers_${seg}_target${target}${q.trim() ? '_search' : ''}.csv`);
    }
  };

  if (!months.length) return <div style={{ fontSize: 12, color: 'var(--text-3)', padding: 12 }}>No month has actuals yet.</div>;

  return (
    <div>
      {/* Target APE: the one number everything here depends on, so it gets the colour. */}
      <div style={{ display: 'flex', gap: 14, alignItems: 'center', flexWrap: 'wrap', marginBottom: 12, padding: '10px 14px', borderRadius: 10, background: 'rgba(79,70,229,.07)', border: '1.5px solid var(--accent)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span style={{ fontSize: 12, fontWeight: 800, color: 'var(--accent)', textTransform: 'uppercase', letterSpacing: '.06em' }}>Target APE</span>
          <div style={{ display: 'flex', alignItems: 'center', background: 'var(--accent)', borderRadius: 9, padding: '2px 10px 2px 4px', boxShadow: '0 2px 8px rgba(79,70,229,.25)' }}>
            <input value={targetText} onChange={e => setTargetText(e.target.value.replace(/[^0-9]/g, ''))} onBlur={e => setT(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter') setT(e.currentTarget.value); }} aria-label="Target APE"
              style={{ width: 56, padding: '4px', border: 'none', outline: 'none', background: 'transparent', fontSize: 24, fontWeight: 800, fontFamily: 'var(--mono)', color: '#fff', textAlign: 'right' }} />
            <span style={{ fontSize: 20, fontWeight: 800, color: '#fff' }}>%</span>
          </div>
        </div>
        <div style={{ display: 'flex', gap: 6 }}>
          {[10, 15, 20, 30, 50].map(v => (
            <button key={v} onClick={() => setT(v)} style={{ ...pill(target === v), fontSize: 12.5, padding: '5px 12px', background: target === v ? 'var(--accent)' : '#fff', color: target === v ? '#fff' : 'var(--text-2)' }}>{v}%</button>
          ))}
        </div>
        <span style={{ fontSize: 11.5, color: 'var(--text-2)' }}>The items with the largest error are set aside until the rest average {target}% or less.</span>
      </div>

      <div style={{ display: 'flex', gap: 16, alignItems: 'center', flexWrap: 'wrap', marginBottom: 12 }}>
        <div style={{ display: 'flex', gap: 6 }}>
          <button onClick={() => setView('month')} style={pill(view === 'month')}>One month</button>
          <button onClick={() => setView('months')} style={pill(view === 'months')}>Across all months</button>
        </div>
        {view === 'month' ? (
          <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
            <span style={label}>Month</span>
            <select value={m} onChange={e => onMonth(e.target.value)} style={{ padding: '4px 8px', borderRadius: 7, border: '1px solid var(--border)', fontSize: 12, fontFamily: 'var(--font)', fontWeight: 600, color: 'var(--text)', background: '#fff' }}>
              {months.map(p => <option key={p} value={p}>{monLabel(p)}</option>)}
            </select>
          </div>
        ) : (
          <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
            <input value={q} onChange={e => setQ(e.target.value)} placeholder="Search an item code or name…"
              style={{ width: 230, padding: '5px 10px', borderRadius: 7, border: '1px solid var(--border)', fontSize: 12, fontFamily: 'var(--font)', outline: 'none' }} />
            {q && <button onClick={() => setQ('')} style={pill(false)}>Clear</button>}
            <span style={{ ...label, marginLeft: 10 }}>Months</span>
            <input type="range" min={1} max={months.length} value={span || months.length} onChange={e => { const v = +e.target.value; setSpan(v >= months.length ? 0 : v); }}
              aria-label="How many recent months to check" style={{ width: 150, accentColor: 'var(--accent)' }} />
            <span style={{ fontSize: 11.5, fontWeight: 600, color: 'var(--text-2)', fontFamily: 'var(--mono)' }}>{span ? `last ${span}` : 'all'} · {winText}</span>
          </div>
        )}
        <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
          <span style={label}>Items</span>
          <button onClick={() => setSeg('hv')} style={pill(seg === 'hv')}>★ High-value</button>
          <button onClick={() => setSeg('all')} style={pill(seg === 'all')}>All</button>
        </div>
        <button onClick={exportCsv} disabled={view === 'month' ? !res || !res.k : !across.length}
          style={{ ...pill(false), marginLeft: 'auto', color: 'var(--accent)', borderColor: 'var(--accent)' }}>Download CSV</button>
      </div>

      {view === 'month' && (!res ? <div style={{ fontSize: 12, color: 'var(--text-3)', padding: 12 }}>No {segName ? segName + ' ' : ''}items with actuals in {monLabel(m)}.</div> : (
        <>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 12 }}>
            {stat('Average APE', fmtPct(res.avg), `${monLabel(m)}, ${nItems(res.n)}`, col(res.avg))}
            {stat(`Without ${res.k} outlier${res.k === 1 ? '' : 's'}`, fmtPct(res.after), res.k ? `the other ${res.n - res.k} items` : `already at or under ${target}%`, col(res.after))}
            {stat('Median APE', fmtPct(res.median), 'half the items are within this', col(res.median))}
            {stat('Outliers’ share of error', res.k ? fmtPct(res.share) : '—', res.k ? `${res.k} of ${res.n} items (${(res.k / res.n * 100).toFixed(0)}%)` : 'no outliers at this target', res.share > 50 ? '#DC2626' : 'var(--text)')}
          </div>
          {res.k > 0 && legend}
          {res.k > 0 && (
            <div className="h-scroller" style={{ border: '1px solid var(--border)', borderRadius: 10, maxHeight: 360, overflow: 'auto' }}>
              <table style={{ borderCollapse: 'collapse', width: '100%' }}>
                <thead>
                  <tr>
                    <th style={th()}>Outlier item</th>
                    <th style={th('right')}>Prev bal</th>
                    <th style={th('right')}>Pred. bal</th>
                    <th style={th('right')}>Actual bal</th>
                    <th style={th('right')} title="Actual balance minus predicted balance">Actual vs pred.</th>
                    <th style={th('right')}>APE</th>
                    <th style={th()}>Share of the month's error</th>
                    <th style={th('right')}>Outlier in</th>
                    <th style={th()}>Why the % is high</th>
                  </tr>
                </thead>
                <tbody>
                  {res.out.map(d => {
                    const w = whyOf(d), x = itemByCode[d.itemCode];
                    const sh = res.total ? d.ape / res.total * 100 : 0;
                    return (
                      <tr key={d.itemCode}>
                        {itemCell(d.itemCode, d.description, d.isHV)}
                        <td style={{ ...td('right'), fontFamily: 'var(--mono)', color: 'var(--text-2)' }}>{fmtN(d.prevClosingBal)}</td>
                        <td style={{ ...td('right'), fontFamily: 'var(--mono)', fontWeight: 700 }}>{fmtN(d.predictedClosingBal)}</td>
                        <td style={{ ...td('right'), fontFamily: 'var(--mono)' }}>{fmtN(d.actualClosingBal)}</td>
                        <td style={{ ...td('right'), fontFamily: 'var(--mono)', fontWeight: 700 }}>
                          <span title={APE_DIR[apeDirOf(d)].label} style={{ border: `1px solid ${APE_DIR[apeDirOf(d)].border}`, background: APE_DIR[apeDirOf(d)].bg, color: APE_DIR[apeDirOf(d)].color, borderRadius: 6, padding: '1px 7px' }}>
                            {d.actualClosingBal != null && d.predictedClosingBal != null ? signed(d.actualClosingBal - d.predictedClosingBal) : '—'}
                          </span>
                        </td>
                        <td style={{ ...td('right'), fontFamily: 'var(--mono)', fontWeight: 700, color: col(d.ape) }}>{fmtPct(d.ape)}</td>
                        <td style={td()}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                            <div style={{ width: 110, height: 7, borderRadius: 4, background: '#F3F4F6', overflow: 'hidden' }}>
                              <div style={{ width: `${Math.min(100, sh)}%`, height: '100%', background: '#DC2626', opacity: .75 }} />
                            </div>
                            <span style={{ fontFamily: 'var(--mono)', fontSize: 11, color: 'var(--text-2)' }}>{sh.toFixed(0)}%</span>
                          </div>
                        </td>
                        <td style={td('right')}>
                          <button onClick={() => { setQ(d.itemCode); setView('months'); }} title="See every month this item was an outlier"
                            style={{ border: 'none', background: 'none', padding: 0, cursor: 'pointer', fontFamily: 'var(--mono)', fontSize: 11.5, fontWeight: 600, color: x && x.hits.length > 1 ? '#DC2626' : 'var(--text-2)', textDecoration: 'underline dotted' }}>
                            {x ? `${x.hits.length} of ${x.checked} months` : '—'}
                          </button>
                        </td>
                        <td style={{ ...td(), whiteSpace: 'normal', color: 'var(--text-2)', minWidth: 200 }}>{w.why}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </>
      ))}

      {view === 'months' && (
        <>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 12 }}>
            {stat('Months checked', nMonths, span ? winText : `every month with actuals, ${winText}`)}
            {stat('Ever an outlier', ever, `of ${nItems(items.length)}, in 1+ months`)}
            {stat('Repeat outliers', repeat, 'outliers in 2 or more months', repeat ? '#DC2626' : 'var(--text)')}
            {stat('Most often', top && top.hits.length ? `${top.hits.length} months` : '—', top && top.hits.length ? `${top.desc} (${top.code})` : 'no outliers at this target')}
          </div>
          {legend}
          <div className="h-scroller" style={{ border: '1px solid var(--border)', borderRadius: 10, maxHeight: 420, overflow: 'auto' }}>
            <table style={{ borderCollapse: 'collapse', width: '100%' }}>
              <thead>
                <tr>
                  <th style={th()}>Item</th>
                  <th style={th('right')}>Outlier in</th>
                  <th style={th('right')}>Avg APE then</th>
                  <th style={th('right')}>Worst</th>
                  <th style={th()}>Outlier months (click one to open it)</th>
                </tr>
              </thead>
              <tbody>
                {across.slice(0, 500).map(x => (
                  <tr key={x.code}>
                    {itemCell(x.code, x.desc, x.isHV)}
                    <td style={{ ...td('right'), fontFamily: 'var(--mono)', fontWeight: 700, color: x.hits.length > 1 ? '#DC2626' : x.hits.length ? 'var(--text)' : '#059669' }}>
                      <div>{x.hits.length} of {x.checked} months</div>
                      {x.hits.length > 0 && (
                        <div style={{ fontSize: 10.5, fontWeight: 600, marginTop: 2 }}>
                          {x.up > 0 && <span style={{ color: APE_DIR.up.color }}>+{x.up} above</span>}
                          {x.up > 0 && x.down > 0 && <span style={{ color: 'var(--text-3)' }}> · </span>}
                          {x.down > 0 && <span style={{ color: APE_DIR.down.color }}>{'−'}{x.down} below</span>}
                        </div>
                      )}
                    </td>
                    <td style={{ ...td('right'), fontFamily: 'var(--mono)', color: x.avg == null ? 'var(--text-3)' : col(x.avg) }}>{fmtPct(x.avg)}</td>
                    <td style={{ ...td('right'), fontFamily: 'var(--mono)', color: x.worst == null ? 'var(--text-3)' : col(x.worst) }}>{fmtPct(x.worst)}</td>
                    <td style={{ ...td(), whiteSpace: 'normal' }}>
                      {x.hits.length ? (
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
                          {x.hits.map(h => (
                            <button key={h.p} onClick={() => { onMonth(h.p); setView('month'); }} title={`${APE_DIR[h.dir].label}, ${monLabel(h.p)}. Click to open it.`}
                              style={{ border: `1px solid ${APE_DIR[h.dir].border}`, background: APE_DIR[h.dir].bg, color: APE_DIR[h.dir].color, borderRadius: 6, padding: '2px 7px', fontSize: 10.5, fontWeight: 600, cursor: 'pointer', fontFamily: 'var(--font)' }}>
                              {APE_DIR[h.dir].sign} {monShort(h.p)} · {fmtPct(h.ape)}
                            </button>
                          ))}
                        </div>
                      ) : <span style={{ fontSize: 11, color: '#059669' }}>Not an outlier in any month at {target}%</span>}
                    </td>
                  </tr>
                ))}
                {!across.length && <tr><td colSpan={5} style={{ padding: 30, textAlign: 'center', color: 'var(--text-3)', fontSize: 12 }}>{q ? 'No item matches the search' : `No outliers at ${target}%`}</td></tr>}
                {across.length > 500 && <tr><td colSpan={5} style={{ padding: 10, textAlign: 'center', color: 'var(--text-3)', fontSize: 11 }}>Showing 500 of {across.length}. Search to narrow, or download the CSV for all.</td></tr>}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}

/* ===== PREDICTION VS ACTUAL BY QUARTER / HALF YEAR / YEAR =====
   Built from the monthly forecasts that already have actuals: each item's
   months inside a quarter, half year or year are taken together. An item's
   period APE is the plain average of its monthly APEs there (the same way a
   month's APE is the plain average of its items). Sonu wanted to see which
   items were predicted well, which came in well off, and which way. */
const PA_OFF = 50; // above this period APE an item counts as off
function paGrade(avg, good) { return avg <= good ? 'good' : avg <= PA_OFF ? 'fair' : 'off'; }
const PA_GRADE = {
  good: { label: 'Good', color: '#059669', bg: '#ECFDF5', border: '#A7F3D0' },
  fair: { label: 'Fair', color: '#B45309', bg: '#FFFBEB', border: '#FDE68A' },
  off: { label: 'Off', color: '#B91C1C', bg: '#FEF2F2', border: '#FECACA' },
};

function PeriodAccuracy({ allData }) {
  const [grain, setGrain] = React.useState('quarter'); // quarter | half | year
  const [seg, setSeg] = React.useState('hv'); // hv | all
  const [good, setGood] = React.useState(20);
  const [sel, setSel] = React.useState(null);
  const [show, setShow] = React.useState('all'); // all | good | fair | off | up | down
  const [order, setOrder] = React.useState('worst'); // worst | best
  const [q, setQ] = React.useState('');

  const span = grain === 'year' ? 12 : grain === 'half' ? 6 : 3;
  const keyOf = p => {
    const [y, mo] = String(p).split('-').map(Number);
    return grain === 'year' ? `${y}` : grain === 'half' ? `${y}-H${mo <= 6 ? 1 : 2}` : `${y}-Q${Math.ceil(mo / 3)}`;
  };
  const labelOf = k => (k.includes('-Q') ? `Q${k.slice(-1)} ${k.slice(0, 4)}` : k.includes('-H') ? `H${k.slice(-1)} ${k.slice(0, 4)}` : k);
  const NS = ['', 'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const monShort = p => { const [y, mo] = String(p || '').split('-'); return (NS[parseInt(mo)] || mo) + " '" + String(y).slice(2); };

  const periods = React.useMemo(() => {
    const g = {};
    (allData || []).forEach(d => {
      if (d.ape == null || (seg === 'hv' && !d.isHV)) return;
      const k = keyOf(d.period);
      const P = g[k] || (g[k] = { key: k, months: new Set(), sum: 0, n: 0, items: {} });
      P.months.add(d.period); P.sum += d.ape; P.n++;
      const it = P.items[d.itemCode] || (P.items[d.itemCode] = { code: d.itemCode, desc: d.description || d.itemCode, isHV: d.isHV, apes: [], hits: [], up: 0, down: 0, miss: 0 });
      it.apes.push(d.ape);
      const gap = d.actualClosingBal != null && d.predictedClosingBal != null ? d.actualClosingBal - d.predictedClosingBal : null;
      if (gap > 0) it.up++; else if (gap < 0) it.down++;
      if (gap != null) it.miss += gap;
      it.hits.push({ p: d.period, ape: d.ape, dir: apeDirOf(d) });
    });
    return Object.values(g).map(P => {
      const items = Object.values(P.items).map(it => {
        const avg = it.apes.reduce((s, v) => s + v, 0) / it.apes.length;
        it.hits.sort((a, b) => (a.p < b.p ? -1 : 1));
        return { ...it, avg, best: Math.min(...it.apes), worst: Math.max(...it.apes), lean: it.up > it.down ? 'up' : it.down > it.up ? 'down' : 'flat' };
      });
      const avgs = items.map(x => x.avg).sort((a, b) => a - b), h = avgs.length;
      const median = h % 2 ? avgs[(h - 1) / 2] : (avgs[h / 2 - 1] + avgs[h / 2]) / 2;
      return { key: P.key, months: P.months.size, avg: P.sum / P.n, median, items };
    }).sort((a, b) => (a.key < b.key ? 1 : -1));
  }, [allData, seg, grain]);

  const cur = periods.find(P => P.key === sel) || periods[0] || null;
  const counts = P => {
    const c = { good: 0, fair: 0, off: 0, up: 0, down: 0 };
    P.items.forEach(x => { c[paGrade(x.avg, good)]++; if (paGrade(x.avg, good) !== 'good' && x.lean !== 'flat') c[x.lean]++; });
    return c;
  };
  const cc = cur ? counts(cur) : null;
  const list = React.useMemo(() => {
    if (!cur) return [];
    const s = q.trim().toLowerCase();
    const exact = s && cur.items.filter(x => x.code.toLowerCase() === s);
    let a = !s ? cur.items : exact.length ? exact : cur.items.filter(x => (x.desc + ' ' + x.code).toLowerCase().includes(s));
    if (show === 'good' || show === 'fair' || show === 'off') a = a.filter(x => paGrade(x.avg, good) === show);
    if (show === 'up' || show === 'down') a = a.filter(x => paGrade(x.avg, good) !== 'good' && x.lean === show);
    return a.slice().sort((x, y) => (order === 'worst' ? y.avg - x.avg : x.avg - y.avg) || (x.desc < y.desc ? -1 : 1));
  }, [cur, q, show, order, good]);

  const fmtPct = v => (v == null ? '—' : (v >= 100 ? Math.round(v).toLocaleString('en-US') : v.toFixed(1)) + '%');
  const signed = v => (v == null ? '—' : (Math.round(v) > 0 ? '+' : Math.round(v) < 0 ? '−' : '') + Math.abs(Math.round(v)).toLocaleString('en-US'));
  const col = v => (v > 100 ? '#DC2626' : v > PA_OFF ? '#D97706' : v > good ? '#B45309' : '#059669');
  const pill = active => ({ padding: '4px 11px', borderRadius: 7, fontSize: 11.5, fontWeight: 600, cursor: 'pointer', fontFamily: 'var(--font)', border: '1px solid', borderColor: active ? 'var(--accent)' : 'var(--border)', background: active ? 'rgba(79,70,229,.06)' : '#fff', color: active ? 'var(--accent)' : 'var(--text-2)' });
  const label = { fontSize: 10, fontWeight: 600, color: 'var(--text-3)', textTransform: 'uppercase', letterSpacing: '.06em' };
  const th = a => ({ padding: '7px 10px', textAlign: a || 'left', fontSize: 10, fontWeight: 600, color: 'var(--text-2)', textTransform: 'uppercase', letterSpacing: '.05em', borderBottom: '2px solid var(--border)', background: '#FAFBFC', whiteSpace: 'nowrap', position: 'sticky', top: 0, zIndex: 1 });
  const td = a => ({ padding: '7px 10px', textAlign: a || 'left', fontSize: 11.5, borderBottom: '1px solid #F3F4F6', whiteSpace: 'nowrap' });
  const segName = seg === 'hv' ? 'high-value ' : '';
  const stat = (title, value, sub, color, key) => (
    <button onClick={key ? () => setShow(show === key ? 'all' : key) : undefined}
      style={{ flex: '1 1 0', minWidth: 140, textAlign: 'left', cursor: key ? 'pointer' : 'default', fontFamily: 'var(--font)', background: show === key ? 'rgba(79,70,229,.06)' : '#FAFBFC', border: '1px solid', borderColor: show === key ? 'var(--accent)' : 'var(--border)', borderRadius: 10, padding: '10px 14px' }}>
      <div style={label}>{title}</div>
      <div style={{ fontSize: 22, fontWeight: 700, fontFamily: 'var(--mono)', color: color || 'var(--text)', marginTop: 4 }}>{value}</div>
      <div style={{ fontSize: 11, color: 'var(--text-3)', marginTop: 2 }}>{sub}</div>
    </button>
  );
  const grainName = { quarter: 'quarter', half: 'half year', year: 'year' }[grain];

  const exportCsv = () => {
    if (!cur) return;
    const head = ['Period', 'Item Code', 'Item', 'High Value', 'Months with Actuals', 'Period APE %', 'Best Month APE %', 'Worst Month APE %', 'Result', 'Months Actual Above Forecast', 'Months Actual Below Forecast', 'Total Actual minus Pred.', 'Monthly APE %'];
    const body = list.map(x => [labelOf(cur.key), x.code, x.desc, x.isHV ? 'Yes' : 'No', x.apes.length, x.avg.toFixed(1), x.best.toFixed(1), x.worst.toFixed(1), PA_GRADE[paGrade(x.avg, good)].label,
      x.up, x.down, Math.round(x.miss), x.hits.map(h => `${h.p} (${h.ape.toFixed(1)}%)`).join('; ')]);
    const note = `${labelOf(cur.key)}, ${cur.months} of ${span} months with actuals, ${segName || 'all '}items. Period APE = average of the item's monthly APEs. Good = ${good}% or less, Fair = up to ${PA_OFF}%, Off = over ${PA_OFF}%.`;
    downloadCsv([[note], head, ...body], `accuracy_${grain}_${cur.key}_${seg}.csv`);
  };

  if (!periods.length) return <div style={{ fontSize: 12, color: 'var(--text-3)', padding: 12 }}>No month has actuals yet.</div>;

  return (
    <div>
      <div style={{ display: 'flex', gap: 16, alignItems: 'center', flexWrap: 'wrap', marginBottom: 12 }}>
        <div style={{ display: 'flex', gap: 6 }}>
          {[['quarter', 'Quarterly'], ['half', 'Half yearly'], ['year', 'Yearly']].map(([k, t]) => (
            <button key={k} onClick={() => { setGrain(k); setSel(null); }} style={pill(grain === k)}>{t}</button>
          ))}
        </div>
        <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
          <span style={label}>Items</span>
          <button onClick={() => setSeg('hv')} style={pill(seg === 'hv')}>★ High-value</button>
          <button onClick={() => setSeg('all')} style={pill(seg === 'all')}>All</button>
        </div>
        <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
          <span style={label}>Good if APE within</span>
          {[10, 20, 30].map(v => <button key={v} onClick={() => setGood(v)} style={pill(good === v)}>{v}%</button>)}
        </div>
        <button onClick={exportCsv} disabled={!list.length} style={{ ...pill(false), marginLeft: 'auto', color: 'var(--accent)', borderColor: 'var(--accent)' }}>Download CSV</button>
      </div>

      {/* every period side by side, newest first; click one to open its items */}
      <div className="h-scroller" style={{ border: '1px solid var(--border)', borderRadius: 10, maxHeight: 250, overflow: 'auto', marginBottom: 12 }}>
        <table style={{ borderCollapse: 'collapse', width: '100%' }}>
          <thead>
            <tr>
              <th style={th()}>{grainName}</th>
              <th style={th('right')}>Months with actuals</th>
              <th style={th('right')}>Items</th>
              <th style={th('right')}>Average APE</th>
              <th style={th('right')}>Median item</th>
              <th style={th()}>Good · Fair · Off</th>
            </tr>
          </thead>
          <tbody>
            {periods.map(P => {
              const c = counts(P), n = P.items.length, on = cur && P.key === cur.key;
              return (
                <tr key={P.key} onClick={() => { setSel(P.key); setShow('all'); }} style={{ cursor: 'pointer', background: on ? 'rgba(79,70,229,.07)' : undefined }}>
                  <td style={{ ...td(), fontWeight: 700, color: on ? 'var(--accent)' : 'var(--text)' }}>{labelOf(P.key)}</td>
                  <td style={{ ...td('right'), fontFamily: 'var(--mono)', color: P.months < span ? '#B45309' : 'var(--text-2)' }}>{P.months} of {span}{P.months < span ? ' (so far)' : ''}</td>
                  <td style={{ ...td('right'), fontFamily: 'var(--mono)' }}>{n}</td>
                  <td style={{ ...td('right'), fontFamily: 'var(--mono)', fontWeight: 700, color: col(P.avg) }}>{fmtPct(P.avg)}</td>
                  <td style={{ ...td('right'), fontFamily: 'var(--mono)', color: col(P.median) }}>{fmtPct(P.median)}</td>
                  <td style={td()}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <div style={{ display: 'flex', width: 150, height: 8, borderRadius: 4, overflow: 'hidden', background: '#F3F4F6' }}>
                        {['good', 'fair', 'off'].map(k => <div key={k} title={`${PA_GRADE[k].label}: ${c[k]}`} style={{ width: `${(c[k] / n) * 100}%`, background: PA_GRADE[k].color, opacity: 0.8 }} />)}
                      </div>
                      <span style={{ fontFamily: 'var(--mono)', fontSize: 11, color: 'var(--text-2)' }}>{c.good} · {c.fair} · {c.off}</span>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {cur && (
        <>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, marginBottom: 8, flexWrap: 'wrap' }}>
            <span style={{ fontSize: 15, fontWeight: 700, color: 'var(--text)' }}>{labelOf(cur.key)}</span>
            <span style={{ fontSize: 11.5, color: 'var(--text-3)' }}>{cur.items.length} {segName}items, {cur.months} of {span} months with actuals. Click a card to show only those items.</span>
          </div>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 12 }}>
            {stat('Predicted well', cc.good, `period APE ${good}% or less`, PA_GRADE.good.color, 'good')}
            {stat('Fair', cc.fair, `${good} to ${PA_OFF}%`, PA_GRADE.fair.color, 'fair')}
            {stat('Off', cc.off, `over ${PA_OFF}%`, PA_GRADE.off.color, 'off')}
            {stat('Actual above forecast', cc.up, 'not good, forecast mostly too low', APE_DIR.up.color, 'up')}
            {stat('Actual below forecast', cc.down, 'not good, forecast mostly too high', APE_DIR.down.color, 'down')}
          </div>
          <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap', marginBottom: 8 }}>
            <input value={q} onChange={e => setQ(e.target.value)} placeholder="Search an item code or name…"
              style={{ width: 230, padding: '5px 10px', borderRadius: 7, border: '1px solid var(--border)', fontSize: 12, fontFamily: 'var(--font)', outline: 'none' }} />
            {q && <button onClick={() => setQ('')} style={pill(false)}>Clear</button>}
            <div style={{ display: 'flex', gap: 6 }}>
              <button onClick={() => setOrder('worst')} style={pill(order === 'worst')}>Worst first</button>
              <button onClick={() => setOrder('best')} style={pill(order === 'best')}>Best first</button>
            </div>
            {show !== 'all' && <button onClick={() => setShow('all')} style={pill(true)}>Showing: {show === 'up' ? 'actual above forecast' : show === 'down' ? 'actual below forecast' : PA_GRADE[show].label} ✕</button>}
          </div>
          <div className="h-scroller" style={{ border: '1px solid var(--border)', borderRadius: 10, maxHeight: 420, overflow: 'auto' }}>
            <table style={{ borderCollapse: 'collapse', width: '100%' }}>
              <thead>
                <tr>
                  <th style={th()}>Item</th>
                  <th style={th('right')}>Period APE</th>
                  <th style={th()}>Result</th>
                  <th style={th('right')} title="Months the actual came in above / below the forecast">Actual vs forecast</th>
                  <th style={th('right')} title="Sum over the period of actual minus predicted balance">Total miss</th>
                  <th style={th()}>Each month (APE)</th>
                </tr>
              </thead>
              <tbody>
                {list.slice(0, 500).map(x => {
                  const gr = PA_GRADE[paGrade(x.avg, good)];
                  return (
                    <tr key={x.code}>
                      <td style={{ ...td(), whiteSpace: 'normal', minWidth: 180 }}>
                        <div style={{ fontWeight: 600, color: 'var(--text)', fontSize: 12 }}>{x.isHV && <span style={{ color: 'var(--accent)' }}>★ </span>}{x.desc}</div>
                        <div style={{ fontSize: 10, color: 'var(--text-3)', fontFamily: 'var(--mono)' }}>{x.code}</div>
                      </td>
                      <td style={{ ...td('right'), fontFamily: 'var(--mono)', fontWeight: 700, color: col(x.avg) }}>{fmtPct(x.avg)}</td>
                      <td style={td()}><span style={{ border: `1px solid ${gr.border}`, background: gr.bg, color: gr.color, borderRadius: 6, padding: '1px 8px', fontSize: 11, fontWeight: 700 }}>{gr.label}</span></td>
                      <td style={{ ...td('right'), fontFamily: 'var(--mono)', fontSize: 11, fontWeight: 600 }}>
                        {x.up > 0 && <span style={{ color: APE_DIR.up.color }}>+{x.up} above</span>}
                        {x.up > 0 && x.down > 0 && <span style={{ color: 'var(--text-3)' }}> · </span>}
                        {x.down > 0 && <span style={{ color: APE_DIR.down.color }}>{'−'}{x.down} below</span>}
                        {!x.up && !x.down && <span style={{ color: 'var(--text-3)' }}>on forecast</span>}
                      </td>
                      <td style={{ ...td('right'), fontFamily: 'var(--mono)', fontWeight: 700, color: Math.round(x.miss) > 0 ? APE_DIR.up.color : Math.round(x.miss) < 0 ? APE_DIR.down.color : 'var(--text-3)' }}>{signed(x.miss)}</td>
                      <td style={{ ...td(), whiteSpace: 'normal' }}>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                          {x.hits.map(h => (
                            <span key={h.p} title={`${monShort(h.p)}: APE ${fmtPct(h.ape)}, ${APE_DIR[h.dir].label.toLowerCase()}`}
                              style={{ border: '1px solid var(--border)', borderRadius: 5, padding: '1px 6px', fontSize: 10.5, fontWeight: 600, color: col(h.ape), background: '#fff' }}>
                              {monShort(h.p)} · {fmtPct(h.ape)}
                            </span>
                          ))}
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {!list.length && <tr><td colSpan={6} style={{ padding: 30, textAlign: 'center', color: 'var(--text-3)', fontSize: 12 }}>{q ? 'No item matches the search' : 'No items in this group'}</td></tr>}
                {list.length > 500 && <tr><td colSpan={6} style={{ padding: 10, textAlign: 'center', color: 'var(--text-3)', fontSize: 11 }}>Showing 500 of {list.length}. Search to narrow, or download the CSV for all.</td></tr>}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}

/* ===== ITEM FORECAST CARD — actual vs predicted bars per period (like PDF charts) ===== */
/* Colors matching the PDF reference */
const ACT_COL = '#6366F1';   /* indigo-500 — Actual Closing Balance (matches brand) */
const PRED_COL = '#F59E0B';  /* amber-500  — Predicted Closing Balance */
const MAPE_GREEN = '#10B981', MAPE_AMBER = '#D97706', MAPE_RED = '#EF4444';
const mapeColor = v => v == null ? 'var(--text-3)' : v < 30 ? MAPE_GREEN : v <= 100 ? MAPE_AMBER : MAPE_RED;

function ItemForecastCard({ item }) {
  const [expanded, setExpanded] = React.useState(false);
  const [zoom, setZoom] = React.useState(1);
  const cardRef = React.useRef(null);
  const ZSTEP = 0.1, ZMIN = 0.6, ZMAX = 2.0;
  const zoomIn  = () => setZoom(z => Math.min(ZMAX, Math.round((z + ZSTEP) * 10) / 10));
  const zoomOut = () => setZoom(z => Math.max(ZMIN, Math.round((z - ZSTEP) * 10) / 10));
  // Newest month first, left to right (client asked for descending order).
  const periods = React.useMemo(() => item.periods.slice().sort((a, b) => (a.period < b.period ? 1 : a.period > b.period ? -1 : 0)), [item.periods]);
  // Chart renders eagerly. We used to lazy-mount on scroll-into-view, but
  // the scroll-root detection was unreliable inside the components iframe
  // and visible cards would sit on a spinner until the user nudged the
  // wheel. The browser-native `content-visibility: auto` on the card wrapper
  // (set inline below) gives us the off-screen render skip for free
  // without the JS coordination.

  const fmtMon = p => { const m = p.split('-')[1]; const ns = ['','Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec']; return ns[parseInt(m)] || p; };
  const fmtK  = v => v == null ? '—' : v >= 1e6 ? (v/1e6).toFixed(1)+'M' : v >= 1e3 ? (v/1e3).toFixed(1)+'K' : Math.round(v).toString();
  const fmtY  = v => v >= 1e6 ? (v/1e6).toFixed(1)+'M' : v >= 1e3 ? Math.round(v/1e3)+'K' : Math.round(v);

  const hasActuals = periods.some(p => p.actualClosingBal != null);
  const hasDir     = periods.some(p => p.directionCorrect != null);
  const maxVal = Math.max(...periods.flatMap(p => [p.predictedClosingBal || 0, p.actualClosingBal || 0]), 1);
  const years  = [...new Set(periods.map(p => p.period.split('-')[0]))];
  const multiYear = years.length > 1;
  const nMape = periods.filter(p => p.itemMape != null).length;

  const [hoverIdx, setHoverIdx] = React.useState(null);

  function renderChart(opts = {}) {
    const xZoom = opts.xZoom || 1;
    const barW  = (opts.barW  || 38) * xZoom;
    const barGap = 4 * xZoom;
    const groupGap = (opts.groupGap || 22) * xZoom;
    const cH   = opts.cH   || 200;
    const padL = opts.padL || 60;
    const padT = opts.padT || 52;
    // Year label is always shown under every month now, so the bottom
    // padding always needs room for two label rows (month + year).
    const padB = opts.padB || (hasDir ? 60 : 48);
    const fs   = opts.fs   || 12;
    const groupW = (hasActuals ? barW * 2 + barGap : barW) + groupGap;
    const chartW = padL + periods.length * groupW + 16;
    const svgH  = padT + cH + padB;
    const fmtFull = (v) => v == null ? '—' : v >= 1e6 ? (v/1e6).toFixed(2)+'M' : v >= 1e3 ? (v/1e3).toFixed(1)+'K' : Math.round(v).toLocaleString();
    const fmtSigned = (v) => v == null ? '—' : (v > 0 ? '+' : '') + fmtFull(v);
    const fmtPeriodFull = (p) => { const m = p.split('-')[1]; const y = p.split('-')[0]; const ns = ['','January','February','March','April','May','June','July','August','September','October','November','December']; return `${ns[parseInt(m)] || ''} ${y}`; };

    return (
      // h-scroller: themed horizontal scrollbar (defined in main HTML).
      // Scroll kicks in cleanly whenever a run has more periods than the
      // card width can hold.
      <div className="h-scroller">
        {/* HTML hover tooltip — pinned at top, free to extend past SVG bounds */}
        {hoverIdx != null && periods[hoverIdx] && (() => {
          const p = periods[hoverIdx];
          const groupCenterX = padL + hoverIdx * groupW + (hasActuals ? barW + barGap / 2 : barW / 2);
          const ttW = 240;
          const ttX = Math.max(4, Math.min(chartW - ttW - 4 < 4 ? 4 : chartW - ttW - 4, groupCenterX - ttW / 2));
          return (
            <div style={{
              position: 'absolute', top: 4, left: ttX, width: ttW,
              background: '#111827', color: '#fff', borderRadius: 7,
              padding: '7px 11px', pointerEvents: 'none', zIndex: 10,
              boxShadow: '0 6px 16px rgba(0,0,0,.18)',
              fontFamily: 'var(--font)',
            }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 4 }}>
                <span style={{ fontSize: 11, fontWeight: 700 }}>{fmtPeriodFull(p.period)}</span>
                <span style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                  {p.directionCorrect != null && <span style={{ color: p.directionCorrect ? MAPE_GREEN : MAPE_RED, fontSize: 12, fontWeight: 800, lineHeight: 1 }}>{p.directionCorrect ? '✓' : '✗'}</span>}
                  {(p.ape != null || p.itemMape != null) && (() => {
                    const v = p.ape != null ? p.ape : p.itemMape;
                    const lbl = p.ape != null ? 'APE' : 'MAPE';
                    return <span style={{ color: mapeColor(v), fontFamily: 'var(--mono)', fontSize: 10.5, fontWeight: 700 }}>{lbl} {v.toFixed(1)}%</span>;
                  })()}
                </span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, fontFamily: 'var(--mono)', fontSize: 10.5, fontWeight: 600, color: '#D1D5DB' }}>
                <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                  <span style={{ width: 7, height: 7, borderRadius: 2, background: ACT_COL, display: 'inline-block' }}></span>
                  A <strong style={{ color: '#fff', marginLeft: 1 }}>{fmtFull(p.actualClosingBal)}</strong>
                </span>
                <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                  <span style={{ width: 7, height: 7, borderRadius: 2, background: PRED_COL, display: 'inline-block' }}></span>
                  P <strong style={{ color: '#fff', marginLeft: 1 }}>{fmtFull(p.predictedClosingBal)}</strong>
                </span>
                {p.error != null && <span style={{ marginLeft: 'auto', color: p.error >= 0 ? '#34D399' : '#F87171', fontWeight: 700 }}>Δ {fmtSigned(p.error)}</span>}
              </div>
            </div>
          );
        })()}
        <svg width={chartW} height={svgH} viewBox={`0 0 ${chartW} ${svgH}`} style={{ display: 'block' }}>
          {/* Rotated Y-axis label */}
          <text x={10} y={padT + cH / 2} textAnchor="middle" fontSize={fs - 2} fill="var(--text-3)"
            transform={`rotate(-90, 10, ${padT + cH / 2})`} fontFamily="var(--mono)">Units (closing balance)</text>
          {/* Y axis line */}
          <line x1={padL} y1={padT - 4} x2={padL} y2={padT + cH} stroke="#D1D5DB" strokeWidth={1} />
          {/* Y grid lines + labels */}
          {[0, 0.25, 0.5, 0.75, 1].map((t, i) => {
            const yy = padT + cH - cH * t;
            return (
              <g key={i}>
                <line x1={padL} y1={yy} x2={chartW - 6} y2={yy} stroke={t === 0 ? '#D1D5DB' : '#F0F1F3'} strokeWidth={t === 0 ? 1 : 0.8} />
                <text x={padL - 5} y={yy + 3.5} textAnchor="end" fontSize={fs - 1} fill="var(--text-3)" fontFamily="var(--mono)">{fmtY(maxVal * t)}</text>
              </g>
            );
          })}

          {/* Bars per period */}
          {periods.map((p, i) => {
            const gx  = padL + i * groupW;
            const actH  = p.actualClosingBal != null ? Math.max((p.actualClosingBal / maxVal) * cH, 2) : 0;
            const predH = Math.max(((p.predictedClosingBal || 0) / maxVal) * cH, 2);
            // Use per-period APE if present (v4 schema), fall back to item-level MAPE for older data.
            const mape  = p.ape != null ? p.ape : p.itemMape;
            const isNewYear = multiYear && (i === 0 || p.period.split('-')[0] !== periods[i-1].period.split('-')[0]);
            /* center of group for MAPE label & X label */
            const groupCx = hasActuals ? gx + barW + barGap / 2 : gx + barW / 2;
            /* label the taller bar */
            const topY = padT + cH - Math.max(predH, actH > 0 ? actH : predH);
            const yr = p.period.split('-')[0];

            const dim = hoverIdx != null && hoverIdx !== i;
            const hoverPx = hasActuals ? gx + barW + barGap + barW : gx + barW;
            return (
              <g key={p.period} style={{ opacity: dim ? 0.88 : 1, transition: 'opacity .12s', cursor: 'pointer' }}
                onMouseEnter={() => setHoverIdx(i)} onMouseLeave={() => setHoverIdx(null)}>
                {/* Hover hit area covering the whole group */}
                <rect x={gx - groupGap / 2 + 1} y={padT} width={(hasActuals ? barW * 2 + barGap : barW) + groupGap - 2} height={cH} fill="transparent" />
                {/* Year separator */}
                {isNewYear && i > 0 && <line x1={gx - groupGap / 2} y1={padT} x2={gx - groupGap / 2} y2={padT + cH + 1} stroke="#E5E7EB" strokeWidth={1} strokeDasharray="4 3" />}

                {/* Actual bar (left, indigo) */}
                {actH > 0 && (
                  <g>
                    <rect x={gx} y={padT + cH - actH} width={barW} height={actH} rx={2} fill={ACT_COL} opacity={hoverIdx === i ? 1 : 0.88} />
                    {actH > 22 && <text x={gx + barW / 2} y={padT + cH - 4} textAnchor="middle" fontSize={fs - 1} fill="#fff" fontWeight="700" fontFamily="var(--mono)">{fmtK(p.actualClosingBal)}</text>}
                  </g>
                )}

                {/* Predicted bar (right if actuals exist, center otherwise — amber) */}
                {(() => {
                  const px = hasActuals ? gx + barW + barGap : gx;
                  return (
                    <g>
                      <rect x={px} y={padT + cH - predH} width={barW} height={predH} rx={2} fill={PRED_COL} opacity={hoverIdx === i ? 1 : 0.88} />
                      {predH > 22 && <text x={px + barW / 2} y={padT + cH - 4} textAnchor="middle" fontSize={fs - 1} fill="#fff" fontWeight="700" fontFamily="var(--mono)">{fmtK(p.predictedClosingBal)}</text>}
                    </g>
                  );
                })()}

                {/* MAPE% above tallest bar */}
                {mape != null && (
                  <text x={groupCx} y={topY - 5} textAnchor="middle" fontSize={fs - 1} fontWeight="800"
                    fill={mapeColor(mape)} fontFamily="var(--mono)">{mape.toFixed(0)}%</text>
                )}

                {/* X axis — month label */}
                <text x={groupCx} y={padT + cH + 14} textAnchor="middle" fontSize={fs} fontWeight="600" fill="var(--text-2)" fontFamily="var(--mono)">{fmtMon(p.period)}</text>
                {/* X axis — year shown under every month (lighter so the
                   month name stays the primary label).  Year-boundary months
                   are slightly bolder so the eye still picks up the
                   25 -> 26 transition at a glance. */}
                <text x={groupCx} y={padT + cH + 26} textAnchor="middle" fontSize={fs - 1}
                  fill={isNewYear ? 'var(--text-2)' : 'var(--text-3)'}
                  fontWeight={isNewYear ? 700 : 500}
                  fontFamily="var(--mono)">{yr}</text>

                {/* Direction indicator ✓ / ✗ — always below the (now always
                    shown) year row */}
                {p.directionCorrect != null && (
                  <text x={groupCx} y={padT + cH + 40} textAnchor="middle"
                    fontSize={fs} fontWeight="700"
                    fill={p.directionCorrect ? MAPE_GREEN : MAPE_RED}
                    fontFamily="var(--font)">{p.directionCorrect ? '✓' : '✗'}</text>
                )}
              </g>
            );
          })}

          {/* X axis label */}
          <text x={padL + (periods.length * groupW) / 2} y={svgH - 2} textAnchor="middle" fontSize={fs - 1} fill="var(--text-3)" fontFamily="var(--mono)">Month</text>

        </svg>
      </div>
    );
  }

  /* Legend matching PDF exactly */
  function Legend({ fs = 10 }) {
    const items = [
      { col: ACT_COL, label: 'Actual Closing Balance', show: hasActuals },
      { col: PRED_COL, label: 'Predicted Closing Balance', show: true },
      { col: MAPE_GREEN, label: 'MAPE < 30% — reliable', text: true, show: true },
      { col: MAPE_AMBER, label: 'MAPE 30–100% — directional', text: true, show: true },
      { col: MAPE_RED,   label: 'MAPE > 100% — unreliable', text: true, show: true },
      { sym: '✗', col: MAPE_RED,   label: 'Direction wrong', show: hasDir },
      { sym: '✓', col: MAPE_GREEN, label: 'Direction correct', show: hasDir },
    ].filter(x => x.show);
    return (
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px 14px', marginTop: 10 }}>
        {items.map((it, i) => (
          <span key={i} style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: fs, color: 'var(--text-3)' }}>
            {it.sym
              ? <span style={{ fontSize: fs + 1, fontWeight: 700, color: it.col }}>{it.sym}</span>
              : <span style={{ width: fs, height: fs, borderRadius: 2, background: it.col, opacity: .9, display: 'inline-block', flexShrink: 0 }}></span>}
            {it.label}
          </span>
        ))}
      </div>
    );
  }

  const avgMapeLabel = item.avgMape != null
    ? `Avg MAPE (÷ ${nMape}): ${item.avgMape.toFixed(1)}%`
    : null;
  const avgMapeCol = mapeColor(item.avgMape);

  return (
    <>
      {/* minWidth: 0 lets the card honour the grid column's width even when
          the SVG inside has a larger natural width — the chart wrapper
          (h-scroller) then handles the horizontal overflow.
          content-visibility:auto + contain-intrinsic-size let the browser
          skip rendering work for cards that are off-screen, so we can
          mount all charts eagerly without paying the layout cost upfront. */}
      <div ref={cardRef} style={{
        background: '#fff', border: '1px solid var(--border)', borderRadius: 12,
        padding: '14px 16px', minWidth: 0,
        contentVisibility: 'auto', containIntrinsicSize: '400px 360px',
      }}>
        {/* Card header */}
        <div style={{ marginBottom: 10 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 3 }}>
            <span style={{ fontSize: 11, fontFamily: 'var(--mono)', color: 'var(--text-2)', fontWeight: 600 }}>{item.code}</span>
            {item.isHV && <span style={{ fontSize: 9, fontWeight: 700, color: 'var(--accent)', background: 'var(--accent-surface)', padding: '2px 7px', borderRadius: 4, letterSpacing: '.02em' }}>HV</span>}
            <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 4 }}>
              <button onClick={zoomOut} disabled={zoom <= ZMIN + 0.001} title={`Zoom out (${Math.round(zoom*100)}%)`} aria-label="Zoom out"
                style={{ padding: '3px 5px', background: 'none', border: '1px solid var(--border)', borderRadius: 5, cursor: zoom <= ZMIN + 0.001 ? 'default' : 'pointer', color: zoom <= ZMIN + 0.001 ? 'var(--text-3)' : 'var(--text-2)', opacity: zoom <= ZMIN + 0.001 ? .45 : 1, display: 'flex', alignItems: 'center' }}>
                <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/><line x1="8" y1="11" x2="14" y2="11"/></svg>
              </button>
              <span style={{ fontSize: 9, fontFamily: 'var(--mono)', color: 'var(--text-3)', minWidth: 30, textAlign: 'center' }}>{Math.round(zoom*100)}%</span>
              <button onClick={zoomIn} disabled={zoom >= ZMAX - 0.001} title={`Zoom in (${Math.round(zoom*100)}%)`} aria-label="Zoom in"
                style={{ padding: '3px 5px', background: 'none', border: '1px solid var(--border)', borderRadius: 5, cursor: zoom >= ZMAX - 0.001 ? 'default' : 'pointer', color: zoom >= ZMAX - 0.001 ? 'var(--text-3)' : 'var(--text-2)', opacity: zoom >= ZMAX - 0.001 ? .45 : 1, display: 'flex', alignItems: 'center' }}>
                <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/><line x1="11" y1="8" x2="11" y2="14"/><line x1="8" y1="11" x2="14" y2="11"/></svg>
              </button>
              <button onClick={() => setExpanded(true)} title="Expand chart" aria-label="Expand"
                style={{ padding: '3px 6px', background: 'none', border: '1px solid var(--border)', borderRadius: 5, cursor: 'pointer', color: 'var(--text-2)', display: 'flex', alignItems: 'center', transition: 'background .12s, color .12s' }}
                onMouseEnter={e => { e.currentTarget.style.background = 'var(--hover)'; e.currentTarget.style.color = 'var(--accent)'; }}
                onMouseLeave={e => { e.currentTarget.style.background = 'none'; e.currentTarget.style.color = 'var(--text-2)'; }}>
                <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><polyline points="15 3 21 3 21 9"/><polyline points="9 21 3 21 3 15"/><line x1="21" y1="3" x2="14" y2="10"/><line x1="3" y1="21" x2="10" y2="14"/></svg>
              </button>
            </div>
          </div>
          <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text)', lineHeight: 1.3 }}>{item.desc}</div>
          {avgMapeLabel && <div style={{ fontSize: 11, fontWeight: 600, color: avgMapeCol, marginTop: 3 }}>{avgMapeLabel}</div>}
        </div>
        {renderChart({ xZoom: zoom })}
        {/* Inline legend so Actual (indigo) vs Predicted (amber) is labelled
            without having to expand the card. */}
        <Legend fs={9} />
      </div>

      {/* Expanded modal */}
      {expanded && ReactDOM.createPortal(
        <div style={{ position: 'fixed', inset: 0, zIndex: 9999, background: 'rgba(15,23,42,0.6)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24 }}
          onClick={() => setExpanded(false)}>
          <div style={{ background: '#fff', borderRadius: 16, padding: '22px 26px', maxWidth: '92vw', maxHeight: '90vh', overflow: 'auto', boxShadow: '0 24px 72px rgba(0,0,0,.28)', minWidth: 520 }}
            onClick={e => e.stopPropagation()}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 4 }}>
              <span style={{ fontSize: 12, fontFamily: 'var(--mono)', color: 'var(--text-3)', fontWeight: 600 }}>{item.code}</span>
              {item.isHV && <span style={{ fontSize: 9, fontWeight: 700, color: 'var(--accent)', background: 'var(--accent-surface)', padding: '2px 7px', borderRadius: 4 }}>HV</span>}
              <button onClick={() => setExpanded(false)} style={{ marginLeft: 'auto', padding: '4px 12px', background: 'none', border: '1px solid var(--border)', borderRadius: 7, cursor: 'pointer', fontSize: 12, color: 'var(--text-2)', fontFamily: 'var(--font)' }}>✕ Close</button>
            </div>
            <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--text)', marginBottom: 4, lineHeight: 1.3 }}>{item.desc}</div>
            {avgMapeLabel && <div style={{ fontSize: 12, fontWeight: 600, color: avgMapeCol, marginBottom: 14 }}>{avgMapeLabel}</div>}
            {renderChart({ barW: 44, groupGap: 28, cH: 320, padL: 72, padT: 32, padB: 64, fs: 12 })}
            <Legend fs={11} />
          </div>
        </div>,
        document.body
      )}
    </>
  );
}

/* ===== ITEM FORECASTS GRID — scrollable 2-column grid of forecast charts ===== */
function ItemForecastsGrid({ allData }) {
  const [search, setSearch] = React.useState('');
  // Exact item code chosen from the dropdown (null = free-text search).
  const [exactItem, setExactItem] = React.useState(null);
  const [hvOnly, setHvOnly] = React.useState(false);
  const gridRef = React.useRef(null);
  const [gridWidth, setGridWidth] = React.useState(0);
  // Track the grid container width so we can switch between a 2-column and
  // 1-column layout based on whether one card can hold the full chart
  // without horizontal scroll.
  React.useEffect(() => {
    if (!gridRef.current) return;
    const ro = new ResizeObserver(entries => {
      for (const e of entries) setGridWidth(e.contentRect.width);
    });
    ro.observe(gridRef.current);
    return () => ro.disconnect();
  }, []);

  const items = React.useMemo(() => {
    const byItem = {};
    allData.forEach(d => {
      if (!byItem[d.itemCode]) byItem[d.itemCode] = { code: d.itemCode, desc: d.description, isHV: d.isHV, periods: [] };
      byItem[d.itemCode].periods.push(d);
    });
    return Object.values(byItem).map(it => {
      it.periods.sort((a, b) => a.period.localeCompare(b.period));
      const mapes = it.periods.map(p => p.itemMape).filter(m => m != null);
      it.avgMape = mapes.length ? mapes.reduce((s, m) => s + m, 0) / mapes.length : null;
      return it;
    }).sort((a, b) => {
      if (a.isHV !== b.isHV) return a.isHV ? -1 : 1;
      return (a.avgMape ?? Infinity) - (b.avgMape ?? Infinity);
    });
  }, [allData]);

  const filtered = React.useMemo(() => {
    let rows = items;
    if (hvOnly) rows = rows.filter(it => it.isHV);
    if (exactItem) {
      rows = rows.filter(it => it.code === exactItem);
    } else if (search) {
      const s = search.toLowerCase();
      rows = rows.filter(it => (it.desc || '').toLowerCase().includes(s) || (it.code || '').toLowerCase().includes(s));
    }
    return rows;
  }, [items, hvOnly, search, exactItem]);

  // Each card is a full chart (a bar group, labels and markers per month), so
  // drawing every item at once meant tens of thousands of SVG nodes and a tab
  // that took seconds to open. Draw a first batch and add more as the list is
  // scrolled; a new search or filter starts again from the top.
  const BATCH = 10;
  const [shown, setShown] = React.useState(BATCH);
  React.useEffect(() => {
    setShown(BATCH);
    if (gridRef.current) gridRef.current.scrollTop = 0;
  }, [filtered]);
  const onGridScroll = e => {
    const el = e.currentTarget;
    if (el.scrollTop + el.clientHeight >= el.scrollHeight - 800) setShown(n => (n < filtered.length ? n + BATCH : n));
  };

  // Unique items for the search dropdown.
  const searchOptions = React.useMemo(() =>
    items.map(it => ({ label: it.desc || it.code, sub: it.code, code: it.code, isHV: it.isHV })),
    [items]);

  const hvCount = items.filter(i => i.isHV).length;
  const hasAnyActuals = items.some(it => it.periods.some(p => p.actualClosingBal != null));
  const hasAnyDir     = items.some(it => it.periods.some(p => p.directionCorrect != null));

  /* Global legend items — same as PDF page header */
  const globalLegendItems = [
    { col: ACT_COL,    label: 'Actual Closing Balance',    show: hasAnyActuals },
    { col: PRED_COL,   label: 'Predicted Closing Balance', show: true },
    { col: MAPE_GREEN, label: 'MAPE < 30% — reliable',     show: true },
    { col: MAPE_AMBER, label: 'MAPE 30–100% — directional',show: true },
    { col: MAPE_RED,   label: 'MAPE > 100% — unreliable',  show: true },
    { sym: '✗', col: MAPE_RED,   label: 'Direction wrong',   show: hasAnyDir },
    { sym: '✓', col: MAPE_GREEN, label: 'Direction correct', show: hasAnyDir },
  ].filter(x => x.show);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>

      {/* Global legend + formula bar — matches PDF page header */}
      <div style={{ background: '#fff', border: '1px solid var(--border)', borderRadius: 10, padding: '10px 14px', marginBottom: 10, flexShrink: 0 }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px 16px', marginBottom: 6 }}>
          {globalLegendItems.map((it, i) => (
            <span key={i} style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 11, color: 'var(--text-2)' }}>
              {it.sym
                ? <span style={{ fontSize: 13, fontWeight: 800, color: it.col, lineHeight: 1 }}>{it.sym}</span>
                : <span style={{ width: 11, height: 11, borderRadius: 2, background: it.col, opacity: .9, display: 'inline-block', flexShrink: 0 }}></span>}
              {it.label}
            </span>
          ))}
        </div>
        <div style={{ fontSize: 10, color: 'var(--text-3)', fontFamily: 'var(--mono)', borderTop: '1px solid #F3F4F6', paddingTop: 6 }}>
          MAPE = |Actual − Predicted| ÷ Actual × 100 &nbsp;·&nbsp; Avg MAPE = Σ(period MAPE) ÷ n &nbsp;·&nbsp; ✓/✗ = direction of balance change predicted correctly
        </div>
      </div>

      {/* Controls — search + filter + count */}
      <div style={{ display: 'flex', gap: 10, alignItems: 'center', marginBottom: 10, flexShrink: 0, flexWrap: 'wrap' }}>
        <SearchBox
          value={search}
          onType={(v) => { setSearch(v); setExactItem(null); }}
          onPick={(opt) => { setSearch(opt.label); setExactItem(opt.code); }}
          onClear={() => { setSearch(''); setExactItem(null); }}
          options={searchOptions}
          placeholder="Search items…"
          width="0 0 300px"
        />
        <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, fontWeight: 600,
          color: hvOnly ? 'var(--accent)' : 'var(--text-2)', cursor: 'pointer', userSelect: 'none',
          padding: '5px 10px', border: '1px solid', borderColor: hvOnly ? 'var(--accent)' : 'var(--border)',
          borderRadius: 6, background: hvOnly ? 'var(--accent-surface)' : '#fff' }}>
          <input type="checkbox" checked={hvOnly} onChange={e => setHvOnly(e.target.checked)} style={{ accentColor: 'var(--accent)', margin: 0 }} />
          HV Only ({hvCount})
        </label>
        <span style={{ marginLeft: 'auto', fontSize: 11, color: 'var(--text-3)' }}>
          {filtered.length} of {items.length} items
        </span>
      </div>

      {/* Scrollable grid — vertical scroll only; chart inside each card
          handles its own horizontal overflow when periods are too dense. */}
      <div ref={gridRef} onScroll={onGridScroll} style={{ flex: 1, overflow: 'auto', minHeight: 0 }}>
        {filtered.length === 0 ? (
          <div style={{ padding: 48, textAlign: 'center', color: 'var(--text-3)', fontSize: 13 }}>
            No items found{search ? ` for "${search}"` : ''}
          </div>
        ) : (() => {
          // Decide column count from measured width vs the natural chart width.
          // Chart natural width: padL(60) + N * groupW(102) + 16, plus card
          // padding (~32). 2-col fits when gridWidth >= 2 * cardW + gap.
          const periodCount = filtered[0]?.periods?.length || 0;
          const cardNeeded = 60 + periodCount * 102 + 16 + 32;
          const twoColFits = gridWidth > 0 && gridWidth >= cardNeeded * 2 + 16;
          const cols = twoColFits ? 2 : 1;
          return (
            <div style={{
              display: 'grid',
              gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
              gap: 16, paddingBottom: 16,
            }}>
              {filtered.slice(0, shown).map(it => <ItemForecastCard key={it.code} item={it} />)}
              {shown < filtered.length && (
                <button onClick={() => setShown(n => n + BATCH)} style={{ gridColumn: '1 / -1', padding: '10px', borderRadius: 8, border: '1px dashed var(--border)', background: '#fff', color: 'var(--text-2)', fontSize: 12, fontWeight: 600, cursor: 'pointer', fontFamily: 'var(--font)' }}>
                  Showing {shown} of {filtered.length} — scroll or click for more
                </button>
              )}
            </div>
          );
        })()}
      </div>
    </div>
  );
}


/* ===== ACTION COUNT BARS — grouped bars across all periods ===== */
// Month-by-month charts run newest month first, left to right (client asked for
// descending order), and scroll sideways once there are many periods. Keep them
// opened at the left-hand end, where the latest month is.
const newestFirst = (a, b) => (a.period < b.period ? 1 : a.period > b.period ? -1 : 0);
function useScrollToLatest(dep) {
  const ref = React.useRef(null);
  React.useLayoutEffect(() => {
    const el = ref.current;
    if (el) el.scrollLeft = 0;
  }, [dep]);
  return ref;
}

function ActionCountBars({ periodGroups, mode = 'predicted' }) {
  const latestRef = useScrollToLatest(periodGroups.length);
  const actions = ['Deliver', 'Return', 'No Change'];
  const colors = { Deliver: '#059669', Return: '#DC2626', 'No Change': '#D97706' };
  const data = periodGroups.slice().sort(newestFirst).map(pg => ({
    period: pg.period,
    counts: actions.map(a => pg.data.filter(d => fcAction(d, mode) === a).length),
  }));
  const max = Math.max(...data.flatMap(d => d.counts), 1);
  const fmt = p => { const [y, m] = p.split('-'); const names = ['','Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec']; return `${names[parseInt(m)]} ${y.slice(-2)}`; };
  const periodCount = data.length;
  const groupW = 96;
  const gapBetween = 24;
  const barW = (groupW - 12) / 3;
  const cH = 240, pL = 56, pT = 18, pB = 44;
  const tW = pL + periodCount * (groupW + gapBetween) + 16;
  const sH = pT + cH + pB;
  const [hg, setHg] = React.useState(null);

  return (
    <div>
      <div style={{ fontSize: 11, color: 'var(--text-3)', marginBottom: 8 }}>Item count per action across {periodCount} period{periodCount === 1 ? '' : 's'}.</div>
      <div className="h-scroller" ref={latestRef}>
      <svg width={tW} height={sH} viewBox={`0 0 ${tW} ${sH}`} style={{ display: 'block' }}>
        {[0,.25,.5,.75,1].map((p,i) => { const y = pT + cH - cH * p; return <g key={i}><line x1={pL} y1={y} x2={tW-12} y2={y} stroke="#F3F4F6"/><text x={pL-8} y={y+3.5} textAnchor="end" fontSize="10" fill="var(--text-3)" fontFamily="var(--mono)">{Math.round(max*p)}</text></g>; })}
        {data.map((row, gi) => {
          const x0 = pL + 6 + gi * (groupW + gapBetween);
          const dim = hg != null && hg !== gi;
          return (
            <g key={row.period} style={{ opacity: dim ? 0.88 : 1, transition: 'opacity .15s', cursor: 'pointer' }}
              onMouseEnter={() => setHg(gi)} onMouseLeave={() => setHg(null)}>
              {row.counts.map((c, ci) => {
                const h = (c / max) * cH;
                const x = x0 + ci * (barW + 4);
                return (
                  <g key={ci}>
                    <rect x={x} y={pT + cH - h} width={barW} height={Math.max(h, 2)} rx={4} fill={colors[actions[ci]]} opacity={.85} />
                    {c > 0 && <text x={x + barW/2} y={pT + cH - h - 4} textAnchor="middle" fontSize="10" fontWeight="700" fill="var(--text)" fontFamily="var(--mono)">{c}</text>}
                  </g>
                );
              })}
              <text x={x0 + groupW/2 - 6} y={pT + cH + 18} textAnchor="middle" fontSize="11" fill="var(--text-2)" fontWeight="500" fontFamily="var(--mono)">{fmt(row.period)}</text>
            </g>
          );
        })}
      </svg>
      </div>
      <div style={{ display: 'flex', gap: 14, justifyContent: 'center', marginTop: 6 }}>
        {actions.map(a => <div key={a} style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 11, color: 'var(--text-2)' }}><div style={{ width: 10, height: 10, borderRadius: 3, background: colors[a], opacity: .85 }}></div>{a}</div>)}
      </div>
    </div>
  );
}

/* ===== TOP HIGH-VELOCITY ITEMS — most-moved items across all periods ===== */
function HighVelocityItems({ allData, periodGroups, mode = 'predicted' }) {
  const rows = allData || (periodGroups ? periodGroups.flatMap(pg => pg.data) : []);
  const byItem = {};
  rows.forEach(d => {
    if (!d.itemCode) return;
    const q = fcQty(d, mode);
    const act = fcAction(d, mode);
    if (!byItem[d.itemCode]) byItem[d.itemCode] = { code: d.itemCode, desc: d.description, isHV: d.isHV, totalQty: 0, deliverQty: 0, returnQty: 0, periods: 0 };
    byItem[d.itemCode].totalQty += q;
    byItem[d.itemCode].periods += 1;
    if (act === 'Deliver') byItem[d.itemCode].deliverQty += q;
    else if (act === 'Return') byItem[d.itemCode].returnQty += q;
  });
  const items = Object.values(byItem).sort((a, b) => b.totalQty - a.totalQty).slice(0, 12);
  if (!items.length) return <div style={{ padding: 24, color: 'var(--text-3)', fontSize: 13, textAlign: 'center' }}>No items with movement</div>;
  const maxTotal = items[0].totalQty || 1;
  const fmtK = v => v >= 1e3 ? (v / 1e3).toFixed(1) + 'K' : Math.round(v);
  const [h, setH] = React.useState(null);

  return (
    <div>
      <div style={{ fontSize: 11, color: 'var(--text-3)', marginBottom: 12 }}>Top items by cumulative movement quantity across all periods. Bar split shows deliver vs return contribution.</div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        {items.map((it, i) => {
          const moveable = it.deliverQty + it.returnQty || 1;
          const delPct = (it.deliverQty / moveable) * 100;
          const retPct = (it.returnQty / moveable) * 100;
          const totalPct = (it.totalQty / maxTotal) * 100;
          return (
            <div key={it.code} onMouseEnter={() => setH(i)} onMouseLeave={() => setH(null)}
              style={{ display: 'grid', gridTemplateColumns: '180px 1fr 96px', alignItems: 'center', gap: 12, minHeight: 28, opacity: h != null && h !== i ? .65 : 1, transition: 'opacity .12s', cursor: 'default' }}>
              <div style={{ fontSize: 11, color: 'var(--text-2)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', textAlign: 'right', display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 5 }}>
                {it.isHV && <span style={{ fontSize: 9, fontWeight: 700, color: 'var(--accent)', background: 'var(--accent-surface)', padding: '1px 5px', borderRadius: 4, flexShrink: 0 }}>HV</span>}
                <span title={`${it.desc} · ${it.periods} period${it.periods === 1 ? '' : 's'}`}>{it.desc}</span>
              </div>
              {/* Bar: deliver (green) + return (red), with % labels inside segments */}
              <div style={{ display: 'flex', height: 22, borderRadius: 5, background: '#F3F4F6', overflow: 'hidden', width: `${totalPct}%`, minWidth: 40 }}>
                {delPct > 0 && (
                  <div style={{ width: `${delPct}%`, background: '#059669', opacity: .88, display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden', flexShrink: 0 }}>
                    {delPct >= 14 && <span style={{ fontSize: 10, fontWeight: 700, color: '#fff', fontFamily: 'var(--mono)', whiteSpace: 'nowrap' }}>{Math.round(delPct)}%</span>}
                  </div>
                )}
                {retPct > 0 && (
                  <div style={{ width: `${retPct}%`, background: '#DC2626', opacity: .88, display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden', flexShrink: 0 }}>
                    {retPct >= 14 && <span style={{ fontSize: 10, fontWeight: 700, color: '#fff', fontFamily: 'var(--mono)', whiteSpace: 'nowrap' }}>{Math.round(retPct)}%</span>}
                  </div>
                )}
              </div>
              {/* Total qty + split summary */}
              <div style={{ textAlign: 'right' }}>
                <div style={{ fontSize: 12, fontFamily: 'var(--mono)', fontWeight: 800, color: 'var(--text)' }}>{fmtK(it.totalQty)}</div>
                <div style={{ fontSize: 9, fontFamily: 'var(--mono)', color: 'var(--text-3)', marginTop: 1 }}>
                  <span style={{ color: '#059669' }}>D {Math.round(delPct)}%</span>
                  {' · '}
                  <span style={{ color: '#DC2626' }}>R {Math.round(retPct)}%</span>
                </div>
              </div>
            </div>
          );
        })}
      </div>
      <div style={{ display: 'flex', gap: 16, justifyContent: 'center', marginTop: 12, fontSize: 11, color: 'var(--text-2)' }}>
        <span style={{ display: 'flex', alignItems: 'center', gap: 5 }}><span style={{ width: 10, height: 10, borderRadius: 3, background: '#059669', opacity: .85 }}></span>Deliver share</span>
        <span style={{ display: 'flex', alignItems: 'center', gap: 5 }}><span style={{ width: 10, height: 10, borderRadius: 3, background: '#DC2626', opacity: .85 }}></span>Return share</span>
      </div>
    </div>
  );
}

/* ===== HV vs STANDARD MOVEMENT BY PERIOD ===== */
function HVMovementByPeriod({ periodGroups, mode = 'predicted' }) {
  const latestRef = useScrollToLatest(periodGroups.length);
  const fmt = p => { const [y, m] = p.split('-'); const names = ['','Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec']; return `${names[parseInt(m)]} ${y.slice(-2)}`; };
  const data = periodGroups.slice().sort(newestFirst).map(pg => {
    const hv = pg.data.filter(d => d.isHV);
    const std = pg.data.filter(d => !d.isHV);
    return {
      period: pg.period,
      hvDel: hv.filter(d => fcAction(d, mode) === 'Deliver').length,
      hvRet: hv.filter(d => fcAction(d, mode) === 'Return').length,
      stdDel: std.filter(d => fcAction(d, mode) === 'Deliver').length,
      stdRet: std.filter(d => fcAction(d, mode) === 'Return').length,
    };
  });
  const max = Math.max(...data.flatMap(d => [d.hvDel + d.stdDel, d.hvRet + d.stdRet]), 1);
  const periodCount = data.length;
  const groupW = 80;
  const gapBetween = 20;
  const barW = (groupW - 8) / 2;
  // Geometry matched to ActionCountBars (cH 240, pT 18, pB 44) so the two
  // charts sitting side-by-side share the same x-axis baseline height.
  const cH = 240, pL = 56, pT = 18, pB = 44;
  const tW = pL + periodCount * (groupW + gapBetween) + 16;
  const sH = pT + cH + pB;

  return (
    <div>
      <div style={{ fontSize: 11, color: 'var(--text-3)', marginBottom: 8 }}>Deliver and Return counts per period, stacked by HV (dark) vs Standard (light).</div>
      <div className="h-scroller" ref={latestRef}>
      <svg width={tW} height={sH} viewBox={`0 0 ${tW} ${sH}`} style={{ display: 'block' }}>
        {[0,.25,.5,.75,1].map((p,i) => { const y = pT + cH - cH * p; return <g key={i}><line x1={pL} y1={y} x2={tW-12} y2={y} stroke="#F3F4F6"/><text x={pL-8} y={y+3.5} textAnchor="end" fontSize="10" fill="var(--text-3)" fontFamily="var(--mono)">{Math.round(max*p)}</text></g>; })}
        {data.map((row, gi) => {
          const x0 = pL + 6 + gi * (groupW + gapBetween);
          // Deliver bar (left) — stacked: HV (dark) on bottom, Standard (light) on top
          const delTotal = row.hvDel + row.stdDel;
          const delH = (delTotal / max) * cH;
          const delHvH = (row.hvDel / max) * cH;
          const delStdH = (row.stdDel / max) * cH;
          // Return bar (right) — stacked
          const retTotal = row.hvRet + row.stdRet;
          const retH = (retTotal / max) * cH;
          const retHvH = (row.hvRet / max) * cH;
          const retStdH = (row.stdRet / max) * cH;
          const xDel = x0;
          const xRet = x0 + barW + 8;
          return (
            <g key={row.period}>
              {/* Deliver group — total label on top, HV count inside the dark base */}
              <rect x={xDel} y={pT + cH - delHvH - delStdH} width={barW} height={delStdH} rx={3} fill="#34D399" opacity={.85} />
              <rect x={xDel} y={pT + cH - delHvH} width={barW} height={delHvH} fill="#047857" opacity={.95} />
              {delTotal > 0 && delH > 14 && <text x={xDel + barW/2} y={pT + cH - delH - 4} textAnchor="middle" fontSize="10" fontWeight="700" fill="#047857" fontFamily="var(--mono)">{delTotal}</text>}
              {row.hvDel > 0 && delHvH >= 12 && <text x={xDel + barW/2} y={pT + cH - delHvH/2 + 3.5} textAnchor="middle" fontSize="9.5" fontWeight="800" fill="#fff" fontFamily="var(--mono)">{row.hvDel}</text>}
              {/* Return group */}
              <rect x={xRet} y={pT + cH - retHvH - retStdH} width={barW} height={retStdH} rx={3} fill="#FCA5A5" opacity={.85} />
              <rect x={xRet} y={pT + cH - retHvH} width={barW} height={retHvH} fill="#B91C1C" opacity={.95} />
              {retTotal > 0 && retH > 14 && <text x={xRet + barW/2} y={pT + cH - retH - 4} textAnchor="middle" fontSize="10" fontWeight="700" fill="#B91C1C" fontFamily="var(--mono)">{retTotal}</text>}
              {row.hvRet > 0 && retHvH >= 12 && <text x={xRet + barW/2} y={pT + cH - retHvH/2 + 3.5} textAnchor="middle" fontSize="9.5" fontWeight="800" fill="#fff" fontFamily="var(--mono)">{row.hvRet}</text>}
              <text x={x0 + (groupW - 8)/2} y={pT + cH + 18} textAnchor="middle" fontSize="11" fill="var(--text-2)" fontWeight="500" fontFamily="var(--mono)">{fmt(row.period)}</text>
              <text x={xDel + barW/2} y={pT + cH + 32} textAnchor="middle" fontSize="10" fill="#059669">Del</text>
              <text x={xRet + barW/2} y={pT + cH + 32} textAnchor="middle" fontSize="10" fill="#DC2626">Ret</text>
            </g>
          );
        })}
      </svg>
      </div>
      <div style={{ display: 'flex', gap: 16, justifyContent: 'center', marginTop: 4, fontSize: 11, color: 'var(--text-2)' }}>
        <span style={{ display: 'flex', alignItems: 'center', gap: 5 }}><span style={{ width: 10, height: 10, borderRadius: 3, background: '#047857' }}></span>Deliver · HV</span>
        <span style={{ display: 'flex', alignItems: 'center', gap: 5 }}><span style={{ width: 10, height: 10, borderRadius: 3, background: '#34D399' }}></span>Deliver · Standard</span>
        <span style={{ display: 'flex', alignItems: 'center', gap: 5 }}><span style={{ width: 10, height: 10, borderRadius: 3, background: '#B91C1C' }}></span>Return · HV</span>
        <span style={{ display: 'flex', alignItems: 'center', gap: 5 }}><span style={{ width: 10, height: 10, borderRadius: 3, background: '#FCA5A5' }}></span>Return · Standard</span>
      </div>
    </div>
  );
}

/* ===== ACTION × MAGNITUDE HEATMAP ===== */
function ActionMagnitudeHeatmap({ data, mode = 'predicted' }) {
  const buckets = [
    { label: '0–10', min: 0, max: 10 },
    { label: '10–50', min: 10, max: 50 },
    { label: '50–100', min: 50, max: 100 },
    { label: '100–500', min: 100, max: 500 },
    { label: '500–1K', min: 500, max: 1000 },
    { label: '1K–5K', min: 1000, max: 5000 },
    { label: '5K+', min: 5000, max: Infinity },
  ];
  const actions = ['Deliver', 'Return', 'No Change'];
  const colors = { Deliver: [5, 150, 105], Return: [220, 38, 38], 'No Change': [217, 119, 6] };
  const matrix = actions.map(a => buckets.map(b => data.filter(d => { const q = fcQty(d, mode); return fcAction(d, mode) === a && q >= b.min && q <= b.max; }).length));
  const maxCell = Math.max(...matrix.flat(), 1);
  const cellW = 78, cellH = 44, pL = 84, pT = 26;
  const tW = pL + buckets.length * cellW + 20;
  const tH = pT + actions.length * cellH + 8;
  const [hover, setHover] = React.useState(null);

  return (
    <div>
      <div style={{ fontSize: 11, color: 'var(--text-3)', marginBottom: 10 }}>Counts of items by {mode === 'actual' ? 'actual' : 'predicted'} action × quantity magnitude. Darker = more items in cell.</div>
      <svg width="100%" height={tH} viewBox={`0 0 ${tW} ${tH}`} style={{ overflow: 'visible' }}>
        {/* Column headers */}
        {buckets.map((b, i) => (
          <text key={i} x={pL + i * cellW + cellW / 2} y={pT - 8} textAnchor="middle" fontSize="10" fill="var(--text-3)" fontFamily="var(--mono)">{b.label}</text>
        ))}
        {/* Row labels + cells */}
        {actions.map((a, ai) => {
          const [r, g, bl] = colors[a];
          return (
            <g key={a}>
              <text x={pL - 10} y={pT + ai * cellH + cellH / 2 + 4} textAnchor="end" fontSize="11" fontWeight="600" fill={`rgb(${r},${g},${bl})`}>{a}</text>
              {matrix[ai].map((c, ci) => {
                const intensity = c / maxCell;
                const alpha = c === 0 ? 0 : 0.12 + intensity * 0.78;
                const isHover = hover && hover.r === ai && hover.c === ci;
                return (
                  <g key={ci} style={{ cursor: 'pointer' }} onMouseEnter={() => setHover({ r: ai, c: ci })} onMouseLeave={() => setHover(null)}>
                    <rect x={pL + ci * cellW + 2} y={pT + ai * cellH + 2} width={cellW - 4} height={cellH - 4} rx={6}
                      fill={c === 0 ? '#F3F4F6' : `rgba(${r},${g},${bl},${alpha})`}
                      stroke={isHover ? `rgb(${r},${g},${bl})` : 'transparent'} strokeWidth={isHover ? 2 : 0} />
                    <text x={pL + ci * cellW + cellW / 2} y={pT + ai * cellH + cellH / 2 + 4} textAnchor="middle" fontSize="12" fontWeight="700" fill={alpha > 0.4 ? '#fff' : `rgb(${r},${g},${bl})`} fontFamily="var(--mono)">{c || ''}</text>
                  </g>
                );
              })}
            </g>
          );
        })}
      </svg>
    </div>
  );
}

/* ===== MAPE DISTRIBUTION HISTOGRAM ===== */
/* ===== MAPE DISTRIBUTION (single segment) ===== */
const MAPE_DEFAULT_THRESHOLDS = [20, 50, 100, 200];
const MAPE_PALETTE = ['#059669', '#10B981', '#84CC16', '#EAB308', '#D97706', '#F97316', '#DC2626', '#991B1B'];

function buildMapeBuckets(thresholds) {
  const t = [...thresholds].filter(v => Number.isFinite(v) && v > 0).sort((a, b) => a - b);
  const out = [];
  let prev = 0;
  for (const cur of t) { out.push({ label: `${prev}–${cur}%`, min: prev, max: cur }); prev = cur; }
  out.push({ label: `${prev}%+`, min: prev, max: Infinity });
  return out;
}

function MapeBucketEditor({ thresholds, onChange }) {
  const [editing, setEditing] = React.useState(false);
  const [draft, setDraft] = React.useState(thresholds.join(', '));
  const [err, setErr] = React.useState(null);

  React.useEffect(() => { setDraft(thresholds.join(', ')); }, [thresholds]);

  const apply = () => {
    const parts = draft.split(/[,\s]+/).map(s => s.trim()).filter(Boolean).map(Number);
    if (parts.some(n => !Number.isFinite(n) || n <= 0)) { setErr('Use comma-separated positive numbers, e.g. 20, 50, 100, 200'); return; }
    if (!parts.length) { setErr('At least one threshold required.'); return; }
    setErr(null);
    onChange(parts.sort((a, b) => a - b));
    setEditing(false);
  };
  const reset = () => {
    setDraft(MAPE_DEFAULT_THRESHOLDS.join(', '));
    onChange(MAPE_DEFAULT_THRESHOLDS);
    setErr(null);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
        <span style={{ fontSize: 11, color: 'var(--text-3)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '.05em' }}>MAPE buckets</span>
        <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', flex: 1 }}>
          {thresholds.map((t, i) => (
            <span key={i} style={{ padding: '3px 9px', borderRadius: 999, fontSize: 10, fontWeight: 700, color: MAPE_PALETTE[i] || 'var(--text-2)', background: (MAPE_PALETTE[i] || '#9CA3AF') + '18', border: '1px solid ' + (MAPE_PALETTE[i] || '#9CA3AF') + '30', fontFamily: 'var(--mono)' }}>≤ {t}%</span>
          ))}
          <span style={{ padding: '3px 9px', borderRadius: 999, fontSize: 10, fontWeight: 700, color: MAPE_PALETTE[Math.min(thresholds.length, MAPE_PALETTE.length - 1)] || 'var(--text-2)', background: (MAPE_PALETTE[Math.min(thresholds.length, MAPE_PALETTE.length - 1)] || '#9CA3AF') + '18', border: '1px solid ' + (MAPE_PALETTE[Math.min(thresholds.length, MAPE_PALETTE.length - 1)] || '#9CA3AF') + '30', fontFamily: 'var(--mono)' }}>{'>'} {thresholds[thresholds.length - 1]}%</span>
        </div>
        <button onClick={() => setEditing(e => !e)} style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '4px 10px', borderRadius: 7, border: '1px solid var(--border)', background: editing ? 'var(--accent-surface)' : '#fff', color: editing ? 'var(--accent)' : 'var(--text-2)', cursor: 'pointer', fontSize: 11, fontWeight: 600, fontFamily: 'var(--font)' }}>
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 1 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/></svg>
          {editing ? 'Close' : 'Edit'}
        </button>
      </div>
      {editing && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '10px 12px', background: 'var(--accent-surface)', border: '1px solid var(--accent-border)', borderRadius: 10, flexWrap: 'wrap' }}>
          <label style={{ fontSize: 11, fontWeight: 600, color: 'var(--accent)' }}>Thresholds (%)</label>
          <input value={draft}
            onChange={e => { setDraft(e.target.value); setErr(null); }}
            onKeyDown={e => { if (e.key === 'Enter') apply(); if (e.key === 'Escape') setEditing(false); }}
            placeholder="20, 50, 100, 200"
            style={{ flex: 1, minWidth: 160, padding: '6px 10px', border: '1px solid var(--border)', borderRadius: 7, fontSize: 12, fontFamily: 'var(--mono)', color: 'var(--text)', outline: 'none', background: '#fff' }} />
          <button onClick={apply} style={{ padding: '6px 14px', borderRadius: 7, border: 'none', background: 'var(--accent)', color: '#fff', cursor: 'pointer', fontSize: 11, fontWeight: 700, fontFamily: 'var(--font)' }}>Apply</button>
          <button onClick={reset} style={{ padding: '6px 12px', borderRadius: 7, border: '1px solid var(--border)', background: '#fff', color: 'var(--text-2)', cursor: 'pointer', fontSize: 11, fontWeight: 600, fontFamily: 'var(--font)' }}>Reset</button>
          <button onClick={() => setEditing(false)} style={{ padding: '6px 12px', borderRadius: 7, border: '1px solid var(--border)', background: '#fff', color: 'var(--text-3)', cursor: 'pointer', fontSize: 11, fontWeight: 600, fontFamily: 'var(--font)' }}>Cancel</button>
          <div style={{ flexBasis: '100%', fontSize: 10, color: err ? '#DC2626' : 'var(--text-3)', marginTop: 2 }}>
            {err || 'Comma-separated cut-points (ascending). Items below the smallest go in the lowest bucket; items above the largest go in the top bucket.'}
          </div>
        </div>
      )}
    </div>
  );
}

function MapeDistributionChart({ allData, segment = 'all', thresholds: thresholdsProp, label, metric = 'mape' }) {
  const thresholds = thresholdsProp || MAPE_DEFAULT_THRESHOLDS;
  const buckets = React.useMemo(() => buildMapeBuckets(thresholds), [thresholds]);

  // Two error views over the same % bands:
  //   mape — one point per item = that item's average error across months.
  //   ape  — one point per item-month = each forecast's own error.
  const points = React.useMemo(() => {
    if (metric === 'ape') {
      return allData.filter(d => d.ape != null).map(d => ({ val: d.ape, isHV: d.isHV }));
    }
    const byItem = {};
    allData.forEach(d => {
      if (d.itemMape == null) return;
      if (!byItem[d.itemCode]) byItem[d.itemCode] = { vals: [], isHV: d.isHV };
      byItem[d.itemCode].vals.push(d.itemMape);
    });
    return Object.values(byItem).map(it => ({ val: it.vals.reduce((s, v) => s + v, 0) / it.vals.length, isHV: it.isHV }));
  }, [allData, metric]);

  const filtered = segment === 'hv' ? points.filter(p => p.isHV)
    : segment === 'std' ? points.filter(p => !p.isHV)
    : points;

  const counts = buckets.map(b => ({
    ...b,
    count: filtered.filter(p => p.val >= b.min && p.val < b.max).length,
  }));

  const total = filtered.length;
  const max = Math.max(...counts.map(c => c.count), 1);
  const wellThreshold = thresholds[Math.min(1, thresholds.length - 1)] || 50;
  const wellCount = filtered.filter(p => p.val < wellThreshold).length;
  const pctWell = total ? Math.round(wellCount / total * 100) : 0;
  const metricLabel = metric === 'ape' ? 'APE' : 'MAPE';
  const unit = metric === 'ape' ? 'monthly forecast' : 'item';

  const bW = 56, cH = 200, padL = 44, padT = 14, padB = 44, gap = 16;
  const tW = padL + counts.length * (bW + gap) + 20;
  const sH = padT + cH + padB;
  const [hb, setHb] = React.useState(null);

  if (total === 0) {
    return <div style={{ padding: 32, textAlign: 'center', color: 'var(--text-3)', fontSize: 12 }}>No {label || segment} items with {metricLabel} data.</div>;
  }

  return (
    <div>
      <div style={{ fontSize: 11, color: 'var(--text-3)', marginBottom: 8 }}>
        {total.toLocaleString()} {label || (segment === 'hv' ? 'high-value' : segment === 'std' ? 'standard' : '')} {unit}{total === 1 ? '' : 's'}.{' '}
        <strong style={{ color: pctWell >= 60 ? '#059669' : pctWell >= 30 ? '#D97706' : '#DC2626' }}>{pctWell}%</strong> have {metricLabel} &lt; {wellThreshold}%.
      </div>
      <svg width="100%" height={sH} viewBox={`0 0 ${tW} ${sH}`} style={{ overflow: 'visible' }}>
        {[0, .25, .5, .75, 1].map((p, i) => {
          const y = padT + cH - cH * p;
          return <g key={i}><line x1={padL} y1={y} x2={tW - 10} y2={y} stroke="#F3F4F6" />{p > 0 && <text x={padL - 6} y={y + 3.5} textAnchor="end" fontSize="10" fill="var(--text-3)" fontFamily="var(--mono)">{Math.round(max * p)}</text>}</g>;
        })}
        {counts.map((b, i) => {
          const x = padL + 4 + i * (bW + gap);
          const h = Math.max((b.count / max) * cH, b.count > 0 ? 3 : 0);
          const dim = hb != null && hb !== i;
          const tint = MAPE_PALETTE[Math.min(i, MAPE_PALETTE.length - 1)];
          const opacity = segment === 'hv' ? 0.95 : 0.65;
          return (
            <g key={i} style={{ opacity: dim ? 0.88 : 1, transition: 'opacity .15s', cursor: 'pointer' }}
              onMouseEnter={() => setHb(i)} onMouseLeave={() => setHb(null)}>
              <rect x={x} y={padT + cH - h} width={bW} height={h} rx={4} fill={tint} opacity={opacity} />
              {b.count > 0 && <text x={x + bW / 2} y={padT + cH - h - 5} textAnchor="middle" fontSize="11" fontWeight="700" fill={tint} fontFamily="var(--mono)">{b.count}</text>}
              <text x={x + bW / 2} y={padT + cH + 16} textAnchor="middle" fontSize="10" fill="var(--text-2)" fontWeight="600">{b.label}</text>
              {b.count > 0 && total > 0 && <text x={x + bW / 2} y={padT + cH + 30} textAnchor="middle" fontSize="9" fill="var(--text-3)" fontFamily="var(--mono)">{Math.round(b.count / total * 100)}%</text>}
            </g>
          );
        })}
      </svg>
    </div>
  );
}

/* ===== DIRECTION ACCURACY RING ===== */
function DirectionAccuracyByMonth({ allData }) {
  const latestRef = useScrollToLatest((allData || []).length);
  // All items vs High-value only (Sonu asked for an HV filter here — the chart
  // was always showing all items).
  const [segment, setSegment] = React.useState('all');
  const base = (allData || []).filter(d => d.directionCorrect != null);
  const withActuals = segment === 'hv' ? base.filter(d => d.isHV) : segment === 'std' ? base.filter(d => !d.isHV) : base;
  const total = withActuals.length;
  const correct = withActuals.filter(d => d.directionCorrect).length;
  const overallPct = total > 0 ? correct / total : 0;

  const fmt = p => { if (!p) return ''; const [y, m] = p.split('-'); const ns = ['', 'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']; return `${ns[parseInt(m)] || ''} '${y.slice(2)}`; };
  const colorFor = pct => pct >= 0.8 ? '#059669' : pct >= 0.6 ? '#D97706' : '#DC2626';

  // Month-wise: % of items whose predicted direction matched the actual move.
  const byMonth = React.useMemo(() => {
    const m = {};
    withActuals.forEach(d => {
      const k = d.period || '—';
      if (!m[k]) m[k] = { period: k, correct: 0, total: 0 };
      m[k].total++;
      if (d.directionCorrect) m[k].correct++;
    });
    return Object.values(m)
      .sort(newestFirst)
      .map(r => ({ ...r, pct: r.total ? r.correct / r.total : 0 }));
  }, [withActuals]);

  // Secondary cut: overall accuracy by predicted action.
  const actions = ['Deliver', 'Return', 'No Change'];
  const ac = (a) => a === 'Deliver' ? '#059669' : a === 'Return' ? '#DC2626' : '#D97706';
  const byAction = actions.map(a => {
    const sub = withActuals.filter(d => d.predictedAction === a);
    const cor = sub.filter(d => d.directionCorrect).length;
    return { action: a, total: sub.length, correct: cor, pct: sub.length ? cor / sub.length : 0 };
  });

  if (total === 0) return (
    <div style={{ padding: 24, textAlign: 'center', color: 'var(--text-3)', fontSize: 13 }}>No actual data available to compute direction accuracy.</div>
  );

  // SVG month bars
  const slot = 46, pL = 26, pR = 10, pT = 16, plotH = 150;
  const baseY = pT + plotH, lblH = 26, svgH = baseY + lblH;
  const minW = Math.max(pL + byMonth.length * slot + pR, 320);

  return (
    <div>
      {/* All / High-value toggle */}
      <div style={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center', gap: 8, marginBottom: 10 }}>
        <span style={{ fontSize: 10, fontWeight: 600, color: 'var(--text-2)', textTransform: 'uppercase', letterSpacing: '.06em' }}>Items</span>
        <div style={{ display: 'inline-flex', background: 'var(--surface-2)', borderRadius: 9, padding: 3, gap: 3 }}>
          {[['all', 'All'], ['std', 'Standard'], ['hv', 'High value']].map(([k, lbl]) => {
            const on = segment === k;
            return <button key={k} onClick={() => setSegment(k)} style={{ padding: '4px 13px', borderRadius: 7, border: 'none', cursor: 'pointer', fontSize: 11, fontWeight: 700, fontFamily: 'var(--font)', background: on ? 'var(--accent)' : 'transparent', color: on ? '#fff' : 'var(--text-2)', transition: 'background .12s, color .12s' }}>{lbl}</button>;
          })}
        </div>
      </div>
      <div style={{ display: 'flex', gap: 20, alignItems: 'stretch', flexWrap: 'wrap' }}>
        {/* Month-wise trend (the hero) */}
      <div style={{ flex: '1 1 440px', minWidth: 0 }}>
        <div style={{ fontSize: 11, color: 'var(--text-3)', marginBottom: 8 }}>
          Share of {segment === 'hv' ? 'high-value items' : segment === 'std' ? 'standard items' : 'items'} whose predicted direction matched the actual move, each month. Dashed line = overall average.
        </div>
        <div className="h-scroller" ref={latestRef}>
          <svg width="100%" height={svgH} viewBox={`0 0 ${minW} ${svgH}`} preserveAspectRatio="xMinYMid meet" style={{ display: 'block', minWidth: minW }}>
            {/* y gridlines 0 / 50 / 100 */}
            {[0, 0.5, 1].map((g, i) => {
              const y = baseY - g * plotH;
              return <g key={i}>
                <line x1={pL} y1={y} x2={minW - pR} y2={y} stroke="#F3F4F6" />
                <text x={pL - 5} y={y + 3} textAnchor="end" fontSize="8" fill="var(--text-3)" fontFamily="var(--mono)">{Math.round(g * 100)}</text>
              </g>;
            })}
            {/* overall average reference */}
            {(() => {
              const y = baseY - overallPct * plotH;
              return <g>
                <line x1={pL} y1={y} x2={minW - pR} y2={y} stroke="var(--text-3)" strokeWidth="1" strokeDasharray="3 3" opacity="0.65" />
                <text x={minW - pR} y={y - 3} textAnchor="end" fontSize="8" fill="var(--text-3)" fontFamily="var(--mono)">avg {Math.round(overallPct * 100)}%</text>
              </g>;
            })()}
            {/* bars */}
            {byMonth.map((r, i) => {
              const bw = slot - 14, x = pL + i * slot + 6;
              const h = Math.max(r.pct * plotH, r.total ? 1 : 0), y = baseY - h;
              return (
                <g key={r.period}>
                  <rect x={x} y={y} width={bw} height={h} rx={3} fill={colorFor(r.pct)} opacity={0.9}>
                    <title>{fmt(r.period)} · {r.correct}/{r.total} correct ({Math.round(r.pct * 100)}%)</title>
                  </rect>
                  <text x={x + bw / 2} y={y - 4} textAnchor="middle" fontSize="9" fontWeight="700" fill={colorFor(r.pct)} fontFamily="var(--mono)">{Math.round(r.pct * 100)}</text>
                  <text x={x + bw / 2} y={baseY + 12} textAnchor="middle" fontSize="8" fill="var(--text-3)" fontFamily="var(--mono)">{fmt(r.period)}</text>
                </g>
              );
            })}
          </svg>
        </div>
      </div>
      {/* Overall + per-action summary (context) */}
      <div style={{ flex: '0 0 196px', display: 'flex', flexDirection: 'column', gap: 10, borderLeft: '1px solid var(--border)', paddingLeft: 18 }}>
        <div>
          <div style={{ fontSize: 30, fontWeight: 800, fontFamily: 'var(--mono)', color: colorFor(overallPct), lineHeight: 1 }}>{Math.round(overallPct * 100)}%</div>
          <div style={{ fontSize: 11, color: 'var(--text-3)', marginTop: 3 }}>overall · {correct}/{total} correct</div>
        </div>
        <div style={{ fontSize: 10, color: 'var(--text-3)', textTransform: 'uppercase', letterSpacing: '.04em', fontWeight: 700, marginTop: 2 }}>By predicted action</div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
          {byAction.filter(b => b.total > 0).map(b => (
            <div key={b.action} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <div style={{ width: 9, height: 9, borderRadius: 2, background: ac(b.action), flexShrink: 0 }}></div>
              <div style={{ fontSize: 11, color: 'var(--text-2)', fontWeight: 500, flex: '0 0 auto', minWidth: 58 }}>{b.action}</div>
              <div style={{ flex: 1, height: 6, background: '#F3F4F6', borderRadius: 3, overflow: 'hidden', minWidth: 20 }}>
                <div style={{ height: '100%', borderRadius: 3, width: `${b.pct * 100}%`, background: colorFor(b.pct) }}></div>
              </div>
              <span style={{ fontSize: 11, fontFamily: 'var(--mono)', fontWeight: 700, color: 'var(--text-2)', flexShrink: 0 }}>{Math.round(b.pct * 100)}%</span>
            </div>
          ))}
        </div>
      </div>
      </div>
    </div>
  );
}

/* ===== PORTFOLIO ACTUAL VS PREDICTED ===== */
function PortfolioActualVsPredicted({ periodGroups }) {
  const bars = periodGroups.slice().sort(newestFirst).map(pg => {
    const predicted = pg.data.reduce((s, d) => s + (d.predictedClosingBal || 0), 0);
    const actual = pg.data.filter(d => d.actualClosingBal != null).reduce((s, d) => s + (d.actualClosingBal || 0), 0);
    const hasActual = pg.data.some(d => d.actualClosingBal != null && d.actualClosingBal > 0);
    const error = hasActual ? actual - predicted : null;
    const errorPct = hasActual && predicted > 0 ? ((actual - predicted) / predicted * 100) : null;
    return { period: pg.period, predicted, actual, hasActual, error, errorPct };
  }).filter(b => b.predicted > 0);

  if (!bars.length) return <div style={{ padding: 24, textAlign: 'center', color: 'var(--text-3)', fontSize: 13 }}>No balance data available.</div>;

  const hasAnyActual = bars.some(b => b.hasActual);
  const maxVal = Math.max(...bars.flatMap(b => [b.predicted, b.actual || 0]), 1);
  const fmtK = v => v >= 1e6 ? (v / 1e6).toFixed(1) + 'M' : v >= 1e3 ? Math.round(v / 1e3) + 'K' : Math.round(v).toLocaleString();
  const fmt = p => { const [y, m] = p.split('-'); const names = ['','Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec']; return `${names[parseInt(m)]} '${y.slice(2)}`; };

  // Taller chart area (cH) so the bars match the height of the MAPE summary
  // table next to it on the Model Accuracy page.
  const barW = 30, barGap = 6, groupGap = 28, cH = 280, padL = 56, padT = 14, padB = 44;
  const groupW = barW * 2 + barGap + groupGap;
  const tW = padL + bars.length * groupW + 20;
  const sH = padT + cH + padB;
  const [hi, setHi] = React.useState(null);

  return (
    <div>
      <div style={{ fontSize: 11, color: 'var(--text-3)', marginBottom: 10 }}>
        Aggregate closing balance: predicted (indigo) vs actual (amber) per period.
        {!hasAnyActual && ' Actual data not yet available.'}
      </div>
      <div className="h-scroller">
      <svg width={tW} height={sH} viewBox={`0 0 ${tW} ${sH}`} style={{ display: 'block' }}>
        {[0, .25, .5, .75, 1].map((p, i) => {
          const y = padT + cH - cH * p;
          return <g key={i}><line x1={padL} y1={y} x2={tW - 10} y2={y} stroke="#F3F4F6" /><text x={padL - 6} y={y + 3.5} textAnchor="end" fontSize="10" fill="var(--text-3)" fontFamily="var(--mono)">{fmtK(maxVal * p)}</text></g>;
        })}
        {bars.map((b, i) => {
          const gx = padL + 6 + i * groupW;
          const predH = Math.max((b.predicted / maxVal) * cH, 3);
          const actH = b.hasActual ? Math.max((b.actual / maxVal) * cH, 3) : 0;
          const dim = hi != null && hi !== i;
          return (
            <g key={b.period} style={{ opacity: dim ? 0.88 : 1, transition: 'opacity .15s', cursor: 'pointer' }}
              onMouseEnter={() => setHi(i)} onMouseLeave={() => setHi(null)}>
              {/* Predicted bar */}
              <rect x={gx} y={padT + cH - predH} width={barW} height={predH} rx={4} fill="var(--accent)" opacity={.75} />
              <text x={gx + barW / 2} y={padT + cH - predH - 5} textAnchor="middle" fontSize="10" fontWeight="700" fill="var(--accent)" fontFamily="var(--mono)">{fmtK(b.predicted)}</text>
              {/* Actual bar */}
              {b.hasActual && <>
                <rect x={gx + barW + barGap} y={padT + cH - actH} width={barW} height={actH} rx={4} fill="#F59E0B" opacity={.85} />
                <text x={gx + barW + barGap + barW / 2} y={padT + cH - actH - 5} textAnchor="middle" fontSize="10" fontWeight="700" fill="#B45309" fontFamily="var(--mono)">{fmtK(b.actual)}</text>
              </>}
              {/* Error label below */}
              {b.errorPct != null && (
                <text x={gx + barW + barGap / 2} y={padT + cH + 28} textAnchor="middle" fontSize="10" fontWeight="700"
                  fill={b.errorPct > 0 ? '#059669' : '#DC2626'} fontFamily="var(--mono)">
                  {b.errorPct > 0 ? '+' : ''}{b.errorPct.toFixed(1)}%
                </text>
              )}
              {/* Period label */}
              <text x={gx + (hasAnyActual ? barW + barGap / 2 : barW / 2)} y={padT + cH + 16} textAnchor="middle" fontSize="11" fill="var(--text-2)" fontWeight="600">{fmt(b.period)}</text>
            </g>
          );
        })}
      </svg>
      </div>
      <div style={{ display: 'flex', gap: 16, justifyContent: 'center', marginTop: 4 }}>
        <span style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 11, color: 'var(--text-2)' }}><span style={{ width: 10, height: 10, borderRadius: 3, background: 'var(--accent)', opacity: .75 }}></span>Predicted</span>
        {hasAnyActual && <span style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 11, color: 'var(--text-2)' }}><span style={{ width: 10, height: 10, borderRadius: 3, background: '#F59E0B', opacity: .85 }}></span>Actual</span>}
      </div>
    </div>
  );
}

/* ===== ABC TIER × ACTION CROSS-TAB ===== */
function ABCDistributionChart({ data, abcByCode, mode = 'predicted' }) {
  const tiers = ['A', 'B', 'C'];
  const actions = ['Deliver', 'Return', 'No Change'];
  const colors = { Deliver: '#059669', Return: '#DC2626', 'No Change': '#D97706' };
  const tierColors = { A: '#059669', B: '#D97706', C: '#9CA3AF' };

  const matrix = tiers.map(tier =>
    actions.map(a => data.filter(d => abcByCode[d.itemCode] === tier && fcAction(d, mode) === a).length)
  );
  const totals = tiers.map((_, i) => matrix[i].reduce((s, c) => s + c, 0));
  const maxTotal = Math.max(...totals, 1);

  const barH = 28, gap = 14, padL = 42, padR = 60, padT = 8, padB = 32;
  const chartW = 420;
  const svgH = padT + tiers.length * (barH + gap) + padB;

  const [hov, setHov] = React.useState(null);

  return (
    <div>
      <div style={{ fontSize: 11, color: 'var(--text-3)', marginBottom: 8 }}>
        Item count per ABC tier, stacked by {mode === 'actual' ? 'actual' : 'predicted'} action. A = high-value, C = low-value items.
      </div>
      <svg width="100%" height={svgH} viewBox={`0 0 ${chartW} ${svgH}`} style={{ overflow: 'visible' }}>
        {tiers.map((tier, ti) => {
          const y = padT + ti * (barH + gap);
          const total = totals[ti];
          let xOff = padL;
          return (
            <g key={tier}>
              <text x={padL - 8} y={y + barH / 2 + 4} textAnchor="end" fontSize="12" fontWeight="800"
                fill={tierColors[tier]} fontFamily="var(--mono)">{tier}</text>
              {total === 0
                ? <rect x={padL} y={y} width={chartW - padL - padR} height={barH} rx={6} fill="#F3F4F6" />
                : matrix[ti].map((count, ci) => {
                  const w = (count / maxTotal) * (chartW - padL - padR);
                  const rx0 = ci === 0 ? 6 : 0;
                  const rx1 = ci === matrix[ti].length - 1 ? 6 : 0;
                  const isHov = hov && hov.t === ti && hov.a === ci;
                  const el = (
                    <g key={ci} style={{ cursor: 'pointer' }}
                      onMouseEnter={() => setHov({ t: ti, a: ci, count })}
                      onMouseLeave={() => setHov(null)}>
                      <rect x={xOff} y={y} width={Math.max(w, 0)} height={barH}
                        fill={colors[actions[ci]]} opacity={isHov ? 1 : 0.82}
                        rx={0}
                        style={{ transition: 'opacity .15s' }}
                      />
                      {w > 22 && <text x={xOff + w / 2} y={y + barH / 2 + 4} textAnchor="middle"
                        fontSize="11" fontWeight="700" fill="#fff" fontFamily="var(--mono)">{count}</text>}
                    </g>
                  );
                  xOff += w;
                  return el;
                })
              }
              <text x={padL + (total / maxTotal) * (chartW - padL - padR) + 8} y={y + barH / 2 + 4}
                fontSize="11" fill="var(--text-3)" fontFamily="var(--mono)">{total} items</text>
            </g>
          );
        })}
        {/* x-axis grid lines */}
        {[0, .25, .5, .75, 1].map((p, i) => {
          const x = padL + p * (chartW - padL - padR);
          return <g key={i}>
            <line x1={x} y1={padT - 4} x2={x} y2={padT + tiers.length * (barH + gap) - gap} stroke="#F3F4F6" />
            {i > 0 && <text x={x} y={padT + tiers.length * (barH + gap) - gap + 14}
              textAnchor="middle" fontSize="9" fill="var(--text-3)" fontFamily="var(--mono)">{Math.round(maxTotal * p)}</text>}
          </g>;
        })}
      </svg>
      <div style={{ display: 'flex', gap: 14, justifyContent: 'center', marginTop: 4 }}>
        {actions.map(a => (
          <span key={a} style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 11, color: 'var(--text-2)' }}>
            <span style={{ width: 10, height: 10, borderRadius: 3, background: colors[a] }}></span>{a}
          </span>
        ))}
      </div>
      {hov && (
        <div style={{ textAlign: 'center', fontSize: 11, color: 'var(--text-2)', marginTop: 6 }}>
          Tier <b>{tiers[hov.t]}</b> · {actions[hov.a]}: <b style={{ color: colors[actions[hov.a]] }}>{hov.count} items</b>
        </div>
      )}
    </div>
  );
}

/* ===== BALANCE BRACKET CHART ===== */
function BalanceBracketChart({ data, mode = 'predicted' }) {
  const brackets = [
    { label: '< 1K',     min: 0,      max: 1000   },
    { label: '1K–10K',   min: 1000,   max: 10000  },
    { label: '10K–50K',  min: 10000,  max: 50000  },
    { label: '50K–200K', min: 50000,  max: 200000 },
    { label: '200K+',    min: 200000, max: Infinity },
  ];
  const actions = ['Deliver', 'Return', 'No Change'];
  const colors = { Deliver: '#059669', Return: '#DC2626', 'No Change': '#D97706' };
  const [hov, setHov] = React.useState(null);

  const matrix = brackets.map(br =>
    actions.map(a =>
      data.filter(d => {
        const bal = fcBal(d, mode) || 0;
        return fcAction(d, mode) === a && bal >= br.min && bal < br.max;
      }).length
    )
  );
  const totals = brackets.map((_, i) => matrix[i].reduce((s, c) => s + c, 0));
  const maxTotal = Math.max(...totals, 1);

  const barH = 26, gap = 10, padL = 76, padR = 56, padT = 8, padB = 12;
  const chartW = 420;
  const svgH = padT + brackets.length * (barH + gap) + padB;

  return (
    <div>
      <div style={{ fontSize: 11, color: 'var(--text-3)', marginBottom: 8 }}>
        Items grouped by {mode === 'actual' ? 'actual' : 'predicted'} closing balance. Shows where action decisions concentrate.
      </div>
      <svg width="100%" height={svgH} viewBox={`0 0 ${chartW} ${svgH}`} style={{ overflow: 'visible' }}>
        {brackets.map((br, bi) => {
          const y = padT + bi * (barH + gap);
          const total = totals[bi];
          let xOff = padL;
          return (
            <g key={bi}>
              <text x={padL - 8} y={y + barH / 2 + 4} textAnchor="end" fontSize="10"
                fill="var(--text-2)" fontWeight="600">{br.label}</text>
              {total === 0
                ? <rect x={padL} y={y} width={chartW - padL - padR} height={barH} rx={6} fill="#F3F4F6" />
                : matrix[bi].map((count, ci) => {
                  const w = (count / maxTotal) * (chartW - padL - padR);
                  const isHov = hov && hov.b === bi && hov.a === ci;
                  const el = (
                    <g key={ci} style={{ cursor: 'pointer' }}
                      onMouseEnter={() => setHov({ b: bi, a: ci, count, label: br.label })}
                      onMouseLeave={() => setHov(null)}>
                      <rect x={xOff} y={y} width={Math.max(w, 0)} height={barH}
                        fill={colors[actions[ci]]} opacity={isHov ? 1 : 0.8}
                        style={{ transition: 'opacity .15s' }} />
                      {w > 20 && <text x={xOff + w / 2} y={y + barH / 2 + 4} textAnchor="middle"
                        fontSize="10" fontWeight="700" fill="#fff" fontFamily="var(--mono)">{count}</text>}
                    </g>
                  );
                  xOff += w;
                  return el;
                })
              }
              <text x={padL + (total / maxTotal) * (chartW - padL - padR) + 8} y={y + barH / 2 + 4}
                fontSize="10" fill="var(--text-3)" fontFamily="var(--mono)">{total}</text>
            </g>
          );
        })}
      </svg>
      <div style={{ display: 'flex', gap: 14, justifyContent: 'center', marginTop: 6 }}>
        {actions.map(a => (
          <span key={a} style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 11, color: 'var(--text-2)' }}>
            <span style={{ width: 10, height: 10, borderRadius: 3, background: colors[a] }}></span>{a}
          </span>
        ))}
      </div>
      {hov && (
        <div style={{ textAlign: 'center', fontSize: 11, color: 'var(--text-2)', marginTop: 4 }}>
          Balance <b>{hov.label}</b> · {actions[hov.a]}: <b style={{ color: colors[actions[hov.a]] }}>{hov.count} items</b>
        </div>
      )}
    </div>
  );
}

Object.assign(window, { ActionDonut, TopItemsBar, HVBreakdown, ClosingBalancePortfolio, ActionFlowSankey, BalanceScatter, ModelAccuracyTable, ActionMagnitudeHeatmap, ActionCountBars, HighVelocityItems, HVMovementByPeriod, ItemForecastCard, ItemForecastsGrid, MapeDistributionChart, MapeBucketEditor, MAPE_DEFAULT_THRESHOLDS, DirectionAccuracyByMonth, PortfolioActualVsPredicted, ABCDistributionChart, BalanceBracketChart });
