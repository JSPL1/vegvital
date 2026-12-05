// Live heart rate read straight from a band over Bluetooth (native BandLinkPlugin), for bands whose
// own app does not share with Health Connect (e.g. Da Halo bands). Uses the band's standard Heart
// Rate service, so the band can stay paired with its own app. Only real readings are stored.
import { useSyncExternalStore } from 'react';
import { Capacitor, registerPlugin } from '@capacitor/core';
import { App } from '@capacitor/app';
import { getState, setState, todayKey, updateDay } from './store.js';
import { decodeHistory } from './bandHistory.js';

const BandLink = registerPlugin('BandLink');
export const bandSupported = Capacitor.getPlatform() === 'android';

const KEEP_EVERY = 30e3; // store at most one reading per 30 s (the band sends about one a second)

// live status, kept out of the saved state: { state, name, bpm, at, battery, error }
let live = { state: 'off' };
const subs = new Set();
const setLive = (p) => { live = { ...live, ...p }; subs.forEach((f) => f()); };
export const useBand = () => useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => live);

let listening = false;
async function listen() {
  if (listening) return;
  listening = true;
  await BandLink.addListener('state', (s) => setLive({ state: s.state, ...(s.name ? { name: s.name } : {}) }));
  await BandLink.addListener('battery', (b) => setLive({ battery: b.battery }));
  await BandLink.addListener('heartRate', (h) => { setLive({ bpm: h.bpm, at: h.at, dataAt: h.at }); keep(h.bpm, h.at); });
  await BandLink.addListener('raw', (r) => { setLive({ dataAt: r.at }); history([r.hex]); });
  await BandLink.addListener('reading', (r) => { setLive({ dataAt: r.at }); if (fresh(`r${r.type}:${r.at}`)) result(r.type, r.value, r.at); });
}

// a reading can arrive twice: live, and again from the plugin's outbox
const seen = new Set();
const fresh = (k) => { if (seen.has(k)) return false; seen.add(k); if (seen.size > 2000) seen.clear(); return true; };

/** Collects what the band sent while VegVital was in the background (e.g. measuring in Da Halo). */
export async function collectBand() {
  if (!bandSupported) return { connected: false };
  try {
    const { items = [], connected, lastCheck, lastData } = await BandLink.drain();
    if (lastCheck) setLive({ checkedAt: Math.max(live.checkedAt || 0, lastCheck) });
    if (lastData) setLive({ dataAt: Math.max(live.dataAt || 0, lastData) });
    history(items.filter((o) => o.kind === 'raw').map((o) => o.hex));
    for (const o of items) {
      if (o.kind === 'reading' && fresh(`r${o.type}:${o.at}`)) result(o.type, o.value, o.at);
      if (o.kind === 'heartRate') keep(o.bpm, o.at);
    }
    return { connected };
  } catch { return { connected: false }; }
}

/** Refresh: picks up waiting readings, and reconnects if the band dropped. */
export async function refreshBand() {
  if (!bandSupported || !getState().band?.on) return { fresh: false };
  const before = live.dataAt || 0;
  const { connected } = await collectBand();
  if (!connected) await connectBand();
  else { try { await BandLink.setAuto({ minutes: bandEvery(), now: true }); } catch { /* ignore */ } }
  const at = Date.now();
  setLive({ checkedAt: at });
  setState({ band: { ...(getState().band || {}), checkedAt: at } });
  return { fresh: (live.dataAt || 0) > before };
}

/** Minutes between timed band checks (0 = off). */
export const bandEvery = () => getState().band?.every ?? 30;

/** Sets the timed check: 0 (off), 30, 60, 120 or any number of minutes. */
export async function setBandEvery(minutes) {
  const m = Math.max(0, Math.min(24 * 60, Math.round(Number(minutes) || 0)));
  setState({ band: { ...(getState().band || {}), every: m } });
  if (!bandSupported) return;
  try { await BandLink.setAuto({ minutes: getState().band?.on ? m : 0, address: getState().band?.address }); } catch { /* ignore */ }
}

// result types on the band's results channel, matched against Da Halo's own screens
const TYPES = { 0x09: 'hr', 0x0a: 'hrv', 0x0b: 'spo2', 0x0e: 'stress' };
const VALID = { hr: [30, 230], hrv: [1, 300], spo2: [70, 100], stress: [1, 100] };

/** A finished measurement from the band (started in Da Halo or by the band itself). */
function result(type, value, at) {
  const key = TYPES[type];
  if (!key) return;
  const [lo, hi] = VALID[key];
  if (!(value >= lo && value <= hi)) return; // not a usable reading: never store it
  setLive({ [key]: value, [`${key}At`]: at });
  archive(key, value, at);
  if (key === 'hr') { keep(value, at, true); return; }
  const w = getState().watch || {};
  const today = todayKey();
  const base = w.day === today ? w : { device: w.device };
  const listKey = `band_${key}`;
  const list = (w.day === today && Array.isArray(w[listKey]) ? w[listKey] : []).concat([[at, value]]).slice(-200);
  const band = getState().band || {};
  setState({ watch: {
    ...base, day: today, [key]: value, [`${key}At`]: new Date(at).toISOString(), [listKey]: list,
    device: band.name || w.device, lastSync: new Date().toISOString(),
  } });
}

/**
 * Keeps every band reading in that day's record too, so History can show past days and nights.
 * Heart rate at most one point per 5 minutes; every SpO₂ / stress / HRV result.
 */
function archive(key, value, at) {
  updateDay((d) => {
    const b = d.band || {};
    const list = Array.isArray(b[key]) ? b[key] : [];
    const last = list[list.length - 1];
    if (last && (at <= last[0] || (key === 'hr' && at - last[0] < 5 * 60e3))) return d;
    return { ...d, band: { ...b, [key]: [...list, [at, value]].slice(-400) } };
  }, todayKey(new Date(at)));
}

/**
 * History the band sent while its own app synced: sleep stages for each night, and the band's timed and
 * measured heart rate / HRV / SpO₂ / stress. Merged into each day's record; repeats are ignored.
 */
function history(hexes) {
  const byDay = {};
  const newest = {};
  for (const hex of hexes) {
    if (!hex || !fresh(`x${hex}`)) continue;
    const r = decodeHistory(hex);
    if (!r) continue;
    // every point (measurements + the timed background series) goes into the day record for History charts
    for (const [key, at, value] of r.points) {
      const k = todayKey(new Date(at));
      ((byDay[k] = byDay[k] || {})[key] = byDay[k][key] || []).push([at, value]);
    }
    // only on-demand measurements set the card's "current" value, matching what the band's own app shows
    for (const [key, at, value] of (r.measures || [])) {
      if (!newest[key] || at > newest[key][0]) newest[key] = [at, value];
    }
    if (r.sleep && !r.sleep.nap) saveSleep(r.sleep);
  }
  for (const [k, add] of Object.entries(byDay)) {
    updateDay((d) => {
      const b = { ...(d.band || {}) };
      for (const [key, pts] of Object.entries(add)) {
        const list = Array.isArray(b[key]) ? [...b[key]] : [];
        for (const p of pts) if (!list.some((x) => Math.abs(x[0] - p[0]) < 2 * 60e3)) list.push(p);
        list.sort((x, y) => x[0] - y[0]);
        b[key] = list.slice(-400);
      }
      return { ...d, band: b };
    }, k);
  }
  // the latest band reading also becomes the current one, if it is newer than what the card shows
  const w = getState().watch || {};
  for (const [key, [at, value]] of Object.entries(newest)) {
    const shown = w[`${key}At`] ? +new Date(w[`${key}At`]) : 0;
    if (at > shown && Date.now() - at < 24 * 3600e3) result(CODE[key], value, at);
  }
}

const CODE = { hr: 0x09, hrv: 0x0a, spo2: 0x0b, stress: 0x0e };

/** A night from the band: stages and timeline. Replaces estimates, never another app's recorded night. */
function saveSleep(sl) {
  const k = todayKey(new Date(sl.end));
  const name = getState().band?.name || live.name || 'Band';
  updateDay((d) => {
    const cur = d.sleep;
    const estimate = !cur || /^Auto|Usual/.test(cur.source || '');
    if (!estimate && cur.source !== name && cur.segs?.length) return d;
    const mins = sl.stages.light + sl.stages.deep + sl.stages.rem;
    return { ...d, sleep: {
      start: new Date(sl.start).toISOString(), end: new Date(sl.end).toISOString(), mins,
      source: name, stages: sl.stages, segs: sl.segs,
    } };
  }, k);
}

/** Adds a reading to today's watch data (heart rate, low / avg / high, hourly trend). */
function keep(bpm, at, force = false) {
  const w = getState().watch || {};
  const today = todayKey();
  const list = w.day === today && Array.isArray(w.bandHr) ? w.bandHr : [];
  const last = list[list.length - 1];
  if (last && at <= last[0]) return; // already have it
  if (!force && last && at - last[0] < KEEP_EVERY) return;
  archive('hr', bpm, at);
  const next = [...list, [at, bpm]].slice(-3000);
  const v = next.map((x) => x[1]);
  const buckets = Array(24).fill(null);
  next.forEach(([t, b]) => { const h = new Date(t).getHours(); buckets[h] = buckets[h] == null ? b : (buckets[h] + b) / 2; });
  const band = getState().band || {};
  const base = w.day === today ? w : { device: w.device };
  setState({ watch: {
    ...base, day: today, bandHr: next,
    hr: bpm, hrAt: new Date(at).toISOString(),
    hrMin: Math.min(...v), hrMax: Math.max(...v), hrAvg: Math.round(v.reduce((a, b) => a + b, 0) / v.length),
    hrTrend: buckets.map((x) => (x == null ? 0 : Math.round(x))),
    device: band.name || w.device, lastSync: new Date().toISOString(),
  } });
}

const MESSAGES = {
  PERMISSION: 'Allow "Nearby devices" for VegVital, then tap again',
  BT_OFF: 'Bluetooth is off. Turn it on and tap again',
  NOT_FOUND: 'No band found. Open Da Halo once so the band is connected, keep it close, then tap again',
};

/** Finds the band (the remembered one, one another app is connected to, or a nearby one) and listens. */
export async function connectBand() {
  if (!bandSupported) return { ok: false, reason: 'Works in the Android app' };
  await listen();
  setLive({ state: 'connecting', error: '' });
  try {
    const r = await BandLink.connect({ address: getState().band?.address });
    setState({ band: { ...(getState().band || {}), address: r.address, name: r.name || 'Band', on: true } });
    setLive({ state: 'connected', name: r.name || 'Band' });
    try { await BandLink.setAuto({ minutes: bandEvery(), address: r.address }); } catch { /* ignore */ }
    return { ok: true, name: r.name };
  } catch (e) {
    const reason = MESSAGES[e?.code] || e?.message || 'Could not connect';
    setLive({ state: 'off', error: reason });
    return { ok: false, reason };
  }
}

export async function disconnectBand(forget = false) {
  if (!bandSupported) return;
  if (forget) { try { await BandLink.setAuto({ minutes: 0 }); } catch { /* ignore */ } }
  try { await BandLink.disconnect(); } catch { /* ignore */ }
  setLive({ state: 'off', bpm: null });
  if (forget) setState({ band: { ...(getState().band || {}), on: false } });
}

/**
 * Reconnects to the saved band at launch and keeps listening in the background, so results measured
 * in Da Halo while VegVital is behind it are not missed; they are collected on return.
 */
export function startBand() {
  if (!bandSupported) return;
  if (getState().band?.on) connectBand();
  App.addListener('appStateChange', ({ isActive }) => {
    if (isActive && getState().band?.on) refreshBand();
  });
}
