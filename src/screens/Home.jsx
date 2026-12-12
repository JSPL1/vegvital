import { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useStore, updateDay, todayKey, emptyDay, ensureSeed } from '../lib/store.js';
import { dayTotals, burned, macroGoals, dayScore, fmtH, fmtTime } from '../lib/calc.js';
import { mealSlots, planForDate, habitForDay, offSlots } from '../data/plan.js';
import { suggestFoods } from '../lib/suggest.js';
import { goalOf } from '../lib/goals.js';
import WatchCard from '../components/WatchCard.jsx';
import PhotoDiary from '../components/PhotoDiary.jsx';
import { Confetti } from './Move.jsx';
import { Ring, Gauge, CountUp, Card, Bar, stagger, rise, WaterGlass, MoonScene, Sheet, Button, Pill, tap, useNow } from '../components/ui.jsx';

const toMin = (t) => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
const MACRO_COLORS = { p: ['#FF4081', '#FF7AA8'], c: ['#FFB340', '#FFD27A'], f: ['#8570FF', '#B3A6FF'], fb: ['#20C975', '#6BE3A8'] };
const inMins = (m) => (m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60 ? `${m % 60} min` : ''}`);

export default function Home({ go, openScan, toast }) {
  const profile = useStore((s) => s.profile);
  const day = useStore((s) => s.days[todayKey()]) || emptyDay();
  const now = useNow();
  const [sheet, setSheet] = useState(null);
  const off = offSlots(profile, day);
  const plan = planForDate(now, profile, off);
  const t = dayTotals(day);
  const out = burned(day, profile.weightKg);
  const left = profile.targetKcal - t.kcal + out;
  const goals = macroGoals(profile);
  const score = dayScore(day, profile);
  const nm = now.getHours() * 60 + now.getMinutes();
  const slots = mealSlots(profile);
  const next = slots.find((s) => !day.meals[s.key] && !off.includes(s.key) && toMin(s.end) + 30 > nm);
  const hour = now.getHours();
  const greet = hour < 5 ? 'Late night' : hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  const workStart = toMin(profile.workStart), workEnd = toMin(profile.workEnd);
  const workMins = Math.max(0, Math.min(nm, workEnd) - workStart);
  const breaksDue = Math.floor(workMins / 75);
  const rule = habitForDay(now, ensureSeed());
  const over = left < 0;
  const ideas = suggestFoods(profile, { slot: next?.key, left, protLeft: goals.p - t.p, n: 4 });

  const addWater = (n) => { tap(); updateDay((d) => ({ ...d, water: Math.max(0, (d.water || 0) + n) })); };
  const ateAsPlanned = (slot) => {
    tap();
    updateDay((d) => ({ ...d, meals: { ...d.meals, [slot]: { items: plan.meals[slot].items, source: 'plan', time: new Date().toISOString() } } }));
    toast?.('✅ Logged as planned');
  };
  // "I don't have this meal today": a planned (not photographed) log is removed too, and the
  // plan moves those calories to the other meals
  const skipMeal = (slot) => {
    tap();
    updateDay((d) => {
      const meals = { ...d.meals };
      if (meals[slot] && (meals[slot].source === 'plan' || meals[slot].source === 'plan-auto')) delete meals[slot];
      return { ...d, meals, skip: { ...(d.skip || {}), [slot]: true } };
    });
    toast?.('⏭️ Skipped. Its calories moved to your other meals');
  };
  const unskipMeal = (slot) => {
    tap();
    updateDay((d) => { const skip = { ...(d.skip || {}) }; delete skip[slot]; return { ...d, skip }; });
  };

  return (
    <motion.div className="screen" variants={stagger} initial="hidden" animate="show">
      <motion.header className="top" variants={rise}>
        <div>
          <div className="muted small">{now.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'short' })}</div>
          <h1 className="title">{greet}{profile.name ? `, ${profile.name.split(' ')[0]}` : ''} <motion.span className="wave" animate={{ rotate: [0, 18, -8, 18, 0] }} transition={{ duration: 1.6, repeat: 3, repeatDelay: 2.5 }}>👋</motion.span></h1>
        </div>
        <motion.button className="avatar" whileTap={{ scale: 0.9 }} onClick={() => go('settings')} aria-label="Settings and profile">
          {profile.name ? profile.name[0].toUpperCase() : '⚙️'}
        </motion.button>
      </motion.header>

      {/* ENERGY HUB: calorie gauge + day score, with Water / Steps / Sleep / Work in the same bordered box */}
      <div className="energy-hub">
      <Card className="hero compact flush">
        <div className="hero-head">
          <div>
            <div className="eyebrow">TODAY’S ENERGY</div>
            <div className="tiny muted">{goalOf(profile).icon} {goalOf(profile).label} · {profile.diet === 'nonveg' ? '🍗 Non-veg' : '🥦 Veg'}</div>
          </div>
          <div className="score-badge-ring" title="Day score">
            <Ring size={54} stroke={6} value={score} max={100} colors={['#FFB340', '#FF7A59']} id="score" delay={0.3}>
              <span className="score-num"><CountUp value={score} /></span>
            </Ring>
            <span className="tiny muted">Day<br />score</span>
          </div>
        </div>
        <div className="hero-body">
          <Gauge size={142} stroke={13} value={t.kcal} max={profile.targetKcal + out} over={over} id="hero">
            <div className="big"><CountUp value={Math.abs(left)} /></div>
            <div className={`tiny ${over ? 'over-text' : 'muted'}`}>{over ? 'kcal over' : 'kcal left'}</div>
          </Gauge>
          <div className="hero-stats">
            <div><span className="dot" style={{ background: '#00D99A' }} />Eaten<b><CountUp value={t.kcal} /></b></div>
            <div><span className="dot" style={{ background: '#FF4D6D' }} />Burned<b><CountUp value={out} /></b></div>
            <div><span className="dot" style={{ background: '#FFB340' }} />Target<b>{profile.targetKcal}</b></div>
            <div className="hero-mini"><Bar value={t.kcal} max={profile.targetKcal + out} colors={over ? ['#FFB340', '#FF4D6D'] : ['#00D9FF', '#00D99A']} height={6} /></div>
          </div>
        </div>
      </Card>

      {/* TILES — Water / Steps / Sleep / Work, inside the energy hub */}
      <div className="grid2 hub-tiles">
        <Card className="tile" onClick={() => setSheet('water')} glow="#00D9FF">
          <div className="tile-head"><span>💧 Water</span><Pill color="#0066FF">{Math.round((day.water || 0) * 0.25 * 10) / 10} L</Pill></div>
          <div className="water-row">
            <WaterGlass value={day.water || 0} max={profile.waterGoal} />
            <div>
              <div className="big2"><CountUp value={day.water || 0} /><small>/{profile.waterGoal}</small></div>
              <motion.button className="plus" aria-label="Add a glass of water" whileTap={{ scale: 0.8, rotate: 90 }} onClick={(e) => { e.stopPropagation(); addWater(1); }}>+</motion.button>
            </div>
          </div>
        </Card>

        <StepsTile day={day} profile={profile} go={go} />

        <Card className="tile sleep-tile" onClick={() => setSheet('sleep')} glow="#8570FF">
          <div className="tile-head"><span>😴 Sleep</span>{day.sleep && <Pill color="#8570FF">auto</Pill>}</div>
          <MoonScene />
          <div className="big2">{day.sleep ? fmtH(day.sleep.mins) : '—'}</div>
          <div className="tiny muted">{day.sleep ? `${fmtTime(day.sleep.start)} → ${fmtTime(day.sleep.end)}` : 'Detected automatically'}</div>
        </Card>

        <Card className="tile" onClick={() => setSheet('work')} glow="#00D99A">
          <div className="tile-head"><span>💻 Work</span><Pill color="#00B386">{day.breaks || 0}/{Math.max(breaksDue, 1)} breaks</Pill></div>
          <div className="big2">{fmtH(workMins)}</div>
          <div className="tiny muted">{profile.workStart}–{profile.workEnd}</div>
          <Bar value={workMins} max={workEnd - workStart} colors={['#00D99A', '#00D9FF']} delay={0.3} />
          <div className="tiny muted" style={{ marginTop: 6 }}>{breaksDue > (day.breaks || 0) ? '⚠️ Time to stand & stretch' : '✅ Posture on track'}</div>
        </Card>
      </div>
      </div>

      {/* SMARTWATCH right under the energy hub */}
      <WatchCard compact />

      {/* MACROS: glass tubes */}
      <Card className="macros">
        {[
          ['Protein', t.p, goals.p, MACRO_COLORS.p],
          ['Carbs', t.c, goals.c, MACRO_COLORS.c],
          ['Fat', t.f, goals.f, MACRO_COLORS.f],
          ['Fibre', t.fb, goals.fb, MACRO_COLORS.fb],
        ].map(([label, v, max, c], i) => (
          <div className="macro" key={label}>
            <div className="row-between"><span className="small">{label}</span><span className="tiny muted"><b className="white"><CountUp value={v} /></b>/{max}g</span></div>
            <Bar value={v} max={max} colors={c} delay={0.15 * i} height={11} />
          </div>
        ))}
      </Card>

      {/* MEALS: one redesigned card — up next, a segment per meal, and the day's list */}
      <MealsCard day={day} plan={plan} next={next} nm={nm} go={go} openScan={openScan} ateAsPlanned={ateAsPlanned} off={off} offAll={profile.offSlots || []} skipMeal={skipMeal} unskipMeal={unskipMeal} />

      {/* SUGGESTIONS for this user (goal, BMI, diet) */}
      {ideas.length > 0 && (
        <Card className="ideas">
          <div className="row-between"><h3>✨ Suggested for you</h3><span className="tiny muted">{next ? next.label : 'any time'} · {goalOf(profile).label}</span></div>
          <div className="idea-strip">
            {ideas.map((f) => (
              <div key={f.id} className="idea">
                <span className="food-3d">{f.emoji}</span>
                <div className="small b ellipsis">{f.name}</div>
                <div className="tiny muted">{f.kcal} kcal · P{Math.round(f.p)}</div>
                <div className="tiny idea-why">{f.why}</div>
              </div>
            ))}
          </div>
        </Card>
      )}

      <PhotoDiary toast={toast} />

      <Card className="tip">
        <motion.div className="tip-icon" animate={{ scale: [1, 1.15, 1] }} transition={{ repeat: 4, duration: 2.5 }}>{rule.icon}</motion.div>
        <div><div className="tiny muted">TODAY’S HABIT</div><div className="small">{rule.text}</div></div>
      </Card>

      <div style={{ height: 120 }} />

      <Sheet open={sheet === 'water'} onClose={() => setSheet(null)} title="💧 Hydration">
        <div className="center col">
          <div style={{ width: 140 }}><WaterGlass value={day.water || 0} max={profile.waterGoal} /></div>
          <div className="big"><CountUp value={day.water || 0} /> <small className="muted">/ {profile.waterGoal} glasses</small></div>
          <div className="row gap">
            <Button variant="ghost" onClick={() => addWater(-1)}>−1</Button>
            <Button onClick={() => addWater(1)}>+1 glass (250 ml)</Button>
          </div>
          <p className="muted small center-text">You’ll get a gentle reminder every 90 minutes. Minimum 2 litres a day.</p>
        </div>
      </Sheet>

      <Sheet open={sheet === 'sleep'} onClose={() => setSheet(null)} title="😴 Sleep">
        <SleepSheet day={day} profile={profile} />
      </Sheet>

      <Sheet open={sheet === 'work'} onClose={() => setSheet(null)} title="💻 Work wellness">
        <div className="col gap">
          <p className="small muted">Work hours {profile.workStart}–{profile.workEnd}. A stand-up reminder arrives every 75 minutes. Completing a Desk Break Reset counts automatically.</p>
          <div className="row-between"><span>Breaks taken</span><b>{day.breaks || 0} / {Math.max(breaksDue, 1)}</b></div>
          <Bar value={day.breaks || 0} max={Math.max(breaksDue, 1)} colors={['#00D99A', '#00D9FF']} />
          <ul className="list small">
            <li>👀 20-20-20 rule: every 20 min look 20 ft away for 20 s</li>
            <li>🪑 Feet flat, screen at eye level, elbows 90°</li>
            <li>💧 Keep a bottle on your desk</li>
            <li>🥜 Desk snack: makhana, roasted chana, fruit — not biscuits</li>
            <li>🚶 Take calls standing or walking</li>
          </ul>
          <Button className="full" onClick={() => { setSheet(null); go('move', 'desk'); }}>Start 5-min Desk Break ▶</Button>
        </div>
      </Sheet>
    </motion.div>
  );
}

function MealsCard({ day, plan, next, nm, go, openScan, ateAsPlanned, off, offAll, skipMeal, unskipMeal }) {
  const rows = mealSlots().map((s) => {
    const logged = day.meals[s.key];
    const skipped = !logged && off.includes(s.key);
    const items = logged?.items || plan.meals[s.key].items;
    const kcal = items.reduce((a, x) => a + (x.kcal || 0) * (x.qty || 1), 0);
    return { s, logged, skipped, always: offAll.includes(s.key), items, kcal };
  });
  const active = rows.filter((r) => !r.skipped);
  const done = rows.filter((r) => r.logged).length;
  const eaten = rows.filter((r) => r.logged).reduce((a, r) => a + r.kcal, 0);
  const planned = rows.reduce((a, r) => a + r.kcal, 0);
  const n = next && plan.meals[next.key];
  const startsIn = next ? toMin(next.time) - nm : 0;
  return (
    <Card className="meals-card">
      <div className="row-between">
        <div><div className="eyebrow">TODAY’S MEALS</div><div className="small"><b>{done}</b><span className="muted"> of {active.length} logged · </span><b>{Math.round(eaten)}</b><span className="muted"> / {Math.round(planned)} kcal</span></div></div>
        <button className="chipbtn" onClick={() => go('food')}>Plan →</button>
      </div>
      <div className="meal-segs" aria-hidden="true">
        {active.map((r) => <i key={r.s.key} className={r.logged ? 'on' : next?.key === r.s.key ? 'next' : ''} style={{ '--c': r.s.color, flexGrow: Math.max(1, r.kcal) }} />)}
      </div>
      {n && (
        <div className="upnext" style={{ '--c': next.color }}>
          <div className="upnext-icon"><motion.span animate={{ y: [0, -3, 0] }} transition={{ repeat: 3, duration: 2 }}>{next.icon}</motion.span></div>
          <div className="grow">
            <div className="tiny muted">UP NEXT · {next.time}{startsIn > 0 ? ` · in ${inMins(startsIn)}` : ' · now'}</div>
            <div className="b">{next.label}</div>
            <div className="upnext-items">{n.items.map((i, k) => <span key={k} className="mini-chip">{i.emoji} {i.name}{i.qty && i.qty !== 1 ? ` ×${i.qty}` : ''}</span>)}</div>
            <div className="macro-chips"><span className="chip p">P {Math.round(n.total.p)}g</span><span className="chip c">C {Math.round(n.total.c)}g</span><span className="chip f">F {Math.round(n.total.f)}g</span></div>
          </div>
          <div className="kcal-chip">{Math.round(n.total.kcal)}<small>kcal</small></div>
        </div>
      )}
      {n && (
        <div className="row gap upnext-actions">
          <Button className="grow" onClick={() => ateAsPlanned(next.key)}>✓ Ate as planned</Button>
          <Button variant="ghost" onClick={() => openScan(next.key)}>📸 Snap</Button>
          <Button variant="ghost" onClick={() => skipMeal(next.key)} aria-label={`Skip ${next.label} today`}>⏭️ Skip</Button>
        </div>
      )}
      <div className="meal-list">
        {rows.filter((r) => !r.always).map(({ s, logged, skipped, always, items, kcal }, i) => (
          <motion.div key={s.key} className={`meal-row ${logged ? 'done' : ''} ${skipped ? 'skipped' : ''} ${next?.key === s.key ? 'is-next' : ''}`} style={{ '--c': s.color }}
            initial={{ opacity: 0, x: -14 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.2 + i * 0.04 }}>
            <div className="meal-tile">{s.icon}</div>
            <div className="grow">
              <div className="row-between"><b className="small">{s.label}</b><span className="tiny muted">{s.time}</span></div>
              <div className="tiny muted ellipsis">{skipped ? (always ? 'Off every day · Food → Meal plan' : 'Skipped today') : items.map((x) => x.name).join(', ')}</div>
            </div>
            <div className="tiny b meal-kcal">{skipped ? '—' : Math.round(kcal)}</div>
            <div className="meal-state">{logged ? (logged.source === 'photo' ? '📸' : logged.pendingId ? '⏳' : '✓') : ''}</div>
            {skipped
              ? (!always && <button type="button" className="row-act" onClick={() => unskipMeal(s.key)}>Undo</button>)
              : logged
                ? ((logged.source === 'plan' || logged.source === 'plan-auto')
                  ? <button type="button" className="row-act" onClick={() => skipMeal(s.key)} aria-label={`Didn’t eat ${s.label}`}>Didn’t eat</button>
                  : <button type="button" className="row-act" onClick={() => openScan(s.key, true)} aria-label={`Add a photo to ${s.label}`}>➕ Photo</button>)
                : <button type="button" className="row-act" onClick={() => skipMeal(s.key)} aria-label={`Skip ${s.label} today`}>Skip</button>}
          </motion.div>
        ))}
      </div>
      {!n && <Button className="full" onClick={() => openScan()}>📸 Ate something else? Snap it</Button>}
    </Card>
  );
}

function StepsTile({ day, profile, go }) {
  const steps = day.steps || 0;
  const reached = steps >= profile.stepGoal && profile.stepGoal > 0;
  const [party, setParty] = useState(false);
  const shown = useRef(false);
  useEffect(() => {
    if (reached && !shown.current) { shown.current = true; setParty(true); const t = setTimeout(() => setParty(false), 2600); return () => clearTimeout(t); }
  }, [reached]);
  return (
    <Card className="tile steps-tile" onClick={() => go('move')} glow="#FF4081">
      <div className="tile-head"><span>👟 Steps</span><Pill color={reached ? '#00B386' : '#D6336C'}>{reached ? '🎉 goal' : day.stepsSource === 'Health Connect' ? 'auto' : 'sensor'}</Pill></div>
      <Gauge size={108} stroke={9} value={steps} max={profile.stepGoal} colors={['#FF4081', '#8570FF']} warn={['#00D99A', '#00D9FF']} over={reached} id="steps" delay={0.2} ticks={32}>
        <span className="shoe">👟</span>
        <b className="steps-num"><CountUp value={steps} /></b>
        <span className="tiny muted">/{(profile.stepGoal / 1000).toFixed(profile.stepGoal % 1000 ? 1 : 0)}k</span>
      </Gauge>
      <AnimatePresence>{party && <motion.div className="tile-party" initial={{ opacity: 1 }} exit={{ opacity: 0 }}><Confetti n={24} /></motion.div>}</AnimatePresence>
    </Card>
  );
}

function SleepSheet({ day, profile }) {
  const s = day.sleep;
  const set = (patch) => updateDay((d) => ({ ...d, sleep: { ...(d.sleep || {}), ...patch } }));
  const quality = s ? Math.min(100, Math.round((s.mins / 60 / profile.sleepGoalH) * 100)) : 0;
  return (
    <div className="col gap">
      {s ? (
        <>
          <div className="center">
            <Ring size={150} stroke={14} value={s.mins} max={profile.sleepGoalH * 60} colors={['#667eea', '#764ba2']} id="sleepbig">
              <div className="big2">{fmtH(s.mins)}</div>
              <div className="tiny muted">{quality}% of goal</div>
            </Ring>
          </div>
          <div className="row-between small"><span>🛏️ Fell asleep</span><b>{fmtTime(s.start)}</b></div>
          <div className="row-between small"><span>⏰ Woke up</span><b>{fmtTime(s.end)}</b></div>
          <div className="row-between small"><span>Source</span><span className="muted">{s.source}</span></div>
          {s.stages && Object.keys(s.stages).length > 0 && (
            <div className="stages">
              {Object.entries(s.stages).map(([k, v]) => (
                <div key={k} className="row-between tiny"><span>{k}</span><span>{fmtH(v)}</span></div>
              ))}
            </div>
          )}
          <div className="tiny muted">Wrong? Nudge it:</div>
          <div className="row gap wrap">
            <Button variant="ghost" onClick={() => set({ mins: s.mins - 30, source: 'adjusted' })}>−30m</Button>
            <Button variant="ghost" onClick={() => set({ mins: s.mins + 30, source: 'adjusted' })}>+30m</Button>
          </div>
        </>
      ) : (
        <p className="muted small">Sleep is detected automatically from Health Connect (phone/watch) or, if not available, from when you stop and start using your phone overnight. Nothing to enter.</p>
      )}
      <ul className="list small">
        <li>🎯 Goal {profile.sleepGoalH} h · bed {profile.bed} · wake {profile.wake}</li>
        <li>📵 Screens off 30 min before bed</li>
        <li>🥛 Haldi doodh at 22:00 is already in your plan</li>
      </ul>
    </div>
  );
}
