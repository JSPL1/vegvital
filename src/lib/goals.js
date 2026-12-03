// Goals, daily targets, projections and the weight-goal planner.
// Energy: Mifflin-St Jeor BMR × activity factor = TDEE. 1 kg of body weight ≈ 7700 kcal.
// Safety: weight change is capped at 1% of body weight per week (0.5% for gain), and calories
// never go below a floor (1200 kcal women / 1500 kcal men, and never below BMR).

export const ACTIVITY = [
  { key: 'sedentary', label: 'Desk, little exercise', f: 1.2 },
  { key: 'light', label: 'Light: walks, 1–3 workouts/wk', f: 1.375 },
  { key: 'moderate', label: 'Moderate: 3–5 workouts/wk', f: 1.55 },
  { key: 'active', label: 'Active: hard training 6–7 days', f: 1.725 },
  { key: 'athlete', label: 'Athlete: twice a day', f: 1.9 },
];

// kcal: change vs TDEE · prot: g per kg (reference weight) · fat: share of kcal
// steps/fibreMin: daily targets · note: shown under the goal
export const GOALS = [
  { key: 'lose', label: 'Lose fat', icon: '🔥', kcal: -0.2, prot: 1.6, fat: 0.27, steps: 10000, fibreMin: 30, note: 'Steady fat loss while keeping muscle: high protein, high fibre.' },
  { key: 'maintain', label: 'Maintain', icon: '⚖️', kcal: 0, prot: 1.2, fat: 0.28, steps: 8000, fibreMin: 28, note: 'Hold your weight and keep energy steady.' },
  { key: 'gain', label: 'Build muscle', icon: '💪', kcal: 0.1, prot: 1.8, fat: 0.25, steps: 8000, fibreMin: 28, note: 'Small surplus + strength training 3–4×/week.' },
  { key: 'gainweight', label: 'Gain weight', icon: '📈', kcal: 0.15, prot: 1.5, fat: 0.3, steps: 7000, fibreMin: 25, note: 'Healthy weight gain with calorie-dense, nutritious meals.' },
  { key: 'recomp', label: 'Recomposition', icon: '🔄', kcal: -0.1, prot: 2.0, fat: 0.25, steps: 9000, fibreMin: 30, note: 'Lose fat and gain muscle at the same time: very high protein + strength work.' },
  { key: 'athletic', label: 'Athletic performance', icon: '🏃', kcal: 0.05, prot: 1.7, fat: 0.25, steps: 10000, fibreMin: 30, carbsHigh: true, note: 'Fuel training: more carbs around workouts, enough protein to recover.' },
  { key: 'ageing', label: 'Healthy ageing', icon: '🌿', kcal: 0, prot: 1.2, fat: 0.28, steps: 7000, fibreMin: 30, note: 'Protect muscle and bones: protein at every meal, calcium, daily walks.' },
  { key: 'medical', label: 'Medical-friendly', icon: '🩺', kcal: 0, prot: 1.0, fat: 0.28, steps: 7000, fibreMin: 35, lowCarb: true, note: 'Gentle on blood sugar and heart: lower refined carbs, more fibre, less salt and fried food. Follow your doctor’s advice first.' },
];
export const GOAL_BY_KEY = Object.fromEntries(GOALS.map((g) => [g.key, g]));
export const goalOf = (p) => GOAL_BY_KEY[p?.goal] || GOAL_BY_KEY.maintain;

export const bmiOf = (kg, cm) => kg / ((cm / 100) ** 2);
export function bmiBand(b) {
  if (b < 18.5) return { label: 'Underweight', color: '#4facfe' };
  if (b < 23) return { label: 'Healthy', color: '#00d99a' };
  if (b < 25) return { label: 'Healthy (upper)', color: '#9be15d' };
  if (b < 30) return { label: 'Overweight', color: '#ffb340' };
  return { label: 'Obese', color: '#ff4d6d' };
}

/** Mifflin-St Jeor basal metabolic rate (kcal/day). */
export function bmrOf(p, kg = p.weightKg) {
  return 10 * kg + 6.25 * p.heightCm - 5 * p.age + (p.sex === 'female' ? -161 : 5);
}
export const activityOf = (p) => (ACTIVITY.find((a) => a.key === p.activity) || ACTIVITY[1]);
export const tdeeOf = (p, kg = p.weightKg) => bmrOf(p, kg) * activityOf(p).f;
export const kcalFloor = (p, kg = p.weightKg) => Math.max(p.sex === 'female' ? 1200 : 1500, Math.round(bmrOf(p, kg)));
const r50 = (x) => Math.round(x / 50) * 50;

/** Weight used for protein: actual weight, but not above the weight at BMI 27 (avoids huge numbers at high BMI). */
const refWeight = (p) => Math.min(p.weightKg, 27 * (p.heightCm / 100) ** 2);

/** The full set of daily targets for a goal, from BMI, BMR and TDEE. */
export function computeTargets(p, goalKey = p.goal) {
  const g = GOAL_BY_KEY[goalKey] || GOAL_BY_KEY.maintain;
  const bmr = bmrOf(p), tdee = tdeeOf(p);
  let adj = tdee * g.kcal;
  if (g.kcal < 0) adj = Math.max(adj, -750); // never more than 750 kcal/day under TDEE
  if (g.kcal > 0) adj = Math.min(adj, 500);
  // medical-friendly with a high BMI: a gentle deficit
  if (g.key === 'medical' && bmiOf(p.weightKg, p.heightCm) >= 25) adj = Math.max(-tdee * 0.12, -400);
  let kcal = r50(tdee + adj);
  if (g.kcal <= 0) kcal = Math.max(kcal, r50(kcalFloor(p)));
  let protPerKg = g.prot;
  if (p.age >= 60) protPerKg = Math.max(protPerKg, 1.2); // older adults need more protein
  const protein = Math.round(refWeight(p) * protPerKg);
  const fat = Math.round((kcal * g.fat) / 9);
  let carbs = Math.max(0, Math.round((kcal - protein * 4 - fat * 9) / 4));
  if (g.lowCarb) carbs = Math.min(carbs, Math.round((kcal * 0.4) / 4));
  const fibre = Math.max(g.fibreMin, Math.round((kcal / 1000) * 14));
  const water = Math.max(8, Math.min(16, Math.round((p.weightKg * 35) / 250) + (g.carbsHigh ? 2 : 0)));
  let steps = g.steps;
  if (p.age >= 65) steps = Math.min(steps, 7000);
  const sleep = p.age < 18 ? 9 : p.age >= 65 ? 7.5 : 8;
  return { kcal, protein, carbs, fat, fibre, water, steps, sleep, bmr: Math.round(bmr), tdee: Math.round(tdee) };
}

/** Writes computed targets into the profile fields the app uses. */
export function targetsToProfile(t) {
  return { targetKcal: t.kcal, targetProtein: t.protein, targetCarbs: t.carbs, targetFat: t.fat, targetFibre: t.fibre, waterGoal: t.water, stepGoal: t.steps, sleepGoalH: t.sleep };
}

/** Healthy-range target weight (BMI 22), used as a starting suggestion. */
export function suggestedTargetWeight(p) {
  const m2 = (p.heightCm / 100) ** 2;
  const b = p.weightKg / m2;
  if (b >= 18.5 && b < 25) return Math.round(p.weightKg);
  return Math.round(22 * m2);
}

/** Rule-based coach: picks a goal from age, height, weight and sex, with the reasons. */
export function recommendGoal(p) {
  const b = bmiOf(p.weightKg, p.heightCm);
  const why = [`BMI ${b.toFixed(1)} (${bmiBand(b).label.toLowerCase()})`, `age ${p.age}`, p.sex];
  let goal;
  if (b < 18.5) goal = 'gainweight';
  else if (b >= 30) goal = p.age >= 45 ? 'medical' : 'lose';
  else if (b >= 25) goal = b < 27 && p.age < 40 ? 'recomp' : 'lose';
  else if (p.age >= 55) goal = 'ageing';
  else if (b >= 23) goal = 'recomp';
  else goal = p.age < 40 ? 'gain' : 'maintain';
  const text = {
    gainweight: 'You are below the healthy BMI range, so gaining weight slowly with protein-rich meals is the best first step.',
    medical: 'Your BMI and age point to a gentle, blood-sugar-friendly plan: steady loss, more fibre, fewer refined carbs.',
    lose: 'Losing some fat will bring your BMI into the healthy range. Aim for a steady, safe pace.',
    recomp: 'You are close to the healthy range: trimming fat while building muscle (recomposition) gives the best shape and health.',
    ageing: 'Your weight is healthy. At your age, protecting muscle, bones and heart matters most.',
    gain: 'Your weight is healthy and you are young: building muscle improves strength and metabolism.',
    maintain: 'Your weight is healthy: keep it steady with balanced meals and daily movement.',
  }[goal];
  return { goal, text, why, bmi: b, target: computeTargets(p, goal) };
}

/**
 * Projects weight for each month given a daily calorie intake (TDEE re-computed as weight changes).
 * Stops at stopAt (the user's target weight) if given.
 */
export function project(p, kcal, months = [1, 3, 6, 12], stopAt) {
  let w = p.weightKg;
  const out = [];
  const marks = months.map((m) => Math.round(m * 30.4));
  const totalDays = Math.max(...marks);
  for (let d = 1; d <= totalDays; d++) {
    const delta = (kcal - tdeeOf(p, w)) / 7700;
    // physiological safety cap (≤1% per week)
    const cap = (w * 0.01) / 7;
    w += Math.max(-cap, Math.min(cap, delta));
    if (stopAt != null && ((kcal < tdeeOf(p, p.weightKg) && w <= stopAt) || (kcal > tdeeOf(p, p.weightKg) && w >= stopAt))) w = stopAt;
    const i = marks.indexOf(d);
    if (i >= 0) out.push({ months: months[i], kg: +w.toFixed(1), change: +(w - p.weightKg).toFixed(1), bmi: +bmiOf(w, p.heightCm).toFixed(1) });
  }
  return out;
}

export const PACES = {
  lose: [
    { key: 'gentle', label: 'Gentle', pct: 0.005 },
    { key: 'steady', label: 'Steady', pct: 0.0075 },
    { key: 'max', label: 'Fastest safe', pct: 0.01 },
  ],
  gain: [
    { key: 'gentle', label: 'Gentle', pct: 0.0025 },
    { key: 'steady', label: 'Steady', pct: 0.004 },
    { key: 'max', label: 'Fastest safe', pct: 0.005 },
  ],
};

/**
 * Weight-goal planner: from current weight to target, at a safe weekly pace.
 * Returns the weekly rate, days, daily calories and macros, and a week-by-week plan.
 */
export function weightPlan(p, targetKg, paceKey = 'steady', start = new Date()) {
  const from = p.weightKg;
  const diff = +(targetKg - from).toFixed(1);
  if (!targetKg || Math.abs(diff) < 0.5) return { maintain: true, from, to: targetKg, diff };
  const dir = diff < 0 ? 'lose' : 'gain';
  const pace = PACES[dir].find((x) => x.key === paceKey) || PACES[dir][1];
  const goalKey = dir === 'lose' ? 'lose' : 'gainweight';
  const g = GOAL_BY_KEY[goalKey];
  const weeks = [];
  let w = from, wk = 0, floorHit = false;
  while ((dir === 'lose' ? w > targetKg + 0.05 : w < targetKg - 0.05) && wk < 260) {
    wk++;
    const tdee = tdeeOf(p, w);
    let rate = w * pace.pct; // kg per week
    if (dir === 'gain') rate = Math.min(rate, 0.5);
    let kcal = dir === 'lose' ? tdee - (rate * 7700) / 7 : tdee + (rate * 7700) / 7;
    const floor = kcalFloor({ ...p, weightKg: w }, w);
    if (dir === 'lose' && kcal < floor) { kcal = floor; rate = Math.max(0.1, ((tdee - floor) * 7) / 7700); floorHit = true; }
    const next = dir === 'lose' ? Math.max(targetKg, w - rate) : Math.min(targetKg, w + rate);
    const date = new Date(start); date.setDate(date.getDate() + wk * 7);
    weeks.push({ week: wk, date, startKg: +w.toFixed(1), endKg: +next.toFixed(1), rate: +rate.toFixed(2), kcal: r50(kcal) });
    w = next;
  }
  const first = weeks[0];
  const t = computeTargets({ ...p, goal: goalKey }, goalKey);
  const kcal = first.kcal;
  const protein = Math.round(refWeight(p) * g.prot);
  const fat = Math.round((kcal * g.fat) / 9);
  const carbs = Math.max(0, Math.round((kcal - protein * 4 - fat * 9) / 4));
  const days = weeks.length * 7;
  const end = new Date(start); end.setDate(end.getDate() + days);
  // milestones: every week for short plans, otherwise every 4 weeks (+ the last week)
  const every = weeks.length <= 12 ? 1 : 4;
  const milestones = weeks.filter((x) => x.week % every === 0 || x.week === weeks.length);
  const steps = dir === 'lose'
    ? [
      `Eat about ${kcal} kcal a day (${Math.round(tdeeOf(p) - kcal)} kcal under what you burn). Re-check every 4 weeks: it goes down a little as you lose weight.`,
      `Protein first: ${protein} g a day, about ${Math.round(protein / 4)} g at each main meal.`,
      `Fibre ${t.fibre} g+: half your plate vegetables or salad at lunch and dinner.`,
      `Walk ${t.steps.toLocaleString()} steps a day and do strength training 2–3× a week to keep muscle.`,
      'Weigh yourself once a week, same day, same time, after the toilet, before breakfast.',
      `If you lose less than ${(first.rate / 2).toFixed(1)} kg/week for 2 weeks in a row, cut 100–150 kcal or add 2,000 steps.`,
      'Sleep 7–9 hours: short sleep raises hunger the next day.',
    ]
    : [
      `Eat about ${kcal} kcal a day (${Math.round(kcal - tdeeOf(p))} kcal over what you burn).`,
      `Protein ${protein} g a day spread over 4–5 meals; add a protein snack before bed.`,
      'Add calorie-dense healthy foods: nuts, peanut butter, milk, paneer, bananas, dry fruit, ghee in moderation.',
      'Strength training 3–4× a week so the gain is mostly muscle.',
      'Weigh yourself once a week. Aim for the weekly rate below; if gaining faster, trim 150 kcal.',
      'Sleep 8 hours: muscle is built while you sleep.',
    ];
  return { dir, from, to: targetKg, diff, pace, weeks, milestones, days, end, kcal, protein, carbs, fat, fibre: t.fibre, steps, floorHit, weeklyRate: first.rate };
}

/** Meal split of a daily calorie target across the app's meal slots. */
export const MEAL_SPLIT = { pre: 0.07, breakfast: 0.22, msnack: 0.07, lunch: 0.28, esnack: 0.08, dinner: 0.22, post: 0.06 };
