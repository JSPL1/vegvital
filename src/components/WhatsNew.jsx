// "What's new" popup, shown once after the app is updated to a new version, plus the
// About & updates card for Settings (version, notes, Google Play and APK links).
import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Capacitor } from '@capacitor/core';
import { App } from '@capacitor/app';
import { Browser } from '@capacitor/browser';
import { AppUpdate } from '@capawesome/capacitor-app-update';
import { WHATS_NEW, PLAY_URL, APK_URL } from '../data/whatsNew.js';
import { Card, Button, tap } from './ui.jsx';

const SEEN = 'vegvital-seen-version';
const native = Capacitor.isNativePlatform();

async function version() {
  if (!native) return null;
  try { const i = await App.getInfo(); return { name: i.version, build: i.build }; } catch { return null; }
}

export async function openPlay() {
  tap();
  try { await AppUpdate.openAppStore(); } catch { await Browser.open({ url: PLAY_URL }).catch(() => window.open(PLAY_URL, '_blank')); }
}
export async function openApk() {
  tap();
  try { await Browser.open({ url: APK_URL }); } catch { window.open(APK_URL, '_blank'); }
}

function Notes() {
  const n = WHATS_NEW[0];
  return (
    <>
      <b className="small">{n.title}</b>
      <ul className="list tiny whats-new-list">{n.items.map((x) => <li key={x}>{x}</li>)}</ul>
    </>
  );
}

function Links() {
  return (
    <>
      <div className="row gap">
        <Button className="grow" onClick={openPlay}>▶️ Google Play</Button>
        <Button variant="ghost" className="grow" onClick={openApk}>⬇️ Download APK</Button>
      </div>
      <div className="tiny muted">Installed from Google Play? Keep updating there. The APK is for phones without Play; to switch, back up first (Settings → Backup), uninstall, then install the APK.</div>
    </>
  );
}

/** Popup after an update. A fresh install only records the version. #whats-new shows it in a browser. */
export default function WhatsNew() {
  const [show, setShow] = useState(() => typeof location !== 'undefined' && location.hash.includes('whats-new'));
  const [ver, setVer] = useState(null);
  useEffect(() => {
    version().then((v) => {
      if (!v) return;
      setVer(v);
      let seen = null;
      try { seen = localStorage.getItem(SEEN); } catch { /* ignore */ }
      if (seen && seen !== v.build) setShow(true);
      try { localStorage.setItem(SEEN, v.build); } catch { /* ignore */ }
    });
  }, []);
  if (!show) return null;
  return (
    <div className="prompt-wrap" role="dialog" aria-modal="true" aria-labelledby="wn-title">
      <motion.div className="card prompt update-prompt col gap-s" initial={{ y: 60, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ type: 'spring', stiffness: 220, damping: 24 }}>
        <div className="update-badge" aria-hidden="true">✨</div>
        <div className="tiny muted">UPDATED{ver ? ` TO ${ver.name}` : ''}</div>
        <h2 id="wn-title">What’s new in VegVital</h2>
        <Notes />
        <Links />
        <Button className="full" onClick={() => { tap(); setShow(false); }}>Got it</Button>
      </motion.div>
    </div>
  );
}

/** Settings card: version, latest notes, Google Play and APK. */
export function AboutCard() {
  const [ver, setVer] = useState(null);
  useEffect(() => { version().then(setVer); }, []);
  return (
    <Card glow="#7B61FF">
      <h3>✨ About & updates</h3>
      <div className="tiny muted">Version <b className="white">{ver ? `${ver.name} (build ${ver.build})` : '1.1'}</b></div>
      <Notes />
      <Links />
    </Card>
  );
}
