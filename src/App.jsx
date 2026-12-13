import { useEffect, useState } from 'react';
import { motion, AnimatePresence, MotionConfig } from 'framer-motion';
import { useStore } from './lib/store.js';
import { startAutomation } from './lib/auto.js';
import { startBand } from './lib/band.js';
import { liteMode } from './lib/perf.js';
import { loadSession, loggedIn, onSession } from './lib/api.js';
import { pullFromServer, startSync } from './lib/sync.js';
import { replaceState } from './lib/store.js';
import { useTheme, toggleTheme } from './lib/theme.js';
import Login from './screens/Login.jsx';
import Home from './screens/Home.jsx';
import Food from './screens/Food.jsx';
import Scan from './screens/Scan.jsx';
import Move, { Confetti } from './screens/Move.jsx';
import Insights from './screens/Insights.jsx';
import History from './screens/History.jsx';
import Settings, { Onboarding } from './screens/Settings.jsx';
import DietPrompt from './components/DietPrompt.jsx';
import UpdatePrompt from './components/UpdatePrompt.jsx';
import WhatsNew from './components/WhatsNew.jsx';
import Splash from './components/Splash.jsx';
import { NAV_ICONS, SunMoon } from './components/NavIcons.jsx';
import { Toast, Shutter, tap, PRESS, RECOVER } from './components/ui.jsx';

// Three items each side of the centred camera shutter.
const LEFT = [['home', 'Today'], ['food', 'Food'], ['history', 'History']];
const RIGHT = [['move', 'Move'], ['insights', 'Stats']];
// tab order, so screens slide in the direction you move
const ORDER = ['home', 'food', 'history', 'move', 'insights', 'settings'];
const PAGE = {
  enter: (d) => ({ opacity: 0, x: d * 34, scale: 0.985 }),
  center: { opacity: 1, x: 0, scale: 1, transition: { type: 'spring', stiffness: 320, damping: 32 } },
  exit: (d) => ({ opacity: 0, x: d * -34, scale: 0.985, transition: { duration: 0.15, ease: 'easeIn' } }),
};

// Login first; after that the app works as before, with data saved to the user's account.
export default function Root() {
  const [phase, setPhase] = useState('loading'); // loading | login | app
  useEffect(() => {
    const enter = async () => {
      try { await pullFromServer(); } catch { /* offline: use what is on the phone */ }
      startSync();
      setPhase('app');
    };
    loadSession().then(() => (loggedIn() ? enter() : setPhase('login')));
    return onSession(() => { if (!loggedIn()) { replaceState(null); setPhase('login'); } });
  }, []);
  const lite = useStore((s) => liteMode(s.profile));
  useEffect(() => { document.documentElement.classList.toggle('lite', lite); }, [lite]);
  // opening animation: play | reveal (app mounts under the opening box) | done
  const [splash, setSplash] = useState('play');
  const revealApp = () => {
    setSplash((p) => (p === 'play' ? 'reveal' : p));
    // the cards "open" one by one for a moment after the splash
    document.documentElement.classList.add('intro');
    setTimeout(() => document.documentElement.classList.remove('intro'), 1600);
  };
  let body = null;
  if (phase === 'login') body = <Login onDone={async () => { try { await pullFromServer(); } catch { /* offline */ } startSync(); setPhase('app'); }} />;
  if (phase === 'app') body = <App />;
  return (
    <MotionConfig reducedMotion={lite ? 'always' : 'user'}>
      {splash !== 'play' && body}
      {splash !== 'done' && <Splash lite={lite} onReveal={revealApp} onDone={() => setSplash('done')} />}
    </MotionConfig>
  );
}

function NavTab({ k, label, tab, go }) {
  const on = tab === k;
  return (
    <motion.button className={`tab ${on ? 'on' : ''}`} onClick={() => go(k)} aria-label={label} aria-current={on ? 'page' : undefined}
      whileTap={{ scale: 0.9, transition: PRESS }} transition={RECOVER}>
      {on && <motion.div layoutId="tabglow" className="tab-glow" transition={{ type: 'spring', stiffness: 420, damping: 32 }} />}
      <motion.span className="tab-icon" animate={{ y: on ? -2 : 0, scale: on ? 1.08 : 1 }} transition={RECOVER}>{NAV_ICONS[k]}</motion.span>
      <span className="tab-label">{label}</span>
    </motion.button>
  );
}

function App() {
  const onboarded = useStore((s) => s.onboarded);
  const dietAsked = useStore((s) => s.profile.dietAsked);
  const pendingDone = useStore((s) => s.pendingDone);
  const { theme } = useTheme();
  // #tab=food etc. opens a tab directly (used for store screenshots and links)
  const [tab, setTab] = useState(() => (location.hash.match(/tab=(\w+)/) || [])[1] || 'home');
  const [prev, setPrev] = useState('home');
  const [dir, setDir] = useState(1);
  const [scan, setScan] = useState(null); // null | {slot}
  const [moveStart, setMoveStart] = useState(null);
  const [toast, setToast] = useState('');
  const [party, setParty] = useState(false);

  useEffect(() => { startAutomation(); startBand(); }, []);
  useEffect(() => { if (pendingDone) setToast(`✨ AI updated ${pendingDone.count} meal${pendingDone.count > 1 ? 's' : ''} from your saved photo${pendingDone.count > 1 ? 's' : ''}`); }, [pendingDone?.at]);
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(''), 2800); return () => clearTimeout(t); }, [toast]);

  const go = (t, arg) => {
    tap();
    if (t === 'scan') return setScan(arg && typeof arg === 'object' ? arg : { slot: arg });
    if (t === 'move' && arg) setMoveStart(arg);
    setDir(ORDER.indexOf(t) >= ORDER.indexOf(tab) ? 1 : -1);
    setPrev(tab); setTab(t);
  };

  if (!onboarded) return <Onboarding done={() => setTab('home')} />;

  return (
    <div className="app">
      <div className="bg"><div className="blob b1" /><div className="blob b2" /><div className="blob b3" /><div className="grid-bg" /></div>
      <Toast msg={toast} />
      <AnimatePresence mode="wait" custom={dir}>
        <motion.main key={tab} custom={dir} variants={PAGE} initial="enter" animate="center" exit="exit">
          {tab === 'home' && <Home go={go} openScan={(slot, add) => go('scan', { slot, add })} toast={setToast} />}
          {tab === 'food' && <Food openScan={(slot, add) => go('scan', { slot, add })} />}
          {tab === 'move' && <Move startId={moveStart} clearStart={() => setMoveStart(null)} />}
          {tab === 'insights' && <Insights go={go} />}
          {tab === 'history' && <History toast={setToast} />}
          {tab === 'settings' && <Settings back={() => setTab(prev === 'settings' ? 'home' : prev)} toast={setToast} />}
        </motion.main>
      </AnimatePresence>

      <nav className="tabbar" aria-label="Main">
        {LEFT.map(([k, l]) => <NavTab key={k} k={k} label={l} tab={tab} go={go} />)}
        <div className="dock-center"><Shutter onClick={() => go('scan')} /></div>
        {RIGHT.map(([k, l]) => <NavTab key={k} k={k} label={l} tab={tab} go={go} />)}
        <motion.button className="tab theme-tab" onClick={() => { tap(); toggleTheme(); }} aria-label={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
          whileTap={{ scale: 0.88, rotate: -20, transition: PRESS }} transition={RECOVER}>
          <span className="tab-icon"><SunMoon light={theme === 'light'} /></span>
          <span className="tab-label">{theme === 'light' ? 'Light' : 'Dark'}</span>
        </motion.button>
      </nav>

      <AnimatePresence>
        {scan && (
          <Scan initialSlot={scan.slot} addMode={scan.add} go={go} onClose={(saved) => {
            setScan(null);
            if (saved) { setToast('✅ Meal logged from photo'); setParty(true); setTimeout(() => setParty(false), 3000); }
          }} />
        )}
      </AnimatePresence>
      {party && <div className="party"><Confetti n={50} /></div>}
      {!dietAsked && <DietPrompt />}
      {dietAsked && !scan && <UpdatePrompt />}
      {dietAsked && !scan && <WhatsNew />}
    </div>
  );
}
