// Moves everything from Neon to Hostinger MySQL, from the admin page:
//   practice  copy and compare while the app keeps running on Neon; also runs every MySQL query once
//   final     pause the app, copy and compare again, switch only if every row is identical
// Neon is only read (plus one note saying the data has moved) and is left as it was.
import crypto from 'node:crypto';
import { pg, my, db, recheck, isFrozen, moveState, setMove, createMysqlTables, markNeonMoved } from './db.js';
import * as store from './store.js';

const md5 = (v) => (v == null ? null : crypto.createHash('md5').update(String(v)).digest('hex'));
const iso = (v) => (v == null ? null : new Date(v).toISOString());
const date = (v) => (v == null ? null : new Date(v));
// same content = same text, whatever order the keys are in
const stable = (v) => (Array.isArray(v) ? `[${v.map(stable)}]`
  : v && typeof v === 'object' ? `{${Object.keys(v).sort().map((k) => JSON.stringify(k) + ':' + stable(v[k]))}}` : String(JSON.stringify(v)));
const same = (what, a, b) => { if (stable(a) !== stable(b)) throw new Error(`${what} is not the same after copying`); };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const OURS = ['users', 'user_state', 'food_photos', 'scan_log', 'app_settings'];

const userRow = (u) => [u.id, u.email, u.name, u.pass_hash, u.role, !!u.disabled, iso(u.created_at), iso(u.last_seen)];
const photoRow = (p) => [p.id, p.user_id, p.day, p.slot, iso(p.taken_at), p.status, p.name, p.kcal, iso(p.created_at)];

async function copyAll(say) {
  // never write into a database that is used for something else
  const there = (await my.q('SELECT table_name AS t FROM information_schema.tables WHERE table_schema = DATABASE()')).map((r) => r.t);
  const foreign = there.filter((t) => ![...OURS, 'move_state'].includes(t));
  if (foreign.length) throw new Error(`This MySQL database already has other tables (${foreign.slice(0, 5).join(', ')}). VegVital needs its own database.`);
  await createMysqlTables();
  for (const t of [...OURS].reverse()) await my.q(`DELETE FROM ${t}`);
  const counts = {};

  const users = await pg.q('SELECT id, email, name, pass_hash, role, disabled, created_at, last_seen FROM users ORDER BY id');
  for (const u of users) {
    await my.q('INSERT INTO users (id, email, name, pass_hash, role, disabled, created_at, last_seen) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)',
      [u.id, u.email, u.name, u.pass_hash, u.role, !!u.disabled, date(u.created_at), date(u.last_seen)]);
  }
  same('The users list', users.map(userRow), (await my.q('SELECT * FROM users ORDER BY id')).map(userRow));
  // a deleted user's number must never be given to someone new (old logins carry it)
  const last = Number((await pg.q('SELECT last_value FROM users_id_seq'))[0].last_value);
  await my.q(`ALTER TABLE users AUTO_INCREMENT = ${Math.max(last, ...users.map((u) => u.id), 0) + 1}`);
  counts.users = users.length;
  await say({ step: 'App data of each user', counts });

  counts.user_state = 0;
  for (const { user_id: id } of await pg.q('SELECT user_id FROM user_state ORDER BY user_id')) {
    const s = (await pg.q('SELECT state, updated_at FROM user_state WHERE user_id = $1', [id]))[0];
    if (!s) continue; // deleted meanwhile (practice only)
    await my.q('INSERT INTO user_state (user_id, state, updated_at) VALUES ($1,$2,$3)', [id, JSON.stringify(s.state), date(s.updated_at)]);
    const back = await store.getState(id, my);
    same(`The app data of user ${id}`, [s.state, iso(s.updated_at)], [back.state, iso(back.updated_at)]);
    counts.user_state++;
  }

  const ids = (await pg.q('SELECT id FROM food_photos ORDER BY id')).map((r) => r.id);
  let next = 0, largest = 0;
  counts.food_photos = 0;
  await say({ step: 'Photos', counts, total: ids.length });
  const worker = async () => {
    while (next < ids.length) {
      const id = ids[next++];
      const p = (await pg.q('SELECT id, user_id, day, slot, taken_at, status, name, kcal, image, thumb, created_at FROM food_photos WHERE id = $1', [id]))[0];
      if (!p) continue;
      await my.q('INSERT INTO food_photos (id, user_id, day, slot, taken_at, status, name, kcal, image, thumb, created_at) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)',
        [p.id, p.user_id, p.day, p.slot, date(p.taken_at), p.status, p.name, p.kcal, p.image, p.thumb, date(p.created_at)]);
      const b = (await my.q('SELECT id, user_id, day, slot, taken_at, status, name, kcal, created_at, MD5(image) AS mi, MD5(thumb) AS mt FROM food_photos WHERE id = $1', [id]))[0];
      same(`Photo ${id}`, [...photoRow(p), md5(p.image), md5(p.thumb)], [...photoRow(b), b.mi, b.mt]);
      largest = Math.max(largest, (p.image?.length || 0) + (p.thumb?.length || 0));
      counts.food_photos++;
      if (counts.food_photos % 10 === 0) await say({ step: 'Photos', counts, total: ids.length });
    }
  };
  await Promise.all([worker(), worker(), worker()]);

  await say({ step: 'Photo-reading log and settings', counts, total: 0 });
  const logs = await pg.q('SELECT user_id, at, ok FROM scan_log ORDER BY at, user_id');
  for (let i = 0; i < logs.length; i += 200) {
    const part = logs.slice(i, i + 200);
    await my.q(`INSERT INTO scan_log (user_id, at, ok) VALUES ${part.map((_, k) => `($${k * 3 + 1},$${k * 3 + 2},$${k * 3 + 3})`).join(',')}`, part.flatMap((l) => [l.user_id, date(l.at), l.ok]));
  }
  const logRow = (l) => [l.user_id, iso(l.at), l.ok];
  same('The photo-reading log', logs.map(logRow), (await my.q('SELECT user_id, at, ok FROM scan_log ORDER BY id')).map(logRow));
  counts.scan_log = logs.length;

  const set = (await pg.q('SELECT key, value, updated_at FROM app_settings')).filter((r) => r.key !== 'MOVED_TO_MYSQL');
  for (const r of set) await my.q('INSERT INTO app_settings (`key`, value, updated_at) VALUES ($1,$2,$3)', [r.key, r.value, date(r.updated_at)]);
  const setRows = (l) => l.map((r) => [r.key, r.value, iso(r.updated_at)]).sort((a, b) => (a[0] < b[0] ? -1 : 1));
  same('The settings', setRows(set), setRows(await my.q('SELECT `key`, value, updated_at FROM app_settings')));
  counts.app_settings = set.length;

  for (const t of OURS) {
    const n = Number((await my.q(`SELECT count(*) AS n FROM ${t}`))[0].n);
    if (n !== counts[t]) throw new Error(`${t}: ${counts[t]} rows copied but ${n} found in MySQL`);
  }
  const packet = Number((await my.q('SELECT @@max_allowed_packet AS n'))[0].n);
  const others = (await pg.q("SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' AND table_type = 'BASE TABLE'"))
    .map((r) => r.table_name).filter((t) => !OURS.includes(t));
  return { counts, largestPhotoMB: +(largest / 1048576).toFixed(1), packetMB: Math.round(packet / 1048576), notCopied: others };
}

/** Runs every MySQL query the app uses, with made-up users that are removed again. */
async function tryQueries() {
  const tag = crypto.randomBytes(6).toString('hex');
  const ok = (cond, what) => { if (!cond) throw new Error('MySQL check failed: ' + what); };
  const mk = (n) => store.addUser({ email: `check-${n}-${tag}@vegvital.test`, name: 'नमस्ते 🌱', passHash: 'x' }, my);
  const photoId = `check-${tag}`;
  let a, b;
  try {
    a = await mk(1); b = await mk(2);
    const u = await store.touchUser(a.id, my);
    ok(u?.name === 'नमस्ते 🌱' && u.disabled === false && u.role === 'user', 'users');
    const state = { profile: { name: 'x', note: "it's \\ \"q\" 🌱" }, days: { '2026-01-01': {}, '2026-01-02': {} }, n: 1.5 };
    await store.saveState(a.id, { profile: {} }, my);
    const at = await store.saveState(a.id, state, my);
    ok(at instanceof Date && Math.abs(Date.now() - at) < 120e3, 'clock or time zone');
    ok(stable((await store.getState(a.id, my)).state) === stable(state), 'app data');
    const photo = { id: photoId, day: '2026-01-01', slot: 'lunch', time: '2026-01-01T10:00:00.000Z', status: 'done', name: { sneaky: 1 }, kcal: 120.4, image: 'A'.repeat(3e6) };
    ok(await store.savePhoto(a.id, photo, my), 'saving a photo');
    ok(await store.savePhoto(a.id, { ...photo, name: 'Dal', thumb: 'T1' }, my), 'updating a photo');
    ok(!(await store.savePhoto(b.id, { ...photo, name: 'stolen', thumb: 'T2' }, my)), 'photo of another user');
    const p = (await my.q('SELECT name, thumb, kcal, taken_at, LENGTH(image) AS len FROM food_photos WHERE id = $1', [photoId]))[0];
    ok(p.name === 'Dal' && p.thumb === 'T1' && p.kcal === 120 && iso(p.taken_at) === photo.time && Number(p.len) === 3e6, 'photo contents');
    await my.q('UPDATE food_photos SET status = $3, name = $4, kcal = $5, slot = $6 WHERE id = $1 AND user_id = $2', [photoId, a.id, 's', 'n', null, null]);
    ok((await my.q('SELECT status FROM food_photos WHERE id = $1', [photoId]))[0].status === 's', 'editing a photo');
    await my.q('INSERT INTO scan_log (user_id, ok) VALUES ($1, true)', [a.id]);
    ok((await my.q(store.SCANS_TODAY, [a.id]))[0].n === 1, 'daily photo limit');
    const row = (await store.listUsers(my)).find((x) => x.id === a.id);
    ok(row.days === 2 && row.photos === 1 && row.profile.note === state.profile.note, 'admin list');
    await store.writeSetting('check', '1', my);
    await store.writeSetting('check', '2', my);
    ok((await store.readSettings(my)).find((r) => r.key === 'check')?.value === '2', 'settings');
  } finally {
    await store.writeSetting('check', null, my).catch(() => {});
    await my.q('DELETE FROM users WHERE email LIKE $1', [`check-%-${tag}@vegvital.test`]);
  }
  ok(!(await my.q('SELECT 1 AS x FROM food_photos WHERE id = $1', [photoId]))[0] && !(await store.getState(a.id, my)), 'deleting an account with its data');
}

let running = false;
const hide = (e) => String(e?.message || e).replace(/\w+:\/\/\S+/g, '[address hidden]').slice(0, 300);

export async function status() {
  const out = { engine: null, mysql: !!my, neon: !!pg, frozen: isFrozen(), job: null };
  try { out.engine = (await db()).kind === 'my' ? 'mysql' : 'neon'; } catch (e) { out.error = hide(e); }
  if (my) { try { out.job = JSON.parse((await moveState()).job || 'null'); } catch (e) { out.mysqlError = e.code || 'not reachable'; } }
  return out;
}

/** Starts a practice or the final copy; progress is read with status(). */
export async function start(mode) {
  const no = (m) => { throw Object.assign(new Error(m), { status: 409 }); };
  if (!my) no('No MySQL database is connected yet.');
  if (!pg) no('The Neon address is missing (NEON_DATABASE_URL).');
  if (running) no('A copy is already running.');
  running = true;
  const began = Date.now();
  let job = { mode, state: 'running', startedAt: new Date().toISOString(), step: 'Users' };
  const say = (p) => { job = { ...job, ...p, beat: Date.now() }; return setMove('job', JSON.stringify(job)); };
  try {
    await my.q('CREATE TABLE IF NOT EXISTS move_state (name VARCHAR(40) PRIMARY KEY, value LONGTEXT NOT NULL) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin');
    const s = await moveState();
    if (s.active === 'mysql' || (await db()).kind === 'my') no('VegVital already runs on Hostinger MySQL.');
    const prev = JSON.parse(s.job || 'null');
    if (prev?.state === 'running' && Date.now() - prev.beat < 180e3) no('A copy is already running.');
    if (mode === 'final' && !(prev?.mode === 'practice' && prev.state === 'done')) no('Do a practice copy first.');
    await say({});
  } catch (e) { running = false; throw e; }

  (async () => {
    let noted = false;
    try {
      if (mode === 'final') {
        await say({ step: 'Pausing the app' });
        await setMove('frozen', Date.now());
        await wait(10000); // every copy of the server sees the pause within 3 s; let running saves finish
        if (!isFrozen()) throw new Error('The pause did not take effect');
      }
      const result = await copyAll(say);
      if (mode === 'practice') await tryQueries();
      else {
        if (Date.now() - began > 25 * 60e3) throw new Error('The copy took too long to switch safely');
        noted = true;
        await markNeonMoved(true);
        await setMove('active', 'mysql');
        await setMove('frozen', null);
        await recheck();
      }
      await say({ state: 'done', step: '', ...result, seconds: Math.round((Date.now() - began) / 1000), finishedAt: new Date().toISOString() });
      console.log(`[move] ${mode} finished`, JSON.stringify(result.counts));
    } catch (e) {
      console.error(`[move] ${mode} failed:`, hide(e));
      // not switched: take back the note in Neon and open the app again
      const after = await moveState().catch(() => null);
      if (after && after.active !== 'mysql') {
        if (noted) await markNeonMoved(false).catch(() => {});
        await setMove('frozen', null).catch(() => {});
      }
      await say({ state: 'failed', error: hide(e) }).catch(() => {});
    } finally { running = false; }
  })();
  return job;
}
