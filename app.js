import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import config from './config.js';

/* ---------- Setup ---------- */

const $app = document.getElementById('app');
const $sheet = document.getElementById('sheet');
const $toast = document.getElementById('toast');

const configured = !String(config.SUPABASE_URL).includes('YOUR-PROJECT') && !String(config.SUPABASE_ANON_KEY).startsWith('YOUR-');
const db = configured ? createClient(config.SUPABASE_URL, config.SUPABASE_ANON_KEY) : null;

const CATS = {
  meat: 'Meat', seafood: 'Seafood', produce: 'Fruit and veg', dairy: 'Dairy and eggs',
  prepared: 'Leftovers', frozen: 'Frozen foods', drinks: 'Drinks', pantry: 'Pantry staples', other: 'Other',
};

const KINDS = { fridge: 'Fridge', freezer: 'Freezer', pantry: 'Pantry' };
const kindLabel = (u) => KINDS[u?.kind] || 'Fridge';

const store = {
  get(k) { try { return localStorage.getItem('shelfwise.' + k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem('shelfwise.' + k, v); } catch { /* private mode */ } },
};

const S = {
  user: null, ready: false,
  locations: [], units: [], items: [], shopping: [], urls: {},
  locId: store.get('loc'),
  drafts: { add: [], trip: [] },
  addTab: 'photo', addDest: null, unitFilter: 'all', usedQty: 1,
  meals: null, mealOpts: { scope: 'all', useExpiring: true, quick: false, mealType: 'any', request: '' },
  busy: null, authMode: 'signin', authError: '', search: '', lastPath: null,
  people: {}, arrange: null, loadedAt: 0,
};

/* ---------- Icons (inline, no downloads) ---------- */

const svg = (d, w = 22, sw = 2) => `<svg width="${w}" height="${w}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const I = {
  home: svg('<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z"/>', 24),
  addc: svg('<circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/>', 24),
  sparkle: svg('<path d="M12 3l1.8 4.7 4.7 1.8-4.7 1.8L12 16l-1.8-4.7-4.7-1.8 4.7-1.8z"/>', 24),
  list: svg('<path d="M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01"/>', 24),
  fridge: svg('<rect x="5" y="2" width="14" height="20" rx="2"/><path d="M5 10h14M9 5v2M9 13v3"/>', 22, 1.8),
  freezer: svg('<path d="M12 2v20M4 7l16 10M4 17L20 7"/>', 22, 1.8),
  plus: svg('<path d="M12 5v14M5 12h14"/>', 18, 2.4),
  back: svg('<path d="M15 6l-6 6 6 6"/>', 20, 2.2),
  right: svg('<path d="M9 6l6 6-6 6"/>', 18),
  down: svg('<path d="M6 9l6 6 6-6"/>', 20, 2.4),
  x: svg('<path d="M6 6l12 12M18 6L6 18"/>', 18, 2.2),
  camera: svg('<path d="M4 7h3l2-3h6l2 3h3a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1z"/><circle cx="12" cy="13" r="4"/>', 30, 1.6),
  receipt: svg('<path d="M6 2h12v20l-3-2-3 2-3-2-3 2z"/><path d="M9 7h6M9 11h6M9 15h4"/>', 24, 1.8),
  bag: svg('<path d="M5 8h14l-1 13H6z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/>', 24, 1.8),
  arrow: svg('<path d="M5 12h14M13 6l6 6-6 6"/>', 18, 2.4),
  search: svg('<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>', 20),
  check: svg('<path d="M5 12l5 5 9-10"/>', 16, 3),
  trash: svg('<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>', 20, 1.8),
  move: svg('<path d="M4 12h16M14 6l6 6-6 6"/>', 20, 1.8),
  edit: svg('<path d="M4 20h4L19 9l-4-4L4 16z"/>', 20, 1.8),
  menu: svg('<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>', 22, 3),
  pantry: svg('<path d="M4 3h16v18H4zM4 9h16M4 15h16"/><path d="M8 6h2M13 12h3M8 18h3"/>', 22, 1.8),
  tap: svg('<path d="M9 11V5a2 2 0 0 1 4 0v6"/><path d="M13 10a2 2 0 0 1 4 0v1a2 2 0 0 1 4 0v4a6 6 0 0 1-6 6h-1a6 6 0 0 1-5-2.7L5.6 14a1.8 1.8 0 0 1 2.9-2.1L9 13"/>', 18, 2),
  users: svg('<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7M18 14.5a6.5 6.5 0 0 1 3.5 5.5"/>', 20, 1.8),
  pin: svg('<path d="M12 21s-7-6.2-7-12a7 7 0 0 1 14 0c0 5.8-7 12-7 12z"/><circle cx="12" cy="9" r="2.5"/>', 18, 2),
  photo: svg('<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M21 16l-5-5-8 8"/>', 18, 2),
};

/* ---------- Small helpers ---------- */

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const newId = () => (crypto.randomUUID ? crypto.randomUUID() : String(Date.now() + Math.random()));
const todayISO = () => { const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); };
const parseDay = (s) => { const [y, m, d] = String(s).split('-').map(Number); return new Date(y, m - 1, d); };
const daysFrom = (a, b) => Math.round((parseDay(b) - parseDay(a)) / 86400000);
const fmtDay = (s) => parseDay(s).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
const fmtQty = (n) => { const v = Number(n); return Number.isInteger(v) ? String(v) : String(Math.round(v * 100) / 100); };
const qtyText = (it) => fmtQty(it.quantity) + (it.unit_label ? ' ' + it.unit_label : '');
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

async function q(request) {
  const { data, error } = await request;
  if (error) throw error;
  return data;
}

let toastTimer;
function toast(msg, bad = false) {
  $toast.textContent = msg;
  $toast.className = 'toast' + (bad ? ' bad' : '');
  $toast.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { $toast.hidden = true; }, bad ? 4500 : 2600);
}
function fail(err) {
  console.error(err);
  const msg = err?.message || String(err);
  toast(/fetch|network/i.test(msg) ? "Couldn't reach the server. Check your connection." : msg, true);
}

const unitById = (id) => S.units.find((u) => u.id === id);
const locById = (id) => S.locations.find((l) => l.id === id);
const unitsIn = (locId) => S.units.filter((u) => u.location_id === locId);
const itemsIn = (unitId) => S.items.filter((i) => i.unit_id === unitId);
const curLoc = () => locById(S.locId) || S.locations[0];
function setLoc(id) { S.locId = id; if (id) store.set('loc', id); }
const usernameOf = (u) => u?.user_metadata?.username || String(u?.email || '').split('@')[0];
const photoUrl = (row) => (row?.photo_path ? S.urls[row.photo_path] : null);

/* ---------- Freshness ---------- */

// Without an expiry date, an item is flagged by how long it has been stored.
function itemStatus(it) {
  const today = todayISO();
  if (it.expires_on) {
    const left = daysFrom(today, it.expires_on);
    return left < 0 ? 'check' : left <= 3 ? 'soon' : 'ok';
  }
  const age = daysFrom(it.added_on, today);
  const unit = unitById(it.unit_id);
  let soon = 14; let check = 30;
  if (unit?.kind === 'freezer') { soon = 90; check = 180; }
  else if (unit?.kind === 'pantry') { soon = 180; check = 365; }
  else if (['meat', 'seafood'].includes(it.category)) { soon = 2; check = 4; }
  else if (['produce', 'dairy', 'prepared'].includes(it.category)) { soon = 4; check = 8; }
  return age >= check ? 'check' : age >= soon ? 'soon' : 'ok';
}
const statusRank = { check: 0, soon: 1, ok: 2 };
const badge = (st) => (st === 'soon' ? '<span class="badge soon">Use soon</span>' : st === 'check' ? '<span class="badge check">Check it</span>' : '');
const sortItems = (list) => [...list].sort((a, b) => statusRank[itemStatus(a)] - statusRank[itemStatus(b)] || a.name.localeCompare(b.name));

/* ---------- Typed items ---------- */

const UNIT_WORDS = {
  lb: 'lb', lbs: 'lb', pound: 'lb', pounds: 'lb', oz: 'oz', kg: 'kg', g: 'g',
  bag: 'bag', bags: 'bag', box: 'box', boxes: 'box', pack: 'pack', packs: 'pack', can: 'can', cans: 'can',
  bottle: 'bottle', bottles: 'bottle', carton: 'carton', cartons: 'carton', jar: 'jar', jars: 'jar',
  tub: 'tub', tubs: 'tub', gallon: 'gallon', gallons: 'gallon', gal: 'gallon', dozen: 'dozen',
};
function parseQuick(text) {
  let t = text.trim().replace(/\s+/g, ' ');
  let quantity = 1; let unit = '';
  const lead = t.match(/^(\d+(?:[.,]\d+)?)\s*(.*)$/);
  if (lead) { quantity = parseFloat(lead[1].replace(',', '.')); t = lead[2]; }
  else {
    const trail = t.match(/^(.*?)\s*[x×]\s*(\d+(?:[.,]\d+)?)$/i) || t.match(/^(.*\D)\s+(\d+(?:[.,]\d+)?)$/);
    if (trail) { t = trail[1]; quantity = parseFloat(trail[2].replace(',', '.')); }
  }
  const word = t.match(/^([a-z]+)\b\.?\s*(?:of\s+)?(.*)$/i);
  if (word && UNIT_WORDS[word[1].toLowerCase()] && word[2]) { unit = UNIT_WORDS[word[1].toLowerCase()]; t = word[2]; }
  const name = t.trim().slice(0, 80);
  if (!name) return null;
  return { name, quantity: quantity > 0 ? quantity : 1, unit_label: unit, category: guessCategory(name) };
}
const CAT_WORDS = [
  ['frozen', /frozen|ice cream|popsicle|pizza|waffle|fries|nugget|tater|peas\b|corn\b/],
  ['seafood', /salmon|fish|shrimp|tuna|cod|tilapia|crab|scallop|lobster|prawn/],
  ['meat', /chicken|beef|pork|steak|turkey|bacon|sausage|ham\b|lamb|chop|rib|meatball|hot dog|brisket|veal|venison|deli/],
  ['dairy', /milk|cheese|yogurt|yoghurt|butter|cream|egg|cottage|sour cream/],
  ['produce', /apple|banana|lettuce|spinach|carrot|onion|pepper|tomato|berr|broccoli|potato|lemon|lime|fruit|kale|cucumber|avocado|celery|mushroom|garlic|cilantro|parsley|grape|orange|salad|zucchini|squash|herb|cabbage|melon|peach|pear/],
  ['prepared', /leftover|soup|lasagna|casserole|sauce|chili|stew|meal|dip|hummus|salsa/],
  ['drinks', /juice|soda|water|beer|wine|coffee|tea|kombucha|lemonade|seltzer/],
  ['pantry', /rice|pasta|noodle|cereal|flour|sugar|canned|beans|oats|cracker|chips|snack|spice|oil\b|vinegar|peanut butter|honey|bread|tortilla/],
];
function guessCategory(name) {
  const n = name.toLowerCase();
  for (const [cat, re] of CAT_WORDS) if (re.test(n)) return cat;
  return 'other';
}
function defaultDest(category) {
  const units = unitsIn(curLoc()?.id);
  const freezer = units.find((u) => u.kind === 'freezer');
  const fridge = units.find((u) => u.kind === 'fridge');
  if (['frozen', 'meat', 'seafood'].includes(category) && freezer) return freezer.id;
  const pantry = units.find((u) => u.kind === 'pantry');
  if (['pantry', 'drinks'].includes(category) && pantry) return pantry.id;
  return (fridge || units[0] || S.units[0])?.id || null;
}

/* ---------- Pictures ---------- */

async function loadImage(file) {
  try { return await createImageBitmap(file, { imageOrientation: 'from-image' }); } catch { /* fall back below */ }
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Couldn't open that photo. Try a different one."));
    img.src = URL.createObjectURL(file);
  });
}
// Shrinks photos on the phone so uploads are small and AI costs stay low.
async function shrink(file, max, as) {
  const img = await loadImage(file);
  const w = img.width; const h = img.height;
  const scale = Math.min(1, max / Math.max(w, h));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(w * scale); canvas.height = Math.round(h * scale);
  canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
  if (as === 'base64') return canvas.toDataURL('image/jpeg', 0.8).split(',')[1];
  return new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.8));
}
async function signPhotos(paths) {
  const todo = [...new Set(paths.filter((p) => p && !S.urls[p]))];
  if (!todo.length) return;
  try {
    const { data } = await db.storage.from('photos').createSignedUrls(todo, 60 * 60 * 24 * 7);
    (data || []).forEach((d) => { if (d.signedUrl && d.path) S.urls[d.path] = d.signedUrl; });
  } catch (e) { console.warn('Photos unavailable', e); }
}
async function uploadPhoto(file, table, id) {
  const list = table === 'locations' ? S.locations : S.units;
  const row = list.find((r) => r.id === id);
  if (!row) return;
  const blob = await shrink(file, table === 'locations' ? 1600 : 1000, 'blob');
  const path = `${S.user.id}/${table}-${id}-${Date.now()}.jpg`;
  const { error } = await db.storage.from('photos').upload(path, blob, { contentType: 'image/jpeg', upsert: true });
  if (error) throw error;
  const updated = await q(db.from(table).update({ photo_path: path }).eq('id', id).select().single());
  if (row.photo_path) db.storage.from('photos').remove([row.photo_path]).catch(() => {});
  Object.assign(row, updated);
  await signPhotos([path]);
}
async function removePhoto(table, id) {
  const list = table === 'locations' ? S.locations : S.units;
  const row = list.find((r) => r.id === id);
  if (!row?.photo_path) return;
  await q(db.from(table).update({ photo_path: null }).eq('id', id));
  db.storage.from('photos').remove([row.photo_path]).catch(() => {});
  row.photo_path = null;
}
const bgStyle = (url) => `background-image: linear-gradient(rgba(14,59,46,.55), rgba(14,59,46,.88)), url('${esc(url)}')`;
const thumb = (u) => {
  const url = photoUrl(u);
  if (url) return `<img class="thumb" src="${esc(url)}" alt="">`;
  return `<span class="unit-icon ${u.kind}">${I[u.kind] || I.fridge}</span>`;
};

/* ---------- AI ---------- */

async function ai(body) {
  const { data, error } = await db.functions.invoke('ai', { body });
  if (error) {
    let msg = "AI isn't available right now. You can still add items by typing.";
    try { const j = await error.context.json(); if (j?.error) msg = j.error; } catch { /* keep default */ }
    throw new Error(msg);
  }
  return data;
}

/* ---------- Data ---------- */

async function loadAll() {
  const [locations, units, items, shopping] = await Promise.all([
    q(db.from('locations').select('*').order('created_at')),
    q(db.from('units').select('*').order('created_at')),
    q(db.from('items').select('*').order('created_at', { ascending: false })),
    q(db.from('shopping_items').select('*').order('created_at')),
  ]);
  Object.assign(S, { locations, units, items, shopping });
  if (!S.locations.length) await createStarter();
  if (!locById(S.locId)) setLoc(S.locations[0]?.id);
  await signPhotos([...S.locations, ...S.units].map((r) => r.photo_path));
  S.people = {};
  S.loadedAt = Date.now();
  S.ready = true;
}
// A new account starts with one place and a fridge and freezer, so it's never empty.
async function createStarter() {
  const loc = await q(db.from('locations').insert({ name: 'Home' }).select().single());
  const units = await q(db.from('units').insert([
    { location_id: loc.id, name: 'Kitchen fridge', kind: 'fridge' },
    { location_id: loc.id, name: 'Freezer', kind: 'freezer' },
  ]).select());
  S.locations = [loc];
  S.units = units;
  setLoc(loc.id);
}
async function logUsage(name, quantity, action) {
  try { await db.from('usage_log').insert({ item_name: name, quantity, action }); } catch { /* history is optional */ }
}
async function useAmount(item, amount, action = 'used') {
  if (amount >= Number(item.quantity)) {
    await q(db.from('items').delete().eq('id', item.id));
    S.items = S.items.filter((i) => i.id !== item.id);
  } else {
    const quantity = Math.round((Number(item.quantity) - amount) * 100) / 100;
    await q(db.from('items').update({ quantity }).eq('id', item.id));
    item.quantity = quantity;
  }
  logUsage(item.name, Math.min(amount, Number(item.quantity)), action);
}
async function insertItems(rows) {
  const clean = rows.filter((r) => r.name.trim() && r.dest).map((r) => ({
    unit_id: r.dest, name: r.name.trim().slice(0, 80), quantity: Number(r.quantity) > 0 ? Number(r.quantity) : 1,
    unit_label: r.unit_label || null, category: r.category || guessCategory(r.name),
  }));
  if (!clean.length) return [];
  const saved = await q(db.from('items').insert(clean).select());
  S.items = [...saved, ...S.items];
  return saved;
}

/* ---------- Routing ---------- */

function route() {
  const h = location.hash.replace(/^#/, '') || '/';
  const [path, qs = ''] = h.split('?');
  return { path, parts: path.split('/').filter(Boolean), params: Object.fromEntries(new URLSearchParams(qs)) };
}
function go(hash) { if (location.hash === hash) render(); else location.hash = hash; }

function render() {
  if (!configured) { $app.innerHTML = setupView(); return; }
  if (!S.user) { $app.innerHTML = authView(); return; }
  if (S.loadError) { $app.innerHTML = loadErrorView(); return; }
  if (!S.ready) { $app.innerHTML = '<div class="boot">Loading your kitchen…</div>'; return; }
  const { path, parts, params } = route();
  const views = {
    unit: () => unitView(parts[1]), add: () => addView(params), trip: tripView, meals: mealsView,
    list: listView, search: searchView, soon: soonView,
  };
  $app.innerHTML = (views[parts[0]] || homeView)();
  if (S.lastPath !== path) {
    window.scrollTo(0, 0);
    S.lastPath = path;
    $app.querySelector('[autofocus]')?.focus();
  }
}

function tabbar(on) {
  const t = (k, href, icon, label) => `<a class="tab${on === k ? ' on' : ''}" href="${href}"${on === k ? ' aria-current="page"' : ''}>${icon}${label}</a>`;
  return `<nav class="tabbar" aria-label="Main">${t('home', '#/', I.home, 'Places')}${t('add', '#/add', I.addc, 'Add')}${t('meals', '#/meals', I.sparkle, 'Meals')}${t('list', '#/list', I.list, 'Shopping')}</nav>`;
}
function unitOptions(selected, onlyLoc) {
  const locs = onlyLoc ? [onlyLoc] : S.locations;
  return locs.map((l) => {
    const units = unitsIn(l.id);
    if (!units.length) return '';
    const opts = units.map((u) => `<option value="${u.id}"${u.id === selected ? ' selected' : ''}>${esc(u.name)}</option>`).join('');
    return S.locations.length > 1 && !onlyLoc ? `<optgroup label="${esc(l.name)}">${opts}</optgroup>` : opts;
  }).join('');
}

/* ---------- Views ---------- */

function setupView() {
  return `<div class="auth"><div class="hero">${brand()}<h1>Almost ready</h1>
  <p style="color:var(--on-dark-muted)">Add your Supabase address and key to <b>config.js</b>, then reload this page. The README walks you through it.</p></div></div>`;
}
function loadErrorView() {
  return `<div class="auth"><div class="hero">${brand()}<h1>Couldn't load your kitchen</h1>
  <p style="color:var(--on-dark-muted)">${esc(S.loadError)}</p></div>
  <div class="panel-form"><button class="btn btn-primary btn-block" data-act="retry-load">Try again</button>
  <button class="btn btn-outline btn-block" data-act="sign-out">Sign out</button></div></div>`;
}
function brand() {
  return `<div class="brand"><img src="icons/icon.svg" width="48" height="48" alt=""><span>Shelf<em>Wise</em></span></div>`;
}

function authView() {
  const up = S.authMode === 'signup';
  return `<div class="auth">
  <div class="hero">${brand()}
    <div class="grow-col" style="gap:8px"><h1>${up ? 'Create your<br>account' : 'Every shelf,<br>accounted for.'}</h1>
    <p style="color:var(--on-dark-muted)">${up ? 'Your fridges, freezers and lists stay private to you.' : 'Sign in to see your fridges, freezers and meal ideas.'}</p></div>
  </div>
  <form class="panel-form" data-submit="auth" novalidate>
    <div class="field"><label for="username">Username</label>
      <input class="input" id="username" name="username" autocomplete="username" autocapitalize="none" spellcheck="false" placeholder="jordan.m" value="${esc(S.authName || '')}" required></div>
    <div class="field"><label for="password">Password</label>
      <input class="input" id="password" name="password" type="password" autocomplete="${up ? 'new-password' : 'current-password'}" required minlength="8">
      ${up ? '<span class="hint">At least 8 characters.</span>' : ''}</div>
    ${S.authError ? `<p class="error" role="alert">${esc(S.authError)}</p>` : ''}
    <button class="btn btn-primary btn-block" type="submit"${S.busy === 'auth' ? ' disabled' : ''}>${S.busy === 'auth' ? 'One moment…' : up ? 'Create account' : 'Sign in'}</button>
    <button class="btn btn-outline btn-block" type="button" data-act="auth-mode">${up ? 'I already have an account' : 'Create an account'}</button>
  </form></div>`;
}

function homeView() {
  const loc = curLoc();
  const units = unitsIn(loc.id);
  const items = S.items.filter((i) => units.some((u) => u.id === i.unit_id));
  const soon = items.filter((i) => itemStatus(i) !== 'ok').length;
  const name = usernameOf(S.user);
  const shared = loc.user_id !== S.user.id;
  return `<div class="screen">
  <header class="top">
    <div class="top-row">
      <div class="grow-col"><span class="sub">Hi, ${esc(name)}${shared ? ' · Shared with you' : ''}</span>
        <button class="loc-switch" data-act="open-locations" aria-label="Switch place, now ${esc(loc.name)}"><h1>${esc(loc.name)}</h1>${I.down}</button></div>
      <div class="row-gap"><a class="iconbtn" href="#/search" aria-label="Search all items">${I.search}</a>
        <button class="iconbtn mint" data-act="open-account" aria-label="Account" style="font-weight:800">${esc(name.slice(0, 2).toUpperCase())}</button></div>
    </div>
    <div class="stats">
      <div class="stat"><b>${items.length}</b><span>Items</span></div>
      <a class="stat amber" href="#/soon"><b>${soon}</b><span>Use soon</span></a>
      <div class="stat"><b>${units.length}</b><span>Storage spots</span></div>
    </div>
    <a class="cta" href="#/meals">${I.sparkle}<span class="grow">What can I make tonight?</span><span class="go">${I.arrow}</span></a>
  </header>
  <main class="body">
    ${sceneBlock(loc, units)}
    <div class="section-head"><h2>Fridges, freezers and pantries</h2><button class="btn btn-soft btn-sm" data-act="new-unit">${I.plus} Add</button></div>
    ${units.length ? units.map(unitCard).join('') : `<div class="card empty"><h3>Add your first fridge, freezer or pantry</h3><p>Then start adding what's inside.</p><button class="btn btn-primary" data-act="new-unit">${I.plus} Add one</button></div>`}
  </main>${tabbar('home')}</div>`;
}
// The place's photo with a button pinned on each fridge, freezer and pantry.
function sceneBlock(loc, units) {
  const url = photoUrl(loc);
  const arranging = S.arrange?.locId === loc.id;
  if (!url) {
    return `<button class="scene-empty" data-act="edit-loc" data-id="${loc.id}">${I.photo}<span class="grow-col"><b>Add a photo of your ${esc(loc.name.toLowerCase() === 'home' ? 'kitchen' : 'place')}</b><span class="hint">Then pin each fridge, freezer and pantry on it, and tap the picture to open them.</span></span></button>`;
  }
  const placed = units.filter((u) => u.pos_x != null && u.pos_y != null);
  const pins = placed.map((u) => {
    const n = itemsIn(u.id).length;
    const side = u.pos_x > 78 ? 'right' : u.pos_x < 22 ? 'left' : 'mid';
    const sel = arranging && S.arrange.unitId === u.id ? ' sel' : '';
    return `<button class="hotspot ${side}${sel}" style="left:${Number(u.pos_x)}%;top:${Number(u.pos_y)}%" data-act="${arranging ? 'arrange-pick' : 'open-unit'}" data-id="${u.id}" aria-label="Open ${esc(u.name)}, ${plural(n, 'item')}">
      <span>${esc(u.name)}</span>${n ? `<small>${n}</small>` : ''}${I.tap}</button>`;
  }).join('');
  const sel = arranging ? unitById(S.arrange.unitId) : null;
  return `<div class="scene${arranging ? ' arranging' : ''}">
    <div class="scene-pic" ${arranging ? 'data-act="arrange-drop"' : ''}>
      <img src="${esc(url)}" alt="Photo of ${esc(loc.name)}">${pins}
    </div>
    ${arranging ? `<div class="arrange-bar">
        <p class="label">${sel ? `Tap the photo where <b>${esc(sel.name)}</b> is` : 'Choose what to pin'}</p>
        <div class="chips">${units.map((u) => `<button class="chip${S.arrange.unitId === u.id ? ' on' : ''}" data-act="arrange-pick" data-id="${u.id}">${u.pos_x != null ? '✓ ' : ''}${esc(u.name)}</button>`).join('')}</div>
        <div class="photo-actions">${sel && sel.pos_x != null ? `<button class="btn btn-soft btn-sm" data-act="arrange-clear" data-id="${sel.id}">Remove ${esc(sel.name)} from photo</button>` : ''}
          <button class="btn btn-primary btn-sm" data-act="arrange-done">Done</button></div></div>`
      : `<button class="scene-edit" data-act="arrange-start" data-id="${loc.id}">${I.pin}${placed.length ? 'Move buttons' : 'Pin your storage on this photo'}</button>`}
  </div>`;
}
function unitCard(u) {
  const items = itemsIn(u.id);
  const soon = items.filter((i) => itemStatus(i) !== 'ok').length;
  return `<a class="row unit-card" href="#/unit/${u.id}">${thumb(u)}
    <span class="grow"><span class="title">${esc(u.name)}</span><span class="meta">${plural(items.length, 'item')} · ${kindLabel(u)}${u.pos_x != null && photoUrl(locById(u.location_id)) ? ' · On photo' : ''}</span></span>
    ${soon ? `<span class="badge soon">${soon} soon</span>` : ''}${I.right}</a>`;
}
function itemRow(it, showUnit) {
  const unit = unitById(it.unit_id);
  const bits = [];
  if (showUnit && unit) bits.push(esc(unit.name));
  bits.push(it.expires_on ? `Use by ${fmtDay(it.expires_on)}` : `Added ${fmtDay(it.added_on)}`);
  return `<button class="row" data-act="open-item" data-id="${it.id}">
    <span class="grow"><span class="title">${esc(it.name)}</span><span class="meta">${bits.join(' · ')}</span></span>
    ${badge(itemStatus(it))}<span class="badge qty">${esc(qtyText(it))}</span></button>`;
}

function unitView(id) {
  const u = unitById(id);
  if (!u) return homeView();
  const loc = locById(u.location_id);
  if (loc && loc.id !== S.locId) setLoc(loc.id);
  const all = itemsIn(u.id);
  const cats = [...new Set(all.map((i) => i.category))];
  if (S.unitFilter !== 'all' && !cats.includes(S.unitFilter)) S.unitFilter = 'all';
  const shown = sortItems(S.unitFilter === 'all' ? all : all.filter((i) => i.category === S.unitFilter));
  const soon = all.filter((i) => itemStatus(i) !== 'ok').length;
  const url = photoUrl(u);
  return `<div class="screen">
  <header class="top${url ? ' has-photo' : ''}"${url ? ` style="${bgStyle(url)}"` : ''}>
    <div class="top-row"><a class="back" href="#/">${I.back}${esc(loc?.name || 'Back')}</a>
      <div class="row-gap"><button class="iconbtn" data-act="unit-menu" data-id="${u.id}" aria-label="Edit ${esc(u.name)}">${I.menu}</button>
      <a class="iconbtn mint" href="#/add?unit=${u.id}" aria-label="Add items">${I.plus}</a></div></div>
    <div style="display:flex;align-items:center;gap:14px">${thumb(u)}
      <div class="grow-col"><h1>${esc(u.name)}</h1><span class="sub">${plural(all.length, 'item')}${soon ? ` · ${soon} to use soon` : ''}</span></div></div>
  </header>
  <main class="body">
    ${cats.length > 1 ? `<div class="chips">${['all', ...cats].map((c) => `<button class="chip${S.unitFilter === c ? ' on' : ''}" data-act="unit-filter" data-cat="${c}">${c === 'all' ? 'All' : CATS[c]}</button>`).join('')}</div>` : ''}
    ${shown.length ? `<div class="stack">${shown.map((i) => itemRow(i)).join('')}</div>` : `<div class="card empty"><h3>Nothing in here yet</h3><p>Snap a photo of a shelf or type what's inside.</p><a class="btn btn-primary" href="#/add?unit=${u.id}">${I.plus} Add items</a></div>`}
  </main>${tabbar('home')}</div>`;
}

function soonView() {
  const loc = curLoc();
  const ids = unitsIn(loc.id).map((u) => u.id);
  const list = sortItems(S.items.filter((i) => ids.includes(i.unit_id) && itemStatus(i) !== 'ok'));
  return `<div class="screen"><header class="top">
    <div class="top-row"><a class="back" href="#/">${I.back}${esc(loc.name)}</a></div>
    <div class="grow-col"><h1>Use soon</h1><span class="sub">Oldest first. Tap an item to mark it used.</span></div>
    ${list.length ? `<a class="cta" href="#/meals">${I.sparkle}<span class="grow">Cook with these</span><span class="go">${I.arrow}</span></a>` : ''}
  </header><main class="body">
    ${list.length ? `<div class="stack">${list.map((i) => itemRow(i, true)).join('')}</div>` : '<div class="card empty"><h3>Nothing needs using soon</h3><p>Everything here is fresh.</p></div>'}
  </main>${tabbar('home')}</div>`;
}

function searchView() {
  return `<div class="screen"><header class="top">
    <div class="top-row"><a class="back" href="#/">${I.back}Back</a></div>
    <label class="dark-field">${I.search}<span class="sr-only">Search all items</span>
      <input type="search" data-input="search" value="${esc(S.search)}" placeholder="Search every fridge and freezer" autofocus></label>
  </header><main class="body"><div id="results" class="stack">${searchResults()}</div></main>${tabbar('home')}</div>`;
}
function searchResults() {
  const term = S.search.trim().toLowerCase();
  if (!term) return '<p class="hint">Find out if you have something, and where it is.</p>';
  const hits = S.items.filter((i) => i.name.toLowerCase().includes(term));
  if (!hits.length) return `<div class="card empty"><h3>No ${esc(S.search.trim())} anywhere</h3><button class="btn btn-soft" data-act="search-to-list">${I.plus} Add to shopping list</button></div>`;
  return hits.map((i) => {
    const unit = unitById(i.unit_id); const loc = unit && locById(unit.location_id);
    return itemRow(i, true).replace('<span class="meta">', `<span class="meta">${esc(loc ? loc.name + ' · ' : '')}`);
  }).join('');
}

function cameraBlock(kind, target) {
  const busy = S.busy === kind + target;
  return `<label class="camera">${busy ? '<span class="spinner"></span><span>Looking at your photo…</span>' : `${I.camera}<span>Take or choose a photo of a shelf</span><span class="hint" style="color:var(--on-dark-muted)">We'll list what we see. You can fix anything before saving.</span>`}
    <input type="file" accept="image/*" data-change="photo-scan" data-kind="${kind}" data-target="${target}"${S.busy ? ' disabled' : ''}></label>`;
}
function quickAdd(target, placeholder) {
  return `<form class="quick" data-submit="quick" data-target="${target}">
    <label class="sr-only" for="quick-${target}">Add an item</label>
    <input class="input" id="quick-${target}" name="q" placeholder="${placeholder}" autocomplete="off" enterkeyhint="done">
    <button class="btn btn-primary" type="submit">Add</button></form>`;
}
function draftList(target, withDest) {
  const rows = S.drafts[target];
  if (!rows.length) return '';
  return `<div class="stack">${rows.map((r) => {
    const dest = unitById(r.dest);
    return `<div class="row draft-row">
      <input class="name" value="${esc(r.name)}" data-input="draft-name" data-target="${target}" data-id="${r.id}" aria-label="Item name">
      <div class="stepper"><button type="button" data-act="draft-qty" data-target="${target}" data-id="${r.id}" data-delta="-1" aria-label="Fewer">−</button>
        <span>${esc(fmtQty(r.quantity))}${r.unit_label ? `<small> ${esc(r.unit_label)}</small>` : ''}</span>
        <button type="button" data-act="draft-qty" data-target="${target}" data-id="${r.id}" data-delta="1" aria-label="More">+</button></div>
      <button type="button" class="x" data-act="draft-remove" data-target="${target}" data-id="${r.id}" aria-label="Remove ${esc(r.name)}">${I.x}</button>
      ${withDest ? `<select class="select dest ${dest?.kind || ''}" data-change="draft-dest" data-id="${r.id}" aria-label="Where ${esc(r.name)} goes">${unitOptions(r.dest)}</select>` : ''}
    </div>`;
  }).join('')}</div>`;
}

function addView(params) {
  const from = unitById(params.unit);
  let dest = from?.id || (unitById(S.addDest) ? S.addDest : null) || unitsIn(curLoc().id)[0]?.id || S.units[0]?.id;
  S.addDest = dest;
  const rows = S.drafts.add;
  const tab = S.addTab;
  if (!S.units.length) {
    return `<div class="screen"><header class="top"><h1>Add items</h1></header><main class="body"><div class="card empty"><h3>Add a fridge or freezer first</h3><button class="btn btn-primary" data-act="new-unit">${I.plus} Add one</button></div></main>${tabbar('add')}</div>`;
  }
  return `<div class="screen"><header class="top">
    <div class="top-row">${from ? `<a class="back" href="#/unit/${from.id}">${I.back}${esc(from.name)}</a>` : '<h1>Add items</h1>'}</div>
    ${from ? '<h1>Add items</h1>' : ''}
    <label class="dark-field">${unitById(dest)?.kind === 'freezer' ? I.freezer : I.fridge}<span class="sr-only">Adding to</span>
      <select data-change="add-dest">${unitOptions(dest)}</select></label>
    <div class="seg" role="tablist" aria-label="How to add">
      <button role="tab" aria-selected="${tab === 'photo'}" class="${tab === 'photo' ? 'on' : ''}" data-act="add-tab" data-tab="photo">Photo</button>
      <button role="tab" aria-selected="${tab === 'type'}" class="${tab === 'type' ? 'on' : ''}" data-act="add-tab" data-tab="type">Type it in</button>
      <a href="#/trip">Shopping trip</a></div>
  </header>
  <main class="body">
    ${tab === 'photo' ? cameraBlock('scan', 'add') : quickAdd('add', 'Type an item, like 2 lb chicken')}
    ${rows.length ? `<div class="section-head"><h2>${plural(rows.length, 'item')} to add</h2><button class="link" data-act="draft-clear" data-target="add">Clear</button></div>` : tab === 'type' ? '<p class="hint">Add as many as you like, then save them all at once.</p>' : ''}
    ${draftList('add', false)}
    ${tab === 'photo' && rows.length ? quickAdd('add', 'Add something it missed') : ''}
    ${rows.length ? `<button class="btn btn-primary btn-block" data-act="save-add"${S.busy ? ' disabled' : ''}>Save ${plural(rows.length, 'item')}</button>` : ''}
  </main>${tabbar('add')}</div>`;
}

function tripView() {
  const rows = S.drafts.trip;
  const checked = S.shopping.filter((s) => s.done).length;
  const busy = S.busy === 'receipttrip' ? 'Reading your receipt…' : S.busy === 'scantrip' ? 'Looking at your photo…' : '';
  return `<div class="screen"><header class="top">
    <div class="top-row"><a class="back" href="#/list">${I.back}Shopping list</a></div>
    <div class="grow-col" style="gap:4px"><h1>Log a shopping trip</h1><span class="sub">Add everything at once, then choose where each item goes.</span></div>
  </header>
  <main class="body">
    <div class="methods">
      <label class="method" style="position:relative">${I.receipt}Scan receipt<input type="file" accept="image/*" data-change="photo-scan" data-kind="receipt" data-target="trip"${S.busy ? ' disabled' : ''}></label>
      <label class="method" style="position:relative">${I.bag}Photo of food<input type="file" accept="image/*" data-change="photo-scan" data-kind="scan" data-target="trip"${S.busy ? ' disabled' : ''}></label>
      <button class="method" data-act="trip-from-list">${I.list}From my list${checked ? ` (${checked})` : ''}</button>
    </div>
    ${busy ? `<div class="card panel" style="background:#fff"><span>${busy}</span><span class="spinner"></span></div>` : ''}
    ${quickAdd('trip', 'Type an item, like 3 lb ground beef')}
    ${rows.length ? `<div class="section-head"><h2>${plural(rows.length, 'item')}</h2>
      <select class="select" style="width:auto;min-height:40px;font-size:14px;font-weight:700" data-change="trip-set-all" aria-label="Put all items in"><option value="">Put all in…</option>${unitOptions(null)}</select></div>` : '<p class="hint">Tip: check off items on your shopping list while you shop, then tap From my list.</p>'}
    ${draftList('trip', true)}
    ${rows.length ? `<button class="btn btn-primary btn-block" data-act="save-trip"${S.busy ? ' disabled' : ''}>Save all ${plural(rows.length, 'item')}</button>
      <button class="link" data-act="draft-clear" data-target="trip">Start over</button>` : ''}
  </main>${tabbar('list')}</div>`;
}

function mealsView() {
  const loc = curLoc();
  const o = S.mealOpts;
  const units = unitsIn(loc.id);
  if (o.scope !== 'all' && !units.some((u) => u.id === o.scope)) o.scope = 'all';
  const mealTypes = [['any', 'Any meal'], ['breakfast', 'Breakfast'], ['lunch', 'Lunch'], ['dinner', 'Dinner']];
  const busy = S.busy === 'meals';
  return `<div class="screen"><header class="top">
    <div class="grow-col" style="gap:4px"><h1>Meal ideas</h1><span class="sub">Ideas from what's in your fridges and freezers</span></div>
    <label class="dark-field"><span class="sub" style="white-space:nowrap">Use</span>
      <select data-change="meal-scope" aria-label="Which food to use"><option value="all">Everything at ${esc(loc.name)}</option>
      ${units.map((u) => `<option value="${u.id}"${o.scope === u.id ? ' selected' : ''}>${esc(u.name)}</option>`).join('')}</select></label>
    <form class="dark-field" data-submit="meals">${I.sparkle}
      <label class="sr-only" for="meal-request">Anything special?</label>
      <input id="meal-request" name="request" value="${esc(o.request)}" data-input="meal-request" placeholder="Anything special? Like cozy, no dairy" maxlength="300">
      <button class="iconbtn mint" type="submit" aria-label="Get ideas"${busy ? ' disabled' : ''}>${I.arrow}</button></form>
  </header>
  <main class="body">
    <div class="chips">
      <button class="chip amber${o.useExpiring ? ' on' : ''}" data-act="meal-opt" data-opt="useExpiring" aria-pressed="${o.useExpiring}">Use expiring first</button>
      <button class="chip${o.quick ? ' on' : ''}" data-act="meal-opt" data-opt="quick" aria-pressed="${o.quick}">Under 30 min</button>
    </div>
    <div class="chips">${mealTypes.map(([k, label]) => `<button class="chip${o.mealType === k ? ' on' : ''}" data-act="meal-type" data-type="${k}" aria-pressed="${o.mealType === k}">${label}</button>`).join('')}</div>
    ${busy ? '<div class="card panel" style="background:#fff"><span>Thinking up meals…</span><span class="spinner"></span></div>' : ''}
    ${!busy && S.meals ? (S.meals.length ? S.meals.map(mealCard).join('') : '<div class="card empty"><h3>No ideas this time</h3><p>Try again, or add more food first.</p></div>') : ''}
    <button class="btn ${S.meals ? 'btn-soft' : 'btn-primary'} btn-block" data-act="get-meals"${busy ? ' disabled' : ''}>${I.sparkle}${S.meals ? 'Get new ideas' : 'Get meal ideas'}</button>
  </main>${tabbar('meals')}</div>`;
}
function mealCard(m, i) {
  return `<article class="card meal">
    <div class="meal-head"><h3>${esc(m.title)}</h3>${m.minutes ? `<span class="hint" style="white-space:nowrap">${m.minutes} min</span>` : ''}</div>
    ${m.uses.length ? `<p class="uses">Uses ${esc(m.uses.join(', '))}</p>` : ''}
    <div class="meal-foot">${m.missing.length
      ? `<span class="pill miss">Missing: ${esc(m.missing.join(', '))}</span>${m.added ? '<span class="hint">On your list</span>' : `<button class="link" data-act="add-missing" data-i="${i}">Add to list</button>`}`
      : `<span class="pill ok">${I.check}You have everything</span>`}</div>
    ${m.steps.length ? `<details><summary>How to make it</summary><ol>${m.steps.map((s) => `<li>${esc(s)}</li>`).join('')}</ol></details>` : ''}
  </article>`;
}

function listView() {
  const open = S.shopping.filter((s) => !s.done);
  const done = S.shopping.filter((s) => s.done);
  const row = (s) => `<label class="row check-row${s.done ? ' done' : ''}">
    <input type="checkbox" data-change="list-toggle" data-id="${s.id}"${s.done ? ' checked' : ''}>
    <span class="grow"><span class="title">${esc(s.name)}</span></span>
    <button type="button" class="x" data-act="list-remove" data-id="${s.id}" aria-label="Remove ${esc(s.name)}">${I.x}</button></label>`;
  return `<div class="screen"><header class="top">
    <div class="grow-col" style="gap:4px"><h1>Shopping list</h1><span class="sub">${open.length ? `${open.length} to buy` : 'All done'}${done.length ? ` · ${done.length} in the cart` : ''}</span></div>
    <a class="cta" href="#/trip">${I.bag}<span class="grow">Back from the store? Log it all</span><span class="go">${I.arrow}</span></a>
  </header>
  <main class="body">
    <form class="quick" data-submit="list-add"><label class="sr-only" for="list-new">Add to list</label>
      <input class="input" id="list-new" name="name" placeholder="Add something to buy" autocomplete="off" maxlength="80" enterkeyhint="done">
      <button class="btn btn-primary" type="submit">Add</button></form>
    ${S.shopping.length ? `<div class="stack">${open.map(row).join('')}${done.map(row).join('')}</div>` : '<div class="card empty"><h3>Your list is empty</h3><p>Add things here, or from a meal idea that\'s missing something.</p></div>'}
    ${done.length ? `<button class="btn btn-soft btn-block" data-act="list-clear">Clear ${plural(done.length, 'checked item')}</button>` : ''}
  </main>${tabbar('list')}</div>`;
}

/* ---------- Sheets ---------- */

let sheetReturnFocus = null;
function openSheet(html) {
  if ($sheet.hidden) sheetReturnFocus = document.activeElement;
  $sheet.innerHTML = `<div class="sheet" role="dialog" aria-modal="true" aria-labelledby="sheet-title"><span class="grab"></span>${html}</div>`;
  $sheet.hidden = false;
  document.body.style.overflow = 'hidden';
  const first = $sheet.querySelector('[autofocus]') || $sheet.querySelector('h2');
  if (first) { if (first.tagName === 'H2') first.tabIndex = -1; first.focus({ preventScroll: true }); }
}
function closeSheet() {
  if ($sheet.hidden) return;
  $sheet.hidden = true;
  $sheet.innerHTML = '';
  document.body.style.overflow = '';
  if (sheetReturnFocus?.isConnected) sheetReturnFocus.focus({ preventScroll: true });
}

function itemSheet(id) {
  const it = S.items.find((i) => i.id === id);
  if (!it) return closeSheet();
  const unit = unitById(it.unit_id);
  const max = Math.max(1, Math.floor(Number(it.quantity)));
  S.usedQty = Math.min(Math.max(1, S.usedQty), max);
  const many = Number(it.quantity) > 1;
  openSheet(`<div class="sheet-head"><div class="grow-col"><h2 id="sheet-title">${esc(it.name)}</h2>
      <p class="hint">${esc(unit?.name || '')} · Added ${fmtDay(it.added_on)}${it.expires_on ? ` · Use by ${fmtDay(it.expires_on)}` : ''}</p></div>${badge(itemStatus(it))}</div>
    ${many ? `<div class="panel"><div class="grow-col"><span class="label">How much did you use?</span><span class="hint">${esc(qtyText(it))} here now</span></div>
      <div class="stepper" style="background:#fff"><button data-act="used-step" data-id="${it.id}" data-delta="-1" aria-label="Less">−</button><span>${S.usedQty}</span><button data-act="used-step" data-id="${it.id}" data-delta="1" aria-label="More">+</button></div></div>
      <button class="btn btn-primary btn-block" data-act="use-some" data-id="${it.id}">${I.check}Mark ${S.usedQty}${it.unit_label ? ' ' + esc(it.unit_label) : ''} as used</button>
      <button class="btn btn-outline btn-block" data-act="use-all" data-id="${it.id}">Used it all</button>`
      : `<button class="btn btn-primary btn-block" data-act="use-all" data-id="${it.id}">${I.check}Mark as used</button>`}
    <div class="menu">
      <button data-act="toss" data-id="${it.id}">${I.trash}Threw it out</button>
      <button data-act="move-item" data-id="${it.id}">${I.move}Move to another fridge or freezer</button>
      <button data-act="edit-item" data-id="${it.id}">${I.edit}Edit details</button>
    </div>`);
}
function editItemSheet(id) {
  const it = S.items.find((i) => i.id === id);
  if (!it) return closeSheet();
  openSheet(`<h2 id="sheet-title">Edit item</h2>
  <form class="stack" style="gap:14px" data-submit="edit-item" data-id="${it.id}">
    <div class="field"><label for="e-name">Name</label><input class="input" id="e-name" name="name" value="${esc(it.name)}" required maxlength="80"></div>
    <div class="two"><div class="field"><label for="e-qty">Amount</label><input class="input" id="e-qty" name="quantity" type="number" inputmode="decimal" step="any" min="0.01" value="${esc(fmtQty(it.quantity))}" required></div>
      <div class="field"><label for="e-unit">Measure</label><input class="input" id="e-unit" name="unit_label" value="${esc(it.unit_label || '')}" placeholder="lb, bag…" maxlength="20"></div></div>
    <div class="field"><label for="e-cat">Type</label><select class="select" id="e-cat" name="category">${Object.entries(CATS).map(([k, v]) => `<option value="${k}"${it.category === k ? ' selected' : ''}>${v}</option>`).join('')}</select></div>
    <div class="two"><div class="field"><label for="e-added">Added</label><input class="input" id="e-added" name="added_on" type="date" value="${esc(it.added_on)}" required></div>
      <div class="field"><label for="e-exp">Use by (optional)</label><input class="input" id="e-exp" name="expires_on" type="date" value="${esc(it.expires_on || '')}"></div></div>
    <button class="btn btn-primary btn-block" type="submit">Save</button>
    <button class="btn btn-danger btn-block" type="button" data-act="delete-item" data-id="${it.id}">Delete item</button>
  </form>`);
}
function moveSheet(id) {
  const it = S.items.find((i) => i.id === id);
  if (!it) return closeSheet();
  const groups = S.locations.map((l) => {
    const units = unitsIn(l.id).filter((u) => u.id !== it.unit_id);
    if (!units.length) return '';
    return `${S.locations.length > 1 ? `<p class="label">${esc(l.name)}</p>` : ''}${units.map((u) => `<button class="row" style="background:var(--sand)" data-act="move-to" data-id="${it.id}" data-unit="${u.id}">${thumb(u)}<span class="grow"><span class="title">${esc(u.name)}</span></span>${I.right}</button>`).join('')}`;
  }).join('');
  openSheet(`<h2 id="sheet-title">Move ${esc(it.name)} to…</h2><div class="stack">${groups || '<p class="hint">Add another fridge or freezer first.</p>'}</div>`);
}
function photoBlock(table, row) {
  const url = photoUrl(row);
  const busy = S.busy === 'photo';
  return `<div class="stack">${url ? `<img class="photo-preview" src="${esc(url)}" alt="Photo of ${esc(row.name)}">` : ''}
    <div class="photo-actions">
      <label class="btn btn-soft btn-sm">${busy ? '<span class="spinner"></span>Uploading…' : `${I.photo}${url ? 'Change photo' : 'Add a photo'}`}
        <input type="file" accept="image/*" data-change="photo-upload" data-table="${table}" data-id="${row.id}"${busy ? ' disabled' : ''}></label>
      ${url ? `<button type="button" class="btn btn-soft btn-sm" data-act="photo-remove" data-table="${table}" data-id="${row.id}">Remove photo</button>` : ''}
    </div>${url ? '' : '<p class="hint">A photo helps you tell your fridges, freezers and places apart.</p>'}</div>`;
}
function locationsSheet() {
  openSheet(`<h2 id="sheet-title">Your places</h2>
  <div class="stack">${S.locations.map((l) => {
    const count = unitsIn(l.id).length;
    const url = photoUrl(l);
    return `<div class="row loc-row${l.id === S.locId ? ' on' : ''}" style="background:var(--sand);padding:8px 8px 8px 12px">
      <button class="row" style="padding:4px;background:none" data-act="pick-loc" data-id="${l.id}">
        ${url ? `<img class="thumb" src="${esc(url)}" alt="">` : `<span class="unit-icon fridge">${I.home}</span>`}
        <span class="grow"><span class="title">${esc(l.name)}</span><span class="meta">${plural(count, 'storage spot')}${l.user_id !== S.user.id ? ' · Shared with you' : ''}</span></span></button>
      <button class="iconbtn light" data-act="edit-loc" data-id="${l.id}" aria-label="Edit ${esc(l.name)} or share it">${I.edit}</button></div>`;
  }).join('')}</div>
  <form class="quick" data-submit="new-loc"><label class="sr-only" for="new-loc">New place name</label>
    <input class="input" id="new-loc" name="name" placeholder="New place, like Cabin" maxlength="60" required>
    <button class="btn btn-primary" type="submit">Add</button></form>`);
}
function editLocSheet(id) {
  const l = locById(id);
  if (!l) return closeSheet();
  const owner = l.user_id === S.user.id;
  const people = S.people[l.id];
  const peopleHtml = !people ? '<p class="hint">Loading people…</p>' : people.map((p) => `
    <div class="row" style="background:var(--sand);padding:8px 8px 8px 14px">
      <span class="grow"><span class="title">${esc(p.username || 'Someone')}${p.user_id === S.user.id ? ' (you)' : ''}</span><span class="meta">${p.is_owner ? 'Owner' : 'Can view and update food'}</span></span>
      ${owner && !p.is_owner ? `<button class="btn btn-soft btn-sm" data-act="remove-person" data-loc="${l.id}" data-user="${p.user_id}">Remove</button>` : ''}
    </div>`).join('');
  openSheet(`<h2 id="sheet-title">${owner ? 'Edit place' : esc(l.name)}</h2>
  ${owner ? photoBlock('locations', l) : ''}
  ${owner ? `<form class="stack" style="gap:14px" data-submit="save-loc" data-id="${l.id}">
    <div class="field"><label for="l-name">Name</label><input class="input" id="l-name" name="name" value="${esc(l.name)}" required maxlength="60"></div>
    <button class="btn btn-primary btn-block" type="submit">Save</button></form>` : ''}
  <div class="stack" style="gap:10px">
    <div class="section-head"><h2 style="font-size:18px">${I.users} People</h2></div>
    <p class="hint">${owner ? 'Add someone by their ShelfWise username. They\'ll see this place and can add, use and move food here.' : 'This place is shared with you. Everyone here sees the same food.'}</p>
    ${peopleHtml}
    ${owner ? `<form class="quick" data-submit="share-loc" data-id="${l.id}"><label class="sr-only" for="share-name">Username to add</label>
      <input class="input" id="share-name" name="username" placeholder="Their username" autocapitalize="none" spellcheck="false" maxlength="24" required>
      <button class="btn btn-primary" type="submit">Add</button></form>` : `<button class="btn btn-outline btn-block" data-act="leave-loc" data-id="${l.id}">Leave this place</button>`}
  </div>
  ${owner && S.locations.filter((x) => x.user_id === S.user.id).length > 1 ? `<button class="btn btn-danger btn-block" type="button" data-act="delete-loc" data-id="${l.id}">Delete place</button><p class="hint">Deleting a place also deletes its storage and everything in it, for everyone it's shared with.</p>` : ''}`);
  if (!people) loadPeople(l.id);
}
async function loadPeople(locId) {
  try {
    const rows = await q(db.rpc('location_people', { loc: locId }));
    S.people[locId] = rows || [];
  } catch (e) {
    S.people[locId] = [];
    if (/location_people|function/i.test(e?.message || '')) toast('Sharing needs the latest database update (see README).', true); else fail(e);
  }
  if (!$sheet.hidden && $sheet.querySelector(`[data-submit="share-loc"][data-id="${locId}"], [data-act="leave-loc"][data-id="${locId}"]`)) editLocSheet(locId);
}
function newUnitSheet() {
  const loc = curLoc();
  openSheet(`<h2 id="sheet-title">Add storage</h2>
  <form class="stack" style="gap:14px" data-submit="new-unit">
    <div class="field"><label for="u-name">Name</label><input class="input" id="u-name" name="name" placeholder="Garage freezer" required maxlength="60" autofocus></div>
    <div class="field"><span class="label" id="u-kind">Type</span><div class="seg" style="background:var(--sand-2)" role="radiogroup" aria-labelledby="u-kind">
      <label class="on" style="color:var(--forest)"><input type="radio" name="kind" value="fridge" checked class="sr-only" data-change="kind-pick">Fridge</label>
      <label style="color:var(--text)"><input type="radio" name="kind" value="freezer" class="sr-only" data-change="kind-pick">Freezer</label>
      <label style="color:var(--text)"><input type="radio" name="kind" value="pantry" class="sr-only" data-change="kind-pick">Pantry</label></div></div>
    ${S.locations.length > 1 ? `<div class="field"><label for="u-loc">Place</label><select class="select" id="u-loc" name="location_id">${S.locations.map((l) => `<option value="${l.id}"${l.id === loc.id ? ' selected' : ''}>${esc(l.name)}</option>`).join('')}</select></div>` : ''}
    <button class="btn btn-primary btn-block" type="submit">Add</button>
  </form>`);
}
function unitMenuSheet(id) {
  const u = unitById(id);
  if (!u) return closeSheet();
  const n = itemsIn(u.id).length;
  openSheet(`<h2 id="sheet-title">Edit ${esc(u.name)}</h2>
  ${photoBlock('units', u)}
  <form class="stack" style="gap:14px" data-submit="save-unit" data-id="${u.id}">
    <div class="field"><label for="m-name">Name</label><input class="input" id="m-name" name="name" value="${esc(u.name)}" required maxlength="60"></div>
    <div class="two"><div class="field"><label for="m-kind">Type</label><select class="select" id="m-kind" name="kind">
        <option value="fridge"${u.kind === 'fridge' ? ' selected' : ''}>Fridge</option><option value="freezer"${u.kind === 'freezer' ? ' selected' : ''}>Freezer</option><option value="pantry"${u.kind === 'pantry' ? ' selected' : ''}>Pantry</option></select></div>
      <div class="field"><label for="m-loc">Place</label><select class="select" id="m-loc" name="location_id">${S.locations.map((l) => `<option value="${l.id}"${l.id === u.location_id ? ' selected' : ''}>${esc(l.name)}</option>`).join('')}</select></div></div>
    ${photoUrl(locById(u.location_id)) ? `<button class="btn btn-soft btn-block" type="button" data-act="arrange-start" data-id="${u.location_id}" data-unit="${u.id}">${I.pin}${u.pos_x != null ? 'Move its button on the place photo' : 'Pin it on the place photo'}</button>` : ''}
    <button class="btn btn-primary btn-block" type="submit">Save</button>
    <button class="btn btn-danger btn-block" type="button" data-act="delete-unit" data-id="${u.id}">Delete ${kindLabel(u).toLowerCase()}</button>
    ${n ? `<p class="hint">Deleting it also deletes the ${plural(n, 'item')} inside.</p>` : ''}
  </form>`);
}
function accountSheet() {
  openSheet(`<h2 id="sheet-title">Your account</h2>
  <div class="panel"><div class="grow-col"><span class="label">Signed in as</span><span>${esc(usernameOf(S.user))}</span></div></div>
  <p class="hint">Your places and food are private unless you share a place. To share, tap your place name at the top, then the edit button next to it, and add someone's username.</p>
  <button class="btn btn-outline btn-block" data-act="sign-out">Sign out</button>`);
}

/* ---------- Two-tap confirm for deletes ---------- */

function confirmTap(el, label = 'Tap again to delete') {
  if (el.dataset.armed) return true;
  el.dataset.armed = '1';
  el.dataset.label = el.textContent;
  el.textContent = label;
  setTimeout(() => { if (el.isConnected) { delete el.dataset.armed; el.textContent = el.dataset.label; } }, 4000);
  return false;
}

/* ---------- Actions ---------- */

const findDraft = (target, id) => S.drafts[target].find((r) => r.id === id);
function addDraftRows(target, list) {
  for (const it of list) {
    if (!it?.name) continue;
    // Skip repeats, like the same item from the list and the receipt.
    if (S.drafts[target].some((r) => r.name.trim().toLowerCase() === it.name.trim().toLowerCase())) continue;
    const category = it.category || guessCategory(it.name);
    const row = {
      id: newId(), name: it.name, quantity: Number(it.quantity) > 0 ? Number(it.quantity) : 1,
      unit_label: it.unit_label ?? it.unit ?? '', category, dest: target === 'trip' ? defaultDest(category) : null,
      fromList: it.fromList || null,
    };
    S.drafts[target].push(row);
  }
}

const actions = {
  'auth-mode': () => { S.authMode = S.authMode === 'signin' ? 'signup' : 'signin'; S.authError = ''; render(); },
  'open-locations': locationsSheet,
  'open-account': accountSheet,
  'open-unit': (el) => go(`#/unit/${el.dataset.id}`),
  'arrange-start': (el) => {
    const units = unitsIn(el.dataset.id);
    S.arrange = { locId: el.dataset.id, unitId: el.dataset.unit || (units.find((u) => u.pos_x == null) || units[0])?.id || null };
    setLoc(el.dataset.id); closeSheet();
    if (location.hash !== '#/' && location.hash !== '') go('#/'); else render();
    setTimeout(() => document.querySelector('.scene')?.scrollIntoView({ block: 'start', behavior: 'smooth' }), 50);
  },
  'arrange-pick': (el) => { S.arrange.unitId = el.dataset.id; render(); },
  'arrange-done': () => { S.arrange = null; render(); },
  'arrange-drop': async (el, e) => {
    const u = unitById(S.arrange?.unitId);
    if (!u || e.target.closest('.hotspot')) return;
    const img = el.querySelector('img').getBoundingClientRect();
    const pos_x = Math.round(Math.min(100, Math.max(0, ((e.clientX - img.left) / img.width) * 100)) * 10) / 10;
    const pos_y = Math.round(Math.min(100, Math.max(0, ((e.clientY - img.top) / img.height) * 100)) * 10) / 10;
    const before = { pos_x: u.pos_x, pos_y: u.pos_y };
    Object.assign(u, { pos_x, pos_y });
    const next = unitsIn(u.location_id).find((x) => x.pos_x == null);
    if (next) S.arrange.unitId = next.id;
    render();
    try { await q(db.from('units').update({ pos_x, pos_y }).eq('id', u.id)); toast(`${u.name} pinned`); }
    catch (err) { Object.assign(u, before); render(); fail(/pos_x|column/i.test(err?.message || '') ? new Error('Pinning needs the latest database update (see README).') : err); }
  },
  'arrange-clear': async (el) => {
    const u = unitById(el.dataset.id);
    try { await q(db.from('units').update({ pos_x: null, pos_y: null }).eq('id', u.id)); u.pos_x = null; u.pos_y = null; render(); } catch (e) { fail(e); }
  },
  'remove-person': async (el) => {
    if (!confirmTap(el, 'Tap again')) return;
    const { loc, user } = el.dataset;
    try {
      await q(db.from('location_members').delete().eq('location_id', loc).eq('user_id', user));
      S.people[loc] = (S.people[loc] || []).filter((p) => p.user_id !== user);
      toast('Removed'); editLocSheet(loc);
    } catch (e) { fail(e); }
  },
  'leave-loc': async (el) => {
    if (!confirmTap(el, 'Tap again to leave')) return;
    const l = locById(el.dataset.id);
    try {
      await q(db.from('location_members').delete().eq('location_id', l.id).eq('user_id', S.user.id));
      closeSheet(); toast(`You left ${l.name}`);
      S.ready = false; render(); await loadAll(); go('#/'); render();
    } catch (e) { fail(e); }
  },
  'pick-loc': (el) => { setLoc(el.dataset.id); closeSheet(); go('#/'); render(); },
  'edit-loc': (el) => editLocSheet(el.dataset.id),
  'new-unit': newUnitSheet,
  'unit-menu': (el) => unitMenuSheet(el.dataset.id),
  'unit-filter': (el) => { S.unitFilter = el.dataset.cat; render(); },
  'open-item': (el) => { S.usedQty = 1; itemSheet(el.dataset.id); },
  'used-step': (el) => { S.usedQty += Number(el.dataset.delta); itemSheet(el.dataset.id); },
  'use-some': async (el) => {
    const it = S.items.find((i) => i.id === el.dataset.id);
    try { await useAmount(it, S.usedQty); closeSheet(); toast(`Marked ${S.usedQty} ${it.name} as used`); render(); } catch (e) { fail(e); }
  },
  'use-all': async (el) => {
    const it = S.items.find((i) => i.id === el.dataset.id);
    try { await useAmount(it, Number(it.quantity)); closeSheet(); toast(`${it.name} marked as used`); render(); } catch (e) { fail(e); }
  },
  toss: async (el) => {
    const it = S.items.find((i) => i.id === el.dataset.id);
    try { await useAmount(it, Number(it.quantity), 'tossed'); closeSheet(); toast(`${it.name} removed`); render(); } catch (e) { fail(e); }
  },
  'move-item': (el) => moveSheet(el.dataset.id),
  'move-to': async (el) => {
    const it = S.items.find((i) => i.id === el.dataset.id);
    try {
      await q(db.from('items').update({ unit_id: el.dataset.unit }).eq('id', it.id));
      it.unit_id = el.dataset.unit; closeSheet(); toast(`Moved to ${unitById(it.unit_id).name}`); render();
    } catch (e) { fail(e); }
  },
  'edit-item': (el) => editItemSheet(el.dataset.id),
  'delete-item': async (el) => {
    if (!confirmTap(el)) return;
    try { await q(db.from('items').delete().eq('id', el.dataset.id)); S.items = S.items.filter((i) => i.id !== el.dataset.id); closeSheet(); toast('Item deleted'); render(); } catch (e) { fail(e); }
  },
  'delete-unit': async (el) => {
    if (!confirmTap(el)) return;
    const u = unitById(el.dataset.id);
    try {
      await q(db.from('units').delete().eq('id', u.id));
      if (u.photo_path) db.storage.from('photos').remove([u.photo_path]).catch(() => {});
      S.units = S.units.filter((x) => x.id !== u.id); S.items = S.items.filter((i) => i.unit_id !== u.id);
      closeSheet(); toast(`${u.name} deleted`); go('#/');
    } catch (e) { fail(e); }
  },
  'delete-loc': async (el) => {
    if (!confirmTap(el)) return;
    const l = locById(el.dataset.id);
    try {
      await q(db.from('locations').delete().eq('id', l.id));
      const gone = unitsIn(l.id);
      const photos = [l, ...gone].map((r) => r.photo_path).filter(Boolean);
      if (photos.length) db.storage.from('photos').remove(photos).catch(() => {});
      S.items = S.items.filter((i) => !gone.some((u) => u.id === i.unit_id));
      S.units = S.units.filter((u) => u.location_id !== l.id);
      S.locations = S.locations.filter((x) => x.id !== l.id);
      if (S.locId === l.id) setLoc(S.locations[0]?.id);
      closeSheet(); toast(`${l.name} deleted`); go('#/');
    } catch (e) { fail(e); }
  },
  'photo-remove': async (el) => {
    try {
      await removePhoto(el.dataset.table, el.dataset.id);
      el.dataset.table === 'locations' ? editLocSheet(el.dataset.id) : unitMenuSheet(el.dataset.id);
      render();
    } catch (e) { fail(e); }
  },
  'retry-load': () => setUser(S.user),
  'sign-out': async () => { closeSheet(); await db.auth.signOut(); },
  'add-tab': (el) => { S.addTab = el.dataset.tab; render(); if (S.addTab === 'type') document.getElementById('quick-add')?.focus(); },
  'draft-qty': (el) => {
    const r = findDraft(el.dataset.target, el.dataset.id);
    if (!r) return;
    const step = Number(el.dataset.delta);
    r.quantity = Math.max(1, Math.round((Number(r.quantity) + step) * 100) / 100);
    if (Number(r.quantity) < 1) r.quantity = 1;
    render();
  },
  'draft-remove': (el) => { S.drafts[el.dataset.target] = S.drafts[el.dataset.target].filter((r) => r.id !== el.dataset.id); render(); },
  'draft-clear': (el) => { S.drafts[el.dataset.target] = []; render(); },
  'save-add': async () => {
    const dest = S.addDest;
    S.busy = 'save'; render();
    try {
      const saved = await insertItems(S.drafts.add.map((r) => ({ ...r, dest })));
      S.drafts.add = []; S.busy = null;
      toast(`Saved ${plural(saved.length, 'item')} to ${unitById(dest).name}`);
      go(`#/unit/${dest}`);
    } catch (e) { S.busy = null; render(); fail(e); }
  },
  'trip-from-list': () => {
    const used = new Set(S.drafts.trip.map((r) => r.fromList).filter(Boolean));
    let pick = S.shopping.filter((s) => s.done && !used.has(s.id));
    if (!pick.length && !S.shopping.some((s) => s.done)) pick = S.shopping.filter((s) => !used.has(s.id));
    if (!pick.length) { toast('Nothing new on your list to add'); return; }
    addDraftRows('trip', pick.map((s) => ({ ...parseQuick(s.name), fromList: s.id })));
    toast(`Added ${plural(pick.length, 'item')} from your list`);
    render();
  },
  'save-trip': async () => {
    const rows = S.drafts.trip;
    if (rows.some((r) => !r.dest)) { toast('Choose where each item goes', true); return; }
    S.busy = 'save'; render();
    try {
      const saved = await insertItems(rows);
      const listIds = rows.map((r) => r.fromList).filter(Boolean);
      for (const id of listIds) await q(db.from('shopping_items').delete().eq('id', id));
      S.shopping = S.shopping.filter((s) => !listIds.includes(s.id));
      S.drafts.trip = []; S.busy = null;
      toast(`Saved ${plural(saved.length, 'item')}`);
      go('#/');
    } catch (e) { S.busy = null; render(); fail(e); }
  },
  'meal-opt': (el) => { const k = el.dataset.opt; S.mealOpts[k] = !S.mealOpts[k]; render(); },
  'meal-type': (el) => { S.mealOpts.mealType = el.dataset.type; render(); },
  'get-meals': () => getMeals(),
  'add-missing': async (el) => {
    const m = S.meals?.[Number(el.dataset.i)];
    if (!m) return;
    try { const n = await addToList(m.missing); m.added = true; toast(n ? `Added ${plural(n, 'item')} to your list` : 'Already on your list'); render(); } catch (e) { fail(e); }
  },
  'list-remove': async (el) => {
    try { await q(db.from('shopping_items').delete().eq('id', el.dataset.id)); S.shopping = S.shopping.filter((s) => s.id !== el.dataset.id); render(); } catch (e) { fail(e); }
  },
  'list-clear': async () => {
    const ids = S.shopping.filter((s) => s.done).map((s) => s.id);
    try { for (const id of ids) await q(db.from('shopping_items').delete().eq('id', id)); S.shopping = S.shopping.filter((s) => !ids.includes(s.id)); render(); } catch (e) { fail(e); }
  },
  'search-to-list': async () => {
    try { await addToList([S.search.trim()]); toast(`Added ${S.search.trim()} to your list`); } catch (e) { fail(e); }
  },
};

async function addToList(names) {
  const have = new Set(S.shopping.filter((s) => !s.done).map((s) => s.name.toLowerCase()));
  const fresh = [...new Set(names.map((n) => n.trim()).filter((n) => n && !have.has(n.toLowerCase())))];
  if (!fresh.length) return 0;
  const saved = await q(db.from('shopping_items').insert(fresh.map((name) => ({ name: name.slice(0, 80) }))).select());
  S.shopping = [...S.shopping, ...saved];
  return saved.length;
}

async function getMeals() {
  const loc = curLoc();
  const ids = S.mealOpts.scope === 'all' ? unitsIn(loc.id).map((u) => u.id) : [S.mealOpts.scope];
  const items = S.items.filter((i) => ids.includes(i.unit_id));
  if (!items.length) { toast('Add some food first, then ask for ideas'); return; }
  const inventory = sortItems(items).map((i) => `${i.name} (${qtyText(i)})${itemStatus(i) !== 'ok' ? ' - USE SOON' : ''}`);
  S.busy = 'meals'; render();
  try {
    const data = await ai({ action: 'meals', inventory, useExpiring: S.mealOpts.useExpiring, quick: S.mealOpts.quick, mealType: S.mealOpts.mealType, request: S.mealOpts.request });
    S.meals = (data?.meals || []).map((m) => ({ ...m, uses: m.uses || [], missing: m.missing || [], steps: m.steps || [] }));
  } catch (e) { fail(e); }
  S.busy = null; render();
}

const changes = {
  'add-dest': (el) => { S.addDest = el.value; render(); },
  'draft-dest': (el) => { const r = findDraft('trip', el.dataset.id); if (r) r.dest = el.value; render(); },
  'trip-set-all': (el) => { if (!el.value) return; S.drafts.trip.forEach((r) => { r.dest = el.value; }); render(); },
  'meal-scope': (el) => { S.mealOpts.scope = el.value; },
  'kind-pick': (el) => {
    el.closest('.seg').querySelectorAll('label').forEach((l) => {
      const on = l.contains(el); l.classList.toggle('on', on); l.style.color = on ? 'var(--forest)' : 'var(--text)';
    });
  },
  'list-toggle': async (el) => {
    const s = S.shopping.find((x) => x.id === el.dataset.id);
    try { await q(db.from('shopping_items').update({ done: el.checked }).eq('id', s.id)); s.done = el.checked; render(); } catch (e) { el.checked = !el.checked; fail(e); }
  },
  'photo-scan': async (el) => {
    const file = el.files?.[0];
    if (!file) return;
    const { kind, target } = el.dataset;
    S.busy = kind + target; render();
    try {
      const image = await shrink(file, 1024, 'base64');
      const data = await ai({ action: kind, image });
      const found = data?.items || [];
      addDraftRows(target, found.map((f) => ({ name: f.name, quantity: f.quantity, unit: f.unit, category: f.category })));
      toast(found.length ? `Found ${plural(found.length, 'item')}. Check them, then save.` : "Couldn't spot any food in that photo. Try again or type it in.", !found.length);
    } catch (e) { fail(e); }
    S.busy = null; render();
  },
  'photo-upload': async (el) => {
    const file = el.files?.[0];
    if (!file) return;
    const { table, id } = el.dataset;
    const reopen = () => (table === 'locations' ? editLocSheet(id) : unitMenuSheet(id));
    S.busy = 'photo'; reopen();
    try { await uploadPhoto(file, table, id); toast('Photo saved'); } catch (e) { fail(e); }
    S.busy = null; reopen(); render();
  },
};

const inputs = {
  'draft-name': (el) => { const r = findDraft(el.dataset.target, el.dataset.id); if (r) { r.name = el.value; r.category = guessCategory(el.value); } },
  'meal-request': (el) => { S.mealOpts.request = el.value; },
  search: (el) => { S.search = el.value; const box = document.getElementById('results'); if (box) box.innerHTML = searchResults(); },
};

const submits = {
  auth: async (form) => {
    const username = form.username.value.trim().toLowerCase();
    const password = form.password.value;
    S.authName = username;
    if (!/^[a-z0-9._-]{3,24}$/.test(username)) { S.authError = 'Usernames are 3 to 24 letters or numbers (dots, dashes and underscores are fine).'; render(); return; }
    if (password.length < 8) { S.authError = 'Passwords need at least 8 characters.'; render(); return; }
    const email = `${username}@${config.USERNAME_DOMAIN}`;
    S.busy = 'auth'; S.authError = ''; render();
    try {
      if (S.authMode === 'signup') {
        const { data, error } = await db.auth.signUp({ email, password, options: { data: { username } } });
        if (error) throw error;
        if (!data.session) throw new Error('Account created, but sign-in is blocked. In Supabase, turn off "Confirm email" (see README), then sign in.');
      } else {
        const { error } = await db.auth.signInWithPassword({ email, password });
        if (error) throw error;
      }
    } catch (e) {
      const m = e?.message || '';
      S.authError = /invalid login/i.test(m) ? "That username and password don't match."
        : /already registered|already exists/i.test(m) ? 'That username is taken. Try another.'
        : /fetch|network/i.test(m) ? "Couldn't reach the server. Check your connection." : m;
      S.busy = null; render();
      return;
    }
    S.busy = null;
  },
  quick: (form) => {
    const target = form.dataset.target;
    const parsed = parseQuick(form.q.value);
    if (!parsed) return;
    addDraftRows(target, [parsed]);
    render();
    document.getElementById(`quick-${target}`)?.focus();
  },
  'list-add': async (form) => {
    const name = form.name.value.trim();
    if (!name) return;
    try { await addToList([name]); render(); document.getElementById('list-new')?.focus(); } catch (e) { fail(e); }
  },
  meals: () => getMeals(),
  'edit-item': async (form) => {
    const it = S.items.find((i) => i.id === form.dataset.id);
    const quantity = parseFloat(form.quantity.value);
    const name = form.name.value.trim();
    if (!name || !(quantity > 0)) { toast('Add a name and an amount above zero', true); return; }
    const patch = {
      name, quantity, unit_label: form.unit_label.value.trim() || null, category: form.category.value,
      added_on: form.added_on.value || it.added_on, expires_on: form.expires_on.value || null,
    };
    try { await q(db.from('items').update(patch).eq('id', it.id)); Object.assign(it, patch); closeSheet(); toast('Saved'); render(); } catch (e) { fail(e); }
  },
  'new-loc': async (form) => {
    const name = form.name.value.trim();
    if (!name) return;
    try {
      const loc = await q(db.from('locations').insert({ name }).select().single());
      S.locations.push(loc); setLoc(loc.id); closeSheet(); toast(`${name} added. Now add its fridges and freezers.`); go('#/'); render();
    } catch (e) { fail(e); }
  },
  'share-loc': async (form) => {
    const id = form.dataset.id;
    const username = form.username.value.trim().toLowerCase();
    if (!username) return;
    try {
      const added = await q(db.rpc('share_location', { loc: id, member_username: username }));
      toast(`${added || username} can now see ${locById(id).name}`);
      delete S.people[id]; editLocSheet(id);
    } catch (e) {
      const m = e?.message || '';
      fail(/share_location|function/i.test(m) && !/username|owner/i.test(m) ? new Error('Sharing needs the latest database update (see README).') : e);
    }
  },
  'save-loc': async (form) => {
    const l = locById(form.dataset.id);
    const name = form.name.value.trim();
    if (!name) return;
    try { await q(db.from('locations').update({ name }).eq('id', l.id)); l.name = name; closeSheet(); render(); } catch (e) { fail(e); }
  },
  'new-unit': async (form) => {
    const name = form.name.value.trim();
    const kind = form.querySelector('input[name="kind"]:checked')?.value || 'fridge';
    const location_id = form.location_id?.value || curLoc().id;
    if (!name) return;
    try {
      const unit = await q(db.from('units').insert({ name, kind, location_id }).select().single());
      S.units.push(unit); setLoc(location_id); closeSheet(); toast(`${name} added`); go(`#/unit/${unit.id}`);
    } catch (e) { fail(e); }
  },
  'save-unit': async (form) => {
    const u = unitById(form.dataset.id);
    const patch = { name: form.name.value.trim(), kind: form.kind.value, location_id: form.location_id.value };
    if (!patch.name) return;
    try { await q(db.from('units').update(patch).eq('id', u.id)); Object.assign(u, patch); closeSheet(); toast('Saved'); render(); } catch (e) { fail(e); }
  },
};

/* ---------- Event wiring ---------- */

document.addEventListener('click', (e) => {
  if (e.target === $sheet) { closeSheet(); return; }
  const el = e.target.closest('[data-act]');
  if (!el) return;
  const fn = actions[el.dataset.act];
  if (fn) { e.preventDefault(); fn(el, e); }
});
document.addEventListener('change', (e) => {
  const el = e.target.closest('[data-change]');
  if (el && changes[el.dataset.change]) changes[el.dataset.change](el, e);
});
document.addEventListener('input', (e) => {
  const el = e.target.closest('[data-input]');
  if (el && inputs[el.dataset.input]) inputs[el.dataset.input](el, e);
});
document.addEventListener('submit', (e) => {
  const form = e.target.closest('[data-submit]');
  if (!form) return;
  e.preventDefault();
  submits[form.dataset.submit]?.(form, e);
});
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeSheet(); });
window.addEventListener('hashchange', () => { closeSheet(); render(); });
document.addEventListener('visibilitychange', async () => {
  if (document.visibilityState !== 'visible' || !S.user || !S.ready || S.busy || !$sheet.hidden || S.arrange) return;
  if (Date.now() - S.loadedAt < 30000) return;
  try { await loadAll(); render(); } catch { /* keep what we have */ }
});

/* ---------- Start ---------- */

async function setUser(user) {
  S.user = user;
  S.ready = false;
  if (!user) {
    Object.assign(S, { locations: [], units: [], items: [], shopping: [], urls: {}, meals: null, drafts: { add: [], trip: [] }, authMode: 'signin', authError: '', busy: null, loadError: '' });
    render();
    return;
  }
  S.loadError = '';
  render();
  try { await loadAll(); } catch (e) {
    console.error(e);
    S.loadError = /fetch|network/i.test(e?.message || '') ? "Couldn't reach the server. Check your connection." : (e?.message || 'Something went wrong.');
  }
  render();
}

async function start() {
  if (!configured) { render(); return; }
  const { data } = await db.auth.getSession();
  await setUser(data.session?.user ?? null);
  db.auth.onAuthStateChange((_event, session) => {
    const u = session?.user ?? null;
    // Run outside the auth callback so Supabase calls inside setUser don't block.
    if ((u?.id || null) !== (S.user?.id || null)) setTimeout(() => setUser(u), 0);
  });
}

start();

if ('serviceWorker' in navigator && location.protocol === 'https:') {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
