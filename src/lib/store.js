import { useSyncExternalStore } from 'react';
import { Preferences } from '@capacitor/preferences';
import { computeTargets, targetsToProfile } from './goals.js';

const KEY = 'vegvital-state-v1';

export const todayKey = (d = new Date()) => {
  const z = new Date(d.getTime() - d.getTimezoneOffset() * 60000);
  return z.toISOString().slice(0, 10);
};

const DEFAULT = {
  onboarded: false,
  profile: {
    name: '',
    age: 30,
    sex: 'male',
    heightCm: 170,
    weightKg: 72,
    goal: 'lose', // lose | maintain | gain (build muscle) | gainweight | recomp | athletic | ageing | medical
    activity: 'light', // sedentary | light | moderate | active | athlete (TDEE factor)
    targetKcal: 1650,
    targetProtein: null, // g; null = worked out from weight and goal
    targetCarbs: null,
    targetFat: null,
    targetFibre: null,
    targetWeightKg: null,
    planPace: 'steady',
    autoTargets: true, // daily goals follow BMI / BMR / TDEE; editing a goal turns this off
    waterGoal: 10, // glasses of 250 ml
    stepGoal: 8000,
    sleepGoalH: 8,
    wake: '07:30',
    bed: '23:00',
    workStart: '10:00',
    workEnd: '19:00',
    autoPlan: true, // auto-log planned meal when its time window passes
    reminders: true,
    aiProvider: 'auto', // auto (the server reads photos) | offline (quick-pick)
    diet: 'veg', // veg | nonveg
    dietAsked: false, // existing users are asked veg / non-veg once after the update
  },
  days: {},
  weights: [], // {date, kg}
  lastActive: null,
  seed: null, // per-install random seed, so the "today's habit" rotation differs between users
};

/** A stable per-install seed, created once, so daily picks (e.g. the habit) vary between users. */
export function ensureSeed() {
  if (!state.seed) state = { ...state, seed: Math.random().toString(36).slice(2) + Date.now().toString(36) };
  return state.seed;
}

let state = structuredClone(DEFAULT);
const listeners = new Set();
let saveTimer;

const changeListeners = new Set();
/** Called after every real change (used by the server sync). */
export const onChange = (fn) => { changeListeners.add(fn); return () => changeListeners.delete(fn); };

// Old builds kept AI/database keys in the profile; they are not used any more.
function cleanProfile(p) {
  const { apiKey, geminiKey, groqKey, neonUrl, ...rest } = p || {};
  if (rest.aiProvider !== 'offline') rest.aiProvider = 'auto';
  // profiles saved before 1.1 keep their own calorie target (e.g. the nutritionist's 1650)
  if (p && !('autoTargets' in p)) rest.autoTargets = false;
  return rest;
}

function emit(quiet) {
  listeners.forEach((l) => l());
  if (!quiet) changeListeners.forEach((l) => l());
  // saving the whole state is the heaviest thing a tap does, so wait for the taps to settle
  clearTimeout(saveTimer);
  saveTimer = setTimeout(persist, 900);
}

let lastSaved = '';
async function persist() {
  clearTimeout(saveTimer);
  const json = JSON.stringify(state);
  if (json === lastSaved) return;
  lastSaved = json;
  try { await Preferences.set({ key: KEY, value: json }); return; } catch { /* fall back below */ }
  try { localStorage.setItem(KEY, json); } catch { /* ignore */ }
}
// save straight away when the app goes to the background, so nothing waiting is lost
if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => { if (document.hidden) persist(); });

export async function loadState() {
  let raw = null;
  try { raw = (await Preferences.get({ key: KEY })).value; } catch { /* ignore */ }
  if (!raw) { try { raw = localStorage.getItem(KEY); } catch { /* ignore */ } }
  if (raw) {
    try {
      const s = JSON.parse(raw);
      state = { ...DEFAULT, ...s, profile: { ...DEFAULT.profile, ...cleanProfile(s.profile) } };
    } catch { /* corrupted — start fresh */ }
  }
  emit(true);
}

export const getState = () => state;

/** Replace everything (data loaded from the server, or a fresh start after logging out). */
export function replaceState(next) {
  state = next ? { ...DEFAULT, ...next, profile: { ...DEFAULT.profile, ...cleanProfile(next.profile) } } : structuredClone(DEFAULT);
  emit(true);
}

/** Bookkeeping change that should not trigger an upload. */
export function setQuiet(patch) {
  state = { ...state, ...patch };
  emit(true);
}

export function setState(updater) {
  const next = typeof updater === 'function' ? updater(state) : updater;
  state = { ...state, ...next };
  emit();
}

export function useStore(selector = (s) => s) {
  return useSyncExternalStore(
    (l) => { listeners.add(l); return () => listeners.delete(l); },
    () => selector(state),
  );
}

export function emptyDay() {
  return { meals: {}, extra: [], water: 0, steps: 0, stepsSource: null, sleep: null, workouts: [], breaks: 0, activeKcal: 0 };
}

export function getDay(key = todayKey()) {
  return state.days[key] || emptyDay();
}

export function updateDay(fn, key = todayKey()) {
  const day = { ...emptyDay(), ...(state.days[key] || {}) };
  const next = fn(day) || day;
  state = { ...state, days: { ...state.days, [key]: next } };
  emit();
}

const BODY_KEYS = ['age', 'sex', 'heightCm', 'weightKg', 'goal', 'activity', 'autoTargets'];

export function updateProfile(patch) {
  let profile = { ...state.profile, ...patch };
  // automatic daily goals follow body, goal and activity changes
  if (profile.autoTargets && Object.keys(patch).some((k) => BODY_KEYS.includes(k)) && profile.weightKg > 20 && profile.heightCm > 100 && profile.age > 9) {
    profile = { ...profile, ...targetsToProfile(computeTargets(profile)) };
  }
  state = { ...state, profile };
  emit();
}

/** Mifflin-St Jeor BMR × activity (TDEE), adjusted for the goal. */
export function suggestedKcal(p) {
  return computeTargets(p).kcal;
}

export function bmi(p) {
  const m = p.heightCm / 100;
  return p.weightKg / (m * m);
}

export function lastNDays(n) {
  const out = [];
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    out.push({ date: d, key: todayKey(d) });
  }
  return out;
}
