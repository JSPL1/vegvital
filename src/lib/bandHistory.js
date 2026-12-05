// Decodes the history a Da Halo / CORVEX band sends when its own app syncs (packets FD DA 10 len kind type …
// on the results channel). Layouts were matched value by value against Da Halo's own decoded sync:
//   07 05  id type start end         a sleep session (type 1 night, 2 nap); times in band seconds
//   07 06  id (stage hour minute)…   that session's stages: 0 awake, 1 light, 2 deep, 3 REM; the last entry is the wake time
//   02 09 / 0B / 19  n (value ts)…   measured heart rate / SpO₂ / stress (1-byte values)
//   02 0A            n (value ts)…   measured HRV (2-byte values)
//   02 0F / 11 / 2F  day page slots  timed heart rate / SpO₂ / stress, one byte per 5 minutes, 144 slots a page
//   02 10            day page slots  timed HRV, two bytes per 5 minutes, 72 slots a page
// Band seconds count the band's clock as if it were China time (UTC+8), so they are read as wall-clock time.
// Only real readings are kept; zero slots and out-of-range values are dropped.

const STAGE = ['awake', 'light', 'deep', 'rem'];
const LISTS = { 0x09: ['hr', 1], 0x0a: ['hrv', 2], 0x0b: ['spo2', 1], 0x19: ['stress', 1] };
const SERIES = { 0x0f: ['hr', 1], 0x10: ['hrv', 2], 0x11: ['spo2', 1], 0x2f: ['stress', 1] };
export const VALID = { hr: [30, 230], hrv: [1, 300], spo2: [70, 100], stress: [1, 100] };

const bytes = (hex) => {
  const b = new Uint8Array(hex.length >> 1);
  for (let i = 0; i < b.length; i++) b[i] = parseInt(hex.substr(i * 2, 2), 16);
  return b;
};
const u32 = (b, i) => (b[i] | (b[i + 1] << 8) | (b[i + 2] << 16) | (b[i + 3] << 24)) >>> 0;

/** Band seconds → epoch ms of the same wall-clock time on this phone. */
export function bandTime(sec) {
  const d = new Date((sec + 8 * 3600) * 1000);
  return +new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), d.getUTCHours(), d.getUTCMinutes(), d.getUTCSeconds());
}

const ok = (key, v) => v >= VALID[key][0] && v <= VALID[key][1];
const sane = (t, now) => t <= now + 5 * 60e3 && t > now - 14 * 86400e3;

// sleep sessions seen in this sync, by id: { type, start, end }
const sessions = new Map();

/**
 * Decodes one packet. Returns { points: [[key, at, value]], sleep } or null when the packet is not history.
 * sleep: { start, end, segs: [[startMs, endMs, stage]], stages: { awake, light, deep, rem } }
 */
export function decodeHistory(hex, now = Date.now()) {
  const b = bytes(hex);
  if (b.length < 7 || b[0] !== 0xfd || b[1] !== 0xda || b[2] !== 0x10) return null;
  const len = Math.min(b[3], b.length);
  const kind = b[4], type = b[5];
  const points = [];

  if (kind === 0x02 && LISTS[type]) {
    const [key, w] = LISTS[type];
    const n = b[6], size = w + 4;
    for (let i = 0; i < n && 7 + (i + 1) * size <= len; i++) {
      const o = 7 + i * size;
      const v = w === 2 ? b[o] | (b[o + 1] << 8) : b[o];
      const at = bandTime(u32(b, o + w));
      if (ok(key, v) && sane(at, now)) points.push([key, at, v]);
    }
    // on-demand measurements: these, not the background series, are what the band's own app shows as "current"
    return { points, measures: points };
  }

  if (kind === 0x02 && SERIES[type]) {
    const [key, w] = SERIES[type];
    const daysAgo = b[6], page = b[7];
    const per = 144 / w;
    const day = new Date(now); day.setHours(0, 0, 0, 0); day.setDate(day.getDate() - daysAgo);
    for (let i = 0; 8 + (i + 1) * w <= len; i++) {
      const o = 8 + i * w;
      const v = w === 2 ? b[o] | (b[o + 1] << 8) : b[o];
      if (!v || !ok(key, v)) continue;
      const slot = page * per + i;
      const d = new Date(day); d.setMinutes(slot * 5);
      const at = +d;
      if (sane(at, now)) points.push([key, at, v]);
    }
    return { points };
  }

  if (kind === 0x07 && type === 0x05 && len >= 16) {
    const start = bandTime(u32(b, 8)), end = bandTime(u32(b, 12));
    if (end > start && sane(end, now)) sessions.set(b[6], { type: b[7], start, end });
    return { points };
  }

  if (kind === 0x07 && type === 0x06 && len >= 13) {
    const marks = [];
    for (let o = 7; o + 3 <= len; o += 3) {
      const [st, h, m] = [b[o], b[o + 1], b[o + 2]];
      if (st > 3 || h > 23 || m > 59) return { points };
      marks.push([st, h * 60 + m]);
    }
    if (marks.length < 2) return { points };
    // place the clock times on real dates, walking back from the wake time
    const known = sessions.get(b[6]);
    const wakeMin = marks[marks.length - 1][1];
    const wake = new Date(known ? known.end : now);
    if (!known && wakeMin > wake.getHours() * 60 + wake.getMinutes()) wake.setDate(wake.getDate() - 1);
    wake.setHours(Math.floor(wakeMin / 60), wakeMin % 60, 0, 0);
    const times = [+wake];
    for (let i = marks.length - 2; i >= 0; i--) {
      const gap = (marks[i + 1][1] - marks[i][1] + 1440) % 1440;
      times.unshift(times[0] - gap * 60e3);
    }
    const segs = [];
    const stages = { awake: 0, light: 0, deep: 0, rem: 0 };
    for (let i = 0; i < marks.length - 1; i++) {
      if (times[i + 1] <= times[i]) continue;
      const stage = STAGE[marks[i][0]];
      segs.push([times[i], times[i + 1], stage]);
      stages[stage] += Math.round((times[i + 1] - times[i]) / 60e3);
    }
    if (!segs.length || !sane(times[times.length - 1], now)) return { points };
    return { points, sleep: { id: b[6], nap: known?.type === 2, start: times[0], end: times[times.length - 1], segs, stages } };
  }

  return { points };
}
