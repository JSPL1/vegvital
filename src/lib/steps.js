// Today's steps from raw Health Connect step records, counted the way each app counts them.
//
// Health Connect's own "sum" adds records together. That goes wrong in two common cases:
//  • a band app (Da Halo, Noise, boAt…) re-writes its "steps since midnight" on every sync, so
//    00:00–10:00 = 3,000 and 00:00–12:00 = 4,000 are summed to 7,000 instead of 4,000;
//  • the phone and the band both record the same walk, and both get added.
// So: within one app, overlapping records are merged (for each stretch of time the highest step rate
// wins, so a cumulative record is not counted twice); across apps we take the one app that counted the
// most, never the sum of two devices.

/** records: [{ startDate, endDate, value, sourceName }] · returns { total, source, bySource } */
export function stepsToday(records, from, to = new Date()) {
  const lo = +from, hi = +to;
  const groups = {};
  for (const r of records || []) {
    const s = +new Date(r.startDate), e = +new Date(r.endDate), v = Number(r.value) || 0;
    if (!(e > s) || v <= 0 || e <= lo || s >= hi) continue;
    const k = r.sourceName || r.sourceId || 'unknown';
    (groups[k] = groups[k] || []).push({ s, e, rate: v / (e - s) });
  }
  const bySource = {};
  for (const [k, all] of Object.entries(groups)) {
    // a record that lies inside a longer one from the same app is an earlier copy of that total: drop it
    const list = all.filter((r, i) => !all.some((o, j) => j !== i && o.s <= r.s && o.e >= r.e && (o.e - o.s > r.e - r.s || j < i)));
    const cuts = [...new Set(list.flatMap((r) => [Math.max(r.s, lo), Math.min(r.e, hi)]))].sort((a, b) => a - b);
    let sum = 0;
    for (let i = 0; i + 1 < cuts.length; i++) {
      const a = cuts[i], b = cuts[i + 1];
      let rate = 0;
      for (const r of list) if (r.s <= a && r.e >= b && r.rate > rate) rate = r.rate;
      sum += rate * (b - a);
    }
    bySource[k] = Math.round(sum);
  }
  let source = null, total = 0;
  for (const [k, v] of Object.entries(bySource)) if (v > total) { total = v; source = k; }
  return { total, source, bySource };
}
