// History tab of the watch card: an interactive night timeline (sleep stages, with the band's heart
// rate / HRV / SpO₂ on the same clock) and Week / Month sleep patterns. Shows only recorded data:
// gaps stay blank, and a night with duration only gets no stage chart.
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
const METRICS = [
  ['stages', 'Stages'],
  ['hr', 'Heart rate', 'bpm', 10],
  ['hrv', 'HRV', 'ms', 45],
  ['spo2', 'SpO₂', '%', 45],
];

const t2 = (ms) => new Date(ms).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
const dur = (min) => {
  const m = Math.round(min);
  return m >= 60 ? `${Math.floor(m / 60)} h ${m % 60} m` : `${m} m`;
};
const dayLabel = (key) => {
  const [y, m, d] = key.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  if (key === todayKey()) return 'Last night';
  return dt.toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short' });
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

// ---------------------------------------------------------------- night timeline
const W = 340;
const H = 150;
const PAD_X = 8;
const PAD_L = 44; // left gutter for the stage labels
const TOP = 14;
const ROW = 30;
const BASE = TOP + ROW * 3 + 14; // bottom of the stage area

function NightChart({ dayKey, sleep, metric, cursorT, setCursorT, focus, setFocus }) {
  const days = useStore((s) => s.days);
  const reduced = useReducedMotion();
  const svgRef = useRef(null);
  const segs = sleep.segs;
  const from = segs[0][0];
  const to = segs[segs.length - 1][1];
  const span = Math.max(1, to - from);
  const x = (t) => PAD_L + ((t - from) / span) * (W - PAD_L - PAD_X);
  const y = (stage) => TOP + LEVEL[stage] * ROW;
  const m = METRICS.find((q) => q[0] === metric);
  const samples = useMemo(() => nightSamples(days, dayKey, metric, from, to), [days, dayKey, metric, from, to]);

  // stepped line, broken where nothing was recorded
  const paths = [];
  let d = '';
  segs.forEach((s, i) => {
    const prev = segs[i - 1];
    if (!prev || s[0] - prev[1] > 60e3) {
      if (d) paths.push(d);
      d = `M${x(s[0]).toFixed(1)},${y(s[2])}`;
    } else {
      d += ` V${y(s[2])}`;
    }
    d += ` H${x(s[1]).toFixed(1)}`;
  });
  if (d) paths.push(d);

  const active = cursorT != null ? segs.find((s) => cursorT >= s[0] && cursorT < s[1]) : null;
  const near = cursorT != null && m?.[3] ? samples.reduce((best, p) => (Math.abs(p[0] - cursorT) < Math.abs((best?.[0] ?? Infinity) - cursorT) ? p : best), null) : null;
  const sample = near && Math.abs(near[0] - cursorT) <= m[3] * 60e3 ? near : null;

  // metric line on the same clock, scaled to its own range
  let metricPath = '';
  if (samples.length) {
    const vs = samples.map((p) => p[1]);
    const lo = Math.min(...vs);
    const hi = Math.max(...vs);
    const yv = (v) => BASE - 6 - ((v - lo) / Math.max(1, hi - lo)) * (BASE - TOP - 12);
    samples.forEach((p, i) => {
      const gap = i && p[0] - samples[i - 1][0] > m[3] * 2 * 60e3;
      metricPath += `${!i || gap ? 'M' : 'L'}${x(p[0]).toFixed(1)},${yv(p[1]).toFixed(1)} `;
    });
  }

  const pick = (e) => {
    const r = svgRef.current.getBoundingClientRect();
    const px = ((e.clientX - r.left) / r.width) * W;
    const t = from + ((px - PAD_L) / (W - PAD_L - PAD_X)) * span;
    setCursorT(Math.min(to - 1, Math.max(from, t)));
  };
  const step = (dir) => {
    const i = active ? segs.indexOf(active) : dir > 0 ? -1 : segs.length;
    const n = segs[Math.min(segs.length - 1, Math.max(0, i + dir))];
    setCursorT(n[0] + (n[1] - n[0]) / 2);
  };

  // floating label, kept inside the card
  const cx = cursorT != null ? x(cursorT) : 0;
  const tipLeft = `${Math.min(78, Math.max(22, (cx / W) * 100))}%`;

  return (
    <div className="night">
      <div className="night-chart">
        <svg ref={svgRef} viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Sleep stages through the night">
          <defs>
            <clipPath id={`reveal-${dayKey}`}>
              <motion.rect key={dayKey} x="0" y="0" height={H} initial={{ width: reduced ? W : 0 }} animate={{ width: W }} transition={{ duration: reduced ? 0 : 0.32, ease: 'easeOut' }} />
            </clipPath>
          </defs>
          {STAGES.map(([k, l]) => (
            <g key={k}>
              <line x1={PAD_L} x2={W - PAD_X} y1={y(k)} y2={y(k)} className="night-grid" />
              <text x={0} y={y(k) + 3} className="night-lbl">{l}</text>
            </g>
          ))}
          {(() => { // midnight marker
            const mid = new Date(from);
            mid.setHours(24, 0, 0, 0);
            return +mid > from && +mid < to ? <line x1={x(+mid)} x2={x(+mid)} y1={TOP - 8} y2={BASE} className="night-mid" /> : null;
          })()}
          <g clipPath={`url(#reveal-${dayKey})`} className={metric === 'stages' ? '' : 'dim'}>
            {segs.map((s, i) => (
              <rect
                key={i}
                x={x(s[0])}
                y={y(s[2])}
                width={Math.max(0.6, x(s[1]) - x(s[0]))}
                height={BASE - y(s[2])}
                className={`seg st-${s[2]} ${focus && focus !== s[2] ? 'off' : ''} ${active === s ? 'on' : ''}`}
              />
            ))}
            {paths.map((p, i) => <path key={i} d={p} className="night-line" />)}
          </g>
          {metricPath && <path d={metricPath} className={`night-metric m-${metric}`} clipPath={`url(#reveal-${dayKey})`} />}
          {cursorT != null && <line x1={cx} x2={cx} y1={TOP - 10} y2={BASE} className="night-cursor" />}
          <text x={PAD_L} y={H - 4} className="night-time">{t2(from)}</text>
          <text x={W - PAD_X} y={H - 4} textAnchor="end" className="night-time">{t2(to)}</text>
          <rect
            x="0" y="0" width={W} height={BASE + 4} fill="transparent" className="night-touch"
            onPointerDown={(e) => { e.currentTarget.setPointerCapture?.(e.pointerId); pick(e); }}
            onPointerMove={(e) => { if (e.buttons || e.pointerType === 'touch') pick(e); }}
          />
        </svg>
        {cursorT != null && active && (
          <div className="night-tip" style={{ left: tipLeft }}>
            <b className={`st-txt-${active[2]}`}>{STAGES.find((q) => q[0] === active[2])[1]}</b>{' '}
            {t2(active[0])}–{t2(active[1])} · {dur((active[1] - active[0]) / 60e3)}
            {m?.[3] && <div className="tiny">{sample ? `${m[1]} ${sample[1]} ${m[2]} at ${t2(sample[0])}` : 'No reading here'}</div>}
          </div>
        )}
      </div>
      <div className="night-legend" role="group" aria-label="Highlight a stage">
        {STAGES.map(([k, l]) => (
          <button key={k} type="button" className={`lg st-${k} ${focus === k ? 'sel' : ''}`} aria-pressed={focus === k} onClick={() => setFocus(focus === k ? null : k)}>
            <i /> {l} <span className="muted">{dur(sleep.stageMins[k] || 0)}</span>
          </button>
        ))}
      </div>
      <div className="night-steps">
        <button type="button" className="tiny link" onClick={() => step(-1)}>‹ Earlier</button>
        <span className="tiny muted">Drag across the night, or step through it</span>
        <button type="button" className="tiny link" onClick={() => step(1)}>Later ›</button>
      </div>
    </div>
  );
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

function DayView({ dayKey, setDayKey, metric, setMetric, cursorT, setCursorT, focus, setFocus }) {
  const days = useStore((s) => s.days);
  const keys = keysBack(31);
  const i = keys.indexOf(dayKey);
  const sleep = withStageMins(days[dayKey]?.sleep);
  const move = (dir) => { const k = keys[i + dir]; if (k) { setDayKey(k); setCursorT(null); setFocus(null); } };
  const summary = sleep && `Asleep ${dur(sleep.mins)}, ${t2(+new Date(sleep.start))} to ${t2(+new Date(sleep.end))}.`
    + (sleep.segs.length ? ' ' + STAGES.map(([k, l]) => `${l} ${dur(sleep.stageMins[k] || 0)}`).join(', ') + '.' : '');
  return (
    <div>
      <div className="row-between center-v night-head">
        <button type="button" className="icon-btn" disabled={i >= keys.length - 1} onClick={() => move(1)} aria-label="Earlier night">‹</button>
        <div className="night-title">
          <span className="tiny muted">🌙 {dayLabel(dayKey)}</span>
          <b className="night-total">{sleep ? dur(sleep.mins) : '—'}</b>
          {sleep && <span className="tiny muted">{t2(+new Date(sleep.start))} → {t2(+new Date(sleep.end))}</span>}
        </div>
        <button type="button" className="icon-btn" disabled={i <= 0} onClick={() => move(-1)} aria-label="Later night">›</button>
      </div>
      {!sleep && <div className="tiny muted night-empty">No sleep recorded for this night.</div>}
      {sleep && !sleep.segs.length && (
        <div className="tiny muted night-empty">Only the sleep duration was recorded ({sleep.source || 'estimate'}), so there is no stage chart for this night.</div>
      )}
      {sleep && sleep.segs.length > 0 && (
        <>
          <div className="metric-chips" role="tablist" aria-label="Show on the timeline">
            {METRICS.map(([k, l]) => (
              <button key={k} type="button" role="tab" aria-selected={metric === k} className={`mchip ${metric === k ? 'sel' : ''}`} onClick={() => setMetric(k)}>{l}</button>
            ))}
          </div>
          <NightChart dayKey={dayKey} sleep={sleep} metric={metric} cursorT={cursorT} setCursorT={setCursorT} focus={focus} setFocus={setFocus} />
        </>
      )}
      {summary && <p className="tiny muted night-summary">{summary} Source: {sleep.source || 'Health Connect'}.</p>}
    </div>
  );
}

// ---------------------------------------------------------------- week / month pattern
const CLOCK_FROM = 18; // 18:00 the evening before …
const CLOCK_SPAN = 20; // … to 14:00

function PatternView({ n, selected, setSelected, openNight }) {
  const days = useStore((s) => s.days);
  const reduced = useReducedMotion();
  const [mode, setMode] = useState('schedule');
  const rows = keysBack(n).map((k) => ({ key: k, sleep: withStageMins(days[k]?.sleep) }));
  const nights = rows.filter((r) => r.sleep);
  const pos = (iso, key) => {
    const [y, m, d] = key.split('-').map(Number);
    const origin = new Date(y, m - 1, d - 1, CLOCK_FROM);
    return Math.min(100, Math.max(0, ((+new Date(iso) - +origin) / 36e5 / CLOCK_SPAN) * 100));
  };
  const avgMins = nights.length ? nights.reduce((a, r) => a + r.sleep.mins, 0) / nights.length : 0;
  const avgClock = (field) => {
    if (!nights.length) return '—';
    const mins = nights.map((r) => { const t = new Date(r.sleep[field]); let v = t.getHours() * 60 + t.getMinutes(); if (v < CLOCK_FROM * 60 - 12 * 60) v += 1440; return v; });
    const v = Math.round(mins.reduce((a, b) => a + b, 0) / mins.length) % 1440;
    return t2(new Date(2000, 0, 1, Math.floor(v / 60), v % 60));
  };
  const sel = rows.find((r) => r.key === selected);
  const mid = ((24 - CLOCK_FROM) / CLOCK_SPAN) * 100;
  return (
    <div>
      <div className="row-between center-v">
        <div className="seg-switch small-switch" role="tablist">
          {[['schedule', 'Schedule'], ['duration', 'Duration']].map(([k, l]) => (
            <button key={k} type="button" role="tab" aria-selected={mode === k} className={mode === k ? 'sel' : ''} onClick={() => setMode(k)}>{l}</button>
          ))}
        </div>
        <span className="tiny muted">
          {nights.length ? (mode === 'schedule' ? `Bed ${avgClock('start')} · up ${avgClock('end')}` : `Avg ${dur(avgMins)}`) : ''}
          {nights.length ? ` · ${nights.length} night${nights.length > 1 ? 's' : ''}` : ''}
        </span>
      </div>
      <AnimatePresence mode="wait" initial={false}>
        <motion.div key={mode} className={`pattern ${n > 7 ? 'dense' : ''}`} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: reduced ? 0 : 0.16 }}>
          {mode === 'schedule' && <div className="pattern-mid" style={{ left: `calc(40px + (100% - 40px) * ${mid / 100})` }} title="Midnight" />}
          {rows.map((r) => {
            const s = r.sleep;
            const style = !s ? null : mode === 'schedule'
              ? { left: `${pos(s.start, r.key)}%`, width: `${Math.max(1, pos(s.end, r.key) - pos(s.start, r.key))}%` }
              : { left: 0, width: `${Math.min(100, (s.mins / 720) * 100)}%` };
            return (
              <button key={r.key} type="button" className={`pattern-row ${selected === r.key ? 'sel' : ''}`} onClick={() => setSelected(selected === r.key ? null : r.key)} aria-label={s ? `${dayLabel(r.key)}: ${dur(s.mins)}` : `${dayLabel(r.key)}: no sleep recorded`}>
                <span className="pattern-day">{n > 7 ? r.key.slice(8) : r.key === todayKey() ? 'Last' : dayLabel(r.key).split(' ')[0].replace(',', '')}</span>
                <span className="pattern-track">
                  {s && (
                    <span className="pattern-bar" style={style}>
                      {mode === 'schedule' && s.segs.length > 0 && s.segs.map((g, j) => {
                        const a = (g[0] - +new Date(s.start)) / (+new Date(s.end) - +new Date(s.start));
                        const b = (g[1] - g[0]) / (+new Date(s.end) - +new Date(s.start));
                        return <i key={j} className={`st-${g[2]}`} style={{ left: `${a * 100}%`, width: `${b * 100}%` }} />;
                      })}
                    </span>
                  )}
                </span>
              </button>
            );
          })}
          <div className="pattern-axis tiny muted">
            {(mode === 'schedule'
              ? [[0, '18:00'], [30, '00:00'], [60, '06:00'], [90, '12:00']]
              : [[0, '0 h'], [33.3, '4 h'], [66.7, '8 h'], [100, '12 h']]
            ).map(([at, l]) => <span key={l} style={{ left: `${at}%`, transform: `translateX(${at === 0 ? 0 : at >= 99 ? -100 : -50}%)` }}>{l}</span>)}
          </div>
        </motion.div>
      </AnimatePresence>
      {sel && (
        <div className="pattern-detail row-between center-v">
          <span className="small">
            <b>{dayLabel(sel.key)}</b>{' '}
            {sel.sleep ? `${t2(+new Date(sel.sleep.start))} → ${t2(+new Date(sel.sleep.end))} · ${dur(sel.sleep.mins)}` : 'No sleep recorded'}
          </span>
          {sel.sleep && <button type="button" className="btn btn-dark small-btn" onClick={() => openNight(sel.key)}>Open night</button>}
        </div>
      )}
    </div>
  );
}

export default function WatchHistory() {
  const days = useStore((s) => s.days);
  // one tap shows the latest recorded night
  const latest = keysBack(31).find((k) => days[k]?.sleep) || todayKey();
  const [range, setRange] = useState('day');
  const [dayKey, setDayKey] = useState(latest);
  const [metric, setMetric] = useState('stages');
  const [cursorT, setCursorT] = useState(null);
  const [focus, setFocus] = useState(null);
  const [selected, setSelected] = useState({ week: null, month: null });
  const openNight = (k) => { setDayKey(k); setCursorT(null); setFocus(null); setRange('day'); };
  return (
    <div className="watch-history">
      <div className="seg-switch" role="tablist" aria-label="History range">
        {[['day', 'Night'], ['week', 'Week'], ['month', 'Month']].map(([k, l]) => (
          <button key={k} type="button" role="tab" aria-selected={range === k} className={range === k ? 'sel' : ''} onClick={() => setRange(k)}>{l}</button>
        ))}
      </div>
      {range === 'day' && <DayView dayKey={dayKey} setDayKey={setDayKey} metric={metric} setMetric={setMetric} cursorT={cursorT} setCursorT={setCursorT} focus={focus} setFocus={setFocus} />}
      {range !== 'day' && (
        <PatternView
          key={range}
          n={range === 'week' ? 7 : 30}
          selected={selected[range]}
          setSelected={(k) => setSelected((s) => ({ ...s, [range]: k }))}
          openNight={openNight}
        />
      )}
    </div>
  );
}
