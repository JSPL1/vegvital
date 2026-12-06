// History tab of the watch card: a compact night report with an interactive stage timeline (the
// band's heart rate / HRV / SpO₂ on the same clock) and a Week sleep pattern. Shows only recorded
// data: gaps stay blank, and a night with duration only gets no stage chart.
import { useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import { useStore, todayKey } from '../lib/store.js';

const STAGES = [
  ['awake', 'Awake'],
  ['rem', 'REM'],
  ['light', 'Light'],
  ['deep', 'Deep'],
];
const LEVEL = { awake: 0, rem: 1, light: 2, deep: 3 };
// key, label, unit, how far (min) a sample may be from the cursor and still count
const METRICS = [
  ['stages', 'Stages'],
  ['hr', 'Heart', 'bpm', 10],
  ['hrv', 'HRV', 'ms', 45],
  ['spo2', 'SpO₂', '%', 45],
];
const EASE = [0.22, 1, 0.36, 1];

const t2 = (ms) => new Date(ms).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
const dur = (min) => {
  const m = Math.round(min);
  return m >= 60 ? `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, '0')}m` : `${m}m`;
};
const dayLabel = (key) => {
  if (key === todayKey()) return 'Last night';
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short' });
};
const keysBack = (n) => Array.from({ length: n }, (_, i) => {
  const d = new Date();
  d.setDate(d.getDate() - i);
  return todayKey(d);
});

/** The band readings for a night: that day's archive plus the evening before. */
function nightSamples(days, key, metric, from, to) {
  if (metric === 'stages') return [];
  const [y, m, d] = key.split('-').map(Number);
  const prev = todayKey(new Date(y, m - 1, d - 1));
  const list = [...(days[prev]?.band?.[metric] || []), ...(days[key]?.band?.[metric] || [])];
  return list.filter(([t]) => t >= from && t <= to).sort((a, b) => a[0] - b[0]);
}

/** Stage minutes from the segments (or the source's own totals). */
function withStageMins(sleep) {
  if (!sleep) return null;
  const segs = Array.isArray(sleep.segs) ? sleep.segs.filter((s) => LEVEL[s[2]] != null) : [];
  const stageMins = {};
  segs.forEach((s) => { stageMins[s[2]] = (stageMins[s[2]] || 0) + (s[1] - s[0]) / 60e3; });
  if (!segs.length && sleep.stages) Object.assign(stageMins, sleep.stages);
  return { ...sleep, segs, stageMins };
}

// ---------------------------------------------------------------- night timeline
const W = 340;
const PAD_L = 4;
const PAD_R = 4;
const TOP = 8;
const ROW = 22; // distance between stage lanes
const BAR = 12; // height of a stage block
const BASE = TOP + ROW * 3 + BAR;
const H = BASE + 16;

function NightChart({ dayKey, sleep, metric, cursorT, setCursorT, focus }) {
  const days = useStore((s) => s.days);
  const reduced = useReducedMotion();
  const svgRef = useRef(null);
  const segs = sleep.segs;
  const from = segs[0][0];
  const to = segs[segs.length - 1][1];
  const span = Math.max(1, to - from);
  const x = (t) => PAD_L + ((t - from) / span) * (W - PAD_L - PAD_R);
  const y = (stage) => TOP + LEVEL[stage] * ROW;
  const m = METRICS.find((q) => q[0] === metric);
  const samples = useMemo(() => nightSamples(days, dayKey, metric, from, to), [days, dayKey, metric, from, to]);

  // connectors between neighbouring blocks (not across gaps)
  const links = [];
  segs.forEach((s, i) => {
    const p = segs[i - 1];
    if (p && s[0] - p[1] <= 60e3 && p[2] !== s[2]) {
      const a = y(p[2]);
      const b = y(s[2]);
      links.push({ x: x(s[0]), y1: Math.min(a, b) + BAR / 2, y2: Math.max(a, b) + BAR / 2, k: i });
    }
  });

  const active = cursorT != null ? segs.find((s) => cursorT >= s[0] && cursorT < s[1]) : null;
  const near = cursorT != null && m?.[3] ? samples.reduce((best, p) => (Math.abs(p[0] - cursorT) < Math.abs((best?.[0] ?? Infinity) - cursorT) ? p : best), null) : null;
  const sample = near && Math.abs(near[0] - cursorT) <= m[3] * 60e3 ? near : null;

  // metric line on the same clock, scaled to its own range; broken across missing readings
  let metricPath = '';
  let metricRange = null;
  if (samples.length) {
    const vs = samples.map((p) => p[1]);
    const lo = Math.min(...vs);
    const hi = Math.max(...vs);
    metricRange = [lo, hi];
    const yv = (v) => BASE - 2 - ((v - lo) / Math.max(1, hi - lo)) * (BASE - TOP - 4);
    samples.forEach((p, i) => {
      const gap = i && p[0] - samples[i - 1][0] > m[3] * 2 * 60e3;
      metricPath += `${!i || gap ? 'M' : 'L'}${x(p[0]).toFixed(1)},${yv(p[1]).toFixed(1)} `;
    });
  }

  const pick = (e) => {
    const r = svgRef.current.getBoundingClientRect();
    const px = ((e.clientX - r.left) / r.width) * W;
    const t = from + ((px - PAD_L) / (W - PAD_L - PAD_R)) * span;
    setCursorT(Math.min(to - 1, Math.max(from, t)));
  };

  const cx = cursorT != null ? x(cursorT) : 0;
  const tipLeft = `${Math.min(80, Math.max(20, (cx / W) * 100))}%`;
  const mid = new Date(from);
  mid.setHours(24, 0, 0, 0);
  const showMid = +mid > from && +mid < to;
  const dimStages = metric !== 'stages';
  const reveal = reduced ? 0 : 0.32;

  return (
    <div className="night-chart">
      <svg ref={svgRef} viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Sleep stages through the night">
        <defs>
          {STAGES.map(([k]) => (
            <linearGradient key={k} id={`g-${k}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" className={`gs-${k} a`} />
              <stop offset="1" className={`gs-${k} b`} />
            </linearGradient>
          ))}
          <clipPath id={`reveal-${dayKey}`}>
            <motion.rect key={dayKey} x="0" y="0" height={H} initial={{ width: reveal ? 0 : W }} animate={{ width: W }} transition={{ duration: reveal, ease: EASE }} />
          </clipPath>
        </defs>
        {STAGES.map(([k]) => <line key={k} x1={PAD_L} x2={W - PAD_R} y1={y(k) + BAR / 2} y2={y(k) + BAR / 2} className="night-lane" />)}
        {showMid && <line x1={x(+mid)} x2={x(+mid)} y1={TOP - 4} y2={BASE + 2} className="night-mid" />}
        <g clipPath={`url(#reveal-${dayKey})`} className={`night-stages ${dimStages ? 'dim' : ''}`}>
          {links.map((l) => <line key={l.k} x1={l.x} x2={l.x} y1={l.y1} y2={l.y2} className="night-link" />)}
          {segs.map((s, i) => (
            <rect
              key={i}
              x={x(s[0])}
              y={y(s[2])}
              width={Math.max(1.2, x(s[1]) - x(s[0]))}
              height={BAR}
              rx={Math.min(4, (x(s[1]) - x(s[0])) / 2)}
              fill={`url(#g-${s[2]})`}
              className={`blk st-${s[2]} ${focus && focus !== s[2] ? 'off' : ''} ${active === s ? 'on' : ''}`}
            />
          ))}
        </g>
        {metricPath && (
          <motion.path
            key={`${dayKey}-${metric}`}
            d={metricPath}
            className={`night-metric m-${metric}`}
            initial={{ pathLength: reduced ? 1 : 0, opacity: reduced ? 1 : 0.4 }}
            animate={{ pathLength: 1, opacity: 1 }}
            transition={{ duration: reduced ? 0 : 0.5, ease: EASE }}
          />
        )}
        {cursorT != null && (
          <g className="night-cursor">
            <line x1={cx} x2={cx} y1={TOP - 4} y2={BASE + 2} />
            {active && <circle cx={cx} cy={y(active[2]) + BAR / 2} r="3.5" />}
          </g>
        )}
        <text x={PAD_L} y={H - 3} className="night-time">{t2(from)}</text>
        {showMid && <text x={x(+mid)} y={H - 3} textAnchor="middle" className="night-time">00:00</text>}
        <text x={W - PAD_R} y={H - 3} textAnchor="end" className="night-time">{t2(to)}</text>
        <rect
          x="0" y="0" width={W} height={BASE + 4} fill="transparent" className="night-touch"
          onPointerDown={(e) => { e.currentTarget.setPointerCapture?.(e.pointerId); pick(e); }}
          onPointerMove={(e) => { if (e.buttons || e.pointerType === 'touch') pick(e); }}
        />
      </svg>
      {metric !== 'stages' && !samples.length && <div className="tiny muted night-note">No {m[1]} readings from the band this night.</div>}
      {metric !== 'stages' && metricRange && cursorT == null && <div className="tiny muted night-note">{m[1]} {metricRange[0]}–{metricRange[1]} {m[2]} · drag to read a moment</div>}
      <AnimatePresence>
        {cursorT != null && active && (
          <motion.div className="night-tip" style={{ left: tipLeft }} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.12 }}>
            <b className={`st-txt-${active[2]}`}>{STAGES.find((q) => q[0] === active[2])[1]}</b>{' '}
            {t2(active[0])}–{t2(active[1])} · {dur((active[1] - active[0]) / 60e3)}
            {m?.[3] && <div className="tiny">{sample ? `${m[1]} ${sample[1]} ${m[2]} · ${t2(sample[0])}` : 'No reading here'}</div>}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// ---------------------------------------------------------------- dedicated metric graph
const MW = 340, MPAD_L = 6, MPAD_R = 32, MTOP = 10, MBOT = 18, MPLOT = 92;
const MH = MTOP + MPLOT + MBOT;

/** A full graph of one band metric (Heart / HRV / SpO₂) over the night: gradient area, line, min/avg/max, drag to read. */
function MetricChart({ dayKey, sleep, metric, cursorT, setCursorT }) {
  const days = useStore((s) => s.days);
  const reduced = useReducedMotion();
  const svgRef = useRef(null);
  const m = METRICS.find((q) => q[0] === metric);
  const from = sleep.segs[0][0];
  const to = sleep.segs[sleep.segs.length - 1][1];
  const span = Math.max(1, to - from);
  const samples = useMemo(() => nightSamples(days, dayKey, metric, from, to), [days, dayKey, metric, from, to]);
  const x = (t) => MPAD_L + ((t - from) / span) * (MW - MPAD_L - MPAD_R);

  if (!samples.length) {
    return <div className="metric-chart empty"><div className="tiny muted night-note">No {m[1]} readings from the band this night.</div></div>;
  }
  const vs = samples.map((p) => p[1]);
  const lo = Math.min(...vs), hi = Math.max(...vs);
  const avg = Math.round(vs.reduce((a, b) => a + b, 0) / vs.length);
  const pad = Math.max(1, (hi - lo) * 0.2);
  const yLo = lo - pad, yHi = hi + pad;
  const yv = (v) => MTOP + (1 - (v - yLo) / Math.max(1, yHi - yLo)) * MPLOT;
  const floor = MTOP + MPLOT;

  // line + gradient area, broken only across a real hole (overnight readings are often 20–40 min apart)
  const gapMs = 90 * 60e3;
  let line = '', area = '';
  samples.forEach((p, i) => {
    const gap = i && p[0] - samples[i - 1][0] > gapMs;
    const px = x(p[0]).toFixed(1), py = yv(p[1]).toFixed(1);
    if (!i || gap) { if (i) area += `L${x(samples[i - 1][0]).toFixed(1)},${floor} Z `; line += `M${px},${py} `; area += `M${px},${floor} L${px},${py} `; }
    else { line += `L${px},${py} `; area += `L${px},${py} `; }
  });
  area += `L${x(samples[samples.length - 1][0]).toFixed(1)},${floor} Z`;

  const near = cursorT != null ? samples.reduce((b, p) => (Math.abs(p[0] - cursorT) < Math.abs((b?.[0] ?? Infinity) - cursorT) ? p : b), null) : null;
  const sample = near && Math.abs(near[0] - cursorT) <= m[3] * 60e3 ? near : null;
  const pick = (e) => {
    const r = svgRef.current.getBoundingClientRect();
    const px = ((e.clientX - r.left) / r.width) * MW;
    const t = from + ((px - MPAD_L) / (MW - MPAD_L - MPAD_R)) * span;
    setCursorT(Math.min(to - 1, Math.max(from, t)));
  };
  const guides = hi === lo ? [[hi, 'avg']] : [[hi, 'hi'], [avg, 'avg'], [lo, 'lo']];
  const reveal = reduced ? 0 : 0.4;

  return (
    <div className={`metric-chart m-${metric}`}>
      <div className="metric-stats">
        <b className="metric-now">{sample ? sample[1] : avg}<u>{m[2]}</u></b>
        <span className="tiny muted">{sample ? `at ${t2(sample[0])}` : `avg ${avg} · low ${lo} · high ${hi}`}</span>
      </div>
      <svg ref={svgRef} viewBox={`0 0 ${MW} ${MH}`} role="img" aria-label={`${m[1]} through the night, average ${avg} ${m[2]}`}>
        <defs>
          <linearGradient id={`ma-${dayKey}-${metric}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" className="ma-a" /><stop offset="1" className="ma-b" />
          </linearGradient>
          <clipPath id={`mrev-${dayKey}-${metric}`}>
            <motion.rect key={`${dayKey}-${metric}`} x="0" y="0" height={MH} initial={{ width: reveal ? 0 : MW }} animate={{ width: MW }} transition={{ duration: reveal, ease: EASE }} />
          </clipPath>
        </defs>
        {guides.map(([v, c]) => (
          <g key={c}>
            <line x1={MPAD_L} x2={MW - MPAD_R} y1={yv(v)} y2={yv(v)} className={`mguide ${c}`} />
            <text x={MW - MPAD_R + 3} y={yv(v) + 3} className="mguide-txt">{v}</text>
          </g>
        ))}
        <g clipPath={`url(#mrev-${dayKey}-${metric})`}>
          <path d={area} className="marea" fill={`url(#ma-${dayKey}-${metric})`} />
          <motion.path d={line} className="mline" initial={{ pathLength: reduced ? 1 : 0 }} animate={{ pathLength: 1 }} transition={{ duration: reduced ? 0 : 0.55, ease: EASE }} />
        </g>
        {sample && (
          <g className="night-cursor">
            <line x1={x(sample[0])} x2={x(sample[0])} y1={MTOP - 4} y2={floor} />
            <circle cx={x(sample[0])} cy={yv(sample[1])} r="3.8" />
          </g>
        )}
        <text x={MPAD_L} y={MH - 3} className="night-time">{t2(from)}</text>
        <text x={x(to)} y={MH - 3} textAnchor="end" className="night-time">{t2(to)}</text>
        <rect
          x="0" y="0" width={MW} height={floor + 4} fill="transparent" className="night-touch"
          onPointerDown={(e) => { e.currentTarget.setPointerCapture?.(e.pointerId); pick(e); }}
          onPointerMove={(e) => { if (e.buttons || e.pointerType === 'touch') pick(e); }}
        />
      </svg>
      <div className="tiny muted night-note">{sample ? `${m[1]} ${sample[1]} ${m[2]} · ${t2(sample[0])}` : `${samples.length} readings · drag to read a moment`}</div>
    </div>
  );
}

/** Stage share as one stacked bar that grows in; tap a stage to highlight it on the timeline. */
function StageBar({ sleep, focus, setFocus }) {
  const reduced = useReducedMotion();
  const total = STAGES.reduce((a, [k]) => a + (sleep.stageMins[k] || 0), 0) || 1;
  return (
    <div className="stage-mix">
      <div className="stage-bar">
        {STAGES.map(([k], i) => (
          <motion.i
            key={k}
            className={`st-bg-${k} ${focus && focus !== k ? 'off' : ''}`}
            initial={{ width: reduced ? `${((sleep.stageMins[k] || 0) / total) * 100}%` : 0 }}
            animate={{ width: `${((sleep.stageMins[k] || 0) / total) * 100}%` }}
            transition={{ duration: reduced ? 0 : 0.45, delay: reduced ? 0 : 0.12 + i * 0.05, ease: EASE }}
          />
        ))}
      </div>
      <div className="stage-keys" role="group" aria-label="Highlight a stage">
        {STAGES.map(([k, l]) => (
          <button key={k} type="button" className={`sk ${focus === k ? 'sel' : ''}`} aria-pressed={focus === k} onClick={() => setFocus(focus === k ? null : k)}>
            <i className={`st-bg-${k}`} />
            <span>{l}</span>
            <b>{dur(sleep.stageMins[k] || 0)}</b>
          </button>
        ))}
      </div>
    </div>
  );
}

function NightView({ dayKey, setDayKey, metric, setMetric, cursorT, setCursorT, focus, setFocus }) {
  const days = useStore((s) => s.days);
  const keys = keysBack(31);
  const i = keys.indexOf(dayKey);
  const sleep = withStageMins(days[dayKey]?.sleep);
  const move = (dir) => { const k = keys[i + dir]; if (k) { setDayKey(k); setCursorT(null); setFocus(null); } };
  const step = (dir) => {
    const segs = sleep.segs;
    const cur = cursorT != null ? segs.findIndex((s) => cursorT >= s[0] && cursorT < s[1]) : dir > 0 ? -1 : segs.length;
    const n = segs[Math.min(segs.length - 1, Math.max(0, cur + dir))];
    setCursorT(n[0] + (n[1] - n[0]) / 2);
  };
  const summary = sleep && `Asleep ${dur(sleep.mins)}, ${t2(+new Date(sleep.start))} to ${t2(+new Date(sleep.end))}.`
    + (sleep.segs.length ? ' ' + STAGES.map(([k, l]) => `${l} ${dur(sleep.stageMins[k] || 0)}`).join(', ') + '.' : '');
  return (
    <div className="night">
      <div className="night-head">
        <button type="button" className="icon-btn" disabled={i >= keys.length - 1} onClick={() => move(1)} aria-label="Earlier night">‹</button>
        <div className="night-title">
          <span className="tiny muted">🌙 {dayLabel(dayKey)}{sleep ? ` · ${t2(+new Date(sleep.start))} → ${t2(+new Date(sleep.end))}` : ''}</span>
          <AnimatePresence mode="wait" initial={false}>
            <motion.b key={dayKey} className="night-total" initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }} transition={{ duration: 0.16 }}>
              {sleep ? dur(sleep.mins) : '—'}
            </motion.b>
          </AnimatePresence>
        </div>
        <button type="button" className="icon-btn" disabled={i <= 0} onClick={() => move(-1)} aria-label="Later night">›</button>
      </div>
      {!sleep && <div className="tiny muted night-empty">No sleep recorded for this night.</div>}
      {sleep && !sleep.segs.length && (
        <div className="tiny muted night-empty">Only the sleep duration was recorded ({sleep.source || 'estimate'}), so there is no stage chart for this night.</div>
      )}
      {sleep && sleep.segs.length > 0 && (
        <>
          <StageBar sleep={sleep} focus={focus} setFocus={setFocus} />
          <div className="night-tools">
            <div className="metric-chips" role="tablist" aria-label="Show on the timeline">
              {METRICS.map(([k, l]) => (
                <button key={k} type="button" role="tab" aria-selected={metric === k} className={`mchip ${metric === k ? 'sel' : ''}`} onClick={() => setMetric(k)}>{l}</button>
              ))}
            </div>
            <div className="steppers">
              <button type="button" className="icon-btn sm" onClick={() => step(-1)} aria-label="Earlier stage">‹</button>
              <button type="button" className="icon-btn sm" onClick={() => step(1)} aria-label="Later stage">›</button>
            </div>
          </div>
          {metric === 'stages'
            ? <NightChart dayKey={dayKey} sleep={sleep} metric={metric} cursorT={cursorT} setCursorT={setCursorT} focus={focus} />
            : <MetricChart dayKey={dayKey} sleep={sleep} metric={metric} cursorT={cursorT} setCursorT={setCursorT} />}
        </>
      )}
      {summary && <p className="sr-only">{summary} Source: {sleep.source || 'Health Connect'}.</p>}
      {sleep && <div className="tiny muted night-src">Source: {sleep.source || 'Health Connect'}</div>}
    </div>
  );
}

// ---------------------------------------------------------------- week pattern
function WeekView({ selected, setSelected, openNight }) {
  const days = useStore((s) => s.days);
  const reduced = useReducedMotion();
  const [mode, setMode] = useState('schedule');
  const rows = keysBack(7).map((k) => ({ key: k, sleep: withStageMins(days[k]?.sleep) }));
  const nights = rows.filter((r) => r.sleep);

  // the clock window fits the week's nights (whole hours), so the bars use the width
  const hourOf = (iso, key) => {
    const [y, m, d] = key.split('-').map(Number);
    return (+new Date(iso) - +new Date(y, m - 1, d)) / 36e5; // hours from the wake day's midnight
  };
  const lo = nights.length ? Math.floor(Math.min(...nights.map((r) => hourOf(r.sleep.start, r.key)))) - 1 : -6;
  const hi = nights.length ? Math.ceil(Math.max(...nights.map((r) => hourOf(r.sleep.end, r.key)))) + 1 : 10;
  const pos = (iso, key) => ((hourOf(iso, key) - lo) / (hi - lo)) * 100;
  const maxMin = Math.max(480, ...nights.map((r) => r.sleep.mins));
  const avgMins = nights.length ? nights.reduce((a, r) => a + r.sleep.mins, 0) / nights.length : 0;
  const avgClock = (field) => {
    const h = nights.reduce((a, r) => a + hourOf(r.sleep[field], r.key), 0) / nights.length;
    return t2(new Date(2000, 0, 1, 0, Math.round(h * 60)));
  };
  const ticks = [];
  for (let h = Math.ceil(lo / 3) * 3; h <= hi; h += 3) ticks.push(h);
  const sel = rows.find((r) => r.key === selected);

  return (
    <div className="week">
      <div className="week-head">
        <div className="seg-switch small-switch" role="tablist">
          {[['schedule', 'Schedule'], ['duration', 'Duration']].map(([k, l]) => (
            <button key={k} type="button" role="tab" aria-selected={mode === k} className={mode === k ? 'sel' : ''} onClick={() => setMode(k)}>{l}</button>
          ))}
        </div>
        {nights.length > 0 && (
          <span className="tiny muted">
            {mode === 'schedule' ? `${avgClock('start')} → ${avgClock('end')}` : `avg ${dur(avgMins)}`} · {nights.length} night{nights.length > 1 ? 's' : ''}
          </span>
        )}
      </div>
      <AnimatePresence mode="wait" initial={false}>
        <motion.div key={mode} className="pattern" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: reduced ? 0 : 0.16 }}>
          <div className="pattern-grid">
            {mode === 'schedule' && ticks.map((h) => <i key={h} className={h % 24 === 0 ? 'midnight' : ''} style={{ left: `${((h - lo) / (hi - lo)) * 100}%` }} />)}
          </div>
          {rows.map((r, idx) => {
            const s = r.sleep;
            const left = s && mode === 'schedule' ? pos(s.start, r.key) : 0;
            const width = !s ? 0 : mode === 'schedule' ? Math.max(1, pos(s.end, r.key) - pos(s.start, r.key)) : (s.mins / maxMin) * 100;
            const len = s ? +new Date(s.end) - +new Date(s.start) : 1;
            return (
              <button key={r.key} type="button" className={`pattern-row ${selected === r.key ? 'sel' : ''}`} onClick={() => setSelected(selected === r.key ? null : r.key)} aria-label={s ? `${dayLabel(r.key)}: ${dur(s.mins)}` : `${dayLabel(r.key)}: no sleep recorded`}>
                <span className="pattern-day">{r.key === todayKey() ? 'Last' : dayLabel(r.key).split(' ')[0].replace(',', '')}</span>
                <span className="pattern-track">
                  {s && (
                    <motion.span
                      className="pattern-bar"
                      style={{ left: `${left}%`, originX: 0 }}
                      initial={{ width: reduced ? `${width}%` : 0, opacity: reduced ? 1 : 0.3 }}
                      animate={{ width: `${width}%`, opacity: 1 }}
                      transition={{ duration: reduced ? 0 : 0.4, delay: reduced ? 0 : idx * 0.035, ease: EASE }}
                    >
                      {mode === 'schedule' && s.segs.map((g, j) => (
                        <i key={j} className={`st-bg-${g[2]}`} style={{ left: `${((g[0] - +new Date(s.start)) / len) * 100}%`, width: `${((g[1] - g[0]) / len) * 100}%` }} />
                      ))}
                    </motion.span>
                  )}
                  {!s && <span className="pattern-none" />}
                </span>
                <span className="pattern-val">{s ? dur(s.mins) : '—'}</span>
              </button>
            );
          })}
          <div className="pattern-axis tiny muted">
            {(mode === 'schedule'
              ? ticks.map((h) => [((h - lo) / (hi - lo)) * 100, `${String(((h % 24) + 24) % 24).padStart(2, '0')}:00`])
              : [[0, '0h'], [50, `${Math.round(maxMin / 120)}h`], [100, `${Math.round(maxMin / 60)}h`]]
            ).map(([at, l]) => <span key={`${at}-${l}`} style={{ left: `${at}%`, transform: `translateX(${at <= 1 ? 0 : at >= 99 ? -100 : -50}%)` }}>{l}</span>)}
          </div>
        </motion.div>
      </AnimatePresence>
      <AnimatePresence>
        {sel && (
          <motion.div className="pattern-detail" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} transition={{ duration: reduced ? 0 : 0.18 }}>
            <span className="small">
              <b>{dayLabel(sel.key)}</b>{' '}
              {sel.sleep ? `${t2(+new Date(sel.sleep.start))} → ${t2(+new Date(sel.sleep.end))} · ${dur(sel.sleep.mins)}` : 'No sleep recorded'}
            </span>
            {sel.sleep && <button type="button" className="btn btn-dark small-btn" onClick={() => openNight(sel.key)}>Open night</button>}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default function WatchHistory() {
  const days = useStore((s) => s.days);
  // one tap shows the latest recorded night
  const latest = keysBack(31).find((k) => days[k]?.sleep) || todayKey();
  const [range, setRange] = useState('night');
  const [dayKey, setDayKey] = useState(latest);
  const [metric, setMetric] = useState('stages');
  const [cursorT, setCursorT] = useState(null);
  const [focus, setFocus] = useState(null);
  const [selected, setSelected] = useState(null);
  const openNight = (k) => { setDayKey(k); setCursorT(null); setFocus(null); setRange('night'); };
  return (
    <div className="watch-history">
      <div className="seg-switch" role="tablist" aria-label="History range">
        {[['night', 'Night'], ['week', 'Week']].map(([k, l]) => (
          <button key={k} type="button" role="tab" aria-selected={range === k} className={range === k ? 'sel' : ''} onClick={() => setRange(k)}>{l}</button>
        ))}
      </div>
      {range === 'night'
        ? <NightView dayKey={dayKey} setDayKey={setDayKey} metric={metric} setMetric={setMetric} cursorT={cursorT} setCursorT={setCursorT} focus={focus} setFocus={setFocus} />
        : <WeekView selected={selected} setSelected={setSelected} openNight={openNight} />}
    </div>
  );
}
