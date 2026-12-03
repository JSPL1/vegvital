// Weight-goal planner: current → target weight at a safe pace (≤1% of body weight per week),
// with days, daily calories and macros, and a week-by-week plan. Also the 1/3/6/12-month projection.
import { useState } from 'react';
import { motion } from 'framer-motion';
import { useStore, updateProfile } from '../lib/store.js';
import { weightPlan, project, suggestedTargetWeight, PACES, bmiOf, bmiBand, tdeeOf } from '../lib/goals.js';
import { Card, Button, Seg, Sheet, tap } from './ui.jsx';

const fmtD = (d) => d.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });

/** Projected weight after 1, 3, 6 and 12 months at the current calorie goal. */
export function Projection({ p }) {
  const rows = project(p, p.targetKcal, [1, 3, 6, 12], p.targetWeightKg || undefined);
  const daily = Math.round(p.targetKcal - tdeeOf(p));
  const max = Math.max(...rows.map((r) => Math.abs(r.change)), 1);
  return (
    <div className="proj">
      <div className="tiny muted">At {p.targetKcal} kcal a day ({daily > 0 ? '+' : ''}{daily} kcal vs the {Math.round(tdeeOf(p))} kcal you burn){p.targetWeightKg ? `, stopping at your ${p.targetWeightKg} kg target` : ''}:</div>
      <div className="proj-grid">
        {rows.map((r) => (
          <div key={r.months} className="proj-cell">
            <span className="tiny muted">{r.months} {r.months === 1 ? 'month' : 'months'}</span>
            <b>{r.kg} kg</b>
            <span className={`tiny ${r.change < 0 ? 'down' : r.change > 0 ? 'up' : 'muted'}`}>{r.change > 0 ? '+' : ''}{r.change} kg</span>
            <div className="proj-bar"><motion.i initial={{ height: 0 }} animate={{ height: `${(Math.abs(r.change) / max) * 100}%` }} className={r.change < 0 ? 'down' : 'up'} /></div>
            <span className="tiny muted">BMI {r.bmi}</span>
          </div>
        ))}
      </div>
      <div className="tiny muted">Estimate from Mifflin-St Jeor and 7,700 kcal per kg; real results vary with water, muscle and how closely you follow the plan.</div>
    </div>
  );
}

export function PlannerSheet({ open, onClose }) {
  const p = useStore((s) => s.profile);
  const [target, setTarget] = useState(p.targetWeightKg || suggestedTargetWeight(p));
  const [pace, setPace] = useState(p.planPace || 'steady');
  const plan = weightPlan(p, Number(target), pace);
  const apply = () => {
    tap();
    if (plan.maintain) { updateProfile({ targetWeightKg: Number(target), planPace: pace }); onClose(); return; }
    updateProfile({ targetWeightKg: Number(target), planPace: pace, goal: plan.dir === 'lose' ? (p.goal === 'recomp' || p.goal === 'medical' ? p.goal : 'lose') : (p.goal === 'gain' ? 'gain' : 'gainweight'), autoTargets: false, targetKcal: plan.kcal, targetProtein: plan.protein, targetCarbs: plan.carbs, targetFat: plan.fat, targetFibre: plan.fibre });
    onClose();
  };
  const tb = bmiOf(Number(target) || p.weightKg, p.heightCm);
  return (
    <Sheet open={open} onClose={onClose} title="🎯 Weight-goal planner">
      <div className="col gap">
        <div className="planner-io">
          <div><span className="tiny muted">Now</span><b>{p.weightKg} kg</b></div>
          <span className="arrow">→</span>
          <label><span className="tiny muted">Target</span><input className="input input-s" type="number" inputMode="decimal" value={target} onChange={(e) => setTarget(e.target.value)} aria-label="Target weight in kg" /></label>
        </div>
        <div className="tiny muted">Target BMI {tb.toFixed(1)} · <span style={{ color: bmiBand(tb).color }}>{bmiBand(tb).label}</span>{tb < 18.5 ? ' — below the healthy range; pick a higher target.' : ''}</div>
        {!plan.maintain && <Seg id="pace" value={pace} onChange={setPace} options={PACES[plan.dir].map((x) => [x.key, `${x.label} ${(x.pct * 100).toFixed(x.pct < 0.005 ? 2 : 1)}%`])} />}
        {plan.maintain ? (
          <Card><b>You are at your target.</b><div className="small muted">Keep your current goals to hold your weight.</div></Card>
        ) : (
          <>
            <div className="plan-stats">
              <div><span className="tiny muted">Weekly rate</span><b>{plan.weeklyRate} kg</b></div>
              <div><span className="tiny muted">Days</span><b>{plan.days}</b></div>
              <div><span className="tiny muted">Reach by</span><b>{fmtD(plan.end)}</b></div>
            </div>
            <div className="plan-stats">
              <div><span className="tiny muted">Calories</span><b>{plan.kcal}</b></div>
              <div><span className="tiny muted">Protein</span><b>{plan.protein} g</b></div>
              <div><span className="tiny muted">Carbs</span><b>{plan.carbs} g</b></div>
              <div><span className="tiny muted">Fat</span><b>{plan.fat} g</b></div>
            </div>
            {plan.floorHit && <div className="tip-line tiny">🛡️ Calories are held at a safe minimum, so some weeks are a little slower than the pace above.</div>}
            <div className="small b">Every day</div>
            <ol className="plan-steps">{plan.steps.map((s, i) => <li key={i}><span className="num">{i + 1}</span><span className="small">{s}</span></li>)}</ol>
            <div className="small b">{plan.milestones.length === plan.weeks.length ? 'Week by week' : 'Every 4 weeks'}</div>
            <div className="milestones">
              {plan.milestones.map((m) => (
                <div key={m.week} className="ms-row">
                  <span className="tiny muted">Week {m.week}</span>
                  <span className="tiny">{fmtD(m.date)}</span>
                  <b className="small">{m.endKg} kg</b>
                  <span className="tiny muted">{m.kcal} kcal</span>
                </div>
              ))}
            </div>
          </>
        )}
        <Button className="full" onClick={apply}>{plan.maintain ? 'Save target' : 'Use this plan for my daily goals'}</Button>
        <div className="tiny muted center-text">Safe limits: at most 1% of body weight per week (0.5% when gaining), never below {p.sex === 'female' ? 1200 : 1500} kcal or your BMR. Check with a doctor if you are pregnant, under 18 or have a medical condition.</div>
      </div>
    </Sheet>
  );
}

/** Small card that opens the planner (Settings and Stats). */
export function PlannerCard() {
  const p = useStore((s) => s.profile);
  const [open, setOpen] = useState(false);
  const plan = p.targetWeightKg ? weightPlan(p, p.targetWeightKg, p.planPace) : null;
  return (
    <>
      <Card className="planner-card" onClick={() => setOpen(true)} glow="#0066FF">
        <div className="row-between">
          <div>
            <div className="eyebrow">WEIGHT GOAL</div>
            {plan && !plan.maintain
              ? <div className="b">{p.weightKg} → {p.targetWeightKg} kg · {plan.weeklyRate} kg/week · {plan.days} days</div>
              : plan ? <div className="b">At target ({p.targetWeightKg} kg) 🎉</div> : <div className="b">Plan your target weight</div>}
            <div className="tiny muted">{plan && !plan.maintain ? `Reach it by ${fmtD(plan.end)} at ${plan.kcal} kcal/day` : 'Safe weekly pace, calories, macros and a step-by-step plan'}</div>
          </div>
          <span className="chev">›</span>
        </div>
      </Card>
      <PlannerSheet open={open} onClose={() => setOpen(false)} />
    </>
  );
}
