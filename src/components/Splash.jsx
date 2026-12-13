// Opening animation: one of 30 canvas studies (lib/motion.js), picked at random on every app start and
// never the same one twice in a row, played for ~2.4 s; then a glass box opens out from the centre and
// uncovers the app (the cards then open one by one). Lite mode / reduced motion: a still frame and a fade.
import { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { draw, group } from '../lib/motion.js';

export const SPLASH_COUNT = 30;
const LAST_KEY = 'vv-splash-last';
const SPEED = 1.15; // study seconds per real second
const APP = (id) => id >= 11 && id <= 24; // VegVital screens and kitchen: a full story, played faster
const RUN = 2400; // ms of animation before the box opens
// letterbox colours per group (prismatic icons, wallet, food, data), matched to each study's edges
const EDGE = [
  '#010207',
  'linear-gradient(180deg, #2b3449, #0a101c)',
  'linear-gradient(180deg, #fbe7d6, #f2b69c)',
  'linear-gradient(180deg, #091120, #030714)',
];
const EASE = [0.22, 1, 0.36, 1];

function pickStudy() {
  // ?splash=12 shows a given study (for previews)
  const m = typeof location !== 'undefined' ? location.search.match(/splash=(\d+)/) : null;
  const forced = m ? Number(m[1]) : 0;
  if (forced >= 1 && forced <= SPLASH_COUNT) return forced;
  let last = 0;
  try { last = Number(localStorage.getItem(LAST_KEY)) || 0; } catch { /* ignore */ }
  let id = 1 + Math.floor(Math.random() * SPLASH_COUNT);
  if (id === last) id = (id % SPLASH_COUNT) + 1;
  try { localStorage.setItem(LAST_KEY, String(id)); } catch { /* ignore */ }
  return id;
}

/** Size a canvas to fill the screen at 9:16 (the studies' aspect), sharp on high-density screens. */
function fit(cv) {
  const vw = window.innerWidth, vh = window.innerHeight;
  let w = vw, h = (vw * 16) / 9;
  if (h > vh) { h = vh; w = (vh * 9) / 16; }
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  cv.style.width = `${w}px`;
  cv.style.height = `${h}px`;
  cv.width = Math.round(w * dpr);
  cv.height = Math.round(h * dpr);
}

const fontsReady = () => {
  if (typeof document === 'undefined' || !document.fonts) return Promise.resolve();
  const loads = ['700 32px "Space Grotesk"', '400 12px "Space Grotesk"', '700 12px "Inter"', '400 12px "Inter"', '400 10px "DM Mono"']
    .map((f) => document.fonts.load(f).catch(() => null));
  return Promise.race([Promise.all(loads), new Promise((r) => setTimeout(r, 350))]);
};

/**
 * onReveal: called when the box starts opening (mount the app underneath now).
 * onDone: called when the splash is gone.
 */
export default function Splash({ lite, onReveal, onDone }) {
  const id = useMemo(pickStudy, []);
  const cv = useRef(null);
  const [phase, setPhase] = useState('in'); // in | box | fade

  useEffect(() => {
    const at = lite
      ? [[300, () => onReveal?.()], [380, () => setPhase('fade')], [700, () => onDone?.()]]
      : [[RUN, () => setPhase('box')], [RUN + 100, () => onReveal?.()], [RUN + 300, () => setPhase('fade')], [RUN + 600, () => onDone?.()]];
    const ids = at.map(([ms, fn]) => setTimeout(fn, ms));
    return () => ids.forEach(clearTimeout);
  }, []);

  useEffect(() => {
    const c = cv.current;
    if (!c) return undefined;
    fit(c);
    let raf = 0, start = 0, last = 0, stopped = false;
    const paint = (sec) => { try { draw(c, id, sec); } catch { /* a frame failing must never block the app */ } };
    if (lite) {
      const still = APP(id) ? 4.2 : 1.8;
      paint(still);
      fontsReady().then(() => { if (!stopped) paint(still); });
      return () => { stopped = true; };
    }
    const frame = (now) => {
      if (stopped) return;
      if (!start) start = now;
      if (now - last >= 1000 / 45) { paint(((now - start) / 1000) * (APP(id) ? 2 : SPEED)); last = now; }
      raf = requestAnimationFrame(frame);
    };
    paint(0);
    fontsReady().then(() => { if (!stopped) raf = requestAnimationFrame(frame); });
    return () => { stopped = true; cancelAnimationFrame(raf); };
  }, []);

  const open = phase === 'box' || phase === 'fade';
  return (
    <motion.div className="sp" data-study={id} aria-hidden="true" style={{ background: EDGE[group(id)] }}
      initial={{ opacity: 1 }} animate={{ opacity: phase === 'fade' ? 0 : 1 }} transition={{ duration: 0.3, ease: 'easeOut' }}>
      <canvas ref={cv} className="sp-canvas" />
      {!lite && (
        // the box: a glass panel that pops in at the centre and opens out to uncover the app
        <motion.div className="sp-box" style={{ '--a': '#00D9FF', '--b': '#8570FF' }}
          initial={{ opacity: 0, scale: 0.15, borderRadius: 40 }}
          animate={open ? { opacity: 1, scale: 1.15, borderRadius: 0 } : { opacity: 0, scale: 0.15, borderRadius: 40 }}
          transition={{ opacity: { duration: 0.08 }, scale: { duration: 0.38, ease: EASE }, borderRadius: { duration: 0.38, ease: EASE } }} />
      )}
    </motion.div>
  );
}
