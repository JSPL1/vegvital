// Opening animation: about 2 seconds, one of 30 styles picked at random on every app start (never the
// same one twice in a row). Each style = a logo entrance x a backdrop, in its own colourway. It ends
// with a glass "box" opening out from the centre, which uncovers the app (the cards then open in turn).
// Lite mode / reduced motion: a short, simple fade instead.
import { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';

const BACKDROPS = ['orbs', 'rings', 'burst', 'aurora', 'grid'];
const MOTIONS = ['pop', 'spin', 'draw', 'letters', 'flip', 'focus'];
const PALETTES = [
  ['#00D9FF', '#8570FF', '#FF4081'], // iridescent
  ['#00D99A', '#00D9FF', '#B6FF5C'], // fresh
  ['#FFB340', '#FF4D6D', '#8570FF'], // sunset
  ['#5CF2C0', '#2EA8FF', '#A98BFF'], // ocean
  ['#FF7AA8', '#FFD166', '#00D99A'], // candy
  ['#B3A6FF', '#6BEBFF', '#FFFFFF'], // pearl
];

/** The 30 opening styles. */
export const SPLASH_STYLES = Array.from({ length: 30 }, (_, i) => ({
  id: i + 1,
  backdrop: BACKDROPS[i % BACKDROPS.length],
  motion: MOTIONS[Math.floor(i / BACKDROPS.length)],
  palette: PALETTES[(i + Math.floor(i / BACKDROPS.length)) % PALETTES.length],
}));

const LAST_KEY = 'vv-splash-last';

function pickStyle() {
  // ?splash=12 shows a given style (for previews)
  const forced = Number((typeof location !== 'undefined' && location.search.match(/splash=(\d+)/)) ? location.search.match(/splash=(\d+)/)[1] : 0);
  if (forced >= 1 && forced <= SPLASH_STYLES.length) return SPLASH_STYLES[forced - 1];
  let last = -1;
  try { last = Number(localStorage.getItem(LAST_KEY) ?? -1); } catch { /* ignore */ }
  let i = Math.floor(Math.random() * SPLASH_STYLES.length);
  if (i === last) i = (i + 1 + Math.floor(Math.random() * (SPLASH_STYLES.length - 1))) % SPLASH_STYLES.length;
  try { localStorage.setItem(LAST_KEY, String(i)); } catch { /* ignore */ }
  return SPLASH_STYLES[i];
}

const EASE = [0.22, 1, 0.36, 1];
const WORD = 'VegVital';

function Mark({ style, draw }) {
  const [a, b, c] = style.palette;
  return (
    <svg className="sp-mark" viewBox="0 0 64 64" aria-hidden="true">
      <defs>
        <linearGradient id="sp-g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={a} /><stop offset=".55" stopColor={b} /><stop offset="1" stopColor={c} />
        </linearGradient>
      </defs>
      <motion.circle cx="32" cy="32" r="29" fill="none" stroke="url(#sp-g)" strokeWidth="3"
        initial={{ pathLength: draw ? 0 : 1, opacity: draw ? 1 : 0.9 }} animate={{ pathLength: 1, opacity: 1 }} transition={{ duration: 0.9, ease: EASE }} />
      <motion.path d="M32 14C22 19 17 29 20 44c12 1 23-7 26-26-5-2.5-9.5-3.6-14-4z" fill="url(#sp-g)"
        initial={draw ? { pathLength: 0, fillOpacity: 0 } : { scale: 0.6, opacity: 0 }}
        animate={draw ? { pathLength: 1, fillOpacity: 1 } : { scale: 1, opacity: 1 }}
        stroke="url(#sp-g)" strokeWidth={draw ? 1.5 : 0}
        style={{ transformOrigin: '32px 32px' }}
        transition={{ duration: draw ? 1 : 0.6, delay: draw ? 0.2 : 0.15, ease: EASE }} />
      <motion.path d="M23 41L39 24" stroke="rgba(6,12,24,.55)" strokeWidth="2.2" strokeLinecap="round" fill="none"
        initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.5, delay: draw ? 0.9 : 0.45, ease: EASE }} />
    </svg>
  );
}

function Logo({ style }) {
  const m = style.motion;
  const wrap = {
    pop: { initial: { scale: 0.3, opacity: 0 }, animate: { scale: 1, opacity: 1 }, transition: { type: 'spring', stiffness: 260, damping: 13 } },
    spin: { initial: { rotate: -200, scale: 0.4, opacity: 0 }, animate: { rotate: 0, scale: 1, opacity: 1 }, transition: { duration: 0.9, ease: EASE } },
    draw: { initial: { opacity: 1 }, animate: { opacity: 1 }, transition: { duration: 0.1 } },
    letters: { initial: { y: 20, opacity: 0 }, animate: { y: 0, opacity: 1 }, transition: { duration: 0.6, ease: EASE } },
    flip: { initial: { rotateY: 90, opacity: 0 }, animate: { rotateY: 0, opacity: 1 }, transition: { duration: 0.8, ease: EASE } },
    focus: { initial: { scale: 1.8, opacity: 0, filter: 'blur(14px)' }, animate: { scale: 1, opacity: 1, filter: 'blur(0px)' }, transition: { duration: 0.85, ease: EASE } },
  }[m];
  return (
    <div className="sp-logo" style={{ perspective: 600 }}>
      <motion.div className="sp-mark-wrap" {...wrap}><Mark style={style} draw={m === 'draw'} /></motion.div>
      <div className="sp-word" aria-label={WORD}>
        {m === 'letters'
          ? WORD.split('').map((ch, i) => (
            <motion.span key={i} initial={{ y: 26, opacity: 0, rotateX: -80 }} animate={{ y: 0, opacity: 1, rotateX: 0 }} transition={{ duration: 0.5, delay: 0.25 + i * 0.06, ease: EASE }}>{ch}</motion.span>
          ))
          : <motion.span initial={{ opacity: 0, y: 10, letterSpacing: '0.4em' }} animate={{ opacity: 1, y: 0, letterSpacing: '0.02em' }} transition={{ duration: 0.8, delay: 0.35, ease: EASE }}>{WORD}</motion.span>}
      </div>
      <motion.div className="sp-tag" initial={{ opacity: 0 }} animate={{ opacity: 0.75 }} transition={{ duration: 0.6, delay: 0.85 }}>Eat well · Move well · Sleep well</motion.div>
    </div>
  );
}

function Backdrop({ style }) {
  const [a, b, c] = style.palette;
  switch (style.backdrop) {
    case 'orbs':
      return (
        <div className="sp-bg">
          {[[a, -30, -20], [b, 30, 10], [c, -10, 30]].map(([col, x, y], i) => (
            <motion.i key={i} className="sp-orb" style={{ background: col }}
              initial={{ x: `${x}vw`, y: `${y}vh`, scale: 0.6, opacity: 0 }}
              animate={{ x: `${-x / 2}vw`, y: `${-y / 2}vh`, scale: 1.1, opacity: 0.55 }}
              transition={{ duration: 2, ease: 'easeInOut' }} />
          ))}
        </div>
      );
    case 'rings':
      return (
        <div className="sp-bg sp-center">
          {[0, 1, 2, 3].map((i) => (
            <motion.i key={i} className="sp-ring" style={{ borderColor: [a, b, c, a][i] }}
              initial={{ scale: 0.2, opacity: 0.9 }} animate={{ scale: 3.2, opacity: 0 }}
              transition={{ duration: 1.6, delay: i * 0.28, ease: 'easeOut' }} />
          ))}
        </div>
      );
    case 'burst':
      return (
        <div className="sp-bg sp-center">
          {Array.from({ length: 16 }, (_, i) => {
            const ang = (i / 16) * Math.PI * 2;
            const r = 38 + (i % 3) * 8;
            return (
              <motion.i key={i} className="sp-dot" style={{ background: [a, b, c][i % 3] }}
                initial={{ x: 0, y: 0, scale: 0, opacity: 1 }}
                animate={{ x: `${Math.cos(ang) * r}vw`, y: `${Math.sin(ang) * r}vh`, scale: [0, 1.3, 0.6], opacity: [1, 1, 0] }}
                transition={{ duration: 1.5, delay: 0.25, ease: 'easeOut' }} />
            );
          })}
        </div>
      );
    case 'aurora':
      return (
        <div className="sp-bg">
          <motion.i className="sp-aurora" style={{ background: `conic-gradient(from 0deg at 50% 50%, ${a}, ${b}, ${c}, ${a})` }}
            initial={{ rotate: -40, scale: 1.4, opacity: 0 }} animate={{ rotate: 40, scale: 1.7, opacity: 0.4 }} transition={{ duration: 2, ease: 'easeInOut' }} />
        </div>
      );
    default: // grid
      return (
        <div className="sp-bg">
          <div className="sp-grid" style={{ '--g': b }} />
          <motion.i className="sp-scan" style={{ background: `linear-gradient(180deg, transparent, ${a}, transparent)` }}
            initial={{ top: '-10%' }} animate={{ top: '110%' }} transition={{ duration: 1.6, ease: 'easeInOut' }} />
        </div>
      );
  }
}

/**
 * onReveal: called when the box starts opening (mount the app underneath now).
 * onDone: called when the splash is gone.
 * Timeline (full): logo 0–1.35 s · logo leaves · box pops in 1.42 s and opens out · fade 1.7–2.0 s.
 */
export default function Splash({ lite, onReveal, onDone }) {
  const style = useMemo(pickStyle, []);
  const [phase, setPhase] = useState('in'); // in | out | box | fade
  useEffect(() => {
    const at = lite
      ? [[300, () => onReveal?.()], [380, () => setPhase('fade')], [700, () => onDone?.()]]
      : [[1350, () => setPhase('out')], [1420, () => setPhase('box')], [1500, () => onReveal?.()], [1700, () => setPhase('fade')], [2000, () => onDone?.()]];
    const ids = at.map(([ms, fn]) => setTimeout(fn, ms));
    return () => ids.forEach(clearTimeout);
  }, []);

  if (lite) {
    return (
      <motion.div className="sp" initial={{ opacity: 1 }} animate={{ opacity: phase === 'fade' ? 0 : 1 }} transition={{ duration: 0.3 }} aria-hidden="true">
        <div className="sp-logo"><div className="sp-mark-wrap"><Mark style={style} draw={false} /></div><div className="sp-word">{WORD}</div></div>
      </motion.div>
    );
  }

  const [a, b] = style.palette;
  const open = phase === 'box' || phase === 'fade';
  return (
    <motion.div className={`sp sp-${style.backdrop}`} data-style={style.id} aria-hidden="true"
      initial={{ opacity: 1 }} animate={{ opacity: phase === 'fade' ? 0 : 1 }} transition={{ duration: 0.3, ease: 'easeOut' }}>
      <Backdrop style={style} />
      <motion.div className="sp-stage" animate={phase === 'in' ? { opacity: 1, scale: 1 } : { opacity: 0, scale: 0.9 }} transition={{ duration: 0.18, ease: 'easeIn' }}>
        <Logo style={style} />
      </motion.div>
      {/* the box: a glass panel that pops in at the centre and opens out to uncover the app */}
      <motion.div className="sp-box" style={{ '--a': a, '--b': b }}
        initial={{ opacity: 0, scale: 0.15, borderRadius: 40 }}
        animate={open ? { opacity: 1, scale: 1.15, borderRadius: 0 } : { opacity: 0, scale: 0.15, borderRadius: 40 }}
        transition={{ opacity: { duration: 0.08 }, scale: { duration: 0.38, ease: EASE }, borderRadius: { duration: 0.38, ease: EASE } }} />
    </motion.div>
  );
}
