import { useEffect, useId, useRef, useState } from 'react';
import { motion, AnimatePresence, animate, useMotionValue, useTransform, useInView, useReducedMotion } from 'framer-motion';
import { Haptics, ImpactStyle } from '@capacitor/haptics';

export const tap = () => { try { Haptics.impact({ style: ImpactStyle.Light }); } catch { /* web */ } };

// Spring presets (press 100–150 ms, recover 200–300 ms)
export const PRESS = { type: 'spring', stiffness: 700, damping: 30, mass: 0.6 };
export const RECOVER = { type: 'spring', stiffness: 380, damping: 24 };

/** True while the element is on screen and the user allows motion: gate looping animations with it. */
export function useLive(ref) {
  const inView = useInView(ref, { margin: '80px' });
  const reduced = useReducedMotion();
  return inView && !reduced;
}

export function CountUp({ value, decimals = 0, duration = 1.1, suffix = '' }) {
  const mv = useMotionValue(0);
  const [text, setText] = useState('0');
  const reduced = useReducedMotion();
  useEffect(() => {
    const c = animate(mv, value || 0, { duration: reduced ? 0 : duration, ease: [0.16, 1, 0.3, 1] });
    const unsub = mv.on('change', (v) => setText(v.toFixed(decimals)));
    return () => { c.stop(); unsub(); };
  }, [value]);
  return <>{Number(text).toLocaleString(undefined, { minimumFractionDigits: decimals, maximumFractionDigits: decimals })}{suffix}</>;
}

/** Progress ring with a recessed track and a glossy tube. */
export function Ring({ size = 120, stroke = 12, value = 0, max = 1, colors = ['#00f5a0', '#00d9f5'], children, id, delay = 0 }) {
  const r = (size - stroke) / 2;
  const pct = Math.max(0, Math.min(1.0001, max ? value / max : 0));
  const gid = `g-${id || colors.join('').replace(/#/g, '')}`;
  return (
    <div className="ring" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <defs>
          <linearGradient id={gid} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor={colors[0]} />
            <stop offset="100%" stopColor={colors[1]} />
          </linearGradient>
        </defs>
        <circle cx={size / 2} cy={size / 2} r={r} strokeWidth={stroke} fill="none" className="ring-track" />
        <circle cx={size / 2} cy={size / 2} r={r} strokeWidth={stroke} fill="none" className="ring-track-shade" />
        <motion.circle
          cx={size / 2} cy={size / 2} r={r} fill="none"
          stroke={`url(#${gid})`} strokeWidth={stroke} strokeLinecap="round"
          className="ring-fill"
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
          initial={{ pathLength: 0 }}
          animate={{ pathLength: Math.min(pct, 1) }}
          transition={{ duration: 1.4, delay, ease: [0.16, 1, 0.3, 1] }}
        />
        {pct > 0.01 && (
          <motion.circle
            cx={size / 2} cy={size / 2} r={r - stroke * 0.18} fill="none"
            stroke="#fff" strokeOpacity="0.45" strokeWidth={Math.max(1.5, stroke * 0.22)} strokeLinecap="round"
            transform={`rotate(-90 ${size / 2} ${size / 2})`}
            initial={{ pathLength: 0 }} animate={{ pathLength: Math.min(pct, 1) * 0.96 }}
            transition={{ duration: 1.4, delay, ease: [0.16, 1, 0.3, 1] }}
          />
        )}
      </svg>
      <div className="ring-center">{children}</div>
    </div>
  );
}

/**
 * 3D instrument gauge: metallic casing, recessed track, liquid tube, a highlight that travels along
 * the tube, and tick marks. Turns to warning colours when over the limit.
 */
export function Gauge({ size = 180, stroke = 16, value = 0, max = 1, colors = ['#00D9FF', '#00D99A'], warn = ['#FFB340', '#FF4D6D'], over = false, children, id = 'gauge', delay = 0, ticks = 48 }) {
  const ref = useRef(null);
  const live = useLive(ref);
  const uid = useId().replace(/:/g, '');
  const c = size / 2;
  const casing = c - 2;
  const r = c - stroke / 2 - 12;
  const pct = Math.max(0, Math.min(1, max ? value / max : 0));
  const col = over ? warn : colors;
  const g = (n) => `${id}-${uid}-${n}`;
  return (
    <div className="gauge" ref={ref} style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        <defs>
          <linearGradient id={g('case')} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" style={{ stopColor: 'var(--metal-hi)' }} />
            <stop offset="0.45" style={{ stopColor: 'var(--metal-mid)' }} />
            <stop offset="1" style={{ stopColor: 'var(--metal-lo)' }} />
          </linearGradient>
          <linearGradient id={g('bevel')} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#fff" stopOpacity="0.9" />
            <stop offset="0.5" stopColor="#fff" stopOpacity="0" />
            <stop offset="1" style={{ stopColor: 'var(--shade)' }} stopOpacity="0.8" />
          </linearGradient>
          <radialGradient id={g('face')} cx="0.38" cy="0.32" r="0.8">
            <stop offset="0" style={{ stopColor: 'var(--face-hi)' }} />
            <stop offset="1" style={{ stopColor: 'var(--face-lo)' }} />
          </radialGradient>
          <linearGradient id={g('tube')} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor={col[0]} />
            <stop offset="1" stopColor={col[1]} />
          </linearGradient>
          <linearGradient id={g('recess')} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" style={{ stopColor: 'var(--recess-dark)' }} />
            <stop offset="1" style={{ stopColor: 'var(--recess-light)' }} />
          </linearGradient>
          <filter id={g('glow')} x="-30%" y="-30%" width="160%" height="160%">
            <feGaussianBlur stdDeviation="2.4" result="b" />
            <feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge>
          </filter>
        </defs>
        {/* casing + bevel */}
        <circle cx={c} cy={c} r={casing} fill={`url(#${g('case')})`} />
        <circle cx={c} cy={c} r={casing - 1} fill="none" stroke={`url(#${g('bevel')})`} strokeWidth="2" />
        {/* ticks */}
        {[...Array(ticks)].map((_, i) => {
          const a = (i / ticks) * Math.PI * 2 - Math.PI / 2;
          const r1 = casing - 4, r2 = casing - (i % 4 === 0 ? 9 : 6.5);
          return <line key={i} x1={c + r1 * Math.cos(a)} y1={c + r1 * Math.sin(a)} x2={c + r2 * Math.cos(a)} y2={c + r2 * Math.sin(a)} className="gauge-tick" strokeWidth={i % 4 === 0 ? 1.6 : 1} />;
        })}
        {/* recessed track */}
        <circle cx={c} cy={c} r={r} fill="none" stroke={`url(#${g('recess')})`} strokeWidth={stroke + 5} />
        <circle cx={c} cy={c} r={r} fill="none" className="gauge-track" strokeWidth={stroke} />
        {/* inner ceramic face */}
        <circle cx={c} cy={c} r={r - stroke / 2 - 4} fill={`url(#${g('face')})`} className="gauge-face" />
        {/* liquid tube */}
        <motion.circle cx={c} cy={c} r={r} fill="none" stroke={`url(#${g('tube')})`} strokeWidth={stroke} strokeLinecap="round"
          transform={`rotate(-90 ${c} ${c})`} filter={`url(#${g('glow')})`}
          initial={{ pathLength: 0 }} animate={{ pathLength: pct }} transition={{ duration: 1.5, delay, ease: [0.16, 1, 0.3, 1] }} />
        {/* gloss on the tube */}
        {pct > 0.01 && (
          <motion.circle cx={c} cy={c} r={r - stroke * 0.2} fill="none" stroke="#fff" strokeOpacity="0.5" strokeWidth={stroke * 0.22} strokeLinecap="round"
            transform={`rotate(-90 ${c} ${c})`} initial={{ pathLength: 0 }} animate={{ pathLength: pct * 0.97 }} transition={{ duration: 1.5, delay, ease: [0.16, 1, 0.3, 1] }} />
        )}
        {/* travelling highlight */}
        {pct > 0.04 && live && (
          <motion.circle cx={c} cy={c} r={r} fill="none" stroke="#fff" strokeOpacity="0.85" strokeWidth={stroke * 0.55} strokeLinecap="round"
            pathLength="1" strokeDasharray={`0.035 1`} transform={`rotate(-90 ${c} ${c})`}
            initial={{ strokeDashoffset: 0 }} animate={{ strokeDashoffset: [0, -Math.max(0, pct - 0.035)] }}
            transition={{ duration: 2.6, repeat: Infinity, repeatDelay: 1.2, ease: 'easeInOut', delay: delay + 1.5 }} />
        )}
      </svg>
      <div className="gauge-center">{children}</div>
    </div>
  );
}

/** Glass tube with a liquid gradient fill (macros, work, progress). */
export function Bar({ value, max, colors = ['#00f5a0', '#00d9f5'], height = 10, delay = 0 }) {
  const pct = Math.max(0, Math.min(1, max ? value / max : 0));
  return (
    <div className="bar tube" style={{ height }}>
      <motion.div
        className="bar-fill"
        style={{ background: `linear-gradient(90deg, ${colors[0]}, ${colors[1]})` }}
        initial={{ width: 0 }}
        animate={{ width: `${pct * 100}%` }}
        transition={{ duration: 1.1, delay, ease: [0.16, 1, 0.3, 1] }}
      />
    </div>
  );
}

export const stagger = {
  hidden: {},
  show: { transition: { staggerChildren: 0.05, delayChildren: 0.04 } },
};
export const rise = {
  hidden: { opacity: 0, y: 20, scale: 0.98 },
  show: { opacity: 1, y: 0, scale: 1, transition: { type: 'spring', stiffness: 260, damping: 24 } },
};

export function Card({ children, className = '', onClick, style, glow }) {
  return (
    <motion.div
      variants={rise}
      className={`card ${className} ${onClick ? 'clickable' : ''}`}
      style={{ ...style, ...(glow ? { '--glow': glow } : {}) }}
      whileTap={onClick ? { scale: 0.975, transition: PRESS } : undefined}
      transition={RECOVER}
      onClick={onClick ? () => { tap(); onClick(); } : undefined}
    >
      {children}
    </motion.div>
  );
}

export function Sheet({ open, onClose, children, title }) {
  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div className="backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} />
          <motion.div
            className="sheet"
            initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }}
            transition={{ type: 'spring', stiffness: 320, damping: 34 }}
            drag="y" dragConstraints={{ top: 0, bottom: 0 }} dragElastic={{ top: 0, bottom: 0.6 }}
            onDragEnd={(_, i) => { if (i.offset.y > 120 || i.velocity.y > 600) onClose(); }}
          >
            <div className="sheet-handle" />
            {title && <h2 className="sheet-title">{title}</h2>}
            <div className="sheet-body">{children}</div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}

export function Pill({ children, color = '#00f5a0' }) {
  return <span className="pill" style={{ '--c': color }}>{children}</span>;
}

export function Button({ children, onClick, variant = 'primary', className = '', disabled, style, type }) {
  return (
    <motion.button
      type={type || 'button'}
      className={`btn btn-${variant} ${className}`}
      whileTap={{ scale: 0.95, y: 1, transition: PRESS }}
      transition={RECOVER}
      disabled={disabled}
      style={style}
      onClick={(e) => { tap(); onClick?.(e); }}
    >
      {children}
    </motion.button>
  );
}

/** 3D switch: a recessed slot with a raised knob. */
export function Switch({ on, onChange, label }) {
  return (
    <button type="button" role="switch" aria-checked={!!on} aria-label={label} className={`switch ${on ? 'on' : ''}`} onClick={(e) => { e.stopPropagation(); tap(); onChange?.(!on); }}>
      <motion.i layout transition={{ type: 'spring', stiffness: 500, damping: 30 }} />
    </button>
  );
}

/** Segmented control with a raised sliding pill. */
export function Seg({ value, options, onChange, id, className = '' }) {
  return (
    <div className={`seg ${className}`}>
      {options.map(([k, l]) => (
        <button key={k} type="button" className={value === k ? 'on' : ''} onClick={() => { tap(); onChange(k); }}>
          {value === k && <motion.div layoutId={`seg-${id}`} className="seg-pill" transition={{ type: 'spring', stiffness: 420, damping: 32 }} />}
          <span>{l}</span>
        </button>
      ))}
    </div>
  );
}

export function Toast({ msg }) {
  return (
    <AnimatePresence>
      {msg && (
        <motion.div className="toast" initial={{ y: -80, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -80, opacity: 0 }}>
          {msg}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/** 3D water glass: waves, rising bubbles, and a splash each time a glass is added. */
export function WaterGlass({ value, max }) {
  const ref = useRef(null);
  const live = useLive(ref);
  const uid = useId().replace(/:/g, '');
  const pct = Math.min(1, value / max);
  const y = 110 - pct * 100;
  const prev = useRef(value);
  const [splash, setSplash] = useState(0);
  useEffect(() => { if (value > prev.current) setSplash((s) => s + 1); prev.current = value; }, [value]);
  return (
    <svg viewBox="0 0 80 120" className="glass" ref={ref} aria-hidden="true">
      <defs>
        <clipPath id={`gc-${uid}`}><path d="M10 8 L70 8 L63 112 L17 112 Z" /></clipPath>
        <linearGradient id={`wg-${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#00D9FF" /><stop offset="1" stopColor="#0066FF" />
        </linearGradient>
        <linearGradient id={`gl-${uid}`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#fff" stopOpacity="0.55" /><stop offset="0.25" stopColor="#fff" stopOpacity="0.05" />
          <stop offset="0.8" stopColor="#fff" stopOpacity="0" /><stop offset="1" stopColor="#fff" stopOpacity="0.3" />
        </linearGradient>
      </defs>
      <path d="M10 8 L70 8 L63 112 L17 112 Z" className="glass-body" />
      <g clipPath={`url(#gc-${uid})`}>
        <motion.g initial={{ y: 110 }} animate={{ y }} transition={{ type: 'spring', stiffness: 60, damping: 14 }}>
          <motion.path d="M-80 0 Q -60 -7 -40 0 T 0 0 T 40 0 T 80 0 T 120 0 T 160 0 V 130 H -80 Z" fill={`url(#wg-${uid})`} opacity="0.92"
            animate={live ? { x: [0, 80] } : { x: 0 }} transition={{ repeat: Infinity, duration: 2.4, ease: 'linear' }} />
          <motion.path d="M-80 3 Q -60 -4 -40 3 T 0 3 T 40 3 T 80 3 T 120 3 T 160 3 V 130 H -80 Z" fill="#ffffff" opacity="0.2"
            animate={live ? { x: [80, 0] } : { x: 0 }} transition={{ repeat: Infinity, duration: 3.2, ease: 'linear' }} />
        </motion.g>
        {live && pct > 0.05 && [0, 1, 2, 3].map((i) => (
          <motion.circle key={i} cx={24 + i * 10} r={1.4 + (i % 2)} fill="#fff" fillOpacity="0.7"
            initial={{ cy: 112, opacity: 0 }} animate={{ cy: [112, y + 6], opacity: [0, 0.8, 0] }}
            transition={{ duration: 2.2 + i * 0.4, repeat: Infinity, delay: i * 0.7, ease: 'easeOut' }} />
        ))}
      </g>
      <path d="M10 8 L70 8 L63 112 L17 112 Z" fill={`url(#gl-${uid})`} />
      <path d="M10 8 L70 8 L63 112 L17 112 Z" fill="none" className="glass-rim" strokeWidth="2.5" strokeLinejoin="round" />
      <AnimatePresence>
        {splash > 0 && (
          <motion.g key={splash} initial={{ opacity: 1 }} animate={{ opacity: 0 }} transition={{ duration: 0.9 }}>
            {[-14, -6, 4, 12].map((dx, i) => (
              <motion.circle key={i} r={2.2} fill="#00D9FF" initial={{ cx: 40, cy: y + 2 }} animate={{ cx: 40 + dx, cy: [y + 2, y - 14 - (i % 2) * 6, y + 2] }} transition={{ duration: 0.8, ease: 'easeOut' }} />
            ))}
          </motion.g>
        )}
      </AnimatePresence>
    </svg>
  );
}

/** Metallic camera shutter with a lens; the aperture blades close when pressed. */
export function Shutter({ onClick, label = 'Take a food photo' }) {
  const [down, setDown] = useState(false);
  const blades = [...Array(6)];
  return (
    <motion.button className="shutter" aria-label={label} onClick={onClick}
      onPointerDown={() => setDown(true)} onPointerUp={() => setDown(false)} onPointerLeave={() => setDown(false)}
      whileTap={{ scale: 0.9, y: 2, transition: PRESS }} transition={RECOVER}>
      <span className="shutter-ring" />
      <svg viewBox="0 0 60 60" className="shutter-lens" aria-hidden="true">
        <defs>
          <radialGradient id="lensG" cx="0.4" cy="0.35" r="0.7">
            <stop offset="0" stopColor="#3a6fd8" /><stop offset="0.55" stopColor="#0b1d3d" /><stop offset="1" stopColor="#02060f" />
          </radialGradient>
        </defs>
        <circle cx="30" cy="30" r="22" fill="url(#lensG)" />
        <motion.g animate={{ rotate: down ? 50 : 0 }} transition={down ? PRESS : RECOVER} style={{ originX: '30px', originY: '30px' }}>
          {blades.map((_, i) => (
            <motion.path key={i} d="M30 8 L44 20 L30 24 Z" fill="#1d2b44" stroke="#5b7bb0" strokeWidth="0.6"
              transform={`rotate(${i * 60} 30 30)`} animate={{ opacity: down ? 1 : 0.55 }} />
          ))}
        </motion.g>
        <motion.circle cx="30" cy="30" fill="#00D9FF" animate={{ r: down ? 2.5 : 6.5 }} transition={down ? PRESS : RECOVER} opacity="0.9" />
        <circle cx="23" cy="22" r="3.2" fill="#fff" opacity="0.55" />
      </svg>
    </motion.button>
  );
}

/** Night scene: moon and twinkling stars (sleep tile). */
export function MoonScene() {
  const ref = useRef(null);
  const live = useLive(ref);
  const stars = [[12, 10, 1.6], [70, 8, 1.2], [84, 26, 1.8], [30, 30, 1], [58, 34, 1.3], [92, 6, 1], [6, 34, 1.2]];
  return (
    <div className="moon-scene" ref={ref}>
      <svg viewBox="0 0 100 46" aria-hidden="true">
        {stars.map(([x, y, r], i) => (
          <motion.circle key={i} cx={x} cy={y} r={r} className="star" animate={live ? { opacity: [0.25, 1, 0.25] } : { opacity: 0.7 }} transition={{ duration: 2 + (i % 3), repeat: Infinity, delay: i * 0.35 }} />
        ))}
      </svg>
      <motion.div className="moon" animate={live ? { rotate: [-8, 8, -8], y: [0, -2, 0] } : {}} transition={{ duration: 6, repeat: Infinity }}>🌙</motion.div>
      {live && [0, 1, 2].map((i) => (
        <motion.span key={i} className="zzz" initial={{ opacity: 0, y: 0, x: 0 }} animate={{ opacity: [0, 1, 0], y: -22, x: 12 }} transition={{ duration: 2.4, delay: i * 0.8, repeat: Infinity }}>z</motion.span>
      ))}
    </div>
  );
}

export function Sparkline({ data, color = '#00f5a0', height = 40 }) {
  const w = 120;
  const max = Math.max(...data, 1);
  const pts = data.map((v, i) => [(i / Math.max(1, data.length - 1)) * w, height - (v / max) * (height - 4) - 2]);
  const d = pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(' ');
  return (
    <svg viewBox={`0 0 ${w} ${height}`} className="spark" preserveAspectRatio="none">
      <motion.path d={d} fill="none" stroke={color} strokeWidth="2.5" strokeLinecap="round"
        initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 1.2 }} />
    </svg>
  );
}

export function useNow(ms = 30000) {
  const [now, setNow] = useState(new Date());
  useEffect(() => { const t = setInterval(() => setNow(new Date()), ms); return () => clearInterval(t); }, [ms]);
  return now;
}

export { motion, AnimatePresence, useTransform };

/**
 * A whole-number field (age, height, weight). Keeps what you type as text, so clearing it does not turn
 * into "0" and typing 80 never reads "080"; leading zeros are dropped. Saves only real numbers.
 */
export function NumField({ value, onChange, max = 999, decimal = false, className = 'input', ...rest }) {
  const [text, setText] = useState(value ? String(value) : '');
  const focused = useRef(false);
  useEffect(() => { if (!focused.current) setText(value ? String(value) : ''); }, [value]);
  return (
    <input {...rest} className={className} type="text" inputMode={decimal ? 'decimal' : 'numeric'} autoComplete="off" value={text}
      onFocus={(e) => { focused.current = true; rest.onFocus?.(e); }}
      onBlur={(e) => { focused.current = false; setText(value ? String(value) : ''); rest.onBlur?.(e); }}
      onChange={(e) => {
        let t = e.target.value.replace(decimal ? /[^\d.]/g : /\D/g, '').replace(/^0+(?=\d)/, '');
        if (decimal) { const [i, ...d] = t.split('.'); t = i.slice(0, String(max).length) + (d.length ? '.' + d.join('').slice(0, 1) : ''); }
        else t = t.replace(/^0+/, '').slice(0, String(max).length);
        setText(t);
        if (Number(t) > 0) onChange(Math.min(max, Number(t)));
      }} />
  );
}
