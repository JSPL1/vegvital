// "A new version is on Google Play" popup. Uses Play In-App Updates, so it only works for
// installs that came from Google Play; anywhere else it stays silent. Checked at launch, every
// time the app comes back to the front, and every 20 minutes while it is open, so a new version
// shows up soon after Play has it. "Later" hides it for a day.
import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Capacitor } from '@capacitor/core';
import { App } from '@capacitor/app';
import { AppUpdate, AppUpdateAvailability, FlexibleUpdateInstallStatus } from '@capawesome/capacitor-app-update';
import { Button, tap } from './ui.jsx';

const native = Capacitor.getPlatform() === 'android';
const SNOOZE = 'vegvital-update-snooze'; // {code, until}
const CHECK_EVERY = 60e3; // the Play check is cheap; this only stops double checks
const POLL_EVERY = 20 * 60e3;
const SNOOZE_FOR = 24 * 3600e3;

function snoozed(code) {
  try { const s = JSON.parse(localStorage.getItem(SNOOZE) || 'null'); return s && s.code === code && Date.now() < s.until; } catch { return false; }
}

export default function UpdatePrompt() {
  // #update-preview shows the popup in a browser (for checking the design)
  const preview = typeof location !== 'undefined' && location.hash.includes('update-preview');
  const [info, setInfo] = useState(preview ? { code: 'preview' } : null);
  const [state, setState] = useState(''); // '' | downloading | ready | error

  useEffect(() => {
    if (!native) return undefined;
    let last = 0;
    const check = async () => {
      if (Date.now() - last < CHECK_EVERY) return;
      last = Date.now();
      try {
        const u = await AppUpdate.getAppUpdateInfo();
        // a flexible update finished downloading earlier: offer the restart
        if (u.installStatus === FlexibleUpdateInstallStatus.DOWNLOADED) { setInfo({ version: u.availableVersionName, code: u.availableVersionCode }); setState('ready'); return; }
        // an immediate update was interrupted: Play asks us to resume it
        if (u.updateAvailability === AppUpdateAvailability.UPDATE_IN_PROGRESS) { AppUpdate.performImmediateUpdate().catch(() => {}); return; }
        if (u.updateAvailability !== AppUpdateAvailability.UPDATE_AVAILABLE || snoozed(u.availableVersionCode)) return;
        setInfo({ version: u.availableVersionName, code: u.availableVersionCode, immediate: u.immediateUpdateAllowed, flexible: u.flexibleUpdateAllowed });
      } catch { /* not installed from Play, or Play services unavailable */ }
    };
    check();
    const sub = App.addListener('resume', check);
    const poll = setInterval(() => { if (!document.hidden) check(); }, POLL_EVERY);
    const flex = AppUpdate.addListener('onFlexibleUpdateStateChange', (s) => {
      if (s.installStatus === FlexibleUpdateInstallStatus.DOWNLOADED) setState('ready');
      else if (s.installStatus === FlexibleUpdateInstallStatus.FAILED || s.installStatus === FlexibleUpdateInstallStatus.CANCELED) setState('error');
    });
    return () => { clearInterval(poll); sub.then((h) => h.remove()); flex.then((h) => h.remove()); };
  }, []);

  if (!info) return null;

  const later = () => {
    tap();
    try { localStorage.setItem(SNOOZE, JSON.stringify({ code: info.code, until: Date.now() + SNOOZE_FOR })); } catch { /* ignore */ }
    setInfo(null); setState('');
  };

  const update = async () => {
    tap();
    if (preview) { setInfo(null); return; }
    try {
      if (state === 'ready') return await AppUpdate.completeFlexibleUpdate();
      if (info.immediate) { await AppUpdate.performImmediateUpdate(); setInfo(null); return; }
      if (info.flexible) { setState('downloading'); await AppUpdate.startFlexibleUpdate(); return; }
      await AppUpdate.openAppStore();
      setInfo(null);
    } catch {
      // fall back to the store page
      try { await AppUpdate.openAppStore(); setInfo(null); } catch { setState('error'); }
    }
  };

  return (
    <AnimatePresence>
      <div className="prompt-wrap" role="dialog" aria-modal="true" aria-labelledby="upd-title">
        <motion.div className="card prompt update-prompt" initial={{ y: 60, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ type: 'spring', stiffness: 220, damping: 24 }}>
          <div className="update-badge" aria-hidden="true">⬆️</div>
          <div className="tiny muted">UPDATE AVAILABLE</div>
          <h2 id="upd-title">{state === 'ready' ? 'Update downloaded' : 'A new VegVital is ready'}</h2>
          <p className="small muted">
            {state === 'ready'
              ? 'Restart the app to finish installing. Your meals, photos and goals stay as they are.'
              : state === 'downloading'
                ? 'Downloading from Google Play… you can keep using the app.'
                : `${info.version ? `Version ${info.version} is` : 'A new version is'} on Google Play with new features and fixes. Your data stays as it is.`}
          </p>
          {state === 'error' && <div className="tiny warn">⚠️ The update didn't finish. Try again, or update from the Play Store.</div>}
          <Button className="full" disabled={state === 'downloading'} onClick={update}>
            {state === 'ready' ? 'Restart now' : state === 'downloading' ? 'Downloading…' : 'Update now'}
          </Button>
          {state !== 'downloading' && <button type="button" className="restore-link" onClick={later}>Later</button>}
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
