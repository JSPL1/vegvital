import { motion } from 'framer-motion';

const S = { width: 22, height: 22, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true };

export const NAV_ICONS = {
  home: <svg {...S}><circle cx="12" cy="12" r="8.5" /><circle cx="12" cy="12" r="3.2" fill="currentColor" stroke="none" /></svg>,
  food: <svg {...S}><path d="M4 3v7a3 3 0 0 0 6 0V3M7 3v18" /><path d="M17 21V3c-2.2 1.3-3.5 4-3.5 7.5 0 2 1.2 3 3.5 3" /></svg>,
  history: <svg {...S}><rect x="3.5" y="5" width="17" height="15.5" rx="3" /><path d="M8 3v4M16 3v4M3.5 10h17" /><circle cx="9" cy="14.5" r="1" fill="currentColor" /><circle cx="15" cy="14.5" r="1" fill="currentColor" /></svg>,
  move: <svg {...S}><path d="M13 2 4.5 13.5H11L10 22l8.5-11.5H13L13 2Z" /></svg>,
  insights: <svg {...S}><path d="M4 20V11M10 20V5M16 20v-7M21 20H3" /></svg>,
};

/** Sun-and-moon toggle: the sun's rays fold away and a shadow slides in to make the moon. */
export function SunMoon({ light }) {
  return (
    <svg {...S} viewBox="0 0 24 24">
      <mask id="sm-mask">
        <rect x="0" y="0" width="24" height="24" fill="#fff" />
        <motion.circle r="6" fill="#000" initial={false} animate={{ cx: light ? 30 : 16, cy: light ? -6 : 8 }} transition={{ type: 'spring', stiffness: 260, damping: 22 }} />
      </mask>
      <motion.circle cx="12" cy="12" fill="currentColor" stroke="none" mask="url(#sm-mask)" initial={false} animate={{ r: light ? 4.6 : 7.6 }} transition={{ type: 'spring', stiffness: 260, damping: 22 }} />
      <motion.g initial={false} animate={{ opacity: light ? 1 : 0, rotate: light ? 0 : -60, scale: light ? 1 : 0.5 }} style={{ originX: '12px', originY: '12px' }} transition={{ duration: 0.45 }}>
        {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => (
          <line key={a} x1="12" y1="2.2" x2="12" y2="4.2" transform={`rotate(${a} 12 12)`} />
        ))}
      </motion.g>
    </svg>
  );
}
