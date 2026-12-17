import { useRef, useState } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import { useStore, getState } from '../lib/store.js';
import { connectHealth, syncHealth, openHealthConnect, appName } from '../lib/auto.js';
import { Card, Sparkline, Button } from './ui.jsx';
import WatchGuide from './WatchGuide.jsx';
import WatchHistory from './WatchHistory.jsx';
import { bandSupported, useBand, connectBand, disconnectBand, refreshBand, setBandEvery } from '../lib/band.js';

const ago = (iso) => {
  if (!iso) return 'never';
  const m = Math.round((Date.now() - new Date(iso)) / 60000);
  return m < 1 ? 'just now' : m < 60 ? `${m} min ago` : `${Math.round(m / 60)} h ago`;
};

const hhmm = (iso) => (iso ? new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '');

const EVERY = [[0, 'Off'], [30, 'Every 30 min'], [60, 'Every 1 hour'], [120, 'Every 2 hours']];

const when = (t) => {
  if (!t) return 'not yet';
  const d = new Date(t);
  const today = d.toDateString() === new Date().toDateString();
  return today ? hhmm(d.toISOString()) : d.toLocaleString([], { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
};

/** Get data now, timed check (30 min / 1 h / 2 h / custom), last reading and last check. */
function BandTimer() {
  const b = useBand();
  const w = useStore((s) => s.watch) || {};
  const saved = useStore((s) => s.band) || {};
  const [busy, setBusy] = useState(false);
  const every = saved.every ?? 30;
  const preset = EVERY.some(([m]) => m === every);
  const [custom, setCustom] = useState(!preset);
  const [mins, setMins] = useState(preset ? 45 : every);
  const lastData = Math.max(b.dataAt || 0, ...['hrAt', 'spo2At', 'stressAt', 'hrvAt'].map((k) => (w[k] ? new Date(w[k]).getTime() : 0)));
  const lastCheck = Math.max(b.checkedAt || 0, saved.checkedAt || 0);
  const [note, setNote] = useState('');
  const now = async () => {
    setBusy(true);
    setNote('');
    const r = await refreshBand();
    setBusy(false);
    setNote(r?.fresh ? 'Checked just now · New reading in' : 'Checked just now · No new reading');
  };
  const pick = (v) => {
    if (v === 'custom') { setCustom(true); setBandEvery(mins); return; }
    setCustom(false);
    setBandEvery(Number(v));
  };
  return (
    <div className="band-timer">
      {/* one row: get data now · automatic check · custom minutes */}
      <div className="bt-row">
        <button type="button" className="btn btn-dark band-now" disabled={busy} onClick={now}>{busy ? 'Getting…' : '⟳ Get data'}</button>
        <select className="band-every" value={custom ? 'custom' : String(every)} onChange={(e) => pick(e.target.value)} aria-label="Check the band automatically">
          {EVERY.map(([m, l]) => <option key={m} value={String(m)}>{m ? l : 'Auto off'}</option>)}
          <option value="custom">Custom…</option>
        </select>
        {custom && (
          <span className="band-custom">
            <input type="number" min="5" max="1440" step="5" value={mins} onChange={(e) => setMins(e.target.value)} onBlur={() => setBandEvery(Math.max(5, Number(mins) || 30))} aria-label="Minutes between checks" />
            <span className="tiny muted">min</span>
          </span>
        )}
      </div>
      <span className="tiny muted bt-last">🕒 Last reading {when(lastData || null)} · checked {when(lastCheck || null)}</span>
      {note && <span className="tiny muted check-note">{note}</span>}
    </div>
  );
}

/** Live heart rate straight from the band over Bluetooth, for bands whose app keeps data to itself. */
function BandRow() {
  const b = useBand();
  const saved = useStore((s) => s.band);
  const [busy, setBusy] = useState(false);
  if (!bandSupported) return null;
  const go = async () => { setBusy(true); await connectBand(); setBusy(false); };
  if (b.state === 'connected') {
    // name, battery and the stop link sit in the card header; here the results, refresh and timer
    return (
      <div className="band-live">
        <BandTimer />
      </div>
    );
  }
  return (
    <div className="band-row">
      <button type="button" className="btn btn-dark full" disabled={busy || b.state === 'connecting' || b.state === 'scanning'} onClick={go}>
        {busy || b.state === 'connecting' || b.state === 'scanning' ? 'Looking for your band…' : '📶 Read heart rate from my band (Bluetooth)'}
      </button>
      <span className="tiny muted">For Da Halo and other bands that don’t share with Health Connect. Your band stays paired with its own app.</span>
      {b.error && <span className="tiny warn">⚠️ {b.error}</span>}
    </div>
  );
}

export default function WatchCard({ compact = false }) {
  const connected = useStore((s) => s.healthConnected);
  const w = useStore((s) => s.watch) || {};
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [guide, setGuide] = useState(false);
  const guideEl = <WatchGuide open={guide} onClose={() => setGuide(false)} />;

  const band = useBand();
  const savedBand = useStore((s) => s.band);
  const connect = async () => {
    setBusy(true);
    const r = await connectHealth();
    setMsg(r.ok ? '' : r.reason || 'Permission not granted');
    setBusy(false);
  };
  const bandOn = bandSupported && band.state === 'connected';
  // refresh: Health Connect, plus the band's waiting readings (and a reconnect if it dropped)
  const [note, setNote] = useState('');
  const [tab, setTab] = useState('present');
  const seenHistory = useRef(false);
  const reduced = useReducedMotion();
  const sync = async () => {
    setBusy(true);
    setNote('');
    const before = w.hrAt;
    const [, r] = await Promise.all([syncHealth(), refreshBand()]);
    setBusy(false);
    const after = getState().watch?.hrAt;
    if (!r?.fresh && after === before) setNote('Checked just now · No new reading');
  };

  // first run: show the connect card only until either Health Connect or the band is set up; a band read
  // over Bluetooth works on its own, so its readings must show even without Health Connect
  if (!connected && !(bandSupported && savedBand?.on)) {
    return (
      <>
      <Card className={`watch ${compact ? 'compact' : ''}`} glow="#ff6b6b">
        <div className="row gap center-v">
          <div className="watch-ico">⌚</div>
          <div className="grow">
            <b>Connect your smartwatch</b>
            <div className="tiny muted">Heart rate, SpO₂, sleep and steps come in through Health Connect. Meals, water and workouts you log here go back to your watch app.</div>
          </div>
        </div>
        <Button className="full" onClick={connect} disabled={busy}>{busy ? 'Connecting…' : 'Connect via Health Connect'}</Button>
        <BandRow />
        <button className="tiny link watch-help" onClick={() => setGuide(true)}>Da Halo, Noise, boAt, Fire-Boltt or other band? See setup steps →</button>
        {msg && <div className="tiny warn" style={{ marginTop: 8 }}>⚠️ {msg}. Make sure your watch app has Health Connect sync turned on.</div>}
      </Card>
      {guideEl}
      </>
    );
  }

  // fresh = the heart rate is recent; live = the band is streaming right now
  const hrAge = w.hrAt ? Date.now() - new Date(w.hrAt).getTime() : Infinity;
  const fresh = hrAge < 10 * 60e3;
  const live = bandOn && band.bpm && Date.now() - band.at < 15000;
  if (tab === 'history') seenHistory.current = true;
  const hasWatch = !!(w.hr || w.spo2 || w.hrv || w.rhr);
  const sources = w.sources || [];
  const title = (hasWatch && appName(w.device)) || 'Smartwatch';
  const bandName = band.name || savedBand?.name || '';
  return (
    <>
    <Card className={`watch console ${compact ? 'compact' : ''}`} glow="#FF4D6D">
      {/* one-line header: name · connection · battery · refresh */}
      <div className="watch-head">
        <span className="b watch-title">⌚ {title}</span>
        {bandSupported && savedBand?.on && (
          <span className="band-badge">
            <i className={`dot ${bandOn ? 'on' : band.state === 'connecting' || band.state === 'scanning' ? 'wait' : 'off'}`} />
            {bandOn ? 'Connected' : band.state === 'connecting' || band.state === 'scanning' ? 'Connecting…' : 'Not connected'}
            {bandName && bandName !== title ? ` · ${bandName}` : ''}{band.battery != null ? ` · 🔋 ${band.battery}%` : ''}
          </span>
        )}
        <motion.button className="sync" whileTap={{ scale: 0.9 }} onClick={sync} disabled={busy} aria-label="Refresh">
          <motion.span animate={busy ? { rotate: 360 } : { rotate: 0 }} transition={busy ? { repeat: Infinity, duration: 0.8, ease: 'linear' } : {}}>⟳</motion.span>
          <span className="tiny muted">{busy ? 'checking' : ago(w.lastSync)}</span>
        </motion.button>
      </div>
      <div className="watch-tabs" role="tablist" aria-label="Watch views">
        {[['present', 'Present', '〜'], ['history', 'History', '◷']].map(([k, l, ico]) => (
          <motion.button key={k} type="button" role="tab" aria-selected={tab === k} className={`wt ${k} ${tab === k ? 'sel' : ''}`} whileTap={{ scale: 0.97, transition: { duration: 0.1 } }} onClick={() => setTab(k)}>
            {tab === k && <motion.span layoutId="wt-glass" className="wt-glass" transition={{ duration: reduced ? 0 : 0.24, ease: [0.2, 0.8, 0.2, 1] }} />}
            <span className="wt-ico" aria-hidden>{ico}</span> {l}
          </motion.button>
        ))}
      </div>
      <motion.div key={tab} initial={{ opacity: reduced ? 1 : 0 }} animate={{ opacity: 1 }} transition={{ duration: reduced ? 0 : 0.16 }} hidden={tab !== 'present'}>
      <div className="hr-row">
        <div className="heart-wrap">
          {/* one soft pulse per new reading from the watch or band; no simulated heartbeat */}
          <motion.div key={w.hrAt || 'none'} className={`heart ${fresh ? '' : 'still'}`} initial={{ scale: fresh && !reduced ? 1.18 : 1 }} animate={{ scale: 1 }} transition={{ duration: 0.45, ease: 'easeOut' }}>❤️</motion.div>
        </div>
        <div className="grow">
          <div className="big num">
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.span key={w.hr ?? 'none'} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: reduced ? 0 : 0.16 }}>{w.hr ?? '—'}</motion.span>
            </AnimatePresence>
            <small className="muted"> bpm</small>
          </div>
          <div className="tiny muted">
            {w.hr ? (live ? <span className="live-tag">● Live</span> : <span>Last reading {hhmm(w.hrAt)}</span>) : 'No heart rate from your watch today'}
            {w.hr ? ` · low ${w.hrMin} · avg ${w.hrAvg} · high ${w.hrMax}` : ''}
          </div>
          {note && <div className="tiny muted check-note">{note}</div>}
        </div>
        {w.hrTrend && w.hrTrend.some(Boolean) && (
          <motion.div key={w.hrAt || 'spark'} className="hr-spark" initial={{ filter: reduced ? 'none' : 'brightness(1.8)' }} animate={{ filter: 'brightness(1)' }} transition={{ duration: 0.6 }}>
            <Sparkline data={w.hrTrend.filter(Boolean)} color="#ff6b6b" height={30} />
          </motion.div>
        )}
      </div>
      {/* each vital shows its own time (when it was measured); resting HR gives way to stress when the band has no resting value */}
      <div className="vitals">
        {[
          w.rhr != null ? ['Resting', w.rhr, 'bpm', null] : w.stress != null ? ['Stress', w.stress, '', w.stressAt] : ['Resting', null, 'bpm', null],
          ['SpO₂', w.spo2, '%', w.spo2At],
          ['HRV', w.hrv, 'ms', w.hrvAt],
          ['Distance', w.km, 'km', null],
        ].map(([l, v, u, at]) => (
          <div key={l}>
            <span className="tiny muted">{l}</span>
            <b>{v ?? '—'}{v != null && u ? <small>{u}</small> : null}</b>
            <span className="vt-at">{at ? hhmm(at) : v == null ? u : ' '}</span>
          </div>
        ))}
      </div>
      <BandRow />
      {!hasWatch && !bandOn && (
        <div className="watch-missing">
          <div className="small b">⚠️ No data from your watch yet</div>
          <div className="tiny muted">
            {sources.length
              ? `Today only ${sources.map((s) => `${s.name} (${s.kinds.join(', ')})`).join(', ')} shared data. `
              : 'No app has shared data today. '}
            Your watch app (e.g. Da Halo) must be listed in Health Connect, or nothing can reach VegVital.
          </div>
          <div className="row gap">
            <button type="button" className="btn btn-dark grow" onClick={() => openHealthConnect()}>Health Connect</button>
            <Button className="grow" onClick={() => setGuide(true)}>Fix it: steps</Button>
          </div>
        </div>
      )}
      </motion.div>
      <div hidden={tab !== 'history'}>{tab === 'history' || seenHistory.current ? <WatchHistory /> : null}</div>
      {!connected && (
        <div className="watch-hc">
          <span className="tiny muted">Steps and sleep from your phone and other apps come through Health Connect.</span>
          <button type="button" className="tiny link" onClick={connect} disabled={busy}>{busy ? 'Connecting…' : 'Connect Health Connect'}</button>
          {msg && <span className="tiny warn">⚠️ {msg}</span>}
        </div>
      )}
      <div className="row-between watch-foot">
        <span className="tiny muted">{connected ? '🔁 Two-way sync on' : '📶 Band over Bluetooth'}</span>
        <span className="watch-links">
          {bandOn && <button type="button" className="tiny link" onClick={() => disconnectBand(true)}>Stop reading band</button>}
          <button type="button" className="tiny link" onClick={() => setGuide(true)}>Setup help</button>
        </span>
      </div>
    </Card>
    {guideEl}
    </>
  );
}
