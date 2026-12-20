// The server's database: Hostinger MySQL, or Neon Postgres until the data has been moved.
//
// Addresses (environment variables, in any mix):
//   DATABASE_URL       mysql://…  (Hostinger writes this when it creates the database) or postgresql://… (Neon)
//   NEON_DATABASE_URL  the Neon address, once DATABASE_URL belongs to MySQL
//   MYSQL_URL, or MYSQL_HOST / MYSQL_USER / MYSQL_PASSWORD / MYSQL_DATABASE   MySQL given separately
//   DB_FORCE_NEON=true emergency way back to Neon (anything saved in MySQL after the move is not in Neon)
//
// Having a MySQL address changes nothing by itself. The server uses Neon until a checked copy has been
// made (dbmove.js), which leaves a mark in MySQL: move_state.active = 'mysql'.
import { neon } from '@neondatabase/serverless';
import mysql from 'mysql2';

const env = process.env;
const down = (msg) => Object.assign(new Error(msg), { status: 503 });

// Accept the value however it was pasted: with quotes, "psql '…'", "DATABASE_URL=…" or spaces around it.
const find = (re, ...values) => { for (const v of values) { const m = String(v || '').match(re); if (m) return m[0]; } return ''; };
const PG_URL = find(/postgres(ql)?:\/\/[^\s'"`]+/i, env.NEON_DATABASE_URL, env.DATABASE_URL);
const LOCAL = String(env.DATABASE_URL || '').trim().startsWith('pglite:'); // throwaway in-memory Postgres, local testing only

function mysqlSettings() {
  const url = find(/(mysql|mariadb):\/\/[^\s'"`]+/i, env.MYSQL_URL, env.DATABASE_URL);
  if (url) {
    // the password may contain @ : / unescaped, so split on the last @
    const m = url.match(/^\w+:\/\/([^:]+):(.*)@([^:/@]+)(?::(\d+))?\/([^?]+)/);
    if (!m) { console.warn('[db] the MySQL address could not be read (expected mysql://user:password@host:3306/name)'); return null; }
    const plain = (v) => { try { return decodeURIComponent(v); } catch { return v; } };
    return { host: m[3], port: +m[4] || 3306, user: plain(m[1]), password: plain(m[2]), database: plain(m[5]) };
  }
  if (env.MYSQL_DATABASE && env.MYSQL_USER) {
    return { host: env.MYSQL_HOST || 'localhost', port: +env.MYSQL_PORT || 3306, user: env.MYSQL_USER, password: env.MYSQL_PASSWORD || '', database: env.MYSQL_DATABASE };
  }
  return null;
}

// ---------- Postgres (Neon, over HTTPS) ----------
// (no top-level await: the host loads this file with require())
const lite = LOCAL ? import('@electric-sql/pglite').then(({ PGlite }) => new PGlite()) : null;
const neonSql = !LOCAL && PG_URL ? neon(PG_URL) : null;
export const pg = lite || neonSql ? {
  kind: 'pg',
  q: async (text, params = []) => (lite ? (await (await lite).query(text, params)).rows : neonSql.query(text, params)),
} : null;

// ---------- MySQL / MariaDB (Hostinger) ----------
const rows = ([r]) => (Array.isArray(r) ? r : []);
function makeMysql(settings) {
  const pool = mysql.createPool({
    ...settings, charset: 'utf8mb4_bin', timezone: 'Z', connectionLimit: 8, maxIdle: 4, idleTimeout: 60000,
    enableKeepAlive: true, connectTimeout: 15000, multipleStatements: false,
    typeCast: (f, next) => { if (f.type === 'TINY' && f.length === 1) { const v = f.string(); return v == null ? null : v === '1'; } return next(); },
  });
  // every connection: UTC times, and too-long or wrong values are an error instead of being cut short
  pool.on('connection', (c) => c.query("SET SESSION sql_mode = 'STRICT_ALL_TABLES,NO_ZERO_DATE,NO_ZERO_IN_DATE', time_zone = '+00:00'", (e) => { if (e) c.destroy(); }));
  const p = pool.promise();
  return { kind: 'my', q: async (text, params = []) => { const t = toMysql(text, params); return rows(await p.query(t.text, t.params)); } };
}

// Objects must never reach the driver as they are: it would write them into the SQL as column names.
const plainValue = (v) => (v === undefined ? null : v && typeof v === 'object' && !(v instanceof Date) && !Buffer.isBuffer(v) ? JSON.stringify(v) : v);
/** "$1, $2" → "?, ?" with the values in the order they appear; and the two bits of Postgres spelling used here. */
export function toMysql(text, params = []) {
  const out = [];
  const sql = text.replace(/\$(\d+)/g, (_, n) => { out.push(plainValue(params[n - 1])); return '?'; })
    .replace(/::int\b/g, '').replace(/\bnow\(\)/gi, 'NOW(3)').replace(/interval '(\d+) day'/gi, 'INTERVAL $1 DAY');
  return { text: sql, params: out };
}

const settings = LOCAL ? null : mysqlSettings();
export const my = settings ? makeMysql(settings) : null;
if (!pg && !my) console.warn('[db] no database address is set (DATABASE_URL). The API will not work until it is.');

// ---------- which one is in use ----------
let active = null, frozen = false, resolving = null;
const FREEZE_MAX = 30 * 60e3; // a pause that was never ended (server restarted half way) stops counting by itself

/** The notes about the move, kept in MySQL so that every running copy of the server sees them. */
export async function moveState() {
  try { return Object.fromEntries((await my.q('SELECT name, value FROM move_state')).map((r) => [r.name, r.value])); }
  catch (e) { if (e.code === 'ER_NO_SUCH_TABLE') return {}; throw e; }
}
export const setMove = (name, value) => (value == null
  ? my.q('DELETE FROM move_state WHERE name = $1', [name])
  : my.q('INSERT INTO move_state (name, value) VALUES ($1, $2) ON DUPLICATE KEY UPDATE value = VALUES(value)', [name, String(value)]));

const MOVED = 'MOVED_TO_MYSQL'; // also noted in Neon, so a MySQL outage can never send people back to old data
export const markNeonMoved = (on) => (on
  ? pg.q('INSERT INTO app_settings (key, value) VALUES ($1, $2) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value', [MOVED, new Date().toISOString()])
  : pg.q('DELETE FROM app_settings WHERE key = $1', [MOVED]));
async function neonSaysMoved() {
  try { return !!(await pg.q('SELECT 1 AS x FROM app_settings WHERE key = $1', [MOVED]))[0]; }
  catch (e) { if (e.code === '42P01') return false; throw e; }
}
const readFrozen = (s) => s.active !== 'mysql' && Date.now() - Number(s.frozen || 0) < FREEZE_MAX;

async function decide() {
  if (!my || env.DB_FORCE_NEON === 'true') {
    if (!pg) throw down('Database not configured');
    return pg;
  }
  let s;
  try { s = await moveState(); } catch (e) {
    console.error('[db] MySQL cannot be reached:', e.code || 'error');
    if (pg && !(await neonSaysMoved())) return pg; // not moved yet: Neon is still the real one
    throw down('The database is not reachable. Try again in a minute.');
  }
  frozen = readFrozen(s);
  if (s.active === 'mysql') return my;
  if (pg) return pg;
  throw down('The Neon address is missing: set NEON_DATABASE_URL.');
}

/** The database in use. Asked again after a failure, so the server recovers by itself. */
export async function db() {
  if (active) return active;
  resolving = resolving || decide().then((d) => {
    console.log('[db] using', d.kind === 'my' ? 'Hostinger MySQL' : 'Postgres (Neon)');
    active = d;
    return d;
  }).finally(() => { resolving = null; });
  return resolving;
}
export async function recheck() { const was = active; active = null; try { return await db(); } catch (e) { active = was; throw e; } }
export const isFrozen = () => frozen;

// Before the move, look at the notes every 3 s (in MySQL, so Neon can sleep): pauses and the switch reach every copy.
if (my && pg && env.DB_FORCE_NEON !== 'true') {
  const timer = setInterval(() => {
    if (!active) return;
    if (active.kind === 'my') { clearInterval(timer); return; }
    moveState().then((s) => {
      frozen = readFrozen(s);
      if (s.active === 'mysql' && active !== my) { active = my; console.log('[db] switched to Hostinger MySQL'); }
    }).catch(() => {});
  }, 3000);
  timer.unref?.();
}

export async function q(text, params = []) {
  const d = await db();
  if (frozen && d.kind === 'pg' && /^\s*(insert|update|delete)/i.test(text)) throw down('VegVital is being updated. Try again in a few minutes.');
  return d.q(text, params);
}

// ---------- tables ----------
const PG_TABLES = [
  `CREATE TABLE IF NOT EXISTS users (
    id serial PRIMARY KEY,
    email text UNIQUE NOT NULL,
    name text NOT NULL DEFAULT '',
    pass_hash text NOT NULL,
    role text NOT NULL DEFAULT 'user',
    disabled boolean NOT NULL DEFAULT false,
    created_at timestamptz NOT NULL DEFAULT now(),
    last_seen timestamptz)`,
  `CREATE TABLE IF NOT EXISTS user_state (
    user_id int PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    state jsonb NOT NULL,
    updated_at timestamptz NOT NULL DEFAULT now())`,
  // existing table from the single-user app; photos now belong to a user
  `CREATE TABLE IF NOT EXISTS food_photos (
    id text PRIMARY KEY, day text NOT NULL, slot text, taken_at timestamptz, status text,
    name text, kcal int, image text, created_at timestamptz DEFAULT now())`,
  'ALTER TABLE food_photos ADD COLUMN IF NOT EXISTS thumb text',
  'ALTER TABLE food_photos ADD COLUMN IF NOT EXISTS user_id int REFERENCES users(id) ON DELETE CASCADE',
  'CREATE INDEX IF NOT EXISTS food_photos_user_day ON food_photos(user_id, day)',
  `CREATE TABLE IF NOT EXISTS scan_log (
    user_id int REFERENCES users(id) ON DELETE CASCADE, at timestamptz NOT NULL DEFAULT now(), ok boolean)`,
  'CREATE INDEX IF NOT EXISTS scan_log_user_at ON scan_log(user_id, at)',
  'CREATE TABLE IF NOT EXISTS app_settings (key text PRIMARY KEY, value text NOT NULL, updated_at timestamptz NOT NULL DEFAULT now())',
];

const END = 'ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin';
const MY_TABLES = [
  `CREATE TABLE IF NOT EXISTS move_state (name VARCHAR(40) PRIMARY KEY, value LONGTEXT NOT NULL) ${END}`,
  `CREATE TABLE IF NOT EXISTS users (
    id INT AUTO_INCREMENT PRIMARY KEY,
    email VARCHAR(320) NOT NULL UNIQUE,
    name TEXT NOT NULL,
    pass_hash TEXT NOT NULL,
    role VARCHAR(20) NOT NULL DEFAULT 'user',
    disabled TINYINT(1) NOT NULL DEFAULT 0,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    last_seen DATETIME(3) NULL) ${END}`,
  `CREATE TABLE IF NOT EXISTS user_state (
    user_id INT PRIMARY KEY, state LONGTEXT NOT NULL,
    updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    CONSTRAINT user_state_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE) ${END}`,
  `CREATE TABLE IF NOT EXISTS food_photos (
    id VARCHAR(191) PRIMARY KEY, user_id INT NULL, day VARCHAR(40) NOT NULL, slot TEXT, taken_at DATETIME(3) NULL,
    status TEXT, name TEXT, kcal INT, image LONGTEXT, thumb LONGTEXT,
    created_at DATETIME(3) NULL DEFAULT CURRENT_TIMESTAMP(3),
    KEY food_photos_user_day (user_id, day),
    CONSTRAINT food_photos_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE) ${END}`,
  `CREATE TABLE IF NOT EXISTS scan_log (
    id BIGINT AUTO_INCREMENT PRIMARY KEY, user_id INT NULL, at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3), ok TINYINT(1) NULL,
    KEY scan_log_user_at (user_id, at),
    CONSTRAINT scan_log_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE) ${END}`,
  `CREATE TABLE IF NOT EXISTS app_settings (
    \`key\` VARCHAR(191) PRIMARY KEY, value LONGTEXT NOT NULL,
    updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3)) ${END}`,
];

export async function createMysqlTables() { for (const t of MY_TABLES) await my.q(t); }

export async function migrate() {
  const d = await db();
  if (d.kind === 'my') await createMysqlTables();
  else for (const t of PG_TABLES) await d.q(t);
}
