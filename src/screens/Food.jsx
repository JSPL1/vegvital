import { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useStore, updateDay, updateProfile, todayKey, emptyDay } from '../lib/store.js';
import { scheduleReminders } from '../lib/auto.js';
import { foodsForDiet, categoriesForDiet, healthScore, sumNutrition } from '../data/foods.js';
import { suggestFoods } from '../lib/suggest.js';
import { goalOf } from '../lib/goals.js';
import { Story, YourPhotos } from './History.jsx';
import { MEAL_SLOTS, mealSlots, planForDate, DAILY_RULES, offSlots } from '../data/plan.js';
import { GUIDE } from '../data/guide.js';
import { Card, stagger, rise, Sheet, Button, Pill, tap } from '../components/ui.jsx';

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export default function Food({ openScan }) {
  const [tab, setTab] = useState('plan');
  const diet = useStore((s) => s.profile.diet);
  return (
    <motion.div className="screen" variants={stagger} initial="hidden" animate="show">
      <motion.header className="top" variants={rise}>
        <h1 className="title">Food</h1>
        {diet === 'nonveg' ? <Pill color="#FF7A59">🍗 Veg + non-veg</Pill> : <Pill color="#20C975">🌱 100% Veg</Pill>}
      </motion.header>
      <motion.div className="seg" variants={rise}>
        {[['plan', 'Meal plan'], ['chart', 'Food chart'], ['guide', 'Eating out']].map(([k, l]) => (
          <button key={k} className={tab === k ? 'on' : ''} onClick={() => { tap(); setTab(k); }}>
            {tab === k && <motion.div layoutId="segpill" className="seg-pill" transition={{ type: 'spring', stiffness: 400, damping: 32 }} />}
            <span>{l}</span>
          </button>
        ))}
      </motion.div>
      <AnimatePresence mode="wait">
        <motion.div key={tab} initial={{ opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -30 }} transition={{ duration: 0.25 }}>
          {tab === 'plan' && <Plan openScan={openScan} />}
          {tab === 'chart' && <Chart />}
          {tab === 'guide' && <Guide />}
        </motion.div>
      </AnimatePresence>
      <div style={{ height: 110 }} />
    </motion.div>
  );
}

function Plan({ openScan }) {
  const profile = useStore((s) => s.profile);
  const today = new Date();
  const [dow, setDow] = useState(today.getDay());
  const date = new Date(today); date.setDate(today.getDate() + ((dow - today.getDay() + 7) % 7));
  const isToday = dow === today.getDay();
  const day = useStore((s) => s.days[todayKey()]) || emptyDay();
  const offAll = profile.offSlots || [];
  // meals that are off (every day, or skipped today) give their calories to the other meals
  const plan = planForDate(date, profile, isToday ? offSlots(profile, day) : offAll);
  const ideas = suggestFoods(profile, { n: 6 });

  const skipToday = (slot, on) => {
    tap();
    updateDay((d) => {
      const skip = { ...(d.skip || {}) };
      if (on) skip[slot] = true; else delete skip[slot];
      return { ...d, skip };
    });
  };
  const offEveryDay = (slot, on) => {
    tap();
    updateProfile({ offSlots: on ? [...new Set([...offAll, slot])] : offAll.filter((k) => k !== slot) });
    if (!on) skipToday(slot, false);
    scheduleReminders();
  };

  const markEaten = (slot, eaten) => {
    tap();
    updateDay((d) => {
      const meals = { ...d.meals };
      if (eaten) meals[slot] = { items: plan.meals[slot].items, source: 'plan', time: new Date().toISOString() };
      else delete meals[slot];
      return { ...d, meals };
    });
  };

  return (
    <motion.div variants={stagger} initial="hidden" animate="show">
      <div className="days">
        {DAYS.map((d, i) => (
          <motion.button key={d} whileTap={{ scale: 0.9 }} className={`daybtn ${dow === i ? 'on' : ''} ${today.getDay() === i ? 'today' : ''}`} onClick={() => { tap(); setDow(i); }}>
            {dow === i && <motion.div layoutId="daypill" className="day-pill" />}
            <span>{d}</span>
          </motion.button>
        ))}
      </div>
      <Card className="plan-total">
        <div><div className="tiny muted">PLANNED</div><div className="big2">{Math.round(plan.total.kcal)} <small>kcal</small></div></div>
        <div className="macro-chips">
          <span className="chip p">P {Math.round(plan.total.p)}g</span>
          <span className="chip c">C {Math.round(plan.total.c)}g</span>
          <span className="chip f">F {Math.round(plan.total.f)}g</span>
          <span className="chip fb">Fb {Math.round(plan.total.fb)}g</span>
        </div>
      </Card>
      {plan.swapNote && <Card className="swap"><span>🔄</span><span className="small">{plan.nonveg ? 'Non-veg: ' : 'Veg swap: '}{plan.swapNote}</span></Card>}
      <Card className="ideas">
        <div className="row-between"><h3>✨ Best foods for you</h3><span className="tiny muted">{goalOf(profile).icon} {goalOf(profile).label}</span></div>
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
        <div className="tiny muted">Picked for your goal, BMI ({(profile.weightKg / (profile.heightCm / 100) ** 2).toFixed(1)}) and {profile.diet === 'nonveg' ? 'non-veg' : 'vegetarian'} diet. Portions in the plan are sized for {profile.targetKcal} kcal.</div>
      </Card>
      {mealSlots(profile).filter((s) => !offAll.includes(s.key)).map((s) => {
        const m = plan.meals[s.key];
        const logged = isToday && day.meals[s.key];
        const shown = logged ? logged.items : m.items;
        const tot = sumNutrition(shown);
        if (!logged && isToday && day.skip?.[s.key]) {
          return (
            <Card key={s.key} className="meal meal-off compact">
              <div className="meal-head">
                <div className="meal-tile" style={{ '--c': s.color }}>{s.icon}</div>
                <div className="grow">
                  <div className="b small">{s.label}</div>
                  <div className="tiny muted">Skipped today · calories moved to other meals</div>
                </div>
                <Button variant="ghost" onClick={() => skipToday(s.key, false)}>Undo</Button>
              </div>
            </Card>
          );
        }
        return (
          <Card key={s.key} className={`meal compact ${logged ? 'eaten' : ''}`} glow={s.color}>
            <div className="meal-head">
              <div className="meal-tile" style={{ "--c": s.color }}>{s.icon}</div>
              <div className="grow">
                <div className="b">{s.label}</div>
                <div className="tiny muted">{s.time} – {s.end}{logged ? ` · ${logged.source === 'photo' ? '📸 photo' : logged.source === 'plan-auto' ? 'auto' : 'logged'}` : ''}</div>
              </div>
              <div className="kcal-chip">{Math.round(tot.kcal)}<small>kcal</small></div>
            </div>
            <div className="items">
              {shown.map((it, i) => (
                <motion.div key={i} className="item" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.04 }}>
                  <span className="emoji">{it.emoji}</span>
                  <div className="grow"><div className="small">{it.name}</div><div className="tiny muted">{it.serving}</div></div>
                  <div className="tiny right"><b>{Math.round(it.kcal * (it.qty || 1))}</b><div className="muted">P{Math.round(it.p * (it.qty || 1))}</div></div>
                </motion.div>
              ))}
            </div>
            {isToday && (
              <div className="row gap">
                {logged ? (
                  <>
                    <Button variant="ghost" onClick={() => markEaten(s.key, false)}>↺ Undo</Button>
                    <Button variant="ghost" onClick={() => openScan(s.key, true)}>➕ Add photo</Button>
                  </>
                ) : (
                  <>
                    <Button onClick={() => markEaten(s.key, true)}>✓ Ate as planned</Button>
                    <Button variant="ghost" onClick={() => openScan(s.key)}>📸 Different</Button>
                  </>
                )}
              </div>
            )}
            <div className="meal-off-links">
              {isToday && !logged && <button type="button" className="tiny link" onClick={() => skipToday(s.key, true)}>⏭️ Skip today</button>}
              <button type="button" className="tiny link" onClick={() => offEveryDay(s.key, true)}>🚫 I never have this meal</button>
            </div>
          </Card>
        );
      })}
      {offAll.length > 0 && (
        <Card className="off-meals">
          <div className="tiny muted" style={{ marginBottom: 6 }}>TURNED-OFF MEALS · their calories are shared across your other meals</div>
          <div className="off-chips">
            {mealSlots(profile).filter((s) => offAll.includes(s.key)).map((s) => (
              <button key={s.key} type="button" className="off-chip" onClick={() => offEveryDay(s.key, false)}>
                <span>{s.icon} {s.label}</span><b className="tiny">Turn on</b>
              </button>
            ))}
          </div>
        </Card>
      )}
      <Card>
        <h3>Daily guidelines</h3>
        <ul className="list small">{DAILY_RULES.map((r) => <li key={r.text}>{r.icon} {r.text}</li>)}</ul>
      </Card>
    </motion.div>
  );
}

function Chart() {
  const diet = useStore((s) => s.profile.diet);
  const FOODS = foodsForDiet(diet);
  const CATEGORIES = categoriesForDiet(diet);
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('All');
  const [pick, setPick] = useState(null);
  const list = useMemo(() => FOODS
    .filter((f) => (cat === 'All' || f.cat === cat) && (f.name + ' ' + (f.region || '')).toLowerCase().includes(q.toLowerCase()))
    .map((f) => ({ ...f, score: healthScore(f, f.tags) }))
    .sort((a, b) => b.score - a.score), [q, cat, diet]);

  const add = (slot) => {
    updateDay((d) => {
      const meals = { ...d.meals };
      const prev = meals[slot]?.source === 'plan-auto' ? [] : (meals[slot]?.items || []);
      meals[slot] = { items: [...prev, { ...pick, qty: 1 }], source: 'manual', time: new Date().toISOString() };
      return { ...d, meals };
    });
    setPick(null);
  };

  return (
    <div>
      <div className="search"><span>🔎</span><input placeholder={`Search ${FOODS.length} foods, e.g. idli, Odisha${diet === 'nonveg' ? ', chicken' : ''}…`} value={q} onChange={(e) => setQ(e.target.value)} /></div>
      <div className="chips-scroll">
        {['All', 'Odisha', 'Street food', 'Breakfast', 'Meals', ...CATEGORIES.filter((c) => !['Odisha', 'Street food', 'Breakfast', 'Meals'].includes(c))].map((c) => (
          <motion.button key={c} whileTap={{ scale: 0.9 }} className={`chipbtn ${cat === c ? 'on' : ''}`} onClick={() => setCat(c)}>{c}</motion.button>
        ))}
      </div>
      <motion.div layout className="food-list">
        <AnimatePresence>
          {list.map((f) => (
            <motion.div layout key={f.id} className="food-row" initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }} whileTap={{ scale: 0.97 }} onClick={() => { tap(); setPick(f); }}>
              <span className="food-3d">{f.emoji}</span>
              <div className="grow">
                <div className="small b">{f.name}</div>
                <div className="tiny muted">{f.region ? `📍 ${f.region} · ` : ''}{f.serving} · P{f.p} C{f.c} F{f.f}</div>
              </div>
              <div className="right">
                <div className="b">{f.kcal}</div>
                <div className={`score-badge s${f.score >= 8 ? 'hi' : f.score >= 5 ? 'mid' : 'lo'}`}>{f.score}/10</div>
              </div>
            </motion.div>
          ))}
        </AnimatePresence>
      </motion.div>
      <Sheet open={!!pick} onClose={() => setPick(null)} title={pick ? `${pick.emoji} ${pick.name}` : ''}>
        {pick && (
          <div className="col gap">
            <div className="tiny muted">{pick.serving}</div>
            <div className="nutri-grid">
              {[['kcal', pick.kcal, '#00D99A'], ['Protein', pick.p + 'g', '#FF4081'], ['Carbs', pick.c + 'g', '#FFB340'], ['Fat', pick.f + 'g', '#8570FF'], ['Fibre', pick.fb + 'g', '#20C975'], ['Score', pick.score + '/10', '#FF7A59']].map(([l, v, c]) => (
                <motion.div key={l} className="nutri" style={{ '--c': c }} initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}>
                  <b>{v}</b><span className="tiny muted">{l}</span>
                </motion.div>
              ))}
            </div>
            {pick.tags?.length > 0 && <div className="tiny warn">⚠️ {pick.tags.join(', ')} — have occasionally</div>}
            <Story food={pick} />
            <YourPhotos food={pick} />
            <div className="tiny muted">Add to today:</div>
            <div className="row gap wrap">
              {MEAL_SLOTS.map((s) => <Button key={s.key} variant="ghost" onClick={() => add(s.key)}>{s.icon} {s.label}</Button>)}
            </div>
          </div>
        )}
      </Sheet>
    </div>
  );
}

function Guide() {
  const [open, setOpen] = useState(0);
  return (
    <motion.div variants={stagger} initial="hidden" animate="show">
      <Card className="guide-hero">
        <div className="big-emoji">🧳</div>
        <div><b>Travelling or eating out?</b><div className="small muted">You don’t need a perfect meal — just a good decision at each meal.</div></div>
      </Card>
      {GUIDE.map((g, i) => (
        <Card key={g.title} className="guide" onClick={() => setOpen(open === i ? -1 : i)}>
          <div className="row-between"><b>{g.icon} {g.title}</b><motion.span animate={{ rotate: open === i ? 180 : 0 }}>⌄</motion.span></div>
          <AnimatePresence initial={false}>
            {open === i && (
              <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} style={{ overflow: 'hidden' }}>
                {g.points && <ul className="list small">{g.points.map((p) => <li key={p}>{p}</li>)}</ul>}
                {g.good && (
                  <div className="traffic">
                    <div><div className="tiny g">✅ Choose often</div>{g.good.map((x) => <div key={x} className="small">{x}</div>)}</div>
                    <div><div className="tiny y">🟡 Sometimes</div>{g.sometimes.map((x) => <div key={x} className="small">{x}</div>)}</div>
                    <div><div className="tiny r">🔴 Limit</div>{g.limit.map((x) => <div key={x} className="small">{x}</div>)}</div>
                  </div>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </Card>
      ))}
    </motion.div>
  );
}
