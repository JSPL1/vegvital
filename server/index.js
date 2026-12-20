// VegVital server: serves the web app + admin page and the API the Android app talks to.
// Settings (Hostinger → Environment variables):
//   DATABASE_URL     the database: Hostinger MySQL or Neon (details in db.js)
//   JWT_SECRET       long random text, keeps people logged in
//   ADMIN_EMAIL / ADMIN_PASSWORD   the admin login
//   GEMINI_API_KEY, GROQ_API_KEY, ANTHROPIC_API_KEY (any of them) for the food scanner
import express from 'express';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { q, migrate, isFrozen } from './db.js';
import * as store from './store.js';
import * as move from './dbmove.js';
import { hashPassword, checkPassword, makeToken, requireUser, requireAdmin, tooMany, ensureAdmin } from './auth.js';
import { analyzePhoto, aiConfigured, testProvider } from './ai.js';
import { loadSettings, setting, saveSetting, EDITABLE, source, mask, markValidated, validated, KEY_OF, markProvider, CHECKED_ON_SAVE } from './settings.js';
import * as off from './off.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PORT = process.env.PORT || 3000;

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', true);

// The Android app runs on https://localhost inside the phone, so allow cross-origin API calls.
// Logins use a bearer token (no cookies), so this is safe.
app.use('/api', (req, res, next) => {
  res.set('Access-Control-Allow-Origin', '*');
  res.set('Access-Control-Allow-Headers', 'Authorization, Content-Type');
  res.set('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
  res.set('Cache-Control', 'no-store');
  if (req.method === 'OPTIONS') return res.sendStatus(204);
  next();
});
app.use('/api', express.json({ limit: '25mb' }));
// short pause while the data moves to the new database: phones keep what they have and send it afterwards
app.use('/api', (req, res, next) => {
  if (isFrozen() && req.path !== '/health' && !req.path.startsWith('/admin/db')) return res.status(503).json({ error: 'VegVital is being updated. Try again in a few minutes.', busy: true });
  next();
});
app.use('/api', (req, res, next) => { loadSettings().then(() => next(), () => next()); });
const lastAiErrors = []; // shown to the admin

// Never let a database address (it holds the password) reach the logs.
const safe = (e) => String(e?.message || e).replace(/(postgres(ql)?|mysql|mariadb):\/\/\S+/gi, '[address hidden]');

const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
const cleanEmail = (e) => String(e || '').trim().toLowerCase();
const publicUser = (u) => ({ id: u.id, email: u.email, name: u.name, role: u.role });

app.get('/api/health', wrap(async (req, res) => {
  await q('SELECT 1');
  res.json({ ok: true, ai: aiConfigured() });
}));

// ---------- accounts ----------
app.post('/api/auth/register', wrap(async (req, res) => {
  const email = cleanEmail(req.body.email), password = String(req.body.password || ''), name = String(req.body.name || '').trim().slice(0, 80);
  if (tooMany('r:' + req.ip)) return res.status(429).json({ error: 'Too many tries. Wait 10 minutes.' });
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return res.status(400).json({ error: 'Enter a valid email address.' });
  if (password.length < 6) return res.status(400).json({ error: 'Password must be at least 6 characters.' });
  if (setting('ALLOW_SIGNUP', 'true') === 'false') return res.status(403).json({ error: 'New sign-ups are closed. Ask the admin for an account.' });
  const exists = await q('SELECT 1 FROM users WHERE email = $1', [email]);
  if (exists[0]) return res.status(409).json({ error: 'An account with this email already exists. Log in instead.' });
  const u = await store.addUser({ email, name, passHash: hashPassword(password) });
  res.json({ token: makeToken(u), user: publicUser(u) });
}));

app.post('/api/auth/login', wrap(async (req, res) => {
  const email = cleanEmail(req.body.email), password = String(req.body.password || '');
  if (tooMany('l:' + req.ip + ':' + email)) return res.status(429).json({ error: 'Too many tries. Wait 10 minutes.' });
  const u = (await q('SELECT id, email, name, role, pass_hash, disabled FROM users WHERE email = $1', [email]))[0];
  if (!u || !checkPassword(password, u.pass_hash)) return res.status(401).json({ error: 'Wrong email or password.' });
  if (u.disabled) return res.status(403).json({ error: 'This account is turned off. Contact the admin.' });
  await q('UPDATE users SET last_seen = now() WHERE id = $1', [u.id]);
  res.json({ token: makeToken(u), user: publicUser(u) });
}));

app.get('/api/me', requireUser, (req, res) => res.json({ user: publicUser(req.user) }));

app.post('/api/me/password', requireUser, wrap(async (req, res) => {
  const { current, next: nw } = req.body;
  const u = (await q('SELECT pass_hash FROM users WHERE id = $1', [req.user.id]))[0];
  if (!checkPassword(String(current || ''), u.pass_hash)) return res.status(401).json({ error: 'Current password is wrong.' });
  if (String(nw || '').length < 6) return res.status(400).json({ error: 'New password must be at least 6 characters.' });
  await q('UPDATE users SET pass_hash = $2 WHERE id = $1', [req.user.id, hashPassword(String(nw))]);
  res.json({ ok: true });
}));

// Delete my account and all my data (required by Google Play for apps with accounts).
app.post('/api/me/delete', requireUser, wrap(async (req, res) => {
  const u = (await q('SELECT pass_hash, role FROM users WHERE id = $1', [req.user.id]))[0];
  if (!checkPassword(String(req.body.password || ''), u.pass_hash)) return res.status(401).json({ error: 'Password is wrong.' });
  if (u.role === 'admin') return res.status(400).json({ error: 'The admin account cannot be deleted from the app.' });
  await q('DELETE FROM users WHERE id = $1', [req.user.id]); // photos, data and logs go with it
  res.json({ ok: true });
}));

// ---------- the user's whole app data (profile, days, weights, photo list) ----------
app.get('/api/state', requireUser, wrap(async (req, res) => {
  const r = await store.getState(req.user.id);
  res.json(r ? { state: r.state, updatedAt: r.updated_at } : { state: null, updatedAt: null });
}));

app.put('/api/state', requireUser, wrap(async (req, res) => {
  const s = req.body.state;
  if (!s || typeof s !== 'object' || !s.profile) return res.status(400).json({ error: 'Bad data' });
  const updatedAt = await store.saveState(req.user.id, s);
  if (s.profile?.name && s.profile.name !== req.user.name) await q('UPDATE users SET name = $2 WHERE id = $1', [req.user.id, String(s.profile.name).slice(0, 80)]);
  res.json({ updatedAt });
}));

// ---------- food photos ----------
const PHOTO_META = 'id, day, slot, taken_at, created_at, status, name, kcal';
// admins may read any user's photo; everyone else only their own
const ownerClause = (req) => (req.user.role === 'admin' ? ['', []] : [' AND user_id = $2', [req.user.id]]);

app.get('/api/photos', requireUser, wrap(async (req, res) => {
  const rows = req.query.day
    ? await q(`SELECT ${PHOTO_META} FROM food_photos WHERE user_id = $1 AND day = $2 ORDER BY taken_at`, [req.user.id, String(req.query.day)])
    : await q(`SELECT ${PHOTO_META} FROM food_photos WHERE user_id = $1 ORDER BY day`, [req.user.id]);
  res.json(rows);
}));

app.post('/api/photos', requireUser, wrap(async (req, res) => {
  const p = req.body;
  if (!p.id || !p.day || !p.image) return res.status(400).json({ error: 'Missing photo' });
  if (!(await store.savePhoto(req.user.id, p))) return res.status(403).json({ error: 'Not your photo' });
  res.json({ ok: true });
}));

app.patch('/api/photos/:id', requireUser, wrap(async (req, res) => {
  const p = req.body;
  if (p.thumb && Object.keys(p).length === 1) await q('UPDATE food_photos SET thumb = $3 WHERE id = $1 AND user_id = $2', [req.params.id, req.user.id, p.thumb]);
  else await q('UPDATE food_photos SET status = $3, name = $4, kcal = $5, slot = $6 WHERE id = $1 AND user_id = $2',
    [req.params.id, req.user.id, p.status || null, p.name || null, p.kcal ? Math.round(p.kcal) : null, p.slot || null]);
  res.json({ ok: true });
}));

app.get('/api/photos/:id/image', requireUser, wrap(async (req, res) => {
  const [w, a] = ownerClause(req);
  const r = (await q(`SELECT image FROM food_photos WHERE id = $1${w}`, [req.params.id, ...a]))[0];
  res.json({ image: r?.image || null });
}));

app.get('/api/photos/:id/thumb', requireUser, wrap(async (req, res) => {
  const [w, a] = ownerClause(req);
  const r = (await q(`SELECT thumb, CASE WHEN thumb IS NULL THEN image END AS image FROM food_photos WHERE id = $1${w}`, [req.params.id, ...a]))[0];
  res.json(r ? { thumb: r.thumb, image: r.image } : { missing: true });
}));

app.delete('/api/photos/:id', requireUser, wrap(async (req, res) => {
  await q('DELETE FROM food_photos WHERE id = $1 AND user_id = $2', [req.params.id, req.user.id]);
  res.json({ ok: true });
}));

// ---------- AI food scan ----------
app.post('/api/scan', requireUser, wrap(async (req, res) => {
  const { base64, small, mediaType, mealLabel, remainingKcal, diet } = req.body;
  if (!base64 || base64.length < 100) return res.status(400).json({ error: 'No photo' });
  const n = (await q(store.SCANS_TODAY, [req.user.id]))[0].n;
  if (n >= +setting('SCANS_PER_DAY', '80')) return res.status(429).json({ error: 'Daily photo-reading limit reached. Use quick-pick for now.', busy: true });
  try {
    const result = await analyzePhoto({ base64, small, mediaType: mediaType || 'image/jpeg', mealLabel, remainingKcal, diet: diet === 'nonveg' ? 'nonveg' : 'veg' });
    q('INSERT INTO scan_log (user_id, ok) VALUES ($1, true)', [req.user.id]).catch(() => {});
    res.json(result);
  } catch (e) {
    q('INSERT INTO scan_log (user_id, ok) VALUES ($1, false)', [req.user.id]).catch(() => {});
    lastAiErrors.unshift({ at: new Date().toISOString(), user: req.user.email, details: e.details || [e.message] });
    lastAiErrors.length = Math.min(lastAiErrors.length, 20);
    res.status(503).json({ error: e.message, busy: true });
  }
}));

// ---------- Open Food Facts (packaged foods) ----------
const offOn = () => setting('OFF_ENABLED', 'true') !== 'false';
app.get('/api/food/barcode/:code', requireUser, wrap(async (req, res) => {
  if (!offOn()) return res.status(503).json({ error: 'Packaged-food lookup is turned off.' });
  const item = await off.byBarcode(req.params.code);
  res.json(item ? { item } : { item: null, error: 'This product is not in Open Food Facts yet.' });
}));
app.get('/api/food/search', requireUser, wrap(async (req, res) => {
  if (!offOn()) return res.json({ items: [] });
  res.json({ items: await off.search(req.query.q) });
}));

// ---------- admin ----------
app.get('/api/admin/users', requireUser, requireAdmin, wrap(async (req, res) => {
  res.json(await store.listUsers());
}));

app.get('/api/admin/users/:id', requireUser, requireAdmin, wrap(async (req, res) => {
  const u = (await q('SELECT id, email, name, role, disabled, created_at, last_seen FROM users WHERE id = $1', [+req.params.id]))[0];
  if (!u) return res.status(404).json({ error: 'No such user' });
  const s = await store.getState(u.id);
  const photos = await q(`SELECT ${PHOTO_META} FROM food_photos WHERE user_id = $1 ORDER BY day DESC, taken_at DESC`, [u.id]);
  res.json({ user: u, state: s?.state || null, syncedAt: s?.updated_at || null, photos });
}));

app.patch('/api/admin/users/:id', requireUser, requireAdmin, wrap(async (req, res) => {
  const id = +req.params.id;
  if (id === req.user.id) return res.status(400).json({ error: 'You cannot change your own admin account here.' });
  if (typeof req.body.disabled === 'boolean') await q('UPDATE users SET disabled = $2 WHERE id = $1', [id, req.body.disabled]);
  if (req.body.role === 'admin' || req.body.role === 'user') await q('UPDATE users SET role = $2 WHERE id = $1', [id, req.body.role]);
  if (req.body.password) {
    if (String(req.body.password).length < 6) return res.status(400).json({ error: 'Password must be at least 6 characters.' });
    await q('UPDATE users SET pass_hash = $2 WHERE id = $1', [id, hashPassword(String(req.body.password))]);
  }
  res.json({ ok: true });
}));

app.delete('/api/admin/users/:id', requireUser, requireAdmin, wrap(async (req, res) => {
  const id = +req.params.id;
  if (id === req.user.id) return res.status(400).json({ error: 'You cannot delete yourself.' });
  await q('DELETE FROM users WHERE id = $1', [id]);
  res.json({ ok: true });
}));

// ---------- admin: move from Neon to Hostinger MySQL ----------
app.get('/api/admin/db', requireUser, requireAdmin, wrap(async (req, res) => res.json(await move.status())));
app.post('/api/admin/db/:mode', requireUser, requireAdmin, wrap(async (req, res) => {
  if (!['practice', 'final'].includes(req.params.mode)) return res.status(404).json({ error: 'Not found' });
  res.json(await move.start(req.params.mode));
}));

// ---------- admin: settings & tests ----------
app.get('/api/admin/settings', requireUser, requireAdmin, wrap(async (req, res) => {
  await loadSettings(true);
  res.json({
    editable: Object.entries(EDITABLE).map(([k, d]) => ({ key: k, ...d, value: d.secret ? mask(setting(k)) : setting(k), set: !!setting(k), source: source(k), validated: setting(k) ? validated(k) : null })),
    fixed: [
      { key: 'DATABASE_URL', label: 'Database address', set: !!(process.env.DATABASE_URL || process.env.NEON_DATABASE_URL), note: 'Change only on Hostinger → Environment variables' },
      { key: 'JWT_SECRET', label: 'Login secret', set: !!process.env.JWT_SECRET, note: 'Change only on Hostinger; changing it logs everyone out' },
      { key: 'ADMIN_EMAIL', label: 'Admin email', set: !!process.env.ADMIN_EMAIL, note: process.env.ADMIN_EMAIL || '' },
    ],
    lastAiErrors,
  });
}));

app.put('/api/admin/settings', requireUser, requireAdmin, wrap(async (req, res) => {
  const { key, value } = req.body;
  if (key === 'ALLOW_SIGNUP' || key === 'OFF_ENABLED') { if (value && !['true', 'false'].includes(String(value).trim())) return res.status(400).json({ error: 'Use true or false.' }); }
  if (key === 'SCANS_PER_DAY' && value && !(+value > 0)) return res.status(400).json({ error: 'Use a number above 0.' });
  if (key === 'AI_ORDER' && value && !String(value).split(',').every((x) => ['gemini', 'groq', 'claude', 'caloriemama'].includes(x.trim().toLowerCase()))) return res.status(400).json({ error: 'Use only gemini, groq, claude, caloriemama separated by commas.' });
  await saveSetting(key, value);
  if (String(value ?? '').trim() && CHECKED_ON_SAVE.includes(key)) await markValidated(key, 'format check on save');
  res.json({ ok: true });
}));

app.post('/api/admin/test', requireUser, requireAdmin, wrap(async (req, res) => {
  const { target, base64, small, code } = req.body;
  const t0 = Date.now();
  try {
    if (target === 'database') { await q('SELECT 1'); const n = (await q('SELECT count(*)::int AS n FROM users'))[0].n; return res.json({ ok: true, ms: Date.now() - t0, info: `${n} users · ${(await move.status()).engine === 'mysql' ? 'Hostinger MySQL' : 'Neon'}` }); }
    if (target === 'off') { const item = await off.byBarcode(code || '3017620422003'); if (item) await markValidated('OFF_ENABLED', 'Open Food Facts test'); return res.json({ ok: !!item, ms: Date.now() - t0, item }); }
    if (target === 'scan') { const r = await analyzePhoto({ base64, small, mealLabel: 'meal', remainingKcal: 800 }); await markProvider(r.provider, 'photo test'); if (setting('AI_ORDER')) await markValidated('AI_ORDER', 'photo test'); return res.json({ ok: true, ms: Date.now() - t0, result: r }); }
    const r = await testProvider(target, base64, small);
    if (r.ok && KEY_OF[target]) await markProvider(target, base64 ? 'photo test' : 'key test');
    res.json(r);
  } catch (e) {
    res.json({ ok: false, ms: Date.now() - t0, error: e.message, details: e.details });
  }
}));

app.use('/api', (req, res) => res.status(404).json({ error: 'Not found' }));
app.use('/api', (err, req, res, _next) => {
  console.error('[api]', req.method, req.path, safe(err));
  res.status(err.status || 500).json({ error: [409, 503].includes(err.status) ? err.message : 'Server error. Try again.' });
});

// ---------- web pages ----------
app.use('/admin', express.static(path.join(ROOT, 'server', 'admin')));
app.use(express.static(path.join(ROOT, 'dist'), { index: 'index.html', maxAge: '1h' }));
app.get(/^\/(?!api\/).*/, (req, res) => res.sendFile(path.join(ROOT, 'dist', 'index.html')));

// The host may skip "npm run build": build the web app on first start if it is missing.
// (no top-level await: Hostinger loads this file with require())
if (!fs.existsSync(path.join(ROOT, 'dist', 'index.html'))) {
  import('vite')
    .then(({ build }) => build({ root: ROOT, logLevel: 'warn' }))
    .then(() => console.log('[web] built dist/'))
    .catch((e) => console.error('[web] build failed:', e.message));
}

app.listen(PORT, () => console.log(`VegVital server on :${PORT}`));
migrate().then(() => loadSettings(true)).then(ensureAdmin).then(() => console.log('[db] ready')).catch((e) => console.error('[db] setup failed:', safe(e)));
