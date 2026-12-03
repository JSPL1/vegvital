// Asked once after the 1.1 update (and never again): vegetarian or non-vegetarian,
// plus an optional switch to automatic daily goals. Can be changed later in Settings.
import { useState } from 'react';
import { motion } from 'framer-motion';
import { useStore, updateProfile } from '../lib/store.js';
import { recommendGoal, GOAL_BY_KEY, computeTargets } from '../lib/goals.js';
import { Button, Switch, tap } from './ui.jsx';

export function DietChoice({ value, onChange }) {
  return (
    <div className="diet-choice">
      {[['veg', '🥦', 'Vegetarian', 'No meat, fish or eggs'], ['nonveg', '🍗', 'Non-vegetarian', 'Eggs, chicken, fish & meat too']].map(([k, e, t, d]) => (
        <motion.button key={k} type="button" className={`diet-opt ${value === k ? 'on' : ''}`} whileTap={{ scale: 0.96 }} onClick={() => { tap(); onChange(k); }}>
          <span className="diet-emoji">{e}</span>
          <b>{t}</b>
          <span className="tiny muted">{d}</span>
        </motion.button>
      ))}
    </div>
  );
}

export default function DietPrompt() {
  const p = useStore((s) => s.profile);
  const [diet, setDiet] = useState(p.diet === 'nonveg' ? 'nonveg' : 'veg');
  const rec = recommendGoal(p);
  const [useRec, setUseRec] = useState(false);
  const [auto, setAuto] = useState(true);
  const save = () => {
    tap();
    updateProfile({ diet, dietAsked: true, ...(useRec && rec.goal !== p.goal ? { goal: rec.goal } : {}), autoTargets: auto });
  };
  return (
    <div className="prompt-wrap">
      <motion.div className="card prompt" initial={{ y: 60, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ type: 'spring', stiffness: 220, damping: 24 }}>
        <div className="tiny muted">NEW IN VEGVITAL 1.1</div>
        <h2>What do you eat?</h2>
        <p className="small muted">Your meal plan, food lists and suggestions will follow this. You can change it any time in Settings.</p>
        <DietChoice value={diet} onChange={setDiet} />
        <div className="rec-box">
          <div className="tiny b">✨ Smart pick for you: {GOAL_BY_KEY[rec.goal].icon} {GOAL_BY_KEY[rec.goal].label}</div>
          <div className="tiny muted">{rec.text}</div>
          {rec.goal !== p.goal && <div className="toggle-row"><span className="small">Use this goal</span><Switch on={useRec} onChange={setUseRec} label="Use the suggested goal" /></div>}
          <div className="toggle-row"><span className="small">Set my daily goals automatically (BMI, BMR, TDEE)</span><Switch on={auto} onChange={setAuto} label="Automatic daily goals" /></div>
          {auto
            ? <div className="tiny muted">Your calorie goal becomes about <b className="white">{computeTargets(p, useRec ? rec.goal : p.goal).kcal} kcal</b> (now {p.targetKcal}). You can edit every goal later.</div>
            : <div className="tiny muted">Your goals stay as they are ({p.targetKcal} kcal).</div>}
        </div>
        <Button className="full" onClick={save}>Save and continue</Button>
      </motion.div>
    </div>
  );
}
