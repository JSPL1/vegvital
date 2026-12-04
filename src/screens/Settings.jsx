import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useStore, updateProfile, bmi, setState, getState } from '../lib/store.js';
import { connectHealth, scheduleReminders, healthAvailable } from '../lib/auto.js';
import { backupNow, pickAndRestore, backupAgeDays } from '../lib/backup.js';
import { getSession, logout, api } from '../lib/api.js';
import { pushNow } from '../lib/sync.js';
import { liteMode } from '../lib/perf.js';
import { mealSlots } from '../data/plan.js';
import { useTheme, setTheme } from '../lib/theme.js';
import { GOALS, GOAL_BY_KEY, ACTIVITY, computeTargets, targetsToProfile, recommendGoal, bmrOf, tdeeOf, bmiBand } from '../lib/goals.js';
import { DietChoice } from '../components/DietPrompt.jsx';
import { PlannerCard, Projection } from '../components/Planner.jsx';
import { Card, stagger, rise, Button, Pill, Switch, Seg, tap } from '../components/ui.jsx';
import { AboutCard } from '../components/WhatsNew.jsx';

function Field({ label, children }) {
  return <label className="field"><span className="tiny muted">{label}</span>{children}</label>;
}

/** Goal picker: 8 goals as raised tiles, plus the smart recommendation from age, height, weight and sex. */
export function GoalPicker({ p, onPick }) {
  const rec = recommendGoal(p);
  return (
    <div className="col gap">
      <div className="rec-box">
        <div className="row-between"><span className="tiny b">✨ Smart pick: {GOAL_BY_KEY[rec.goal].icon} {GOAL_BY_KEY[rec.goal].label}</span>{p.goal !== rec.goal && <button className="chipbtn on" onClick={() => onPick(rec.goal)}>Use</button>}</div>
        <div className="tiny muted">{rec.text}</div>
        <div className="tiny muted">Based on {rec.why.join(' · ')} → about {rec.target.kcal} kcal and {rec.target.protein} g protein a day.</div>
      </div>
      <div className="goal-grid">
        {GOALS.map((g) => (
          <motion.button key={g.key} type="button" className={`goal-opt ${p.goal === g.key ? 'on' : ''}`} whileTap={{ scale: 0.95 }} onClick={() => { tap(); onPick(g.key); }}>
            <span className="goal-icon">{g.icon}</span>
            <span className="small b">{g.label}</span>
            {rec.goal === g.key && <span className="goal-rec">✨</span>}
          </motion.button>
        ))}
      </div>
      <div className="tiny muted">{GOAL_BY_KEY[p.goal]?.note}</div>
    </div>
  );
}

const TARGET_FIELDS = [
  ['targetKcal', 'Calories (kcal)', 'kcal'], ['targetProtein', 'Protein (g)', 'protein'], ['targetCarbs', 'Carbs (g)', 'carbs'], ['targetFat', 'Fat (g)', 'fat'],
  ['targetFibre', 'Fibre (g)', 'fibre'], ['waterGoal', 'Water (glasses)', 'water'], ['stepGoal', 'Steps', 'steps'], ['sleepGoalH', 'Sleep (hours)', 'sleep'],
];

export default function Settings({ back, toast }) {
  const p = useStore((s) => s.profile);
  const connected = useStore((s) => s.healthConnected);
  useStore((s) => s.lastBackup);
  const { mode } = useTheme();
  const age = backupAgeDays();
  const user = getSession()?.user;
  const [pwOpen, setPwOpen] = useState(false);
  const [pw, setPw] = useState({ current: '', next: '' });
  const num = (k) => (e) => updateProfile({ [k]: Number(e.target.value) });
  const str = (k) => (e) => updateProfile({ [k]: e.target.value });
  const rec = computeTargets(p);
  const b = bmi(p);
  // editing a daily goal by hand switches automatic goals off
  const setTarget = (k) => (e) => updateProfile({ [k]: e.target.value === '' ? null : Number(e.target.value), autoTargets: false });
  const shown = (k, rk) => p[k] ?? rec[rk];

  async function changePw() {
    try { await api('/api/me/password', { method: 'POST', body: pw }); setPw({ current: '', next: '' }); setPwOpen(false); toast('✅ Password changed'); }
    catch (e) { toast('❌ ' + String(e?.message || e).slice(0, 80)); }
  }

  async function deleteAccount() {
    const pass = prompt('This permanently deletes your VegVital account, all your meals, reports and food photos. Enter your password to confirm:');
    if (!pass) return;
    try { await api('/api/me/delete', { method: 'POST', body: { password: pass } }); await logout(); }
    catch (e) { toast('❌ ' + String(e?.message || e).slice(0, 80)); }
  }

  async function signOut() {
    if (!confirm('Log out of VegVital on this phone? Your data stays safe in your account.')) return;
    await pushNow();
    await logout();
  }

  async function health() {
    const r = await connectHealth();
    toast(r.ok ? '✅ Health Connect linked — steps & sleep now automatic' : `⚠️ ${r.reason || 'Permission not granted'}`);
  }

  return (
    <motion.div className="screen" variants={stagger} initial="hidden" animate="show">
      <motion.header className="top" variants={rise}>
        <button className="icon-btn" onClick={back} aria-label="Back">←</button>
        <h1 className="title">Settings</h1>
        <span />
      </motion.header>

      <Card glow="#00D9FF">
        <h3>🎨 Appearance</h3>
        <Seg id="theme" value={mode} onChange={setTheme} options={[['dark', '🌙 Dark'], ['light', '☀️ Light'], ['system', '📱 System']]} />
        <p className="tiny muted">Light is “Titanium Aqua”; System follows your phone. The sun/moon button in the bar switches quickly.</p>
      </Card>

      <Card glow="#00D9FF">
        <h3>👤 Account</h3>
        <div className="row-between small"><span>Logged in as</span><b>{user?.email}</b></div>
        <p className="tiny muted">Your meals, food photos and reports are saved to your account automatically and show on any phone you log in from.</p>
        {pwOpen ? (
          <div className="col gap">
            <input className="input" type="password" placeholder="Current password" value={pw.current} onChange={(e) => setPw({ ...pw, current: e.target.value })} />
            <input className="input" type="password" placeholder="New password (6+ characters)" value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} />
            <Button onClick={changePw} disabled={!pw.current || pw.next.length < 6}>Save new password</Button>
          </div>
        ) : (
          <div className="row gap">
            <Button variant="ghost" className="grow" onClick={() => setPwOpen(true)}>🔑 Change password</Button>
            <Button variant="danger" onClick={signOut}>Log out</Button>
          </div>
        )}
        <button className="tiny muted link" style={{ marginTop: 10 }} onClick={deleteAccount}>Delete my account and data</button>
      </Card>

      <Card>
        <h3>🥗 Diet</h3>
        <DietChoice value={p.diet === 'nonveg' ? 'nonveg' : 'veg'} onChange={(d) => { updateProfile({ diet: d, dietAsked: true }); toast(d === 'nonveg' ? '🍗 Non-veg foods and meal plan on' : '🥦 Vegetarian foods and meal plan on'); }} />
        <div className="row gap wrap" style={{ marginTop: 10 }}>
          <Pill color="#0066FF">🚭 Non-smoker</Pill><Pill color="#8570FF">🚫🍺 Non-alcoholic</Pill>
        </div>
        <p className="tiny muted">Meal plans, food lists, photo reading and suggestions follow your choice.</p>
      </Card>

      <Card>
        <h3>👤 Profile</h3>
        <Field label="Name"><input className="input" value={p.name} onChange={str('name')} placeholder="Your name" /></Field>
        <div className="grid3">
          <Field label="Age"><input className="input" type="number" value={p.age} onChange={num('age')} /></Field>
          <Field label="Height cm"><input className="input" type="number" value={p.heightCm} onChange={num('heightCm')} /></Field>
          <Field label="Weight kg"><input className="input" type="number" value={p.weightKg} onChange={num('weightKg')} /></Field>
        </div>
        <Seg id="sex" className="small-seg" value={p.sex} onChange={(s) => updateProfile({ sex: s })} options={[['male', 'Male'], ['female', 'Female']]} />
        <Field label="Activity">
          <select className="input" value={p.activity || 'light'} onChange={str('activity')}>
            {ACTIVITY.map((a) => <option key={a.key} value={a.key}>{a.label}</option>)}
          </select>
        </Field>
        <div className="body-stats">
          <div><span className="tiny muted">BMI</span><b style={{ color: bmiBand(b).color }}>{b.toFixed(1)}</b><span className="tiny muted">{bmiBand(b).label}</span></div>
          <div><span className="tiny muted">BMR</span><b>{Math.round(bmrOf(p))}</b><span className="tiny muted">kcal at rest</span></div>
          <div><span className="tiny muted">TDEE</span><b>{Math.round(tdeeOf(p))}</b><span className="tiny muted">kcal burned</span></div>
        </div>
      </Card>

      <Card>
        <h3>🏁 Goal</h3>
        <GoalPicker p={p} onPick={(g) => updateProfile({ goal: g })} />
      </Card>

      <Card>
        <div className="row-between"><h3>🎯 Daily goals</h3><div className="row gap-s"><span className="tiny muted">Auto</span><Switch on={!!p.autoTargets} onChange={(v) => updateProfile({ autoTargets: v })} label="Automatic daily goals" /></div></div>
        <p className="tiny muted">{p.autoTargets ? 'Set automatically from your BMI, BMR and TDEE (Mifflin-St Jeor) for your goal. Edit any box to set your own.' : 'Your own goals. Turn Auto on to follow BMI, BMR and TDEE again.'}</p>
        <div className="grid2 targets">
          {TARGET_FIELDS.map(([k, label, rk]) => (
            <Field key={k} label={label}>
              <input className="input" type="number" inputMode="decimal" value={shown(k, rk) ?? ''} onChange={setTarget(k)} />
              {!p.autoTargets && Number(shown(k, rk)) !== rec[rk] && <span className="tiny muted">recommended {rec[rk]}</span>}
            </Field>
          ))}
        </div>
        {!p.autoTargets && <Button variant="ghost" className="full" onClick={() => { updateProfile({ autoTargets: true, ...targetsToProfile(rec) }); toast('🎯 Recommended goals applied'); }}>Use recommended goals ({rec.kcal} kcal)</Button>}
        <div className="small b" style={{ marginTop: 12 }}>📈 Where this takes you</div>
        <Projection p={p} />
      </Card>

      <PlannerCard />

      <Card>
        <h3>📸 Food photo reading</h3>
        <Toggle label="Read my food photos automatically with AI" on={p.aiProvider !== 'offline'} set={(v) => updateProfile({ aiProvider: v ? 'auto' : 'offline' })} />
        <p className="tiny muted">{p.aiProvider === 'offline' ? 'Off: after a photo you tap the foods on your plate and the app counts them from its food chart.' : 'On: the app reads every food photo and counts kcal, protein, carbs, fat and fibre. You can rename, delete or add foods before saving. If it is busy, the photo is saved and read later.'}</p>
      </Card>

      <Card>
        <h3>⌚ Automatic tracking</h3>
        <p className="small muted">Link Health Connect to read steps, sleep, calories burned and weight from your phone, Google Fit or smartwatch — no typing needed.</p>
        <Button className="full" onClick={health}>{connected ? '✅ Health Connect linked · resync' : 'Connect Health Connect'}</Button>
        <Toggle label="Auto-log planned meals when their time passes" on={p.autoPlan} set={(v) => updateProfile({ autoPlan: v })} />
        <Toggle label="Reminders (meals, water, desk breaks, bedtime)" on={p.reminders} set={(v) => { updateProfile({ reminders: v }); setTimeout(scheduleReminders, 300); }} />
      </Card>

      <Card>
        <h3>🍽️ Meals I have</h3>
        <p className="small muted">Set the time you usually eat each meal, or switch off a meal you never have (for example Pre-Breakfast). Reminders and auto-logging follow these times. A switched-off meal is not logged or reminded, and its calories move to your other meals. To skip a meal just for today, tap Skip on the Today screen.</p>
        {mealSlots(p).map((s) => {
          const on = !(p.offSlots || []).includes(s.key);
          return (
            <div key={s.key} className={`toggle-row meal-time-row ${on ? '' : 'off'}`}>
              <span className="small grow">{s.icon} {s.label}</span>
              <input className="input time-in" type="time" value={s.time} disabled={!on} aria-label={`${s.label} time`}
                onChange={(e) => { if (!e.target.value) return; updateProfile({ mealTimes: { ...(p.mealTimes || {}), [s.key]: e.target.value } }); clearTimeout(window.__mtTimer); window.__mtTimer = setTimeout(scheduleReminders, 1500); }} />
              <Switch on={on} label={`${s.label} on`} onChange={(v) => { const cur = p.offSlots || []; updateProfile({ offSlots: v ? cur.filter((k) => k !== s.key) : [...new Set([...cur, s.key])] }); setTimeout(scheduleReminders, 300); }} />
            </div>
          );
        })}
        {p.mealTimes && Object.keys(p.mealTimes).length > 0 && (
          <button type="button" className="tiny link" onClick={() => { updateProfile({ mealTimes: {} }); setTimeout(scheduleReminders, 300); }}>↺ Back to the plan's usual times</button>
        )}
      </Card>

      <Card>
        <h3>⚡ Speed</h3>
        <p className="small muted">Lite mode turns off the moving background, heavy shadows and looping animations so the app stays smooth on slower phones. Auto switches it on for phones with 4 GB RAM or less.</p>
        <div className="row gap wrap">
          {[['auto', `Auto${(p.perf || 'auto') === 'auto' ? (liteMode(p) ? ' (lite now)' : ' (full now)') : ''}`], ['lite', 'Lite'], ['full', 'Full effects']].map(([k, l]) => (
            <Button key={k} variant={(p.perf || 'auto') === k ? undefined : 'ghost'} onClick={() => updateProfile({ perf: k })}>{l}</Button>
          ))}
        </div>
      </Card>

      <Card>
        <h3>⏰ Schedule</h3>
        <div className="grid2">
          <Field label="Wake up"><input className="input" type="time" value={p.wake} onChange={str('wake')} /></Field>
          <Field label="Bed time"><input className="input" type="time" value={p.bed} onChange={str('bed')} /></Field>
          <Field label="Work starts"><input className="input" type="time" value={p.workStart} onChange={str('workStart')} /></Field>
          <Field label="Work ends"><input className="input" type="time" value={p.workEnd} onChange={str('workEnd')} /></Field>
        </div>
        <Button variant="ghost" className="full" onClick={() => { scheduleReminders(); toast('⏰ Reminders updated'); }}>Apply schedule to reminders</Button>
      </Card>

      <Card glow="#FFB340">
        <h3>💾 Backup & restore</h3>
        <p className="small muted">Uninstalling Android apps deletes their data. Keep a backup so your history, profile and plan come back on reinstall or a new phone.</p>
        <div className="backup-row">
          <span className="tiny muted grow">Last backup: <b className="white">{age == null ? "never" : age === 0 ? "today" : age + " days ago"}</b></span>
          {age == null || age > 7 ? <Pill color="#FF4D6D">due</Pill> : <Pill color="#00B386">safe</Pill>}
        </div>
        <div className="row gap" style={{ marginTop: 10 }}>
          <Button className="grow" onClick={async () => { try { await backupNow(); toast("✅ Backup created — save it to Google Drive or WhatsApp"); } catch (e) { toast("❌ " + String(e?.message || e).slice(0, 80)); } }}>⬆️ Back up now</Button>
          <Button variant="ghost" onClick={async () => { try { const r = await pickAndRestore(); if (r) toast(`✅ Restored ${r.days} days of history`); } catch (e) { toast("❌ " + String(e?.message || e)); } }}>⬇️ Restore</Button>
        </div>
        <ul className="list tiny muted">
          <li>☁️ Tap <b>Back up now</b> → choose <b>Google Drive</b> (or WhatsApp → Message yourself)</li>
          <li>☁️ Everything is also saved in your account — just log in again after a reinstall</li>
          <li>💾 A copy is also saved automatically every day to <b>Documents/VegVital</b> on your phone</li>
          <li>📲 After reinstalling: on the first screen tap <b>Restore from backup</b> and pick that file</li>
          <li>🔄 Android Google Backup also restores automatically if it’s on: Settings → Google → Backup → “Back up to Google Drive” ON</li>
        </ul>
        <Button variant="danger" onClick={() => { if (confirm("Delete all logged days? Profile is kept.")) { setState({ days: {}, weights: [] }); toast("Cleared"); } }}>Clear history</Button>
      </Card>
      <AboutCard />
      <div className="tiny muted center-text">VegVital 1.1 · made for you 💚</div>
      <div className="tiny muted center-text" style={{ marginTop: 4 }}>Packaged-food data © <a href="https://world.openfoodfacts.org" target="_blank" rel="noreferrer">Open Food Facts</a> contributors, ODbL</div>
      <div style={{ height: 120 }} />
    </motion.div>
  );
}

function Toggle({ label, on, set }) {
  return (
    <div className="toggle-row" onClick={() => { tap(); set(!on); }}>
      <span className="small">{label}</span>
      <Switch on={on} onChange={set} label={label} />
    </div>
  );
}

export function Onboarding({ done }) {
  const p = useStore((s) => s.profile);
  const [step, setStep] = useState(0);
  const [rmsg, setRmsg] = useState('');
  const [diet, setDiet] = useState(() => { try { return localStorage.getItem('vegvital-signup-diet') || p.diet || 'veg'; } catch { return p.diet || 'veg'; } });
  const restore = async () => {
    tap();
    try {
      const r = await pickAndRestore();
      if (!r) return;
      if (await healthAvailable()) await connectHealth();
      scheduleReminders();
      done();
    } catch (e) { setRmsg(String(e?.message || e)); }
  };
  const slides = [
    { e: '🌱', t: 'Your health coach', d: 'Breakfast to dinner, sleep, work and workouts — tracked in one place, veg or non-veg.' },
    { e: '📸', t: 'Snap. Done.', d: 'Take a photo of your plate — AI finds each food and counts calories, protein, carbs, fat and fibre.' },
    { e: '⚡', t: 'Almost zero typing', d: 'Your plan auto-logs, steps & sleep come from your phone, reminders keep you on track.' },
  ];
  const FORM = slides.length, GOAL = slides.length + 1;
  const next = async () => {
    tap();
    if (step < FORM) return setStep(step + 1);
    if (step === FORM) { updateProfile({ diet, dietAsked: true, autoTargets: true }); return setStep(GOAL); }
    updateProfile({ autoTargets: true, dietAsked: true });
    setState({ onboarded: true });
    try { localStorage.removeItem('vegvital-signup-diet'); } catch { /* ignore */ }
    if (await healthAvailable()) await connectHealth();
    scheduleReminders();
    done();
  };
  const t = computeTargets(p);
  return (
    <div className="onboard">
      <div className="blob b1" /><div className="blob b2" /><div className="blob b3" />
      <AnimatePresence mode="wait">
        {step < FORM ? (
          <motion.div key={step} className="slide" initial={{ opacity: 0, x: 80 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -80 }} transition={{ type: 'spring', stiffness: 200, damping: 24 }}>
            <motion.div className="slide-emoji" initial={{ scale: 0, rotate: -90 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', delay: 0.15 }}>{slides[step].e}</motion.div>
            <h1>{slides[step].t}</h1>
            <p className="muted">{slides[step].d}</p>
          </motion.div>
        ) : step === FORM ? (
          <motion.div key="form" className="slide" initial={{ opacity: 0, x: 80 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -80 }}>
            <h1>About you</h1>
            <p className="muted small">Only once. Everything else is automatic.</p>
            <input className="input" placeholder="Your name" value={p.name} onChange={(e) => updateProfile({ name: e.target.value })} />
            <div className="grid3">
              <Field label="Age"><input className="input" type="number" value={p.age} onChange={(e) => updateProfile({ age: +e.target.value })} /></Field>
              <Field label="Height cm"><input className="input" type="number" value={p.heightCm} onChange={(e) => updateProfile({ heightCm: +e.target.value })} /></Field>
              <Field label="Weight kg"><input className="input" type="number" value={p.weightKg} onChange={(e) => updateProfile({ weightKg: +e.target.value })} /></Field>
            </div>
            <Seg id="obsex" className="small-seg" value={p.sex} onChange={(s) => updateProfile({ sex: s })} options={[['male', 'Male'], ['female', 'Female']]} />
            <div className="small b">What do you eat?</div>
            <DietChoice value={diet} onChange={setDiet} />
          </motion.div>
        ) : (
          <motion.div key="goal" className="slide slide-scroll" initial={{ opacity: 0, x: 80 }} animate={{ opacity: 1, x: 0 }}>
            <h1>Your goal</h1>
            <GoalPicker p={p} onPick={(g) => updateProfile({ goal: g, autoTargets: true })} />
            <Field label="Activity">
              <select className="input" value={p.activity || 'light'} onChange={(e) => updateProfile({ activity: e.target.value, autoTargets: true })}>
                {ACTIVITY.map((a) => <option key={a.key} value={a.key}>{a.label}</option>)}
              </select>
            </Field>
            <div className="tiny muted">Daily goals: <b className="white">{t.kcal} kcal</b> · P {t.protein} g · C {t.carbs} g · F {t.fat} g · fibre {t.fibre} g · {t.water} glasses · {t.steps.toLocaleString()} steps. Change them any time in Settings.</div>
          </motion.div>
        )}
      </AnimatePresence>
      <div className="dots">{[0, 1, 2, 3, 4].map((k) => <motion.i key={k} animate={{ width: k === step ? 22 : 8, opacity: k === step ? 1 : 0.4 }} />)}</div>
      <Button className="full" onClick={next}>{step < FORM ? 'Next →' : step === FORM ? 'Next: my goal →' : 'Start my journey 🚀'}</Button>
      <button className="restore-link" onClick={restore}>♻️ Already used VegVital? <b>Restore from backup</b></button>
      <div className="tiny muted center-text" style={{ position: 'relative' }}>Your daily auto-copy is in <b>Documents › VegVital</b></div>
      {rmsg && <div className="tiny warn center-text" style={{ position: 'relative' }}>⚠️ {rmsg}</div>}
    </div>
  );
}
