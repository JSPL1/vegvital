import { useState } from 'react';
import { motion } from 'framer-motion';
import { useStore } from '../lib/store.js';
import { connectHealth, syncHealth, openHealthConnect, appName } from '../lib/auto.js';
import { Card, Sparkline, CountUp, Button } from './ui.jsx';
import WatchGuide from './WatchGuide.jsx';
import { bandSupported, useBand, connectBand, disconnectBand, refreshBand } from '../lib/band.js';

const ago = (iso) => {
  if (!iso) return 'never';
  const m = Math.round((Date.now() - new Date(iso)) / 60000);
  return m < 1 ? 'just now' : m < 60 ? `${m} min ago` : `${Math.round(m / 60)} h ago`;
};

const hhmm = (iso) => (iso ? new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '');

/** Today's last SpO₂ / stress / HRV results received from the band. */
function BandResults() {
  const w = useStore((s) => s.watch) || {};
  const rows = [
    w.band_spo2?.length && ['🩸 SpO₂', `${w.spo2}%`, w.spo2At],
    w.band_stress?.length && ['🧘 Stress', `${w.stress}`, w.stressAt],
    w.band_hrv?.length && ['💓 HRV', `${w.hrv} ms`, w.hrvAt],
  ].filter(Boolean);
  if (!rows.length) return null;
  return (
    <div className="band-results">
      {rows.map(([k, v, t]) => <span key={k} className="small"><span className="muted">{k}</span> <b>{v}</b> <span className="tiny muted">{hhmm(t)}</span></span>)}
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
    // name, battery and the stop link sit in the card header; here only the latest results
    const fresh = b.bpm && Date.now() - b.at < 15000;
    return (
      <div className="band-live">
        {fresh && <span className="tiny muted">Live: {b.bpm} bpm from {b.name || saved?.name || 'the band'}</span>}
        <BandResults />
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

  const connect = async () => {
    setBusy(true);
    const r = await connectHealth();
    setMsg(r.ok ? '' : r.reason || 'Permission not granted');
    setBusy(false);
  };
  const band = useBand();
  const savedBand = useStore((s) => s.band);
  const bandOn = bandSupported && band.state === 'connected';
  // refresh: Health Connect, plus the band's waiting readings (and a reconnect if it dropped)
  const sync = async () => { setBusy(true); await Promise.all([syncHealth(), refreshBand()]); setBusy(false); };

  if (!connected) {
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

  // the heart beats only at the real, synced heart rate; with no reading it stays still
  const beat = w.hr ? 60 / w.hr : null;
  const hasWatch = !!(w.hr || w.spo2 || w.hrv || w.rhr);
  const sources = w.sources || [];
  return (
    <>
    <Card className={`watch console ${compact ? 'compact' : ''}`} glow="#FF4D6D">
      <div className="row-between">
        <span className="b">
          ⌚ {(hasWatch && appName(w.device)) || 'Smartwatch'}
          {bandOn && <span className="band-badge">📶 {band.name || savedBand?.name || 'Band'}{band.battery != null ? ` · 🔋 ${band.battery}%` : ''}</span>}
        </span>
        <div className="sync-col">
          <motion.button className="sync" whileTap={{ scale: 0.9 }} onClick={sync} disabled={busy} aria-label="Sync now">
            <motion.span animate={busy ? { rotate: 360 } : { rotate: 0 }} transition={busy ? { repeat: Infinity, duration: 0.8, ease: 'linear' } : {}}>⟳</motion.span>
            <span className="tiny muted">{busy ? 'syncing' : ago(w.lastSync)}</span>
          </motion.button>
          {bandOn && <button type="button" className="tiny link" onClick={() => disconnectBand(true)}>Stop reading the band</button>}
        </div>
      </div>
      <div className="hr-row">
        <div className="heart-wrap">
          <motion.div className={`heart ${beat ? '' : 'still'}`} animate={beat ? { scale: [1, 1.22, 1, 1.12, 1] } : { scale: 1 }} transition={beat ? { repeat: Infinity, duration: beat, ease: 'easeInOut' } : {}}>❤️</motion.div>
        </div>
        <div className="grow">
          <div className="big">{w.hr ? <CountUp value={w.hr} /> : '—'}<small className="muted"> bpm</small></div>
          <div className="tiny muted">{w.hr ? `low ${w.hrMin} · avg ${w.hrAvg} · high ${w.hrMax}` : 'No heart rate from your watch today'}</div>
        </div>
        {w.hrTrend && w.hrTrend.some(Boolean) && <div className="hr-spark"><Sparkline data={w.hrTrend.filter(Boolean)} color="#ff6b6b" height={30} /></div>}
      </div>
      <div className="vitals">
        <div><span className="tiny muted">Resting</span><b>{w.rhr ?? '—'}</b><span className="tiny muted">bpm</span></div>
        <div><span className="tiny muted">SpO₂</span><b>{w.spo2 ?? '—'}</b><span className="tiny muted">%</span></div>
        <div><span className="tiny muted">HRV</span><b>{w.hrv ?? '—'}</b><span className="tiny muted">ms</span></div>
        <div><span className="tiny muted">Distance</span><b>{w.km ?? '—'}</b><span className="tiny muted">km</span></div>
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
      <div className="row-between watch-foot"><span className="tiny muted">🔁 Two-way sync on</span><button className="tiny link" onClick={() => setGuide(true)}>Watch setup help</button></div>
    </Card>
    {guideEl}
    </>
  );
}
