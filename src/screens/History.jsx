import { useState, useEffect, useRef } from 'react';
import { motion } from 'framer-motion';
import { useStore, todayKey, emptyDay } from '../lib/store.js';
import { burned, fmtH, fmtTime, macroGoals } from '../lib/calc.js';
import { sumNutrition, findFood } from '../data/foods.js';
import { MEAL_SLOTS } from '../data/plan.js';
import { usePhoto } from '../lib/photos.js';
import { pullAll, cloudOn } from '../lib/cloud.js';
import { importGalleryPhotos } from '../lib/pending.js';
import PhotoDiary from '../components/PhotoDiary.jsx';
import { Card, stagger, rise, Sheet, Button, Pill, Bar, CountUp, Ring, tap } from '../components/ui.jsx';

export function Story({ food }) {
  if (!food?.about) return null;
  return (
    <div className="story">
      <div className="tiny b">📜 History{food.region ? ` · 📍 ${food.region}` : ''}</div>
      <div className="small">{food.about}</div>
    </div>
  );
}

const SRC = { photo: '📸 photo', plan: '✓ plan', 'plan-auto': 'auto', manual: '✍️ added' };

function MiniPhoto({ p, onOpen }) {
  const src = usePhoto(p.id, { thumb: true });
  return (
    <button className="yp-item" onClick={() => onOpen(p)}>
      {src ? <img src={src} alt="" /> : <span>🍽</span>}
      <small>{new Date(p.time).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}</small>
    </button>
  );
}

function BigPhoto({ id }) {
  const src = usePhoto(id);
  return src ? <img src={src} alt="" className="pd-big" /> : <div className="tiny muted">Loading photo from cloud…</div>;
}

/** The user's own photos of this food, from every day (pictures come from the cloud). */
export function YourPhotos({ food }) {
  const photos = useStore((s) => s.photos) || {};
  const [big, setBig] = useState(null);
  const mine = Object.values(photos).flat()
    .filter((p) => p.name && (p.name.toLowerCase() === food.name.toLowerCase() || findFood(p.name)?.id === food.id))
    .sort((a, b) => new Date(b.time) - new Date(a.time));
  if (!mine.length) return null;
  return (
    <div className="col gap">
      <div className="tiny b">📷 Your photos of this food ({mine.length})</div>
      <div className="yp-strip">{mine.slice(0, 30).map((p) => <MiniPhoto key={p.id} p={p} onOpen={(x) => { tap(); setBig(big?.id === x.id ? null : x); }} />)}</div>
      {big && <BigPhoto id={big.id} />}
    </div>
  );
}

const dayLabel = (k, today, yest) => (k === today ? 'Today' : k === yest ? 'Yesterday' : null);

export default function History({ toast }) {
  const days = useStore((s) => s.days) || {};
  const photos = useStore((s) => s.photos) || {};
  const profile = useStore((s) => s.profile);
  const [pick, setPick] = useState(null);
  const [sel, setSel] = useState(todayKey());
  const [span, setSpan] = useState(45);
  const stripRef = useRef(null);
  useEffect(() => { pullAll(); }, []);
  const today = todayKey();
  const y = new Date(); y.setDate(y.getDate() - 1);
  const yest = todayKey(y);
  const hasData = (k) => !!(Object.keys(days[k]?.meals || {}).length || (days[k]?.extra || []).length || (photos[k] || []).length || days[k]?.steps || days[k]?.water || days[k]?.sleep);
  const keys = [...new Set([...Object.keys(days), ...Object.keys(photos)])].filter(hasData).sort().reverse();
  // the strip: today, yesterday, then every date back (further back on demand)
  const oldest = keys[keys.length - 1];
  const strip = [];
  for (let i = 0; i < span; i++) { const d = new Date(); d.setDate(d.getDate() - i); strip.push(todayKey(d)); }
  const canMore = oldest && oldest < strip[strip.length - 1];

  const tm = (t) => (t ? new Date(t).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '');
  const open = (it) => { tap(); const f = findFood(it.name); setPick({ ...it, about: it.about || f?.about, region: it.region || f?.region }); };
  const fmtLong = (k) => new Date(k + 'T12:00:00').toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

  const [busy, setBusy] = useState(false);
  const addOld = async () => {
    tap(); setBusy(true);
    try { const n = await importGalleryPhotos(); if (n) toast?.(`📥 ${n} photo${n > 1 ? 's' : ''} filed by the date they were taken`); } catch { /* cancelled */ }
    setBusy(false);
  };

  const d = { ...emptyDay(), ...(days[sel] || {}) };
  const meals = [
    ...MEAL_SLOTS.filter((s) => d.meals?.[s.key]).map((s) => ({ ...d.meals[s.key], label: s.label, icon: s.icon, color: s.color })),
    ...(d.extra || []).map((e) => ({ ...e, label: e.label || 'Extra', icon: '➕', color: '#8570FF' })),
  ];
  const tot = sumNutrition(meals.flatMap((m) => m.items || []));
  if (!tot.kcal) tot.kcal = (photos[sel] || []).reduce((a, p) => a + (Number(p.kcal) || 0), 0);
  const goals = macroGoals(profile);
  const out = burned(d, profile.weightKg);
  const workouts = [...(d.workouts || []), ...(d.watchWorkouts || [])];

  return (
    <motion.div className="screen" variants={stagger} initial="hidden" animate="show">
      <motion.header className="top" variants={rise}>
        <h1 className="title">History</h1>
        <Pill color="#0066FF">{cloudOn() ? '☁️ Cloud' : '📱 Phone'}</Pill>
      </motion.header>

      <motion.div className="day-strip" ref={stripRef} variants={rise} role="tablist" aria-label="Pick a day">
        {strip.map((k) => {
          const dt = new Date(k + 'T12:00:00');
          const named = dayLabel(k, today, yest);
          const on = k === sel;
          return (
            <motion.button key={k} role="tab" aria-selected={on} className={`day-chip ${on ? 'on' : ''} ${named ? 'named' : ''}`} whileTap={{ scale: 0.92 }} onClick={() => { tap(); setSel(k); }}>
              {on && <motion.div layoutId="daychip" className="day-chip-pill" transition={{ type: 'spring', stiffness: 420, damping: 32 }} />}
              <span className="dc-top">{named || dt.toLocaleDateString(undefined, { weekday: 'short' })}</span>
              <span className="dc-num">{named ? dt.toLocaleDateString(undefined, { day: 'numeric', month: 'short' }) : dt.getDate()}</span>
              {!named && <span className="dc-mon">{dt.toLocaleDateString(undefined, { month: 'short' })}</span>}
              {hasData(k) && <i className="dc-dot" />}
            </motion.button>
          );
        })}
        {canMore && <button className="day-chip more" onClick={() => { tap(); setSpan(span + 45); }}><span className="dc-top">Older</span><span className="dc-num">⋯</span></button>}
      </motion.div>

      <Card className="hist-day" key={sel}>
        <div className="row-between">
          <div><div className="eyebrow">{dayLabel(sel, today, yest) || 'DAY'}</div><b>{fmtLong(sel)}</b></div>
          <span className="kcal-chip"><CountUp value={tot.kcal} /><small>kcal eaten</small></span>
        </div>
        <div className="hist-macros">
          {[['Protein', tot.p, goals.p, ['#FF4081', '#FF7AA8']], ['Carbs', tot.c, goals.c, ['#FFB340', '#FFD27A']], ['Fat', tot.f, goals.f, ['#8570FF', '#B3A6FF']], ['Fibre', tot.fb, goals.fb, ['#20C975', '#6BE3A8']]].map(([l, v, m, c]) => (
            <div key={l}><div className="row-between tiny"><span>{l}</span><span className="muted">{Math.round(v)}/{m}g</span></div><Bar value={v} max={m} colors={c} height={8} /></div>
          ))}
        </div>
        <div className="hist-vitals">
          <div><span>💧</span><b>{d.water || 0}</b><small>glasses</small></div>
          <div><span>👟</span><b>{(d.steps || 0).toLocaleString()}</b><small>steps</small></div>
          <div><span>😴</span><b>{d.sleep ? fmtH(d.sleep.mins) : '—'}</b><small>sleep</small></div>
          <div><span>🔥</span><b>{out}</b><small>burned</small></div>
        </div>
        {workouts.length > 0 && (
          <div className="tiny muted">⚡ {workouts.map((w) => `${w.title || w.name || w.type || 'Workout'} ${w.mins ? `${Math.round(w.mins)} min` : ''}`).join(' · ')}</div>
        )}
      </Card>

      {!hasData(sel) && <Card><div className="small muted">Nothing logged on this day. Meals, photos, water, steps and sleep you log will show here.</div></Card>}

      {(photos[sel] || []).length > 0 && <Card className="hist-day"><PhotoDiary dayKey={sel} compact /></Card>}

      {meals.map((m, i) => (
        <Card key={sel + i} className="hist-meal-card" style={{ '--c': m.color }}>
          <div className="meal-head">
            <div className="meal-tile">{m.icon}</div>
            <div className="grow"><b className="small">{m.label}</b><div className="tiny muted">{m.time ? tm(m.time) : ''}{SRC[m.source] ? ` · ${SRC[m.source]}` : ''}</div></div>
            <div className="kcal-chip">{Math.round(sumNutrition(m.items || []).kcal)}<small>kcal</small></div>
          </div>
          {(m.items || []).map((it, j) => (
            <div key={j} className="item" onClick={() => open(it)}>
              <span className="emoji">{it.emoji || '🍽️'}</span>
              <div className="grow"><div className="small">{it.name}</div><div className="tiny muted">{it.serving}{it.qty && it.qty !== 1 ? ` × ${it.qty}` : ''}</div></div>
              <div className="tiny right"><b>{Math.round((it.kcal || 0) * (it.qty || 1))}</b><div className="muted">P{Math.round((it.p || 0) * (it.qty || 1))}</div></div>
            </div>
          ))}
        </Card>
      ))}

      <Card className="plan-total">
        <div><div className="tiny muted">DAYS LOGGED</div><div className="big2">{keys.length}</div></div>
        <div><div className="tiny muted">PHOTOS</div><div className="big2">{Object.values(photos).flat().length}</div></div>
        {keys.length > 0 && <div className="tiny muted right">Since<br /><b>{new Date(oldest + 'T12:00:00').toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })}</b></div>}
      </Card>
      <Card>
        <div className="row-between">
          <div className="small">Older food photos in your gallery? Add them — each goes to the day and meal it was taken.</div>
          <button className="chipbtn on" disabled={busy} onClick={addOld}>{busy ? 'Saving…' : '＋ Add photos'}</button>
        </div>
      </Card>
      <div style={{ height: 120 }} />
      <Sheet open={!!pick} onClose={() => setPick(null)} title={pick ? `${pick.emoji || '🍽️'} ${pick.name}` : ''}>
        {pick && (
          <div className="col gap">
            <div className="tiny muted">{pick.serving}</div>
            <div className="nutri-grid">
              {[['kcal', Math.round((pick.kcal || 0) * (pick.qty || 1)), '#00D99A'], ['Protein', Math.round((pick.p || 0) * (pick.qty || 1)) + 'g', '#FF4081'], ['Carbs', Math.round((pick.c || 0) * (pick.qty || 1)) + 'g', '#FFB340'], ['Fat', Math.round((pick.f || 0) * (pick.qty || 1)) + 'g', '#8570FF'], ['Fibre', Math.round((pick.fb || 0) * (pick.qty || 1)) + 'g', '#20C975']].map(([l, v, c]) => (
                <div key={l} className="nutri" style={{ '--c': c }}><b>{v}</b><span className="tiny muted">{l}</span></div>
              ))}
            </div>
            <Story food={pick} />
            <YourPhotos food={pick} />
          </div>
        )}
      </Sheet>
    </motion.div>
  );
}
