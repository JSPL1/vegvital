// When the on-screen keyboard opens, bring the field you are typing in to the middle of the space
// that is left (between the top of the screen and the keyboard), so it never slides up under the
// status bar or hides behind the keyboard.
const TYPING = 'input:not([type=checkbox]):not([type=radio]):not([type=range]):not([type=file]), textarea, select, [contenteditable=true]';

function centre(el) {
  if (!el || !el.isConnected || document.activeElement !== el) return;
  const vv = window.visualViewport;
  const top = vv ? vv.offsetTop : 0;
  const h = vv ? vv.height : window.innerHeight;
  const r = el.getBoundingClientRect();
  const want = top + h / 2 - r.height / 2; // where the field's top should be
  if (Math.abs(r.top - want) < 24 && r.top > top + 40 && r.bottom < top + h - 8) return;
  el.scrollIntoView({ block: 'center', behavior: 'smooth' });
}

export function keepFieldInView() {
  let timer = 0;
  document.addEventListener('focusin', (e) => {
    const el = e.target;
    if (!(el instanceof Element) || !el.matches(TYPING)) return;
    clearTimeout(timer);
    // once now, and again when the keyboard has finished opening and the screen has resized
    timer = setTimeout(() => centre(el), 60);
    setTimeout(() => centre(el), 420);
  });
  window.visualViewport?.addEventListener('resize', () => {
    const el = document.activeElement;
    if (el instanceof Element && el.matches(TYPING)) setTimeout(() => centre(el), 30);
  });
}
