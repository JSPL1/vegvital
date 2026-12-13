import { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import { useStore, updateDay, todayKey, emptyDay, ensureSeed } from '../lib/store.js';
import { dayTotals, burned, macroGoals, dayScore, fmtH, fmtTime } from '../lib/calc.js';
import { mealSlots, planForDate, habitForDay, offSlots } from '../data/plan.js';
import { suggestFoods } from '../lib/suggest.js';
import { goalOf } from '../lib/goals.js';
import WatchCard from '../components/WatchCard.jsx';
import PhotoDiary from '../components/PhotoDiary.jsx';
import { Ring, Gauge, CountUp, Card, Bar, stagger, rise, WaterGlass, Sheet, Button, tap, useNow } from '../components/ui.jsx';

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
      <motion.header className="top home-top" variants={rise}>
        <div>
          <div className="muted small">{now.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'short' })}</div>
          <h1 className="title">{greet}{profile.name ? `, ${profile.name.split(' ')[0]}` : ''} <motion.span className="wave" animate={{ rotate: [0, 18, -8, 18, 0] }} transition={{ duration: 1.6, repeat: 3, repeatDelay: 2.5 }}>👋</motion.span></h1>
        </div>
        <DigitalAvatar letter={profile.name ? profile.name[0].toUpperCase() : '⚙️'} onClick={() => go('settings')} />
      </motion.header>

      {/* ENERGY HUB (compact): calories + day score, then Water / Steps / Sleep / Work as one row of mini tiles */}
      <div className="energy-hub">
        <div className="eh-head">
          <div className="eh-title">
            <div className="eyebrow">TODAY’S ENERGY</div>
            <div className="tiny muted ellipsis">{goalOf(profile).icon} {goalOf(profile).label} · {profile.diet === 'nonveg' ? '🍗 Non-veg' : '🥦 Veg'}</div>
          </div>
          <div className="eh-score" title="Day score">
            <Ring size={38} stroke={5} value={score} max={100} colors={['#FFB340', '#FF7A59']} id="score" delay={0.3}>
              <span className="score-num sm"><CountUp value={score} /></span>
            </Ring>
            <span className="tiny muted">Day<br />score</span>
          </div>
        </div>
        <div className="eh-body">
          <Gauge size={96} stroke={8} value={t.kcal} max={profile.targetKcal + out} over={over} id="hero" ticks={36}>
            <b className="eh-left"><CountUp value={Math.abs(left)} /></b>
            <span className={`eh-left-l ${over ? 'over-text' : 'muted'}`}>{over ? 'kcal over' : 'kcal left'}</span>
          </Gauge>
          <div className="eh-stats">
            <div><span className="dot" style={{ background: '#00D99A' }} />Eaten<b><CountUp value={t.kcal} /></b></div>
            <div><span className="dot" style={{ background: '#FF4D6D' }} />Burned<b><CountUp value={out} /></b></div>
            <div><span className="dot" style={{ background: '#FFB340' }} />Target<b>{profile.targetKcal}</b></div>
            <Bar value={t.kcal} max={profile.targetKcal + out} colors={over ? ['#FFB340', '#FF4D6D'] : ['#00D9FF', '#00D99A']} height={5} />
          </div>
        </div>
        <div className="eh-tiles">
          <MiniTile index={0} icon={<MiniGlass value={day.water || 0} max={profile.waterGoal} />} label="Water"
            value={<CountUp value={day.water || 0} duration={0.6} />} ariaValue={day.water || 0} unit={`/${profile.waterGoal}`}
            sub={`${Math.round((day.water || 0) * 0.25 * 10) / 10} L`}
            pct={(day.water || 0) / profile.waterGoal} colors={['#00D9FF', '#0066FF']} onClick={() => setSheet('water')}
            corner={<motion.button type="button" className="mt-plus" aria-label="Add a glass of water" whileTap={{ scale: 0.75, rotate: 90 }} onClick={(e) => { e.stopPropagation(); addWater(1); }}>+</motion.button>} />
          <MiniTile index={1} icon={<StepsIcon />} label="Steps" value={<CountUp value={day.steps || 0} />} ariaValue={(day.steps || 0).toLocaleString()} unit=""
            sub={(day.steps || 0) >= profile.stepGoal && profile.stepGoal > 0
              ? 'Goal 🎉'
              : `${Math.round(((day.steps || 0) / (profile.stepGoal || 1)) * 100)}% of ${(profile.stepGoal / 1000).toFixed(profile.stepGoal % 1000 ? 1 : 0)}k`}
            segments={{ n: Math.max(1, Math.min(12, Math.round((profile.stepGoal || 1000) / 1000))), filled: (day.steps || 0) / 1000 }}
            pct={(day.steps || 0) / (profile.stepGoal || 1)} colors={['#FF4081', '#8570FF']} onClick={() => go('move')} />
          <MiniTile index={2} icon={<MoonIcon />} label="Sleep" value={day.sleep ? fmtH(day.sleep.mins) : '—'} unit=""
            sub={day.sleep ? `⏰ ${fmtTime(day.sleep.end)}` : 'auto'}
            pct={day.sleep ? day.sleep.mins / ((profile.sleepGoalH || 8) * 60) : 0} colors={['#8570FF', '#B3A6FF']} onClick={() => setSheet('sleep')} />
          <MiniTile index={3} icon={<LaptopIcon />} label="Work" value={fmtH(workMins)} unit=""
            sub={`${day.breaks || 0}/${Math.max(breaksDue, 1)} breaks`} warn={breaksDue > (day.breaks || 0)}
            pct={workMins / Math.max(1, workEnd - workStart)} colors={['#00D99A', '#00D9FF']} onClick={() => setSheet('work')} />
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

/**
 * The avatar in the greeting: a digital HUD intro for 5 seconds (tick ring draws in, a scanner arc
 * sweeps, a data dot orbits, pulses ripple out, a scan line passes, and the initial decodes through
 * random glyphs), then everything settles to a calm static ring. Reduced motion: the calm ring only.
 */
const GLYPHS = '01ABCDEFGHJKLMNPQRSTUVWXYZ#%&$@';
function DigitalAvatar({ letter, onClick }) {
  const reduced = useReducedMotion();
  const [phase, setPhase] = useState(reduced ? 'rest' : 'run');
  const [ch, setCh] = useState(reduced ? letter : GLYPHS[0]);
  useEffect(() => {
    if (reduced) { setPhase('rest'); setCh(letter); return undefined; }
    setPhase('run');
    let n = 0;
    const scramble = setInterval(() => {
      n += 1;
      if (n >= 16) { setCh(letter); clearInterval(scramble); return; }
      setCh(GLYPHS[Math.floor(Math.random() * GLYPHS.length)]);
    }, 65);
    const rest = setTimeout(() => setPhase('rest'), 5000);
    return () => { clearInterval(scramble); clearTimeout(rest); };
  }, [letter, reduced]);
  return (
    <motion.button className={`avatar dav ${phase}`} whileTap={{ scale: 0.9 }} onClick={onClick} aria-label="Settings and profile">
      <svg className="dav-hud" viewBox="0 0 64 64" aria-hidden="true">
        <defs>
          <linearGradient id="dav-g" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#00E5FF" /><stop offset=".5" stopColor="#7C6CFF" /><stop offset="1" stopColor="#00F5A0" />
          </linearGradient>
          <linearGradient id="dav-arc" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#00E5FF" stopOpacity="0" /><stop offset="1" stopColor="#E9FFFF" />
          </linearGradient>
        </defs>
        <circle className="dav-pulse p1" cx="32" cy="32" r="23" />
        <circle className="dav-pulse p2" cx="32" cy="32" r="23" />
        <circle className="dav-ticks" cx="32" cy="32" r="30" />
        <circle className="dav-ring" cx="32" cy="32" r="25.5" />
        <circle className="dav-arc" cx="32" cy="32" r="28" />
        <g className="dav-orbit"><circle cx="32" cy="2.6" r="1.9" /><circle className="trail" cx="32" cy="2.6" r="3.6" /></g>
      </svg>
      <span className="dav-face" aria-hidden="true"><i className="dav-scan" /></span>
      <span className="dav-letter" aria-hidden="true">{ch}</span>
    </motion.button>
  );
}

/** A small glass for the Water tile: the water level rises (with a bubble) each time a glass is added. */
function MiniGlass({ value, max }) {
  const pct = Math.min(1, (value || 0) / Math.max(1, max || 1));
  const prev = useRef(value);
  const [splash, setSplash] = useState(0);
  useEffect(() => { if (value > prev.current) setSplash((s) => s + 1); prev.current = value; }, [value]);
  const surface = 21 - pct * 17; // water surface (y) inside the glass, which spans y 4–21
  return (
    <svg className="mt-svg mt-glass" viewBox="0 0 16 24" width="12" height="18" aria-hidden="true">
      <defs>
        <clipPath id="mtg-clip"><path d="M2.2 2.5 L13.8 2.5 L12.5 21.8 L3.5 21.8 Z" /></clipPath>
        <linearGradient id="mtg-w" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#6BEBFF" /><stop offset="1" stopColor="#0066FF" /></linearGradient>
      </defs>
      <g clipPath="url(#mtg-clip)">
        <motion.g initial={{ y: 22 }} animate={{ y: surface }} transition={{ type: 'spring', stiffness: 70, damping: 12 }}>
          <path className="mtg-wave" d="M-16 0 Q -12 -1.8 -8 0 T 0 0 T 8 0 T 16 0 T 24 0 T 32 0 V 30 H -16 Z" fill="url(#mtg-w)" />
        </motion.g>
        <AnimatePresence>
          {splash > 0 && (
            <motion.circle key={splash} cx="8" r="1.1" fill="#d6fbff" initial={{ cy: 21, opacity: 1 }} animate={{ cy: surface - 3, opacity: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.9, ease: 'easeOut' }} />
          )}
        </AnimatePresence>
      </g>
      <path d="M2.2 2.5 L13.8 2.5 L12.5 21.8 L3.5 21.8 Z" fill="rgba(160,220,255,.08)" stroke="rgba(255,255,255,.8)" strokeWidth="1.2" strokeLinejoin="round" />
      <path d="M4 5 L4.9 19" stroke="rgba(255,255,255,.45)" strokeWidth="1" strokeLinecap="round" />
    </svg>
  );
}

/** A crisp crescent moon that rocks gently, with twinkling stars (Sleep tile). */
function MoonIcon() {
  return (
    <svg className="mt-svg mt-moon" viewBox="0 0 24 24" width="14" height="14" aria-hidden="true">
      <defs>
        <linearGradient id="mt-moon-g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#FFF1C2" /><stop offset="1" stopColor="#FFB340" />
        </linearGradient>
      </defs>
      <path className="moon-body" d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" fill="url(#mt-moon-g)" />
      <circle className="tw tw1" cx="18.6" cy="4.6" r="1.1" fill="#fff" />
      <circle className="tw tw2" cx="21.2" cy="8.2" r=".7" fill="#fff" />
      <circle className="tw tw3" cx="14.5" cy="2.2" r=".55" fill="#fff" />
    </svg>
  );
}

/** Two footprints that take turns stepping (Steps tile). */
function StepsIcon() {
  return (
    <svg className="mt-svg mt-steps" viewBox="0 0 24 24" width="14" height="14" aria-hidden="true">
      <defs>
        <linearGradient id="mt-step-g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#FF7AA8" /><stop offset="1" stopColor="#8570FF" />
        </linearGradient>
      </defs>
      <g className="fp fp-l" fill="url(#mt-step-g)">
        <ellipse cx="8" cy="9" rx="3.2" ry="5" transform="rotate(-12 8 9)" />
        <ellipse cx="7.2" cy="17.6" rx="2.2" ry="2" />
      </g>
      <g className="fp fp-r" fill="url(#mt-step-g)">
        <ellipse cx="16" cy="6.5" rx="3.2" ry="5" transform="rotate(12 16 6.5)" />
        <ellipse cx="16.8" cy="15.1" rx="2.2" ry="2" />
      </g>
    </svg>
  );
}

/** A laptop whose screen "types" (Work tile). */
function LaptopIcon() {
  return (
    <svg className="mt-svg mt-laptop" viewBox="0 0 24 24" width="14" height="14" aria-hidden="true">
      <defs>
        <linearGradient id="mt-lap-g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#5CF2C0" /><stop offset="1" stopColor="#00B3D6" />
        </linearGradient>
      </defs>
      <rect x="4" y="4.5" width="16" height="11" rx="1.6" fill="rgba(92,242,192,.08)" stroke="url(#mt-lap-g)" strokeWidth="1.8" />
      <path d="M2 18.6h20" stroke="url(#mt-lap-g)" strokeWidth="2.2" strokeLinecap="round" />
      <rect className="lap-l lap-l1" x="7" y="7.6" width="7" height="1.5" rx=".75" fill="#7CF5CF" />
      <rect className="lap-l lap-l2" x="7" y="10.4" width="10" height="1.5" rx=".75" fill="#7CF5CF" opacity=".7" />
      <rect className="lap-cur" x="15.2" y="7.6" width="1.2" height="1.5" fill="#fff" />
    </svg>
  );
}

/** One compact stat tile in the energy hub: icon + label, value, a short line, and a thin progress bar. */
function MiniTile({ icon, label, value, ariaValue, unit, sub, pct = 0, colors, onClick, corner, warn, segments, index = 0 }) {
  const w = `${Math.round(Math.min(1, Math.max(0, pct)) * 100)}%`;
  return (
    <motion.div role="button" tabIndex={0} className={`mini-tile ${warn ? 'warn' : ''}`} onClick={onClick}
      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onClick?.(); } }}
      initial={{ opacity: 0, y: 12, scale: 0.92 }} animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ type: 'spring', stiffness: 320, damping: 22, delay: 0.15 + index * 0.07 }}
      whileTap={{ scale: 0.95 }} style={{ '--c1': colors[0], '--c2': colors[1] }}
      aria-label={`${label}: ${ariaValue ?? value}${unit || ''}, ${sub}`}>
      <span className="mt-head"><span className="mt-ico">{icon}</span><span className="mt-label">{label}</span></span>
      <span className="mt-val">{value}{unit ? <small>{unit}</small> : null}{corner}</span>
      <span className="mt-sub">{sub}</span>
      {segments ? (
        // one segment per 1,000 steps, each filling in turn
        <span className="mt-segs" style={{ gridTemplateColumns: `repeat(${segments.n}, 1fr)` }}>
          {Array.from({ length: segments.n }, (_, i) => (
            <span key={i}><motion.i initial={{ width: 0 }} animate={{ width: `${Math.round(Math.min(1, Math.max(0, segments.filled - i)) * 100)}%` }}
              transition={{ duration: 0.35, delay: 0.35 + i * 0.07, ease: 'easeOut' }} /></span>
          ))}
        </span>
      ) : (
        <span className="mt-bar"><motion.i initial={{ width: 0 }} animate={{ width: w }} transition={{ duration: 0.9, delay: 0.35 + index * 0.07, ease: [0.22, 1, 0.36, 1] }} /></span>
      )}
    </motion.div>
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
