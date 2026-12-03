// Personal food suggestions: ranked for each user's goal, BMI and diet (veg / non-veg),
// and for what is still missing today (calories and protein left).
import { foodsForDiet, healthScore } from '../data/foods.js';
import { goalOf, bmiOf, MEAL_SPLIT } from './goals.js';

const SLOT_CATS = {
  pre: ['Nuts', 'Drinks', 'Fruit'],
  breakfast: ['Breakfast', 'Dairy', 'Protein', 'Eggs', 'Fruit', 'Global'],
  msnack: ['Fruit', 'Snack', 'Dairy', 'Nuts', 'Eggs'],
  lunch: ['Dal', 'Sabzi', 'Grains', 'Protein', 'Chicken', 'Fish', 'Meat', 'Eggs', 'Salad', 'Global'],
  esnack: ['Snack', 'Fruit', 'Dairy', 'Nuts', 'Drinks', 'Eggs'],
  dinner: ['Dal', 'Sabzi', 'Protein', 'Chicken', 'Fish', 'Eggs', 'Salad', 'Grains'],
  post: ['Dairy', 'Drinks', 'Fruit', 'Nuts'],
};

/** Why this food suits this user (one short line). */
function reason(f, g, b) {
  const pPct = f.kcal ? (f.p * 4) / f.kcal : 0;
  if (g.key === 'gainweight' || (b < 18.5)) return f.kcal >= 250 ? 'Energy-dense for healthy gain' : 'Easy extra calories';
  if (['gain', 'recomp', 'athletic'].includes(g.key) && pPct >= 0.25 && f.p >= 8) return `${Math.round(f.p)} g protein for muscle`;
  if (g.key === 'medical') return f.fb >= 4 ? 'High fibre, gentle on blood sugar' : 'Low in refined carbs';
  if (g.key === 'ageing') return f.cat === 'Dairy' ? 'Protein + calcium for bones' : 'Protein to protect muscle';
  if (g.key === 'lose' || b >= 25) return pPct >= 0.25 && f.p >= 8 ? 'High protein, keeps you full' : f.fb >= 4 ? 'High fibre, low calorie' : 'Light and filling';
  return 'Balanced choice';
}

/**
 * Top foods for this user.
 * slot: meal slot key (optional) · left: kcal left today · protLeft: protein still needed (g)
 */
export function suggestFoods(p, { slot, left, protLeft, n = 6 } = {}) {
  const g = goalOf(p);
  const b = bmiOf(p.weightKg, p.heightCm);
  const want = slot ? Math.round((p.targetKcal || 1800) * (MEAL_SPLIT[slot] || 0.2)) : null;
  const cats = slot ? SLOT_CATS[slot] : null;
  const list = foodsForDiet(p.diet)
    .filter((f) => f.kcal > 0 && (!cats || cats.includes(f.cat)) && !(f.tags || []).includes('sugary'))
    .map((f) => {
      const pPct = (f.p * 4) / f.kcal; // share of kcal from protein
      const fb = f.fb / (f.kcal / 100);
      let s = healthScore(f, f.tags) * 2;
      if (['lose', 'recomp', 'medical'].includes(g.key) || b >= 25) s += pPct * 18 + fb * 2 - f.kcal / 120;
      if (['gain', 'recomp', 'athletic'].includes(g.key)) s += pPct * 20;
      if (g.key === 'gainweight' || b < 18.5) s += f.kcal / 90 + pPct * 8;
      if (g.key === 'medical') s += fb * 3 - (f.c * 4 / f.kcal) * 6 - ((f.tags || []).includes('fried') ? 6 : 0);
      if (g.key === 'ageing') s += pPct * 10 + (f.cat === 'Dairy' ? 3 : 0);
      if (g.key === 'athletic') s += (f.c * 4 / f.kcal) * 4;
      if (protLeft > 25) s += pPct * 10;
      if (want) s -= Math.abs(f.kcal - want) / 60;
      if (left != null && left < 150 && f.kcal > 150) s -= 8;
      if (left != null && f.kcal > left + 150) s -= 6;
      if (p.diet === 'nonveg' && f.nv && ['lose', 'gain', 'recomp', 'athletic'].includes(g.key)) s += 1.5;
      return { ...f, why: reason(f, g, b), rank: s };
    })
    .sort((x, y) => y.rank - x.rank);
  // keep variety: at most two foods per category
  const out = [], perCat = {};
  for (const f of list) {
    if ((perCat[f.cat] || 0) >= 2) continue;
    perCat[f.cat] = (perCat[f.cat] || 0) + 1;
    out.push(f);
    if (out.length >= n) break;
  }
  return out;
}
