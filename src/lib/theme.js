// Theme: dark | light | system. Stored on the phone (it is a display choice, not health data).
import { useSyncExternalStore } from 'react';

const KEY = 'vegvital-theme';
const listeners = new Set();
let mode = (() => { try { return localStorage.getItem(KEY) || 'system'; } catch { return 'system'; } })();
const mq = typeof window !== 'undefined' && window.matchMedia ? window.matchMedia('(prefers-color-scheme: light)') : null;

export const resolved = () => (mode === 'system' ? (mq?.matches ? 'light' : 'dark') : mode);

function apply(animate) {
  const root = document.documentElement;
  const t = resolved();
  if (animate && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    root.classList.add('theme-anim');
    clearTimeout(apply.t);
    apply.t = setTimeout(() => root.classList.remove('theme-anim'), 650);
  }
  root.dataset.theme = t;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', t === 'light' ? '#E2E8F0' : '#070b14');
  listeners.forEach((l) => l());
}

export function setTheme(next) {
  mode = next;
  try { localStorage.setItem(KEY, next); } catch { /* ignore */ }
  // a 500 ms cross-fade between themes where the WebView supports view transitions
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (document.startViewTransition && !reduced) document.startViewTransition(() => apply(false));
  else apply(true);
}

/** Quick toggle from the dock: flips between dark and light. */
export const toggleTheme = () => setTheme(resolved() === 'light' ? 'dark' : 'light');

export function initTheme() {
  apply(false);
  mq?.addEventListener?.('change', () => { if (mode === 'system') apply(true); });
}

export function useTheme() {
  const t = useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, () => `${mode}|${resolved()}`);
  const [m, r] = t.split('|');
  return { mode: m, theme: r };
}
