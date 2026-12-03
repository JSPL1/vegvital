// Lite mode for slower phones: no moving background, lighter shadows and no looping animations,
// so scrolling stays smooth. "auto" turns it on for phones with 4 GB RAM or less, or 4 cores or less.
export function liteMode(profile) {
  const mode = profile?.perf || 'auto';
  if (mode === 'lite') return true;
  if (mode === 'full') return false;
  if (typeof navigator === 'undefined') return false;
  const mem = navigator.deviceMemory, cores = navigator.hardwareConcurrency;
  return (!!mem && mem <= 4) || (!!cores && cores <= 4);
}
