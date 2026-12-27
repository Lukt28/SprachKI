// Mobilitätskosten — was kosten Bahn & Carsharing im Vergleich zu einem eigenen Auto?
// Als Home-Bildschirm-App liegen die Daten in localStorage dieses Geräts.
// Auf claude.ai liegen sie im privaten Online-Speicher des Kontos (db-Capability),
// weil der Browserspeicher dort nicht erhalten bleibt.
(() => {
'use strict';

const KEY = 'mobilkosten.v1';

const CATS = {
  bahn:       { l: 'Bahn',             c: '#ff8fa3' },
  carsharing: { l: 'Carsharing',       c: '#c9a7e8' },
  taxi:       { l: 'Taxi',             c: '#ffcf8f' },
  rad:        { l: 'Leihrad & Roller', c: '#8fe0c4' },
  sonst:      { l: 'Sonstiges',        c: '#8f7aa8' },
};

// Feste Monatskosten des gedachten Autos
const FIX = [
  ['wert',     'Wertverlust / Rate', 'Was das Auto pro Monat an Wert verliert oder die Finanzierungsrate.'],
  ['vers',     'Versicherung'],
  ['steuer',   'Kfz-Steuer'],
  ['wartung',  'Werkstatt & HU', 'Inspektion, Reparaturen, TÜV.'],
  ['reifen',   'Reifen'],
  ['parken',   'Parken', 'Stellplatz, Anwohnerparken.'],
  ['sonstFix', 'Sonstiges', 'Waschen, ADAC, Vignetten …'],
];
const CAR_LABEL = { verbrauch: 'Sprit / Strom' };

// Grobe Durchschnittswerte, nur als Startpunkt
const PRESETS = {
  klein:   { l: 'Kleinwagen, gebraucht', antrieb: 'benzin',  wert: 130, vers: 45, steuer: 8,  wartung: 50, reifen: 8,  parken: 30, sonstFix: 10, verbrauch: 6.0, preis: 1.75, verschleiss: 2 },
  kompakt: { l: 'Kompaktwagen, neu',     antrieb: 'benzin',  wert: 290, vers: 65, steuer: 12, wartung: 55, reifen: 12, parken: 30, sonstFix: 12, verbrauch: 6.5, preis: 1.75, verschleiss: 2 },
  diesel:  { l: 'Kombi Diesel',          antrieb: 'diesel',  wert: 320, vers: 75, steuer: 25, wartung: 65, reifen: 15, parken: 30, sonstFix: 12, verbrauch: 5.5, preis: 1.65, verschleiss: 2.5 },
  e:       { l: 'E-Auto, kompakt',       antrieb: 'elektro', wert: 340, vers: 70, steuer: 0,  wartung: 35, reifen: 14, parken: 30, sonstFix: 10, verbrauch: 17,  preis: 0.45, verschleiss: 1.5 },
};

/* ───────────── Hilfen ───────────── */

const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad = n => String(n).padStart(2, '0');
const isoDate = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const today = () => isoDate(new Date());
const ymOf = s => s.slice(0, 7);
const daysIn = ym => { const [y, m] = ym.split('-').map(Number); return new Date(y, m, 0).getDate(); };
const nextYm = ym => { let [y, m] = ym.split('-').map(Number); m++; if (m > 12) { m = 1; y++; } return `${y}-${pad(m)}`; };
const addMonths = (ym, n) => { let [y, m] = ym.split('-').map(Number); m += n; while (m < 1) { m += 12; y--; } while (m > 12) { m -= 12; y++; } return `${y}-${pad(m)}`; };
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

const fEur  = new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR' });
const fEur0 = new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 });
const fNum  = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 1 });
const eur  = n => fEur.format(n || 0);
const eur0 = n => fEur0.format(Math.round(n || 0));
const num = s => { const v = parseFloat(String(s ?? '').replace(/\s/g, '').replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.')); return Number.isFinite(v) ? v : 0; };
const numStr = n => (n === '' || n == null) ? '' : String(n).replace('.', ',');

const MONTHS = ['Jan', 'Feb', 'März', 'Apr', 'Mai', 'Juni', 'Juli', 'Aug', 'Sep', 'Okt', 'Nov', 'Dez'];
const MONTHS_L = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
const ymShort = ym => { const [y, m] = ym.split('-').map(Number); return `${MONTHS[m - 1]} ${String(y).slice(2)}`; };
const ymLong  = ym => { const [y, m] = ym.split('-').map(Number); return `${MONTHS_L[m - 1]} ${y}`; };
const dLong   = d => { const [y, m, dd] = d.split('-').map(Number); return `${dd}. ${MONTHS_L[m - 1]} ${y}`; };
const dShort  = d => { const [, m, dd] = d.split('-').map(Number); return `${dd}.${m}.`; };

/* ───────────── Speicher ───────────── */

function demoState() {
  const t = today(), ym = ymOf(t);
  const start = addMonths(ym, -3) + '-01';
  const d = (back, day) => { const m = addMonths(ym, -back); return `${m}-${pad(Math.min(day, daysIn(m)))}`; };
  const e = (back, day, cat, amount, km, note, both = false) => ({ id: uid(), date: d(back, day), cat, amount, km, note, both, demo: true });
  const entries = [
    e(3, 6, 'carsharing', 34.80, 42, 'Baumarkt'),
    e(3, 14, 'bahn', 29.90, 280, 'Eltern besuchen'),
    e(3, 22, 'taxi', 18.50, 9, 'Nachts heim'),
    e(2, 3, 'carsharing', 21.40, 25, 'Großeinkauf'),
    e(2, 17, 'bahn', 59.90, 540, 'Hamburg, Wochenende'),
    e(2, 25, 'rad', 6.20, 7, 'Leihrad'),
    e(1, 8, 'carsharing', 64.00, 110, 'Ausflug an den See'),
    e(1, 19, 'bahn', 89.90, 620, 'Weihnachtsbesuch', false),
    e(1, 27, 'carsharing', 17.90, 18, 'Ikea'),
    e(0, 4, 'carsharing', 26.30, 31, 'Getränkekisten'),
    e(0, 9, 'taxi', 14.00, 7, 'Mit Gepäck zum Bahnhof'),
  ].filter(x => x.date <= t);
  return {
    v: 1, start, demo: true,
    entries,
    subs: [{ id: uid(), name: 'Deutschlandticket', amount: 63, start: ymOf(start), end: '', demo: true }],
    car: presetCar('klein'),
  };
}
function presetCar(k) { const { l, ...p } = PRESETS[k]; return { preset: k, ...p, kmPauschale: 150 }; }

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return normalize(JSON.parse(raw));
  } catch (err) { console.warn('Laden fehlgeschlagen', err); }
  return demoState();
}

function normalize(s) {
  const base = demoState();
  if (!s || typeof s !== 'object') return base;
  const car = { ...base.car, ...(s.car || {}) };
  return {
    v: 1,
    start: /^\d{4}-\d{2}-\d{2}$/.test(s.start) ? s.start : base.start,
    demo: !!s.demo,
    entries: Array.isArray(s.entries) ? s.entries.filter(x => x && /^\d{4}-\d{2}-\d{2}$/.test(x.date) && CATS[x.cat]).map(x => ({
      id: String(x.id || uid()), date: x.date, cat: x.cat, amount: +x.amount || 0, km: +x.km || 0, note: String(x.note || ''), both: !!x.both, demo: !!x.demo,
    })) : [],
    subs: Array.isArray(s.subs) ? s.subs.filter(x => x && /^\d{4}-\d{2}$/.test(x.start)).map(x => ({
      id: String(x.id || uid()), name: String(x.name || 'Abo'), amount: +x.amount || 0, start: x.start, end: /^\d{4}-\d{2}$/.test(x.end) ? x.end : '', demo: !!x.demo,
    })) : [],
    car,
  };
}

function readLocal() {
  try { const raw = localStorage.getItem(KEY); return raw ? normalize(JSON.parse(raw)) : null; }
  catch { return null; }
}

const HAS_CLAUDE = !!(window.claude && typeof window.claude.use === 'function');
// local: localStorage · loading: wartet auf den Online-Speicher · cloud: Online-Speicher
let mode = HAS_CLAUDE ? 'loading' : 'local';
let S = load();
let storageOk = true;
function save() {
  if (mode === 'cloud') { push(); return; }
  if (mode === 'loading') return;
  try { localStorage.setItem(KEY, JSON.stringify(S)); storageOk = true; }
  catch (err) { if (storageOk) toast('Speichern ist in diesem Browser nicht möglich.'); storageOk = false; }
}

/* ───────────── Online-Speicher (nur auf claude.ai) ─────────────
   data/users/<id>/settings              { v, start, demo, car }
   data/users/<id>/settings/entries/<id> eine Fahrt pro Dokument
   data/users/<id>/settings/subs/<id>    ein Abo pro Dokument
   Beispieldaten werden nie gespeichert. */

const cloud = {
  setRef: null, colE: null, colS: null,
  remote: { e: [], s: [], set: null },
  synced: { e: new Map(), s: new Map(), set: null },
  setTimer: null, setPending: false, inflight: new Map(), lastFail: 0,
};

const bodyE = x => ({ id: x.id, date: x.date, cat: x.cat, amount: x.amount, km: x.km, note: x.note, both: x.both });
const bodyS = x => ({ id: x.id, name: x.name, amount: x.amount, start: x.start, end: x.end });
const bodySet = () => ({ v: 1, start: S.start, demo: !!S.demo, car: S.car });

// Pro Dokument immer nur ein Schreibvorgang gleichzeitig
function write(path, fn) {
  const prev = cloud.inflight.get(path) || Promise.resolve();
  const p = prev.catch(() => {}).then(fn);
  cloud.inflight.set(path, p.catch(() => {}));
  return p;
}

function failed(err) {
  if (Date.now() - cloud.lastFail < 3000) return;
  cloud.lastFail = Date.now();
  toast(err && err.code === 'quota_exceeded'
    ? 'Der Speicher ist voll. Lösch alte Einträge, dann klappt es wieder.'
    : 'Konnte nicht speichern. Prüf die Verbindung — beim nächsten Speichern wird es erneut versucht.');
}

function syncList(kind, items, body, col) {
  const had = cloud.synced[kind];
  const want = new Map(items.filter(x => !x.demo).map(x => [x.id, JSON.stringify(body(x))]));
  for (const [id, json] of want) {
    if (had.get(id) === json) continue;
    const old = had.get(id);
    had.set(id, json);
    const ref = col.doc(id);
    write(ref.path, () => ref.set(JSON.parse(json))).catch(err => {
      if (had.get(id) === json) { if (old === undefined) had.delete(id); else had.set(id, old); }
      failed(err);
    });
  }
  for (const [id, old] of had) {
    if (want.has(id)) continue;
    had.delete(id);
    const ref = col.doc(id);
    write(ref.path, () => ref.delete()).catch(err => { if (!had.has(id)) had.set(id, old); failed(err); });
  }
}

function push() {
  syncList('e', S.entries, bodyE, cloud.colE);
  syncList('s', S.subs, bodyS, cloud.colS);
  if (JSON.stringify(bodySet()) === cloud.synced.set) return;
  // Einstellungen ändern sich beim Tippen: eine Schreibung pro Pause
  cloud.setPending = true;
  clearTimeout(cloud.setTimer);
  cloud.setTimer = setTimeout(() => {
    const json = JSON.stringify(bodySet()), old = cloud.synced.set;
    if (json === old) { cloud.setPending = false; return; }
    cloud.synced.set = json;
    write(cloud.setRef.path, () => cloud.setRef.set(JSON.parse(json)))
      .then(() => { if (cloud.synced.set === json) cloud.setPending = false; })
      .catch(err => { cloud.synced.set = old; cloud.setPending = false; failed(err); });
  }, 600);
}

function showSync(text) {
  $('sync').textContent = text || '';
  $('sync').hidden = !text;
}

function applyRemote() {
  const r = cloud.remote, set = r.set || {};
  const next = normalize({ start: set.start, demo: false, car: set.car, entries: r.e, subs: r.s });
  const keep = cloud.setPending ? S : null;
  const demo = keep ? keep.demo : !!set.demo;
  if (demo) {
    const d = S.entries.some(x => x.demo) || S.subs.some(x => x.demo) ? S : demoState();
    next.entries = [...d.entries.filter(x => x.demo), ...next.entries];
    next.subs = [...d.subs.filter(x => x.demo), ...next.subs];
    if (!set.start) next.start = d.start;
  }
  next.demo = demo;
  if (keep) { next.start = keep.start; next.car = keep.car; }
  S = next;
  cloud.synced.e = new Map(S.entries.filter(x => !x.demo).map(x => [x.id, JSON.stringify(bodyE(x))]));
  cloud.synced.s = new Map(S.subs.filter(x => !x.demo).map(x => [x.id, JSON.stringify(bodyS(x))]));
  if (!keep) cloud.synced.set = r.set ? JSON.stringify(bodySet()) : null;
}

function firstLoad() {
  const r = cloud.remote;
  mode = 'cloud';
  if (!r.set && !r.e.length && !r.s.length) {
    // Noch nichts gespeichert: frühere Einträge aus diesem Browser übernehmen, sonst Beispieldaten
    const local = readLocal();
    if (local && !local.demo && (local.entries.length || local.subs.length)) {
      S = local; push();
      toast('Deine bisherigen Einträge wurden übernommen.');
    } else {
      S = demoState();
    }
  } else {
    applyRemote();
  }
  showSync('');
  document.body.classList.remove('loading');
  resetForm(); resetSub(); renderAll();
}

function fallbackLocal(text) {
  mode = 'local';
  S = load();
  showSync(text);
  document.body.classList.remove('loading');
  resetForm(); resetSub(); renderAll();
}

async function connectCloud() {
  showSync('Lade deine Daten …');
  const slow = setTimeout(() => { if (mode === 'loading') showSync('Der Online-Speicher antwortet noch nicht. Einen Moment …'); }, 10000);
  let db = null, user = null, id = null;
  try {
    [db, user] = await Promise.all([window.claude.use('db'), window.claude.use('user')]);
    id = db && user ? await user.id() : null;
  } catch (err) { console.warn('Online-Speicher nicht verfügbar', err); }
  if (!id) {
    clearTimeout(slow);
    fallbackLocal('Ohne Anmeldung bei claude.ai kann diese Seite nichts dauerhaft speichern. Deine Eingaben gehen beim Schließen verloren.');
    return;
  }
  cloud.setRef = db.doc(`data/users/${id}/settings`);
  cloud.colE = cloud.setRef.collection('entries');
  cloud.colS = cloud.setRef.collection('subs');
  const got = { e: false, s: false, set: false };
  const update = () => {
    if (mode === 'loading') {
      if (!(got.e && got.s && got.set)) return;
      clearTimeout(slow);
      firstLoad();
    } else if (mode === 'cloud') {
      applyRemote(); renderAll();
    }
  };
  const onErr = () => {
    clearTimeout(slow);
    if (mode === 'loading') fallbackLocal('Deine Daten konnten nicht geladen werden. Lade die Seite später neu — Eingaben von jetzt gehen beim Schließen verloren.');
    else showSync('Die Verbindung zum Online-Speicher ist abgerissen. Lade die Seite neu, bevor du weiter einträgst.');
  };
  cloud.colE.onSnapshot(snap => { cloud.remote.e = snap.docs.map(d => d.data()); if (!snap.metadata.fromCache) got.e = true; update(); }, onErr);
  cloud.colS.onSnapshot(snap => { cloud.remote.s = snap.docs.map(d => d.data()); if (!snap.metadata.fromCache) got.s = true; update(); }, onErr);
  cloud.setRef.onSnapshot(snap => { cloud.remote.set = snap.exists ? snap.data() : null; if (!snap.metadata.fromCache) got.set = true; update(); }, onErr);
}

function dropDemo() {
  if (!S.demo) return false;
  S.entries = S.entries.filter(x => !x.demo);
  S.subs = S.subs.filter(x => !x.demo);
  S.demo = false;
  return true;
}

/* ───────────── Rechnen ───────────── */

function perKm(car) {
  return (num(car.verbrauch) / 100) * num(car.preis) + num(car.verschleiss) / 100;
}
function fixSum(car) { return FIX.reduce((s, [k]) => s + num(car[k]), 0); }

function effectiveStart() {
  let st = S.start;
  for (const e of S.entries) if (e.date < st) st = e.date;
  return st;
}

function calc() {
  const t = today(), tYm = ymOf(t);
  const start = effectiveStart(), sYm = ymOf(start);
  const car = S.car, pk = perKm(car), fixed = fixSum(car);
  const months = [];
  if (start > t) return { months, start, fixed, pk };

  for (let ym = sYm; ym <= tYm; ym = nextYm(ym)) {
    const dim = daysIn(ym);
    const d0 = ym === sYm ? +start.slice(8) : 1;
    const d1 = ym === tYm ? +t.slice(8) : dim;
    const frac = Math.max(0, d1 - d0 + 1) / dim;

    const es = S.entries.filter(e => ymOf(e.date) === ym && e.date >= start && e.date <= t);
    const subs = S.subs.filter(s => s.start <= ym && (!s.end || ym <= s.end));
    const byCat = {}; let act = 0, km = 0, both = 0;
    for (const e of es) {
      byCat[e.cat] = (byCat[e.cat] || 0) + e.amount; act += e.amount; km += e.km;
      if (e.both) both += e.amount;
    }
    const abo = subs.reduce((s, x) => s + x.amount, 0);
    act += abo;
    const kmAll = km + num(car.kmPauschale) * frac;
    const carFix = {}; for (const [k] of FIX) carFix[k] = num(car[k]) * frac;
    const energy = kmAll * (num(car.verbrauch) / 100) * num(car.preis);
    const wear = kmAll * num(car.verschleiss) / 100;
    const carTotal = fixed * frac + energy + wear + both;
    months.push({ ym, frac, act, abo, byCat, km: kmAll, kmEntered: km, carFix, energy, wear, both, car: carTotal, n: es.length });
  }
  return { months, start, fixed, pk };
}

/* ───────────── Navigation ───────────── */

const VIEWS = ['uebersicht', 'erfassen', 'fahrten', 'auto'];
function route() {
  const h = location.hash.slice(1);
  const v = VIEWS.includes(h) ? h : 'uebersicht';
  for (const x of VIEWS) $('v-' + x).hidden = x !== v;
  document.querySelectorAll('.tabbar a').forEach(a => { if (a.dataset.v === v) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
  if (v === 'uebersicht') renderOverview();
  window.scrollTo(0, 0);
}
function go(v) { if (location.hash !== '#' + v) location.hash = v; else route(); }

/* ───────────── Toast & Dialog ───────────── */

let toastTimer = null, undoFn = null;
function toast(text, undo) {
  $('toast-text').textContent = text;
  undoFn = undo || null;
  $('toast-undo').hidden = !undo;
  $('toast').hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { $('toast').hidden = true; undoFn = null; }, undo ? 6000 : 3000);
}

let dialogFn = null;
function ask(text, yesLabel, fn) {
  $('dialog-text').textContent = text;
  $('dialog-yes').textContent = yesLabel;
  dialogFn = fn;
  $('dialog').hidden = false;
  $('dialog-no').focus();
}

/* ───────────── Übersicht ───────────── */

function renderOverview() {
  const { months, start, fixed, pk } = calc();
  $('demo-bar').hidden = !S.demo;

  const act = months.reduce((s, m) => s + m.act, 0);
  const car = months.reduce((s, m) => s + m.car, 0);
  const diff = car - act;
  const nMonths = months.reduce((s, m) => s + m.frac, 0) || 1;

  $('hero-kicker').textContent = `Seit ${dLong(start)} ohne eigenes Auto`;
  $('hero-title').innerHTML = diff >= 0
    ? `<b>${esc(eur0(diff))}</b> gespart`
    : `<b>${esc(eur0(-diff))}</b> mehr ausgegeben`;
  $('hero-lede').innerHTML = `Bahn, Carsharing &amp; Co. haben dich <b>${esc(eur(act))}</b> gekostet. Ein eigenes Auto hätte im selben Zeitraum etwa <b>${esc(eur(car))}</b> gekostet.`;

  drawChart(months, start);

  const cur = months[months.length - 1] || { act: 0, car: 0, km: 0 };
  const curDiff = cur.car - cur.act;
  const km = months.reduce((s, m) => s + m.km, 0);
  $('figs').innerHTML = [
    ['Diesen Monat', eur0(cur.act), `Auto: ${eur0(cur.car)}`, false],
    ['Ersparnis diesen Monat', eur0(curDiff), curDiff >= 0 ? 'bis heute' : 'Auto wäre günstiger', curDiff < 0],
    ['Du pro Monat', eur0(act / nMonths), `Auto: ${eur0(car / nMonths)}`, false],
    ['Kilometer', fNum.format(Math.round(km)), `Auto: ${eur(pk)} pro km`, false],
  ].map(([l, v, s, up]) => `<div class="fig"><span>${esc(l)}</span><b>${esc(v)}</b><small class="${up ? 'up' : ''}">${esc(s)}</small></div>`).join('');

  // Monatsbalken, neuester oben
  const max = Math.max(1, ...months.map(m => Math.max(m.act, m.car)));
  const rows = months.slice().reverse().map(m => `
    <div class="mrow"><span>${esc(ymShort(m.ym))}</span>
      <div class="mbars">
        <div class="mbar me"><i style="width:${(m.act / max * 80).toFixed(1)}%"></i>${esc(eur0(m.act))}</div>
        <div class="mbar car"><i style="width:${(m.car / max * 80).toFixed(1)}%"></i>${esc(eur0(m.car))}${m.frac < 1 ? ' <small>(anteilig)</small>' : ''}</div>
      </div>
    </div>`).join('');
  $('months').innerHTML = months.length
    ? `<div class="legend"><span><i style="background:var(--rose)"></i>Du</span><span><i style="background:var(--dusk)"></i>Eigenes Auto</span></div>${rows}`
    : '<p class="empty">Der Vergleich beginnt erst am ' + esc(dLong(start)) + '.</p>';

  // Aufschlüsselung: deine Kosten
  const cat = {}; let abo = 0;
  for (const m of months) { abo += m.abo; for (const k in m.byCat) cat[k] = (cat[k] || 0) + m.byCat[k]; }
  const mine = Object.entries(cat).map(([k, v]) => [CATS[k].l, v, CATS[k].c]);
  if (abo) mine.push(['Abos & Monatskarten', abo, '#f4e9f7']);
  mine.sort((a, b) => b[1] - a[1]);
  $('by-cat').innerHTML = bars(mine, act) || '<p class="empty">Noch nichts erfasst.</p>';

  // Aufschlüsselung: Auto
  const carParts = FIX.map(([k, l]) => [l, months.reduce((s, m) => s + m.carFix[k], 0)]);
  carParts.push([S.car.antrieb === 'elektro' ? 'Strom' : 'Sprit', months.reduce((s, m) => s + m.energy, 0)]);
  carParts.push(['Verschleiß', months.reduce((s, m) => s + m.wear, 0)]);
  const bothSum = months.reduce((s, m) => s + m.both, 0);
  if (bothSum) carParts.push(['Fahrten, die sowieso anfallen', bothSum]);
  $('by-car').innerHTML = bars(carParts.filter(p => p[1] > 0.005).sort((a, b) => b[1] - a[1]).map(p => [p[0], p[1], '#8f7aa8']), car);

  const share = act > 0 ? fixed * nMonths / act : 0;
  $('insight').textContent = act > 0
    ? `Allein die festen Kosten eines Autos (${eur0(fixed)} im Monat) wären ${share >= 1 ? fNum.format(share) + '-mal so viel wie' : Math.round(share * 100) + ' % von'} allem, was du bisher für Mobilität ausgibst — bevor du auch nur einen Kilometer gefahren bist.`
    : '';
}

function bars(list, total) {
  const max = Math.max(1, ...list.map(x => x[1]));
  return list.map(([l, v, c]) => `
    <div class="bar"><span>${esc(l)}</span><b>${esc(eur0(v))}${total ? ` <small style="color:var(--mute);font-weight:400">${Math.round(v / total * 100)} %</small>` : ''}</b>
      <div class="track"><i style="width:${(v / max * 100).toFixed(1)}%;background:${c}"></i></div></div>`).join('');
}

/* Kumulierte Kurve: Tag für Tag, Auto-Fixkosten laufen gleichmäßig, Ausgaben springen am Tag der Zahlung */
function series(months, start) {
  const t = today();
  const pts = [];
  if (!months.length) return pts;
  const car = S.car, fixedDay = ym => fixSum(car) / daysIn(ym);
  const pkm = perKm(car);
  const byDay = {};
  for (const e of S.entries) if (e.date >= start && e.date <= t) {
    const d = byDay[e.date] || (byDay[e.date] = { act: 0, car: 0 });
    d.act += e.amount; d.car += e.km * pkm + (e.both ? e.amount : 0);
  }
  let a = 0, c = 0, i = 0;
  const d = new Date(+start.slice(0, 4), +start.slice(5, 7) - 1, +start.slice(8));
  pts.push({ i: 0, a: 0, c: 0, date: start });
  for (;;) {
    const ds = isoDate(d);
    if (ds > t) break;
    const ym = ymOf(ds);
    if (ds.slice(8) === '01' || ds === start) {
      for (const s of S.subs) if (s.start <= ym && (!s.end || ym <= s.end)) a += s.amount;
    }
    c += fixedDay(ym) + num(car.kmPauschale) / daysIn(ym) * pkm;
    const x = byDay[ds]; if (x) { a += x.act; c += x.car; }
    i++;
    pts.push({ i, a, c, date: ds });
    d.setDate(d.getDate() + 1);
  }
  return pts;
}

function drawChart(months, start) {
  const svg = $('chart');
  const W = svg.clientWidth || 360, H = svg.clientHeight || 260;
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  const pts = series(months, start);
  if (pts.length < 2) { svg.innerHTML = ''; return; }
  const padL = 18, padR = 18, padT = 20, padB = 28;
  const maxY = Math.max(1, ...pts.map(p => Math.max(p.a, p.c))) * 1.08;
  const n = pts.length - 1;
  const X = i => padL + (W - padL - padR) * i / n;
  const Y = v => padT + (H - padT - padB) * (1 - v / maxY);
  const line = k => pts.map((p, j) => `${j ? 'L' : 'M'}${X(p.i).toFixed(1)},${Y(p[k]).toFixed(1)}`).join('');
  const last = pts[pts.length - 1];
  const area = `${line('c')}L${X(n).toFixed(1)},${Y(last.a).toFixed(1)}` +
    pts.slice().reverse().map(p => `L${X(p.i).toFixed(1)},${Y(p.a).toFixed(1)}`).join('') + 'Z';

  // Monatsmarken
  let ticks = '';
  const every = Math.ceil(months.length / Math.max(1, Math.floor((W - 40) / 70)));
  months.forEach((m, k) => {
    if (k % every) return;
    const idx = pts.findIndex(p => p.date >= m.ym + '-01');
    if (idx < 0) return;
    const x = X(pts[idx].i);
    ticks += `<line x1="${x}" x2="${x}" y1="${padT}" y2="${H - padB}" stroke="#3d2a46" stroke-dasharray="2 4"/>` +
      `<text x="${Math.min(x + 4, W - 50)}" y="${H - 8}">${esc(ymShort(m.ym))}</text>`;
  });

  const yc = Y(last.c), ya = Y(last.a);
  // Beide Beschriftungen über ihrem Endpunkt; das Auto rückt nach oben, wenn es eng wird
  const la = Math.max(34, ya - 12);
  const lc = Math.min(yc - 12, la - 20);

  svg.innerHTML = `
    <defs><linearGradient id="gap" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff8fa3" stop-opacity=".22"/><stop offset="1" stop-color="#ff8fa3" stop-opacity=".04"/></linearGradient></defs>
    ${ticks}
    <path d="${area}" fill="url(#gap)"/>
    <path d="${line('c')}" fill="none" stroke="#8f7aa8" stroke-width="2.5" stroke-linejoin="round"/>
    <path d="${line('a')}" fill="none" stroke="#ff8fa3" stroke-width="2.5" stroke-linejoin="round"/>
    <circle cx="${X(n)}" cy="${yc}" r="4" fill="#8f7aa8"/>
    <circle cx="${X(n)}" cy="${ya}" r="4" fill="#ff8fa3"/>
    <text class="lbl" x="${X(n) - 8}" y="${lc}" text-anchor="end" style="fill:#c9b8d9">Eigenes Auto ${esc(eur0(last.c))}</text>
    <text class="lbl" x="${X(n) - 8}" y="${la}" text-anchor="end" style="fill:#ff8fa3">Du ${esc(eur0(last.a))}</text>`;
}

/* ───────────── Erfassen ───────────── */

let editId = null, curCat = 'bahn';

function renderCats() {
  $('cat-pick').innerHTML = '<legend>Was?</legend>' + Object.entries(CATS).map(([k, c]) =>
    `<button type="button" class="chip" data-cat="${k}" aria-pressed="${k === curCat}">${esc(c.l)}</button>`).join('');
}

function renderQuick() {
  // Die letzten verschiedenen Fahrten als Ein-Tipp-Vorlage
  const seen = new Set(), out = [];
  for (const e of S.entries.slice().sort((a, b) => b.date.localeCompare(a.date))) {
    const k = e.cat + '|' + e.amount + '|' + e.note;
    if (seen.has(k)) continue;
    seen.add(k); out.push(e);
    if (out.length >= 6) break;
  }
  $('quick').innerHTML = editId ? '' : out.map(e =>
    `<button type="button" data-q="${esc(e.id)}"><b>${esc(e.note || CATS[e.cat].l)}</b><span>${esc(CATS[e.cat].l)} · ${esc(eur(e.amount))}</span></button>`).join('');
}

function resetForm() {
  editId = null;
  $('f-entry').reset();
  $('e-date').value = today();
  $('form-title').textContent = 'Fahrt erfassen';
  $('e-save').textContent = 'Speichern';
  $('e-cancel').hidden = true;
  renderCats(); renderQuick();
}

function fillForm(e, asCopy) {
  curCat = e.cat; renderCats();
  $('e-amount').value = numStr(e.amount.toFixed(2));
  $('e-km').value = e.km ? numStr(e.km) : '';
  $('e-note').value = e.note;
  $('e-both').checked = e.both;
  $('e-date').value = asCopy ? today() : e.date;
}

function startEdit(id) {
  const e = S.entries.find(x => x.id === id); if (!e) return;
  editId = id;
  fillForm(e, false);
  $('form-title').textContent = 'Fahrt bearbeiten';
  $('e-save').textContent = 'Änderung speichern';
  $('e-cancel').hidden = false;
  renderQuick();
  go('erfassen');
}

function onEntrySubmit(ev) {
  ev.preventDefault();
  const amount = num($('e-amount').value);
  const date = $('e-date').value;
  if (!(amount > 0)) { toast('Bitte einen Betrag eintragen.'); $('e-amount').focus(); return; }
  if (!date) { toast('Bitte ein Datum wählen.'); return; }
  const data = { date, cat: curCat, amount: Math.round(amount * 100) / 100, km: num($('e-km').value), note: $('e-note').value.trim(), both: $('e-both').checked };
  let msg;
  if (editId) {
    const e = S.entries.find(x => x.id === editId);
    if (e) Object.assign(e, data, { demo: false });
    msg = 'Geändert.';
  } else {
    const cleared = dropDemo();
    S.entries.push({ id: uid(), ...data, demo: false });
    // Ohne Beispieldaten beginnt der Vergleich am Monatsanfang der ersten echten Fahrt
    if (cleared) S.start = ymOf(date <= today() ? date : today()) + '-01';
    msg = cleared ? `${eur(data.amount)} erfasst. Beispieldaten entfernt.` : `${eur(data.amount)} erfasst.`;
  }
  save();
  resetForm(); renderAll();
  toast(msg);
}

/* ───────────── Abos ───────────── */

let subEditId = null;
function renderSubs() {
  $('subs').innerHTML = S.subs.slice().sort((a, b) => a.name.localeCompare(b.name)).map(s => `
    <button type="button" class="item" data-sub="${esc(s.id)}">
      <span class="dot" style="background:#f4e9f7"></span>
      <span class="t">${esc(s.name)}<small>seit ${esc(ymLong(s.start))}${s.end ? ' bis ' + esc(ymLong(s.end)) : ', läuft'}</small></span>
      <span class="a">${esc(eur(s.amount))}<small>pro Monat</small></span>
    </button>`).join('');
}

function resetSub() {
  subEditId = null;
  $('f-sub').reset();
  $('s-start').value = ymOf(today());
  $('s-save').textContent = 'Abo hinzufügen';
  $('s-cancel').hidden = true;
}

function onSubSubmit(ev) {
  ev.preventDefault();
  const name = $('s-name').value.trim() || 'Abo';
  const amount = num($('s-amount').value);
  const start = $('s-start').value, end = $('s-end').value;
  if (!(amount > 0) || !start) { toast('Bitte Betrag und Startmonat eintragen.'); return; }
  if (end && end < start) { toast('Das Ende liegt vor dem Start.'); return; }
  const data = { name, amount: Math.round(amount * 100) / 100, start, end: end || '' };
  if (subEditId) {
    const s = S.subs.find(x => x.id === subEditId); if (s) Object.assign(s, data, { demo: false });
    toast('Abo geändert.');
  } else {
    const cleared = dropDemo();
    S.subs.push({ id: uid(), ...data, demo: false });
    if (cleared) S.start = start + '-01';
    toast(cleared ? 'Abo angelegt. Beispieldaten entfernt.' : 'Abo angelegt.');
  }
  save(); resetSub(); renderAll();
}

function editSub(id) {
  const s = S.subs.find(x => x.id === id); if (!s) return;
  subEditId = id;
  $('s-name').value = s.name; $('s-amount').value = numStr(s.amount.toFixed(2));
  $('s-start').value = s.start; $('s-end').value = s.end;
  $('s-save').textContent = 'Abo speichern';
  $('s-cancel').hidden = false;
  // Löschen als zweite Aktion anbieten
  ask(`„${s.name}" bearbeiten oder löschen?`, 'Löschen', () => {
    const i = S.subs.findIndex(x => x.id === id);
    const [gone] = S.subs.splice(i, 1);
    save(); resetSub(); renderAll();
    toast('Abo gelöscht.', () => { S.subs.splice(i, 0, gone); save(); renderAll(); });
  });
  $('dialog-no').textContent = 'Bearbeiten';
  dialogNo = () => $('s-amount').focus();
}

/* ───────────── Fahrtenliste ───────────── */

let listCat = 'all';
function renderList() {
  $('list-filter').innerHTML = [['all', 'Alle'], ...Object.entries(CATS).map(([k, c]) => [k, c.l])].map(([k, l]) =>
    `<button type="button" class="chip" data-lf="${k}" aria-pressed="${k === listCat}">${esc(l)}</button>`).join('');

  const es = S.entries.filter(e => listCat === 'all' || e.cat === listCat).sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));
  if (!es.length) { $('entries').innerHTML = '<p class="empty">Keine Fahrten. Leg los unter „Erfassen".</p>'; return; }
  const groups = {};
  for (const e of es) (groups[ymOf(e.date)] ||= []).push(e);
  $('entries').innerHTML = Object.entries(groups).map(([ym, list]) => {
    const sum = list.reduce((s, e) => s + e.amount, 0);
    return `<div class="mhead"><b>${esc(ymLong(ym))}</b><span>${esc(eur(sum))}</span></div>
      <div class="list">${list.map(e => `
        <button type="button" class="item" data-e="${esc(e.id)}">
          <span class="dot" style="background:${CATS[e.cat].c}"></span>
          <span class="t">${esc(e.note || CATS[e.cat].l)}<small>${esc(dShort(e.date))} · ${esc(CATS[e.cat].l)}${e.km ? ' · ' + esc(fNum.format(e.km)) + ' km' : ''}${e.both ? ' · fällt auch mit Auto an' : ''}</small></span>
          <span class="a">${esc(eur(e.amount))}</span>
        </button>`).join('')}</div>`;
  }).join('');
}

function entryMenu(id) {
  const e = S.entries.find(x => x.id === id); if (!e) return;
  ask(`${e.note || CATS[e.cat].l}, ${dShort(e.date)} — ${eur(e.amount)}`, 'Löschen', () => {
    const i = S.entries.indexOf(e);
    S.entries.splice(i, 1); save(); renderAll();
    toast('Fahrt gelöscht.', () => { S.entries.splice(i, 0, e); save(); renderAll(); });
  });
  $('dialog-no').textContent = 'Bearbeiten';
  dialogNo = () => startEdit(id);
}
let dialogNo = null;

/* ───────────── Auto ───────────── */

function renderCar() {
  const c = S.car;
  $('presets').innerHTML = Object.entries(PRESETS).map(([k, p]) =>
    `<button type="button" class="chip" data-p="${k}" aria-pressed="${c.preset === k}">${esc(p.l)}</button>`).join('');
  if (!$('car-fix').children.length) {
    $('car-fix').innerHTML = FIX.map(([k, l, hint]) => `<label>${esc(l)}
      <span class="unit-in"><input id="c-${k}" data-k="${k}" type="text" inputmode="decimal"><i>€/Monat</i></span>${hint ? `<small>${esc(hint)}</small>` : ''}</label>`).join('');
  }
  for (const [k] of FIX) setIfIdle('c-' + k, numStr(c[k]));
  for (const k of ['verbrauch', 'preis', 'verschleiss', 'kmPauschale']) setIfIdle('c-' + k, numStr(c[k]));
  $('c-antrieb').value = c.antrieb;
  $('c-start').value = S.start;
  const el = c.antrieb === 'elektro';
  $('u-verbrauch').textContent = el ? 'kWh/100 km' : 'l/100 km';
  $('u-preis').textContent = el ? '€/kWh' : '€/l';
  $('l-preis').textContent = el ? 'Strompreis' : (c.antrieb === 'diesel' ? 'Dieselpreis' : 'Benzinpreis');
  renderCarSum();
}
function setIfIdle(id, v) { const el = $(id); if (el && document.activeElement !== el) el.value = v; }

function renderCarSum() {
  const c = S.car, fx = fixSum(c), pk = perKm(c), km = num(c.kmPauschale);
  $('car-sum').innerHTML = [
    ['Feste Kosten im Monat', eur0(fx)],
    ['Pro Kilometer', eur(pk)],
    ['Monat mit ' + fNum.format(km) + ' km', eur0(fx + km * pk)],
  ].map(([l, v]) => `<div><span>${esc(l)}</span><b>${esc(v)}</b></div>`).join('');
}

function onCarInput(ev) {
  const el = ev.target; if (!el.id || !el.id.startsWith('c-')) return;
  const k = el.dataset.k || el.id.slice(2);
  if (k === 'start') { if (el.value) S.start = el.value; save(); return; }
  if (k === 'antrieb') {
    S.car.antrieb = el.value;
    // Sinnvolle Werte beim Wechsel zwischen Strom und Sprit
    if (el.value === 'elektro' && num(S.car.preis) > 1) { S.car.verbrauch = 17; S.car.preis = 0.45; }
    if (el.value !== 'elektro' && num(S.car.preis) < 1) { S.car.verbrauch = 6.5; S.car.preis = el.value === 'diesel' ? 1.65 : 1.75; }
    S.car.preset = ''; save(); renderCar(); return;
  }
  S.car[k] = num(el.value);
  S.car.preset = '';
  save();
  $('presets').querySelectorAll('.chip').forEach(b => b.setAttribute('aria-pressed', 'false'));
  renderCarSum();
}

/* ───────────── Daten ───────────── */

function backupText() { return JSON.stringify({ app: 'mobilkosten', exported: new Date().toISOString(), ...S }, null, 1); }

function importText(text) {
  let data;
  try { data = JSON.parse(text); } catch { toast('Das ist keine gültige Sicherung.'); return; }
  if (!data || !Array.isArray(data.entries)) { toast('Das ist keine gültige Sicherung.'); return; }
  ask(`Sicherung mit ${data.entries.length} Fahrten laden? Die aktuellen Daten werden ersetzt.`, 'Laden', () => {
    const before = S;
    S = normalize(data); save(); resetForm(); resetSub(); renderAll();
    toast('Sicherung geladen.', () => { S = before; save(); renderAll(); });
  });
}

/* ───────────── Alles zeichnen ───────────── */

function renderAll() {
  $('d-note').textContent = mode === 'cloud'
    ? 'Deine Daten liegen privat in deinem claude.ai-Konto — nur du siehst sie. Eine Sicherung schadet trotzdem nicht.'
    : 'Alles bleibt nur auf diesem Gerät gespeichert. Sichere es ab und zu.';
  renderOverview(); renderList(); renderSubs(); renderCar(); renderQuick();
}

/* ───────────── Ereignisse ───────────── */

$('f-entry').addEventListener('submit', onEntrySubmit);
$('e-cancel').addEventListener('click', () => { resetForm(); go('fahrten'); });
$('cat-pick').addEventListener('click', ev => {
  const b = ev.target.closest('[data-cat]'); if (!b) return;
  curCat = b.dataset.cat;
  $('cat-pick').querySelectorAll('.chip').forEach(x => x.setAttribute('aria-pressed', x === b));
});
$('quick').addEventListener('click', ev => {
  const b = ev.target.closest('[data-q]'); if (!b) return;
  const e = S.entries.find(x => x.id === b.dataset.q); if (!e) return;
  fillForm(e, true);
  $('e-amount').focus();
});

$('f-sub').addEventListener('submit', onSubSubmit);
$('s-cancel').addEventListener('click', resetSub);
$('subs').addEventListener('click', ev => { const b = ev.target.closest('[data-sub]'); if (b) editSub(b.dataset.sub); });

$('list-filter').addEventListener('click', ev => { const b = ev.target.closest('[data-lf]'); if (b) { listCat = b.dataset.lf; renderList(); } });
$('entries').addEventListener('click', ev => { const b = ev.target.closest('[data-e]'); if (b) entryMenu(b.dataset.e); });

$('presets').addEventListener('click', ev => {
  const b = ev.target.closest('[data-p]'); if (!b) return;
  const { l, ...p } = PRESETS[b.dataset.p];
  S.car = { ...S.car, ...p, preset: b.dataset.p };
  save(); renderCar();
  toast(`Werte für „${l}" übernommen.`);
});
$('f-car').addEventListener('input', onCarInput);
$('f-car').addEventListener('change', onCarInput);
$('f-car').addEventListener('submit', ev => ev.preventDefault());
$('f-car').addEventListener('focusout', () => setTimeout(() => { if (!$('f-car').contains(document.activeElement)) renderCar(); }, 0));

$('demo-clear').addEventListener('click', () => {
  dropDemo(); S.start = ymOf(today()) + '-01'; save(); renderAll();
  toast('Beispieldaten gelöscht. Trag deine erste Fahrt ein.');
  go('erfassen');
});

$('d-export').addEventListener('click', () => {
  try {
    const blob = new Blob([backupText()], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `mobilitaetskosten-${today()}.json`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  } catch { toast('Herunterladen geht hier nicht — nimm „Sicherung kopieren".'); }
});
$('d-copy').addEventListener('click', async () => {
  try { await navigator.clipboard.writeText(backupText()); toast('Sicherung kopiert. Füg sie z. B. in eine Notiz ein.'); }
  catch { $('d-paste').value = backupText(); $('d-paste').select(); toast('Kopieren ging nicht — Text steht unten im Feld.'); }
});
$('d-import').addEventListener('change', ev => {
  const f = ev.target.files && ev.target.files[0]; if (!f) return;
  f.text().then(importText).finally(() => { ev.target.value = ''; });
});
$('d-paste-go').addEventListener('click', () => { const v = $('d-paste').value.trim(); if (v) importText(v); });
$('d-reset').addEventListener('click', () => ask('Wirklich alle Fahrten, Abos und Einstellungen löschen?', 'Alles löschen', () => {
  const before = S;
  S = { v: 1, start: ymOf(today()) + '-01', demo: false, entries: [], subs: [], car: presetCar('klein') };
  save(); resetForm(); resetSub(); renderAll();
  toast('Alles gelöscht.', () => { S = before; save(); renderAll(); });
}));

$('dialog-yes').addEventListener('click', () => { const fn = dialogFn; closeDialog(); fn && fn(); });
$('dialog-no').addEventListener('click', () => { const fn = dialogNo; closeDialog(); fn && fn(); });
$('dialog').addEventListener('click', ev => { if (ev.target === $('dialog')) { dialogNo = null; closeDialog(); } });
document.addEventListener('keydown', ev => { if (ev.key === 'Escape' && !$('dialog').hidden) { dialogNo = null; closeDialog(); } });
function closeDialog() { $('dialog').hidden = true; dialogFn = null; dialogNo = null; $('dialog-no').textContent = 'Abbrechen'; }

$('toast-undo').addEventListener('click', () => { const fn = undoFn; $('toast').hidden = true; undoFn = null; fn && fn(); });

window.addEventListener('hashchange', route);
const chartObs = new ResizeObserver(() => { if (!$('v-uebersicht').hidden) renderOverview(); });
chartObs.observe($('chart'));

// Beim Zurückkehren zur App (am nächsten Tag) neu rechnen
document.addEventListener('visibilitychange', () => { if (!document.hidden) renderAll(); });

/* Markdown-Export im Claude-Viewer: alle Fahrten als Zeilen */
addEventListener('claude:export', e => e.detail.setRows('#entries', S.entries.map(x => ({
  Datum: x.date, Art: CATS[x.cat].l, Betrag: eur(x.amount), Kilometer: x.km || '', Notiz: x.note, 'Auch mit Auto': x.both ? 'ja' : '',
}))));

/* ───────────── Start ───────────── */

resetForm(); resetSub(); renderAll(); route();
if (HAS_CLAUDE) {
  document.body.classList.add('loading');
  connectCloud();
} else {
  try { if (!localStorage.getItem(KEY)) save(); } catch { /* kein Speicher: App läuft trotzdem */ }
}

if ('serviceWorker' in navigator && location.protocol === 'https:') {
  navigator.serviceWorker.register('./sw.js', { scope: './' }).catch(() => {});
}

})();
