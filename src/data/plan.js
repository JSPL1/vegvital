// 7-day rotating ~1650 kcal plan, based on your nutritionist's plan (Sep 2026),
// converted to 100% vegetarian: every egg / chicken dish swapped for a
// protein-matched veg dish (paneer, tofu, soya, besan, dal).
// Non-vegetarian users get the original egg / chicken dishes back (see NONVEG_SWAPS).
import { FOOD_BY_ID, sumNutrition } from './foods.js';
import { NONVEG_SWAPS } from './globalFoods.js';
import { getState } from '../lib/store.js';

export const MEAL_SLOTS = [
  { key: 'pre', label: 'Pre-Breakfast', time: '08:30', end: '09:00', icon: '🌅', color: '#ffd166' },
  { key: 'breakfast', label: 'Breakfast', time: '11:00', end: '11:30', icon: '🍳', color: '#ff9f43' },
  { key: 'msnack', label: 'Morning Snack', time: '13:00', end: '13:30', icon: '🍎', color: '#7bed9f' },
  { key: 'lunch', label: 'Lunch', time: '14:30', end: '15:00', icon: '🍱', color: '#4cd3c2' },
  { key: 'esnack', label: 'Evening Snack', time: '17:30', end: '18:00', icon: '🥨', color: '#a29bfe' },
  { key: 'dinner', label: 'Dinner', time: '20:30', end: '21:00', icon: '🍲', color: '#fd79a8' },
  { key: 'post', label: 'Post-Dinner', time: '22:00', end: '22:30', icon: '🌙', color: '#74b9ff' },
];

const PRE = [['almond_soaked', 1], ['walnut_soaked', 1], ['jeera_water', 1]];
const POST = [['haldi_doodh', 1]];
const FRUIT = [['fruit_seasonal', 1]];
const EVE = [['makhana', 1], ['buttermilk', 1]];

/** The meal slots with this user's own times (profile.mealTimes); each meal window is 30 minutes. */
export function mealSlots(profile = getState().profile) {
  const own = profile?.mealTimes || {};
  return MEAL_SLOTS.map((s) => {
    const t = own[s.key];
    if (!t || !/^\d{1,2}:\d{2}$/.test(t)) return s;
    const [h, m] = t.split(':').map(Number);
    const e = (h * 60 + m + 30) % 1440;
    const pad = (n) => String(n).padStart(2, '0');
    return { ...s, time: `${pad(h)}:${pad(m)}`, end: `${pad(Math.floor(e / 60))}:${pad(e % 60)}` };
  });
}

// index 0 = Sunday ... 6 = Saturday
export const WEEK_PLAN = [
  { // Day A
    swaps: [],
    breakfast: [['curd_200', 1], ['moong_chilla', 1]],
    lunch: [['salad', 1], ['roti_dal_veg', 1], ['curd', 1]],
    dinner: [['salad', 1], ['rajma', 1], ['roti_40', 1]],
    swapNote: 'Chicken curry → Rajma (same protein, more fibre)',
  },
  { // Day B
    breakfast: [['greek_yogurt', 1], ['paneer_chilla', 1], ['bread_toast', 1]],
    lunch: [['lentil_pulao', 1], ['salad', 1], ['mint_raita', 1]],
    dinner: [['roti_80', 1], ['soya_aloo', 1], ['salad', 1]],
    swapNote: 'Egg-white omelette → Paneer besan chilla',
  },
  { // Day C
    breakfast: [['tofu_bhurji', 1], ['idli_sambar', 1]],
    lunch: [['paneer_bhurji', 1], ['roti_80', 1], ['salad', 1]],
    dinner: [['roti_40', 1], ['kala_chana_kadhi', 1], ['curd', 1], ['salad', 1]],
    swapNote: 'Egg bhurji → Tofu bhurji',
  },
  { // Day D
    breakfast: [['poha', 1], ['paneer_30', 1]],
    lunch: [['roti_80', 1], ['palak_bhurji', 1], ['salad', 1], ['curd', 1]],
    dinner: [['ragi_roti', 1], ['masoor_dal', 1], ['salad', 1]],
  },
  { // Day E
    breakfast: [['moong_chilla', 1], ['curd_200', 1]],
    lunch: [['soya_chunks_curry', 1], ['roti_80', 1], ['salad', 1], ['curd', 1]],
    dinner: [['roti_40', 1], ['methi_paneer', 1], ['salad', 1]],
    swapNote: 'Egg curry → Soya chunks curry · Methi chicken → Methi paneer',
  },
  { // Day F
    breakfast: [['upma', 1], ['greek_yogurt', 1]],
    lunch: [['mint_raita', 1], ['pea_pulao', 1], ['salad', 1]],
    dinner: [['roti_80', 1], ['soya_aloo', 1], ['salad', 1]],
  },
  { // Day G
    breakfast: [['paneer_roll', 1]],
    lunch: [['roti_80', 1], ['dahi_bhindi', 1], ['salad', 1], ['curd', 1]],
    dinner: [['khichdi', 1], ['curd', 1], ['salad', 1]],
    swapNote: 'Egg roll → Paneer kathi roll',
  },
];

// Non-veg days: the nutritionist's original egg / chicken dishes.
const NONVEG_NOTES = [
  'Rajma → Chicken curry (nutritionist’s original)',
  'Paneer chilla → Egg-white omelette',
  'Tofu bhurji → Egg bhurji',
  null,
  'Soya curry → Egg curry · Methi paneer → Methi chicken',
  null,
  'Paneer roll → Egg roll',
];

const MAIN = ['breakfast', 'lunch', 'dinner'];

/**
 * Meals that are off for a day: the ones turned off for every day (profile.offSlots) plus the
 * ones skipped just that day (day.skip). Their calories move to the other meals.
 */
export function offSlots(profile, day) {
  return [...new Set([...(profile?.offSlots || []), ...Object.keys(day?.skip || {})])];
}

/**
 * The day's plan for this user: veg or non-veg dishes, and main-meal portions scaled so the
 * day adds up to their calorie target (the base plan is ~1650 kcal).
 */
export function planForDate(date = new Date(), profile = getState().profile, off = profile?.offSlots || []) {
  const isOff = new Set(off);
  const mains = MAIN.filter((k) => !isOff.has(k));
  const d = WEEK_PLAN[date.getDay()];
  const nonveg = profile?.diet === 'nonveg';
  const raw = {
    pre: PRE,
    breakfast: d.breakfast,
    msnack: FRUIT,
    lunch: d.lunch,
    esnack: EVE,
    dinner: d.dinner,
    post: POST,
  };
  // qty override per main-meal item ("slot:index"), in quarter servings
  const build = (adj = {}) => {
    const meals = {};
    for (const slot of mealSlots(profile)) {
      const items = isOff.has(slot.key) ? [] : raw[slot.key].map(([id, qty], i) => {
        const fid = nonveg && NONVEG_SWAPS[id] ? NONVEG_SWAPS[id] : id;
        return { ...FOOD_BY_ID[fid], qty: adj[`${slot.key}:${i}`] ?? qty };
      });
      meals[slot.key] = { ...slot, items, total: sumNutrition(items), off: isOff.has(slot.key) };
    }
    return meals;
  };
  const kcalOf = (m) => sumNutrition(Object.values(m).flatMap((x) => x.items)).kcal;
  let meals = build();
  const target = profile?.targetKcal;
  if (target && mains.length) {
    // nudge main-meal portions a quarter serving at a time (0.5x–2x each) until the day is
    // as close to the calorie target as quarter servings allow
    // start from the same quarter-rounded scale on every main dish, so cuts are spread out,
    // then fine-tune one dish at a time
    const q4 = (x) => Math.round(x * 4) / 4;
    const uniform = (sc) => { const a = {}; for (const k of mains) raw[k].forEach(([, q], i) => { a[`${k}:${i}`] = Math.max(q * 0.5, Math.min(q * 2, q4(q * sc) || 0.25)); }); return a; };
    let adj = uniform(1); let gap = Math.abs(kcalOf(meals) - target);
    for (let sc = 0.5; sc <= 2.0001; sc += 0.05) {
      const a = uniform(sc); const g = Math.abs(kcalOf(build(a)) - target);
      if (g < gap) { adj = a; gap = g; }
    }
    for (let step = 0; step < 60; step++) {
      let bestKey = null; let bestQ = 0; let bestGap = gap;
      for (const key of Object.keys(adj)) {
        const base = raw[key.split(':')[0]][+key.split(':')[1]][1];
        for (const d of [-0.25, 0.25]) {
          const q = adj[key] + d;
          if (q < base * 0.5 || q > base * 2) continue;
          const g = Math.abs(kcalOf(build({ ...adj, [key]: q })) - target);
          if (g < bestGap - 1) { bestGap = g; bestKey = key; bestQ = q; }
        }
      }
      if (!bestKey) break;
      adj[bestKey] = bestQ; gap = bestGap;
    }
    meals = build(adj);
  }
  const total = sumNutrition(Object.values(meals).flatMap((m) => m.items));
  return { meals, total, swapNote: nonveg ? NONVEG_NOTES[date.getDay()] : d.swapNote, nonveg };
}

export const DAILY_RULES = [
  { icon: '💧', text: 'Drink 8–10 glasses (min 2 L) of water' },
  { icon: '🚫', text: 'No packaged juices, soft drinks or sweetened beverages' },
  { icon: '🥄', text: 'Measure oil with a teaspoon — prefer baked, roasted, steamed' },
  { icon: '🌶️', text: 'Spices are free — use them generously' },
  { icon: '⏰', text: 'Eat at regular intervals — never skip a scheduled meal' },
  { icon: '🍬', text: 'Small dessert occasionally is fine' },
  { icon: '🚶', text: '150 min moderate activity / week + strength 2×/week' },
  { icon: '😴', text: '7–9 hours sleep, consistent timings, less screen before bed' },
  { icon: '🧘', text: 'Breathing, yoga or meditation for stress' },
  { icon: '🥗', text: 'Fill half your plate with vegetables or salad' },
  { icon: '🍚', text: 'Swap a little white rice for dal, veg or salad' },
  { icon: '🥛', text: 'Add one protein at every meal — curd, dal, paneer or sprouts' },
  { icon: '🍋', text: 'Start the day with warm water and lemon or jeera water' },
  { icon: '🪥', text: 'Close the kitchen after dinner — no late-night snacking' },
  { icon: '🥜', text: 'Keep a desk snack of makhana, roasted chana or fruit — not biscuits' },
  { icon: '🍽️', text: 'Eat slowly and without a screen — stop at 80% full' },
  { icon: '🚶‍♂️', text: 'Take a 10-minute walk after your biggest meal' },
  { icon: '🧂', text: 'Go easy on salt and pickles today' },
  { icon: '🍵', text: 'Keep tea/coffee to 2 cups, and without sugar' },
  { icon: '🌅', text: 'Get 10 minutes of morning sunlight' },
  { icon: '🥤', text: 'Finish eating 2–3 hours before bed' },
  { icon: '🍊', text: 'Have a whole fruit instead of juice' },
];

/** djb2-style hash of a string → unsigned 32-bit int. */
function hashStr(s) {
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) >>> 0;
  return h >>> 0;
}

/** Today's habit for this user: changes each day and differs between users (seeded per install). */
export function habitForDay(date = new Date(), seed = '') {
  const dayKey = `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
  return DAILY_RULES[hashStr(String(seed) + '|' + dayKey) % DAILY_RULES.length];
}
