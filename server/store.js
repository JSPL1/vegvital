// The few queries that Postgres and MySQL spell differently. Each takes the database to run on (default:
// the one in use), so the move can try every MySQL version on the real database before switching.
import { db, q, isFrozen } from './db.js';

const on = async (d) => {
  if (d) return d;
  const cur = await db();
  return { kind: cur.kind, q }; // q also refuses writes during the pause
};
const parse = (v) => (typeof v === 'string' ? JSON.parse(v) : v);
const asDate = (v) => { const d = v ? new Date(v) : null; return d && !isNaN(d) ? d : null; };

/** The logged-in user, noting that they were here. */
export async function touchUser(id, d) {
  d = await on(d);
  const cols = 'id, email, name, role, disabled';
  if (isFrozen()) return (await d.q(`SELECT ${cols} FROM users WHERE id = $1`, [id]))[0];
  if (d.kind === 'pg') return (await d.q(`UPDATE users SET last_seen = now() WHERE id = $1 RETURNING ${cols}`, [id]))[0];
  await d.q('UPDATE users SET last_seen = now() WHERE id = $1', [id]);
  return (await d.q(`SELECT ${cols} FROM users WHERE id = $1`, [id]))[0];
}

export async function addUser({ email, name, passHash, role = 'user' }, d) {
  d = await on(d);
  const args = [email, name, passHash, role];
  if (d.kind === 'pg') return (await d.q('INSERT INTO users (email, name, pass_hash, role) VALUES ($1, $2, $3, $4) RETURNING id, email, name, role', args))[0];
  await d.q('INSERT INTO users (email, name, pass_hash, role) VALUES ($1, $2, $3, $4)', args);
  return (await d.q('SELECT id, email, name, role FROM users WHERE email = $1', [email]))[0];
}

export async function getState(userId, d) {
  d = await on(d);
  const r = (await d.q('SELECT state, updated_at FROM user_state WHERE user_id = $1', [userId]))[0];
  return r ? { state: parse(r.state), updated_at: r.updated_at } : null;
}

export async function saveState(userId, state, d) {
  d = await on(d);
  const args = [userId, JSON.stringify(state)];
  if (d.kind === 'pg') {
    return (await d.q(`INSERT INTO user_state (user_id, state, updated_at) VALUES ($1, $2, now())
      ON CONFLICT (user_id) DO UPDATE SET state = EXCLUDED.state, updated_at = now() RETURNING updated_at`, args))[0].updated_at;
  }
  await d.q(`INSERT INTO user_state (user_id, state, updated_at) VALUES ($1, $2, now())
    ON DUPLICATE KEY UPDATE state = VALUES(state), updated_at = VALUES(updated_at)`, args);
  return (await d.q('SELECT updated_at FROM user_state WHERE user_id = $1', [userId]))[0].updated_at;
}

/** Saves a photo; a repeat only refreshes its details. False when the id belongs to someone else. */
export async function savePhoto(userId, p, d) {
  d = await on(d);
  const args = [String(p.id), userId, String(p.day), p.slot || null, p.time || null, p.status || null, p.name || null, p.kcal ? Math.round(p.kcal) : null, p.image, p.thumb || null];
  if (d.kind === 'pg') {
    return !!(await d.q(`INSERT INTO food_photos (id, user_id, day, slot, taken_at, status, name, kcal, image, thumb) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
      ON CONFLICT (id) DO UPDATE SET status = EXCLUDED.status, name = EXCLUDED.name, kcal = EXCLUDED.kcal, slot = EXCLUDED.slot,
        thumb = COALESCE(food_photos.thumb, EXCLUDED.thumb) WHERE food_photos.user_id = $2 RETURNING id`, args))[0];
  }
  args[4] = asDate(p.time);
  const mine = (col, val = `VALUES(${col})`) => `${col} = IF(user_id = VALUES(user_id), ${val}, ${col})`;
  await d.q(`INSERT INTO food_photos (id, user_id, day, slot, taken_at, status, name, kcal, image, thumb) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
    ON DUPLICATE KEY UPDATE ${mine('status')}, ${mine('name')}, ${mine('kcal')}, ${mine('slot')}, ${mine('thumb', 'COALESCE(thumb, VALUES(thumb))')}`, args);
  return !!(await d.q('SELECT 1 AS x FROM food_photos WHERE id = $1 AND user_id = $2', [String(p.id), userId]))[0];
}

/** Everyone, for the admin page. */
export async function listUsers(d) {
  d = await on(d);
  const pg = d.kind === 'pg';
  const rows = await d.q(`SELECT u.id, u.email, u.name, u.role, u.disabled, u.created_at, u.last_seen, s.updated_at AS synced_at,
      (SELECT count(*)::int FROM food_photos f WHERE f.user_id = u.id) AS photos,
      ${pg ? "COALESCE((SELECT count(*)::int FROM jsonb_object_keys(s.state->'days')), 0)" : "COALESCE(JSON_LENGTH(s.state, '$.days'), 0)"} AS days,
      ${pg ? "s.state->'profile'" : "JSON_EXTRACT(s.state, '$.profile')"} AS profile
    FROM users u LEFT JOIN user_state s ON s.user_id = u.id ORDER BY u.last_seen DESC${pg ? ' NULLS LAST' : ''}, u.id`);
  return pg ? rows : rows.map((r) => ({ ...r, profile: parse(r.profile) }));
}

export async function readSettings(d) {
  d = await on(d);
  return d.q(d.kind === 'pg' ? 'SELECT key, value FROM app_settings' : 'SELECT `key`, value FROM app_settings');
}

/** Saves a setting; null removes it. */
export async function writeSetting(key, value, d) {
  d = await on(d);
  const pg = d.kind === 'pg';
  if (value == null) return d.q(`DELETE FROM app_settings WHERE ${pg ? 'key' : '`key`'} = $1`, [key]);
  return d.q(pg
    ? 'INSERT INTO app_settings (key, value) VALUES ($1, $2) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now()'
    : 'INSERT INTO app_settings (`key`, value) VALUES ($1, $2) ON DUPLICATE KEY UPDATE value = VALUES(value), updated_at = now()', [key, value]);
}

export const SCANS_TODAY = "SELECT count(*)::int AS n FROM scan_log WHERE user_id = $1 AND at > now() - interval '1 day'";
