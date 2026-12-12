import { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Camera, CameraResultType, CameraSource } from '@capacitor/camera';
import { Capacitor } from '@capacitor/core';
import { useStore, updateDay, getState, getDay } from '../lib/store.js';
import { analyzeWithProfile, activeProvider, shrinkImage } from '../lib/ai.js';
import { queuePhoto, importGalleryPhotos } from '../lib/pending.js';
import { newPhotoId, savePhotoFile, addDiary } from '../lib/photos.js';
import { dayTotals, burned } from '../lib/calc.js';
import { MEAL_SLOTS, mealSlots, planForDate } from '../data/plan.js';
import { sumNutrition, foodsForDiet, healthScore, searchFoods } from '../data/foods.js';
import { Button, Ring, CountUp, tap } from '../components/ui.jsx';
import { findBarcode, lookupBarcode, searchPackaged } from '../lib/foodfacts.js';

const toMin = (t) => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
function guessSlot() {
  const d = new Date(); const n = d.getHours() * 60 + d.getMinutes();
  const off = new Set(getState().profile?.offSlots || []);
  const all = mealSlots();
  const slots = all.filter((s) => !off.has(s.key));
  const pick = slots.length ? slots : all;
  let best = pick[0], diff = 1e9;
  for (const s of pick) { const df = Math.abs(toMin(s.time) - n); if (df < diff) { diff = df; best = s; } }
  return best.key;
}

const MSGS = ['Spotting every item on your plate…', 'Estimating portion sizes…', 'Counting oil & ghee…', 'Calculating protein & fibre…', 'Scoring how healthy it is…'];

export default function Scan({ onClose, initialSlot, addMode, go }) {
  const profile = useStore((s) => s.profile);
  const provider = activeProvider(profile);
  const [img, setImg] = useState(null);
  const [stage, setStage] = useState('camera'); // camera | analyzing | result | error
  const [res, setRes] = useState(null);
  const [err, setErr] = useState('');
  const [slot, setSlot] = useState(initialSlot || guessSlot());
  const [msg, setMsg] = useState(0);
  const [busyNote, setBusyNote] = useState('');
  const lastB64 = useRef(null);
  const smallB64 = useRef(null);
  const [pendingId, setPendingId] = useState(null);
  const photoId = useRef(null);
  const [imported, setImported] = useState(0);
  // meals the user still has (turned-off meals are hidden everywhere they could be added)
  const activeSlots = mealSlots(profile).filter((s) => !(profile.offSlots || []).includes(s.key));

  useEffect(() => { if (stage !== 'analyzing') return; const t = setInterval(() => setMsg((m) => (m + 1) % MSGS.length), 1600); return () => clearInterval(t); }, [stage]);
  useEffect(() => { if (Capacitor.isNativePlatform()) capture(CameraSource.Camera); }, []);

  async function capture(source) {
    try {
      let dataUrl;
      if (Capacitor.isNativePlatform()) {
        const p = await Camera.getPhoto({ quality: 80, resultType: CameraResultType.DataUrl, source, width: 1600, correctOrientation: true });
        dataUrl = p.dataUrl;
      } else {
        dataUrl = await pickFileWeb();
      }
      if (!dataUrl) return;
      const small = await shrinkImage(dataUrl);
      setImg(small.dataUrl);
      lastB64.current = small.base64;
      try { smallB64.current = (await shrinkImage(dataUrl, 768)).base64; } catch { smallB64.current = small.base64; }
      photoId.current = newPhotoId();
      savePhotoFile(photoId.current, smallB64.current);
      setPendingId(null);
      run(small.base64, dataUrl);
    } catch (e) {
      if (String(e?.message || e).toLowerCase().includes('cancel')) return;
      setErr(String(e?.message || e)); setStage('error');
    }
  }

  async function run(base64, dataUrl) {
    // packaged food with a barcode in the photo: exact label values from Open Food Facts
    if (dataUrl) {
      const code = await findBarcode(dataUrl);
      if (code) {
        try {
          const item = await lookupBarcode(code);
          if (item) {
            setRes({ is_food: true, meal_name: item.name, items: [item], health_score: healthScore(sumNutrition([item]), []), verdict: 'Packaged food · values from the label (Open Food Facts)', tip: item.vegetarian === false ? '⚠️ Open Food Facts lists this product as non-vegetarian.' : 'Check the pack size and adjust the quantity if you ate more or less.', contains_non_veg: item.vegetarian === false, contains_alcohol: false, barcode: code });
            setStage('result'); return;
          }
        } catch { /* no internet: carry on with the AI or quick-pick */ }
      }
    }
    if (provider === 'offline') { setStage('pick'); return; }
    setStage('analyzing'); setBusyNote('');
    try {
      const p = getState().profile;
      const d = getDay();
      const remaining = p.targetKcal - dayTotals(d).kcal + burned(d, p.weightKg);
      const label = MEAL_SLOTS.find((s) => s.key === slot)?.label;
      const r = await analyzeWithProfile(p, { base64, mealLabel: label, remainingKcal: remaining, onStatus: setBusyNote });
      if (!r.is_food) { setErr('No food found in that photo. Try again with the plate in frame.'); setStage('error'); return; }
      setRes(r); setStage('result');
    } catch (e) {
      const m = String(e?.message || e);
      const keyBad = e?.status === 401;
      if (!keyBad) {
        // never block logging: save the photo for automatic re-analysis and let the user quick-pick now
        if (!pendingId) {
          addDiary({ id: photoId.current, slot, status: 'waiting' });
          setPendingId(queuePhoto({ photoId: photoId.current, slot }));
        }
        setErr(m);
        setStage('pick');
        return;
      }
      setErr(keyBad ? 'Your login has expired. Please log in again.' : m);
      setStage('error');
    }
  }

  function save() {
    tap();
    const newId = photoId.current || undefined;
    updateDay((d) => {
      const meals = { ...d.meals };
      const prev = meals[slot];
      // "Add another photo": keep the meal's existing foods and append the new ones (dosa, then bara, then idli…)
      const merge = addMode && prev && Array.isArray(prev.items) && prev.items.length;
      const items = merge ? [...prev.items, ...res.items] : res.items;
      const prevIds = merge ? (prev.photoIds || (prev.photoId ? [prev.photoId] : [])) : [];
      const photoIds = [...prevIds, ...(newId ? [newId] : [])];
      const name = merge ? [prev.name, res.meal_name].filter(Boolean).join(' + ') : res.meal_name;
      meals[slot] = {
        items,
        source: merge ? 'photo' : (res.quick ? 'quick-pick' : 'photo'),
        time: new Date().toISOString(),
        name,
        score: merge ? healthScore(sumNutrition(items), []) : res.health_score,
        photoId: photoIds[0],
        ...(photoIds.length ? { photoIds } : {}),
        ...(res.quick && pendingId ? { pendingId } : {}),
      };
      return { ...d, meals };
    });
    if (newId) addDiary({ id: newId, slot, status: res.quick && pendingId ? 'waiting' : 'done', name: res.meal_name, kcal: Math.round(sumNutrition(res.items).kcal) });
    onClose(true);
  }

  const setQty = (i, q) => setRes((r) => ({ ...r, items: r.items.map((it, j) => (j === i ? { ...it, qty: q } : it)) }));
  const total = res ? sumNutrition(res.items) : null;

  return (
    <motion.div className="scan" initial={{ opacity: 0, scale: 1.05 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }}>
      <div className="scan-photo">
        {img ? <motion.img src={img} initial={{ scale: 1.2, filter: 'blur(10px)' }} animate={{ scale: 1, filter: 'blur(0px)' }} /> : (
          <div className="scan-empty">
            <motion.div className="cam-big" animate={{ scale: [1, 1.08, 1] }} transition={{ repeat: Infinity, duration: 2 }}>📷</motion.div>
            <p className="muted">Point at your plate</p>
          </div>
        )}
        {/* meal picker overlaid on the photo (semi-transparent), so the whole plate stays visible */}
        <div className="slot-overlay">
          <button className="icon-btn scan-close" onClick={() => onClose(false)} aria-label="Close">✕</button>
          <div className="slot-scroll">
            {activeSlots.map((s) => (
              <button key={s.key} className={`chipbtn ${slot === s.key ? 'on' : ''}`} onClick={() => setSlot(s.key)}>{s.icon} {s.label}</button>
            ))}
          </div>
        </div>
        {stage === 'analyzing' && (
          <>
            <motion.div className="scanline" animate={{ top: ['0%', '100%', '0%'] }} transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }} />
            <div className="corners"><i /><i /><i /><i /></div>
            {[...Array(10)].map((_, i) => (
              <motion.span key={i} className="spark-dot" style={{ left: `${10 + Math.random() * 80}%`, top: `${10 + Math.random() * 80}%` }}
                animate={{ opacity: [0, 1, 0], scale: [0, 1.4, 0] }} transition={{ duration: 1.6, delay: i * 0.2, repeat: Infinity }} />
            ))}
          </>
        )}
      </div>

      <AnimatePresence mode="wait">
        {stage === 'analyzing' && (
          <motion.div key="a" className="scan-panel center col" initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ opacity: 0 }}>
            <div className="loader"><span /><span /><span /></div>
            <AnimatePresence mode="wait">
              <motion.p key={msg} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} className="small">{busyNote || MSGS[msg]}</motion.p>
            </AnimatePresence>
          </motion.div>
        )}

        {stage === 'camera' && (
          <motion.div key="c" className="scan-panel col gap" initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }}>
            <div className="row gap">
              <Button className="grow" onClick={() => capture(CameraSource.Camera)}>📸 Take photo</Button>
              <Button variant="ghost" onClick={() => capture(CameraSource.Photos)}>🖼️ One photo</Button>
            </div>
            <Button variant="ghost" onClick={async () => {
              try {
                const n = await importGalleryPhotos();
                if (n) { setImported(n); setTimeout(() => onClose(false), 1600); }
              } catch (e) { if (!String(e?.message || e).toLowerCase().includes('cancel')) { setErr(String(e?.message || e)); setStage('error'); } }
            }}>🗂️ Add many food photos from gallery</Button>
            {imported > 0 && <div className="tiny center">✅ {imported} photo{imported > 1 ? 's' : ''} saved — the AI will read them one by one in the background</div>}
          </motion.div>
        )}

        {stage === 'pick' && (
          <QuickPick key="q" slot={slot} queued={!!pendingId} reason={err} onDone={(r) => { setRes(r); setStage('result'); }}
            onSetup={() => { onClose(false); go('settings'); }} />
        )}

        {stage === 'error' && (
          <motion.div key="e" className="scan-panel col gap" initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }}>
            <b>😕 Couldn’t analyse</b>
            <p className="small muted">{err}</p>
            <div className="row gap wrap">{lastB64.current && <Button className="grow" onClick={() => run(lastB64.current)}>🔁 Try again</Button>}<Button variant={lastB64.current ? 'ghost' : 'primary'} onClick={() => capture(CameraSource.Camera)}>📸 Retake</Button><Button variant="ghost" onClick={() => setStage('pick')}>👆 Quick-pick</Button><Button variant="ghost" onClick={() => onClose(false)}>Close</Button></div>
          </motion.div>
        )}

        {stage === 'result' && res && (
          <motion.div key="r" className="scan-panel result" initial={{ y: 80, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ type: 'spring', stiffness: 200, damping: 22 }}>
            {res.contains_non_veg && profile.diet !== 'nonveg' && <div className="alert">⚠️ This looks like it may contain non-veg. Double-check before eating.</div>}
            {res.contains_alcohol && <div className="alert">🚫 Alcohol detected — not part of your plan.</div>}
            <div className="row gap center-v">
              <Ring size={92} stroke={9} value={res.health_score} max={10} colors={res.health_score >= 7 ? ['#00f5a0', '#00d9f5'] : res.health_score >= 4 ? ['#ffd166', '#ff9f43'] : ['#ff6b6b', '#ee5253']} id="hs">
                <b className="big2"><CountUp value={res.health_score} /></b><span className="tiny muted">/10</span>
              </Ring>
              <div className="grow">
                <div className="b">{res.meal_name}</div>
                <div className="big2 grad"><CountUp value={total.kcal} /> <small>kcal</small></div>
                <div className="small muted">{res.verdict}</div>
              </div>
            </div>
            <div className="macro-chips">
              <span className="chip p">P {Math.round(total.p)}g</span>
              <span className="chip c">C {Math.round(total.c)}g</span>
              <span className="chip f">F {Math.round(total.f)}g</span>
              <span className="chip fb">Fb {Math.round(total.fb)}g</span>
            </div>
            <div className="row-between"><b className="small">Foods found ({res.items.length})</b><span className="tiny muted">tap a name to rename</span></div>
            <ItemEditor items={res.items} diet={profile.diet} onChange={(items) => setRes((r) => ({ ...r, items }))} />
            <div className="tip-line small">💡 {res.tip}</div>
            <Button className="full" disabled={!res.items.length} onClick={save}>{addMode ? '➕ Add to ' : '✓ Save to '}{MEAL_SLOTS.find((s) => s.key === slot)?.label}</Button>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

const EXTRA_IDS = ['steamed_veg_bowl', 'steamed_veg_small', 'salad', 'onion_raw', 'oil_tsp'];
const SNACK = ['Snack', 'Fruit', 'Drinks', 'Breakfast', 'Sweets', 'Dairy'];
const MAIN = ['Dal', 'Sabzi', 'Grains', 'Protein', 'Dairy', 'Snack'];
const CAT_ORDER = { pre: ['Nuts', 'Drinks', 'Fruit'], breakfast: ['Breakfast', 'Dairy', 'Protein', 'Fruit', 'Drinks'], msnack: SNACK, lunch: MAIN, esnack: SNACK, dinner: MAIN, post: ['Dairy', 'Drinks', 'Fruit', 'Sweets'] };

const rid = () => Math.random().toString(36).slice(2, 7);
const num = (v, d = 0) => { const n = parseFloat(v); return Number.isFinite(n) ? n : d; };

/** Edit (or create) a food fully: name, emoji, serving, kcal and macros. Used for fixing a wrong
 *  scan and for adding a food manually when the search has no match. */
function FoodForm({ initial, submitLabel, onSave, onCancel }) {
  const [f, setF] = useState({ emoji: '🍽️', name: '', serving: '1 serving', kcal: '', p: '', c: '', f: '', fb: '', qty: 1, ...initial });
  const upd = (k, v) => setF((o) => ({ ...o, [k]: v }));
  const ok = f.name.trim() && num(f.kcal, -1) >= 0;
  return (
    <div className="food-form col gap-s">
      <div className="row gap-s">
        <input className="input input-s emoji-in" value={f.emoji} onChange={(e) => upd('emoji', [...e.target.value].slice(-2).join(''))} aria-label="Emoji" />
        <input className="input input-s grow" autoFocus placeholder="Food name" value={f.name} onChange={(e) => upd('name', e.target.value)} aria-label="Food name" />
      </div>
      <input className="input input-s" placeholder="Serving, e.g. 1 bowl (150 g)" value={f.serving} onChange={(e) => upd('serving', e.target.value)} aria-label="Serving size" />
      <div className="macro-inputs">
        {[['kcal', 'kcal'], ['p', 'P g'], ['c', 'C g'], ['f', 'F g'], ['fb', 'Fb g']].map(([k, l]) => (
          <label key={k} className="mi"><span className="tiny muted">{l}</span>
            <input className="input input-s" type="number" inputMode="decimal" min="0" value={f[k]} onChange={(e) => upd(k, e.target.value)} /></label>
        ))}
      </div>
      <div className="row gap-s center-v">
        <span className="tiny muted">Quantity</span>
        <div className="qty">
          <button type="button" aria-label="Less" onClick={() => upd('qty', Math.max(0.5, +(num(f.qty, 1) - 0.5).toFixed(1)))}>−</button>
          <span>{num(f.qty, 1)}×</span>
          <button type="button" aria-label="More" onClick={() => upd('qty', +(num(f.qty, 1) + 0.5).toFixed(1))}>+</button>
        </div>
        <b className="tiny grow right">{Math.round(num(f.kcal) * num(f.qty, 1))} kcal</b>
      </div>
      <div className="row gap-s">
        <Button className="grow" disabled={!ok} onClick={() => onSave({ emoji: f.emoji || '🍽️', name: f.name.trim(), serving: f.serving.trim() || '1 serving', kcal: num(f.kcal), p: num(f.p), c: num(f.c), f: num(f.f), fb: num(f.fb), qty: num(f.qty, 1) || 1, confidence: 1 })}>{submitLabel}</Button>
        <Button variant="ghost" onClick={onCancel}>Cancel</Button>
      </div>
    </div>
  );
}

/**
 * The foods found in a photo: fix any food fully (name, kcal, macros), change the amount, delete,
 * or add a missing food — search the bundled list, or add it manually with your own kcal if nothing matches.
 */
function ItemEditor({ items, diet, onChange }) {
  const [editing, setEditing] = useState(null); // index being fully edited
  const [adding, setAdding] = useState(false);
  const [q, setQ] = useState('');
  const [manual, setManual] = useState(false);
  const foods = foodsForDiet(diet);
  const hits = q.trim().length >= 2 ? searchFoods(q, diet, 12) : [];
  const set = (i, patch) => onChange(items.map((it, j) => (j === i ? { ...it, ...patch } : it)));
  const remove = (i) => { tap(); onChange(items.filter((_, j) => j !== i)); };
  const add = (f) => { tap(); onChange([...items, { ...f, id: 'add_' + (f.id || 'x') + '_' + rid(), qty: f.qty || 1, confidence: 1 }]); setQ(''); setAdding(false); setManual(false); };
  const closeAdd = () => { setAdding(false); setManual(false); setQ(''); };
  return (
    <div className="items editor">
      <AnimatePresence initial={false}>
        {items.map((it, i) => (
          <motion.div key={it.id || i} layout className="item" initial={{ opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -40, height: 0, padding: 0 }} transition={{ delay: 0.05 * i }}>
            {editing === i ? (
              <div className="grow">
                <FoodForm initial={{ emoji: it.emoji, name: it.name, serving: it.serving, kcal: it.kcal, p: it.p, c: it.c, f: it.f, fb: it.fb, qty: it.qty || 1 }}
                  submitLabel="Save food" onCancel={() => setEditing(null)}
                  onSave={(v) => { set(i, v); setEditing(null); }} />
              </div>
            ) : (
              <>
                <span className="emoji">{it.emoji || '🍽️'}</span>
                <div className="grow">
                  <button className="item-name small" onClick={() => { tap(); setEditing(i); }}>{it.name} <span className="tiny muted">✎ edit</span></button>
                  <div className="item-sub">
                    <span className="tiny muted grow ellipsis">{it.serving}{it.confidence < 0.6 ? ' · unsure' : ''}</span>
                    <div className="qty">
                      <button aria-label="Less" onClick={() => set(i, { qty: Math.max(0.5, +((it.qty || 1) - 0.5).toFixed(1)) })}>−</button>
                      <span>{it.qty || 1}×</span>
                      <button aria-label="More" onClick={() => set(i, { qty: +((it.qty || 1) + 0.5).toFixed(1) })}>+</button>
                    </div>
                    <b className="tiny item-kcal">{Math.round((it.kcal || 0) * (it.qty || 1))}<small>kcal</small></b>
                  </div>
                </div>
                <button className="item-del" aria-label={`Remove ${it.name}`} onClick={() => remove(i)}>✕</button>
              </>
            )}
          </motion.div>
        ))}
      </AnimatePresence>
      {!items.length && <div className="tiny muted center-text">No foods left — add one below.</div>}
      {adding ? (
        manual ? (
          <FoodForm initial={{ name: q.trim() }} submitLabel="Add food" onCancel={closeAdd} onSave={add} />
        ) : (
          <div className="col gap-s">
            <div className="search"><span>🔎</span><input autoFocus placeholder={`Search ${foods.length} foods${diet === 'nonveg' ? ' (veg + non-veg)' : ''}…`} value={q} onChange={(e) => setQ(e.target.value)} /><button className="tiny muted" onClick={closeAdd}>Cancel</button></div>
            {hits.map((f) => (
              <button key={f.id} className="add-hit" onClick={() => add(f)}>
                <span className="emoji">{f.emoji}</span>
                <span className="grow small left">{f.name}<span className="tiny muted"> · {f.serving}</span></span>
                <b className="tiny">{f.kcal} kcal</b><span className="add-plus">＋</span>
              </button>
            ))}
            {q.trim().length >= 2 && (
              <button className="add-manual" onClick={() => { tap(); setManual(true); }}>
                ✏️ Not in the list? Add “{q.trim()}” with your own kcal
              </button>
            )}
          </div>
        )
      ) : (
        <button className="add-food" onClick={() => { tap(); setAdding(true); }}>＋ Add a food the photo missed</button>
      )}
    </div>
  );
}

// Free, offline: tap what's on the plate (your plan's items for this meal come first).
function QuickPick({ slot, onDone, onSetup, queued, reason }) {
  const diet = useStore((s) => s.profile.diet);
  const FOODS = foodsForDiet(diet);
  const [q, setQ] = useState('');
  const [picked, setPicked] = useState([]);
  const [packaged, setPackaged] = useState({ q: '', items: [], busy: false, err: '' });
  const planned = planForDate().meals[slot]?.items || [];
  const plannedIds = new Set(planned.map((i) => i.id));
  const list = q
    ? [...searchFoods(q, diet, 24), ...(packaged.q === q ? packaged.items : [])]
    : [...planned, ...FOODS.filter((f) => !plannedIds.has(f.id) && EXTRA_IDS.includes(f.id)), ...FOODS.filter((f) => !plannedIds.has(f.id) && !EXTRA_IDS.includes(f.id) && CAT_ORDER[slot].includes(f.cat)).sort((x, y) => CAT_ORDER[slot].indexOf(x.cat) - CAT_ORDER[slot].indexOf(y.cat)).slice(0, 36)];
  const findPackaged = async () => {
    tap(); setPackaged({ q, items: [], busy: true, err: '' });
    try { const items = await searchPackaged(q); setPackaged({ q, items, busy: false, err: items.length ? '' : 'No packaged food found with that name.' }); }
    catch (e) { setPackaged({ q, items: [], busy: false, err: String(e?.message || e) }); }
  };
  const toggle = (f) => { tap(); setPicked((p) => (p.some((x) => x.id === f.id) ? p.filter((x) => x.id !== f.id) : [...p, f])); };
  const done = () => {
    const items = picked.map((f) => ({ ...f, id: 'qp_' + f.id, qty: 1 }));
    const n = sumNutrition(items);
    const score = healthScore(n, picked.flatMap((f) => f.tags || []));
    onDone({
      is_food: true, meal_name: picked.map((f) => f.name).slice(0, 2).join(' + ') || 'Meal', items,
      health_score: score,
      verdict: score >= 7 ? 'Balanced, protein-smart choice 👍' : score >= 4 ? 'Okay — could use more protein or veggies' : 'Heavy meal — keep the next one light',
      tip: n.p < 15 ? 'Add curd, paneer, dal or sprouts for protein.' : n.fb < 5 ? 'Add a salad or sabzi for fibre.' : 'Great — remember a glass of water.',
      contains_non_veg: false, contains_alcohol: false, quick: true,
    });
  };
  return (
    <motion.div className="scan-panel result col gap" initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }}>
      {queued && (
        <div className="queued">
          <b className="small">📶 The food AI is busy — your photo is saved</b>
          <div className="tiny muted">Log it now with a quick pick. The photo is re-checked automatically in the background and the exact AI numbers will replace this estimate.</div>
          {reason && <div className="tiny muted" style={{ opacity: 0.6, marginTop: 4 }}>{reason}</div>}
        </div>
      )}
      <div className="row-between"><b>👆 Tap what’s on your plate</b><span className="tiny muted">free · offline</span></div>
      <div className="search"><span>🔎</span><input placeholder="Search foods…" value={q} onChange={(e) => setQ(e.target.value)} /></div>
      <div className="pick-grid">
        {list.map((f) => {
          const on = picked.some((x) => x.id === f.id);
          return (
            <motion.button key={f.id} className={`pick ${on ? 'on' : ''}`} whileTap={{ scale: 0.9 }} onClick={() => toggle(f)}>
              <span className="emoji">{f.emoji}</span>
              <span className="tiny">{f.name}</span>
              <span className="tiny muted">{f.kcal} kcal{plannedIds.has(f.id) ? ' · plan' : ''}</span>
            </motion.button>
          );
        })}
      </div>
      {q.trim().length >= 3 && (
        <div className="tiny muted center-text">
          {packaged.busy ? 'Searching packaged foods…' : <button className="link tiny" onClick={findPackaged}>🛒 Search packaged foods for “{q}”</button>}
          {packaged.err && packaged.q === q && <div>{packaged.err}</div>}
          <div style={{ opacity: 0.7, marginTop: 2 }}>Packaged-food data from <a href="https://world.openfoodfacts.org" target="_blank" rel="noreferrer">Open Food Facts</a> (ODbL)</div>
        </div>
      )}
      <Button className="full" disabled={!picked.length} onClick={done}>Continue with {picked.length} item{picked.length === 1 ? '' : 's'} →</Button>
      {!queued && <button className="tiny muted link" onClick={onSetup}>Want automatic photo reading? Turn on AI photo reading in Settings</button>}
    </motion.div>
  );
}

function pickFileWeb() {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file'; input.accept = 'image/*'; input.capture = 'environment';
    input.onchange = () => {
      const f = input.files?.[0]; if (!f) return resolve(null);
      const r = new FileReader(); r.onload = () => resolve(r.result); r.readAsDataURL(f);
    };
    input.click();
  });
}
