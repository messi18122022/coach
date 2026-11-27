'use strict';

/* ============ Helpers ============ */
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = (sec) => {
  sec = Math.max(0, Math.round(sec));
  return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
};

/* Leibchenfarben */
const BIBS = {
  orange: { name: 'Orange', color: '#ff8a1f', text: '#1a0d00' },
  gruen: { name: 'Grün', color: '#2ecc71', text: '#00180a' },
  pink: { name: 'Pink', color: '#ff4fa3', text: '#24000f' },
};
const BIB_ORDER = ['orange', 'gruen', 'pink'];

/* ============ Daten ============ */
const KEY = 'coach.v2';
const defaults = () => ({
  bibs: ['orange', 'gruen'],
  durations: {},
  settings: { sound: true, vibrate: true, countdown: true },
  live: null,
  today: null,
  plan: [],
});
let db;
try { db = JSON.parse(localStorage.getItem(KEY)); } catch { db = null; }
db = Object.assign(defaults(), db || {});
db.settings = Object.assign(defaults().settings, db.settings);
if (!Array.isArray(db.bibs) || db.bibs.length !== 2 || !db.bibs.every((b) => BIBS[b])) db.bibs = ['orange', 'gruen'];
if (db.live && !EXERCISES.some((e) => e.id === db.live.exId)) db.live = null;
try { localStorage.removeItem('coach.v1'); } catch { /* alte Version */ }

function save() { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch { /* voll */ } }
const getEx = (id) => EXERCISES.find((e) => e.id === id);
if (!Array.isArray(db.plan)) db.plan = [];
db.plan = db.plan.filter((id) => EXERCISES.some((e) => e.id === id));
const isPlanned = (id) => db.plan.includes(id);
function togglePlan(id) {
  db.plan = isPlanned(id) ? db.plan.filter((x) => x !== id) : [...db.plan, id];
  save();
  updatePlanBadge();
}
const planChip = (id) => isPlanned(id)
  ? `<span class="today-chip on" data-plan="${id}" role="button" aria-label="Von heute entfernen">✓ Heute</span>`
  : `<span class="today-chip" data-plan="${id}" role="button" aria-label="Für heute markieren">+ Heute</span>`;
function updatePlanBadge() {
  const b = document.getElementById('planBadge');
  if (b) { b.textContent = db.plan.length; b.hidden = !db.plan.length; }
}
const durationOf = (ex) => db.durations[ex.id] || ex.defaultSec;
const bib = (i) => i < 2 ? BIBS[db.bibs[i]] : BIBS[BIB_ORDER.find((k) => !db.bibs.includes(k))];
const teamCount = (ex) => ex.teams || 2;
const teamIdx = (ex) => [...Array(teamCount(ex)).keys()];

function applyColors() {
  const r = document.documentElement.style;
  r.setProperty('--a', bib(0).color);
  r.setProperty('--b', bib(1).color);
  r.setProperty('--c', bib(2).color);
}
function swapBib(i) {
  const other = db.bibs[1 - i];
  const opts = BIB_ORDER.filter((k) => k !== other);
  db.bibs[i] = opts[(opts.indexOf(db.bibs[i]) + 1) % opts.length];
  save(); applyColors();
}

/* ============ Ton / Vibration / Bildschirm an ============ */
let actx = null;
function ensureAudio() {
  try {
    if (!actx) actx = new (window.AudioContext || window.webkitAudioContext)();
    if (actx.state === 'suspended') actx.resume();
  } catch { /* kein Audio */ }
}
function tone(freq, dur, delay = 0, vol = 0.6) {
  if (!db.settings.sound || !actx) return;
  const t = actx.currentTime + delay;
  const o = actx.createOscillator(), g = actx.createGain();
  o.type = 'square'; o.frequency.value = freq;
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g); g.connect(actx.destination);
  o.start(t); o.stop(t + dur + 0.05);
}
function vibrate(p) { if (db.settings.vibrate && navigator.vibrate) navigator.vibrate(p); }
function signalEnd() {
  tone(1000, 0.35, 0); tone(1000, 0.35, 0.45); tone(1000, 0.9, 0.9);
  vibrate([500, 200, 500, 200, 900]);
}

let wakeLock = null;
async function keepAwake(on) {
  try {
    if (on && 'wakeLock' in navigator && !wakeLock && document.visibilityState === 'visible') {
      wakeLock = await navigator.wakeLock.request('screen');
      wakeLock.addEventListener('release', () => { wakeLock = null; });
    } else if (!on && wakeLock) { await wakeLock.release(); wakeLock = null; }
  } catch { /* egal */ }
}
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && location.hash.startsWith('#/live')) keepAwake(true);
});

/* ============ Feldgrafiken ============ */
const DIAGRAMS = {
  diagonal(A, B, opts = {}) {
    const nField = opts.field || 4, nJ = opts.jokers || 0;
    const S = 300, Z = 84; // Feld 25 Schritte, Ecke 7 Schritte
    const P = (x, y, c, corner = false) => `
      ${corner ? `<circle cx="${x}" cy="${y}" r="16" fill="none" stroke="${c}" stroke-opacity=".55" stroke-width="2"/>` : ''}
      <circle cx="${x}" cy="${y}" r="11.5" fill="${c}" stroke="#fff" stroke-width="2.6"/>`;
    const arrow = (x1, y1, x2, y2, n, nx, ny) => {
      const d = Math.hypot(x2 - x1, y2 - y1), k = 15 / d, k1 = 14 / d;
      return `<line x1="${x1 + (x2 - x1) * k1}" y1="${y1 + (y2 - y1) * k1}" x2="${x2 - (x2 - x1) * k}" y2="${y2 - (y2 - y1) * k}"
        stroke="#fff" stroke-width="2.4" stroke-dasharray="7 6" marker-end="url(#ah)"/>
        <circle cx="${nx}" cy="${ny}" r="10" fill="#fff"/>
        <text x="${nx}" y="${ny + 4.5}" text-anchor="middle" font-size="13" font-weight="700" fill="#0a1128" font-family="Barlow, sans-serif">${n}</text>`;
    };
    const zone = (pts, c, dashed) => `
      <polygon points="${pts}" fill="${c}" fill-opacity=".28"/>
      <polyline points="${dashed}" fill="none" stroke="${c}" stroke-width="2.2" stroke-dasharray="6 4"/>`;
    return `
    <svg class="diagram" viewBox="0 0 370 392" role="img" aria-label="Feldskizze">
      <defs><marker id="ah" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
        <path d="M0 0 L10 5 L0 10 z" fill="#fff"/></marker></defs>
      <g font-family="Barlow, sans-serif" font-weight="600" fill="#e7ecff" font-size="13">
        <path d="M40 18 h${Z} M40 13 v10 M${40 + Z} 13 v10" stroke="#a5b0d0" stroke-width="1.5"/>
        <text x="${40 + Z + 8}" y="22">7 Schritte</text>
        <path d="M18 40 v${Z} M13 40 h10 M13 ${40 + Z} h10" stroke="#a5b0d0" stroke-width="1.5"/>
        <text x="4" y="${40 + Z / 2 + 4}">7</text>
        <path d="M40 ${S + 62} h${S} M40 ${S + 57} v10 M${S + 40} ${S + 57} v10" stroke="#a5b0d0" stroke-width="1.5"/>
        <text x="${40 + S / 2}" y="${S + 84}" text-anchor="middle" font-size="14">25 Schritte</text>
      </g>
      <g transform="translate(40 40)">
        <rect width="${S}" height="${S}" fill="#13265a"/>
        ${zone(`0,0 ${Z},0 0,${Z}`, B, `${Z},0 0,0 0,${Z}`)}
        ${zone(`${S},${S} ${S - Z},${S} ${S},${S - Z}`, B, `${S - Z},${S} ${S},${S} ${S},${S - Z}`)}
        ${zone(`${S},0 ${S - Z},0 ${S},${Z}`, A, `${S - Z},0 ${S},0 ${S},${Z}`)}
        ${zone(`0,${S} ${Z},${S} 0,${S - Z}`, A, `${Z},${S} 0,${S} 0,${S - Z}`)}
        <polygon points="${Z},0 ${S - Z},0 ${S},${Z} ${S},${S - Z} ${S - Z},${S} ${Z},${S} 0,${S - Z} 0,${Z}"
          fill="none" stroke="#c9d4ff" stroke-opacity=".85" stroke-width="2.2"/>
        ${arrow(45, 178, 19, 280, 1, 32, 229)}
        ${arrow(19, 280, 141, 215, 2, 81, 246)}
        ${arrow(141, 215, 283, 20, 3, 211, 116)}
        ${P(19, 20, B, true)}${P(281, 280, B, true)}
        ${P(283, 20, A, true)}${P(19, 280, A, true)}
        ${(nField === 3 ? [[88, 82], [45, 178], [141, 215]] : [[88, 82], [195, 60], [45, 178], [141, 215]]).map(([x, y]) => P(x, y, A)).join('')}
        ${(nField === 3 ? [[72, 135], [205, 188], [120, 265]] : [[136, 119], [72, 135], [205, 188], [120, 265]]).map(([x, y]) => P(x, y, B)).join('')}
        ${(nJ === 1 ? [[160, 135]] : nJ === 2 ? [[165, 108], [235, 160]] : []).map(([x, y]) => `
          <circle cx="${x}" cy="${y}" r="11.5" fill="${JOKER.color}" stroke="#fff" stroke-width="2.6"/>
          <text x="${x}" y="${y + 5}" text-anchor="middle" font-size="14" font-weight="700" fill="${JOKER.text}" font-family="Barlow, sans-serif">J</text>`).join('')}
        <circle cx="57.5" cy="169" r="4.5" fill="#fff" stroke="#0a1128" stroke-width="1.2"/>
      </g>
    </svg>`;
  },
  /* Verlagerung: Feld in Zone A (unten) und B (oben). A = Team in Zone A, B = Team in Zone B, C = Verteidiger */
  zones(A, B, opts = {}, C = '#ff4fa3') {
    const n = opts.perTeam || 3, nJ = opts.jokers || 0;
    const W = 300, H = 330, M = H / 2;
    const P = (x, y, c) => `<circle cx="${x}" cy="${y}" r="11.5" fill="${c}" stroke="#fff" stroke-width="2.6"/>`;
    const J = ([x, y]) => `<circle cx="${x}" cy="${y}" r="11.5" fill="${JOKER.color}" stroke="#fff" stroke-width="2.6"/>
      <text x="${x}" y="${y + 5}" text-anchor="middle" font-size="14" font-weight="700" fill="${JOKER.text}" font-family="Barlow, sans-serif">J</text>`;
    // Positionen
    const tA = n === 3 ? [[45, 290], [250, 287], [85, 205]] : [[45, 290], [250, 287]];
    const tB = n === 3 ? [[250, 45], [60, 52], [85, 122]] : [[250, 45], [70, 75]];
    const tC = n === 3 ? [[110, 255], [215, 222], [150, 188]] : [[110, 255], [215, 222]];
    const jA = [160, 240], jB = [150, 98];
    // Passweg: im Feld A kombinieren, dann Verlagerung nach B
    const chain = [tA[0], tA[1]];
    if (nJ) chain.push(jA); else if (n === 3) chain.push(tA[2]);
    chain.push(tB[0]);
    chain.push(nJ ? jB : tB[1]);
    let arrows = '';
    for (let i = 0; i < chain.length - 1; i++) {
      const [x1, y1] = chain[i], [x2, y2] = chain[i + 1];
      const d = Math.hypot(x2 - x1, y2 - y1), k = 15 / d, k1 = 14 / d;
      const long = y1 > M && y2 < M; // Verlagerung
      const nx = (x1 + x2) / 2, ny = (y1 + y2) / 2;
      arrows += `<line x1="${x1 + (x2 - x1) * k1}" y1="${y1 + (y2 - y1) * k1}" x2="${x2 - (x2 - x1) * k}" y2="${y2 - (y2 - y1) * k}"
        stroke="${long ? '#ffd23f' : '#fff'}" stroke-width="${long ? 3 : 2.4}" stroke-dasharray="7 6" marker-end="url(#${long ? 'ahy' : 'ah2'})"/>
        <circle cx="${nx}" cy="${ny}" r="10" fill="#fff"/>
        <text x="${nx}" y="${ny + 4.5}" text-anchor="middle" font-size="13" font-weight="700" fill="#0a1128" font-family="Barlow, sans-serif">${i + 1}</text>`;
    }
    const zoneTag = (x, y, t) => `<polygon points="${x - 17},${y + 13} ${x + 17},${y + 13} ${x},${y - 17}" fill="#2a9d55" stroke="#fff" stroke-width="1.5"/>
      <text x="${x}" y="${y + 9}" text-anchor="middle" font-size="15" font-weight="700" fill="#fff" font-family="Barlow, sans-serif">${t}</text>`;
    return `
    <svg class="diagram" viewBox="0 0 380 ${H + 60}" role="img" aria-label="Feldskizze">
      <defs>
        <marker id="ah2" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M0 0 L10 5 L0 10 z" fill="#fff"/></marker>
        <marker id="ahy" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M0 0 L10 5 L0 10 z" fill="#ffd23f"/></marker>
      </defs>
      <g transform="translate(40 30)">
        <rect width="${W}" height="${H}" fill="#13265a"/>
        <rect y="${M}" width="${W}" height="${M}" fill="${A}" fill-opacity=".10"/>
        <rect width="${W}" height="${M}" fill="${B}" fill-opacity=".10"/>
        <rect width="${W}" height="${H}" fill="none" stroke="#c9d4ff" stroke-opacity=".85" stroke-width="2.2" stroke-dasharray="8 5"/>
        <line x1="0" y1="${M}" x2="${W}" y2="${M}" stroke="#c9d4ff" stroke-opacity=".85" stroke-width="2.2" stroke-dasharray="8 5"/>
        ${zoneTag(W / 2, H, 'A')}${zoneTag(W / 2, 0, 'B')}
        ${arrows}
        ${tA.map(([x, y]) => P(x, y, A)).join('')}
        ${tB.map(([x, y]) => P(x, y, B)).join('')}
        ${tC.map(([x, y]) => P(x, y, C)).join('')}
        ${nJ ? J(jA) + J(jB) : ''}
        <circle cx="${tA[0][0] + 12}" cy="${tA[0][1] - 11}" r="4.5" fill="#fff" stroke="#0a1128" stroke-width="1.2"/>
      </g>
    </svg>`;
  },
  /* Positionsspiel: A = Team in Ballbesitz auf den Aussenpositionen, B = Verteidiger innen, Joker in der Mitte */
  position(A, B, opts = {}) {
    const n = opts.perTeam || 4, nJ = opts.jokers || 1;
    const S = 300;
    const P = (x, y, c) => `<circle cx="${x}" cy="${y}" r="11.5" fill="${c}" stroke="#fff" stroke-width="2.6"/>`;
    const J = ([x, y]) => `<circle cx="${x}" cy="${y}" r="11.5" fill="${JOKER.color}" stroke="#fff" stroke-width="2.6"/>
      <text x="${x}" y="${y + 5}" text-anchor="middle" font-size="14" font-weight="700" fill="${JOKER.text}" font-family="Barlow, sans-serif">J</text>`;
    const top = [150, 0], left = [0, 150], right = [S, 150], bottom = [150, S];
    const tA = n === 4 ? [bottom, right, left, top] : [[0, 180], [S, 180], top];
    const tB = n === 4 ? [[100, 105], [210, 100], [90, 215], [205, 205]] : [[92, 92], [220, 232], [100, 238]];
    const jokers = nJ === 2 ? [[150, 128], [150, 182]] : [[150, 150]];
    const j0 = jokers[0];
    const chain = n === 4 ? [bottom, right, j0, left, top] : [[0, 180], j0, [S, 180], top];
    let arrows = '';
    for (let i = 0; i < chain.length - 1; i++) {
      const [x1, y1] = chain[i], [x2, y2] = chain[i + 1];
      const d = Math.hypot(x2 - x1, y2 - y1), k = 15 / d, k1 = 14 / d;
      const nx = (x1 + x2) / 2, ny = (y1 + y2) / 2;
      arrows += `<line x1="${x1 + (x2 - x1) * k1}" y1="${y1 + (y2 - y1) * k1}" x2="${x2 - (x2 - x1) * k}" y2="${y2 - (y2 - y1) * k}"
        stroke="#fff" stroke-width="2.4" stroke-dasharray="7 6" marker-end="url(#ah3)"/>
        <circle cx="${nx}" cy="${ny}" r="10" fill="#fff"/>
        <text x="${nx}" y="${ny + 4.5}" text-anchor="middle" font-size="13" font-weight="700" fill="#0a1128" font-family="Barlow, sans-serif">${i + 1}</text>`;
    }
    const [bx, by] = chain[0];
    return `
    <svg class="diagram" viewBox="0 0 360 380" role="img" aria-label="Feldskizze">
      <defs><marker id="ah3" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M0 0 L10 5 L0 10 z" fill="#fff"/></marker></defs>
      <g transform="translate(30 30)">
        <rect width="${S}" height="${S}" fill="#13265a"/>
        <rect width="${S}" height="${S}" fill="none" stroke="#c9d4ff" stroke-opacity=".85" stroke-width="2.2"/>
        ${arrows}
        ${tA.map(([x, y]) => P(x, y, A)).join('')}
        ${tB.map(([x, y]) => P(x, y, B)).join('')}
        ${jokers.map(J).join('')}
        <circle cx="${bx + (bx === 0 ? 14 : bx === S ? -14 : 12)}" cy="${by + (by === S ? -13 : 12)}" r="4.5" fill="#fff" stroke="#0a1128" stroke-width="1.2"/>
      </g>
      <text x="180" y="372" text-anchor="middle" font-size="14" font-weight="600" fill="#e7ecff" font-family="Barlow, sans-serif">6 Pässe in Folge = 1 Punkt</text>
    </svg>`;
  },
  /* Positionsspiel Pressing 4×4+3: Feld 14 × 17 m, Joker an beiden Stirnseiten + einer in der Mitte */
  pressing(A, B) {
    const W = 250, H = 304;
    const P = (x, y, c) => `<circle cx="${x}" cy="${y}" r="11.5" fill="${c}" stroke="#fff" stroke-width="2.6"/>`;
    const J = ([x, y]) => `<circle cx="${x}" cy="${y}" r="11.5" fill="${JOKER.color}" stroke="#fff" stroke-width="2.6"/>
      <text x="${x}" y="${y + 5}" text-anchor="middle" font-size="14" font-weight="700" fill="${JOKER.text}" font-family="Barlow, sans-serif">J</text>`;
    const tA = [[72, 137], [195, 152], [178, 228], [82, 270]];
    const tB = [[45, 103], [235, 76], [37, 234], [232, 225]];
    const jTop = [125, 0], jMid = [115, 172], jBot = [125, H];
    const chain = [jTop, tA[1], jMid, tA[3]];
    let arrows = '';
    for (let i = 0; i < chain.length - 1; i++) {
      const [x1, y1] = chain[i], [x2, y2] = chain[i + 1];
      const d = Math.hypot(x2 - x1, y2 - y1), k = 15 / d, k1 = 14 / d;
      const nx = (x1 + x2) / 2, ny = (y1 + y2) / 2;
      arrows += `<line x1="${x1 + (x2 - x1) * k1}" y1="${y1 + (y2 - y1) * k1}" x2="${x2 - (x2 - x1) * k}" y2="${y2 - (y2 - y1) * k}"
        stroke="#fff" stroke-width="2.4" stroke-dasharray="7 6" marker-end="url(#ah4)"/>
        <circle cx="${nx}" cy="${ny}" r="10" fill="#fff"/>
        <text x="${nx}" y="${ny + 4.5}" text-anchor="middle" font-size="13" font-weight="700" fill="#0a1128" font-family="Barlow, sans-serif">${i + 1}</text>`;
    }
    return `
    <svg class="diagram" viewBox="0 0 340 380" role="img" aria-label="Feldskizze">
      <defs>
        <marker id="ah4" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M0 0 L10 5 L0 10 z" fill="#fff"/></marker>
        <marker id="ahp" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="4.5" markerHeight="4.5" orient="auto"><path d="M0 0 L10 5 L0 10 z" fill="${B}"/></marker>
      </defs>
      <g font-family="Barlow, sans-serif" font-weight="600" fill="#e7ecff" font-size="13">
        <path d="M40 24 h${W} M40 19 v10 M${40 + W} 19 v10" stroke="#a5b0d0" stroke-width="1.5"/>
        <text x="${40 + W / 2}" y="15" text-anchor="middle">14 m</text>
        <path d="M${W + 66} 40 v${H} M${W + 61} 40 h10 M${W + 61} ${40 + H} h10" stroke="#a5b0d0" stroke-width="1.5"/>
        <text x="${W + 74}" y="${40 + H / 2}" transform="rotate(90 ${W + 74} ${40 + H / 2})" text-anchor="middle">17 m</text>
      </g>
      <g transform="translate(40 40)">
        <rect width="${W}" height="${H}" fill="#13265a"/>
        <rect width="${W}" height="${H}" fill="none" stroke="#c9d4ff" stroke-opacity=".85" stroke-width="2.2" stroke-dasharray="8 5"/>
        ${arrows}
        <path d="M232 92 Q 250 140 ${tA[1][0] + 15} ${tA[1][1] - 6}" fill="none" stroke="${B}" stroke-width="3" marker-end="url(#ahp)"/>
        ${tA.map(([x, y]) => P(x, y, A)).join('')}
        ${tB.map(([x, y]) => P(x, y, B)).join('')}
        ${[jTop, jMid, jBot].map(J).join('')}
        <circle cx="${jTop[0] + 12}" cy="${jTop[1] + 12}" r="4.5" fill="#fff" stroke="#0a1128" stroke-width="1.2"/>
      </g>
    </svg>`;
  },
};

/* ============ Live: Timer + Punkte ============ */
const elapsedMs = (l) => l.acc + (l.running ? Date.now() - l.startedAt : 0);

function openLive(ex) {
  if (!db.live || db.live.exId !== ex.id) {
    db.live = { exId: ex.id, round: 1, dur: durationOf(ex), running: false, startedAt: 0, acc: 0, over: false, events: [] };
    save();
  }
  location.hash = '#/live';
}

function scores(l) {
  const n = teamCount(getEx(l.exId));
  const tot = Array(n).fill(0), cur = Array(n).fill(0);
  for (const e of l.events) { tot[e.team] += e.d; if (e.round === l.round) cur[e.team] += e.d; }
  return { tot, cur };
}

let lastBeep = null;
function tick() {
  const l = db.live;
  if (!l || !l.running) return;
  const el = elapsedMs(l), durMs = l.dur * 1000;
  if (el >= durMs) {
    l.running = false; l.over = true; l.acc = durMs;
    if (el - durMs < 3000) signalEnd();
    lastBeep = null; save(); keepAwake(false);
    if (location.hash.startsWith('#/live')) renderLive();
    return;
  }
  if (db.settings.countdown) {
    const rem = Math.ceil((durMs - el) / 1000);
    if (rem <= 3 && rem >= 1 && rem !== lastBeep) { tone(660, 0.12); lastBeep = rem; }
  }
  updateClock();
}
setInterval(tick, 200);

const live = {
  main() {
    const l = db.live; if (!l) return;
    ensureAudio();
    if (l.over) { // nächste Runde
      l.round++; l.over = false; l.acc = 0; l.dur = durationOf(getEx(l.exId));
      l.startedAt = Date.now(); l.running = true; keepAwake(true);
    } else if (l.running) { l.acc = elapsedMs(l); l.running = false; keepAwake(false); }
    else { l.startedAt = Date.now(); l.running = true; keepAwake(true); }
    lastBeep = null; save(); renderLive();
  },
  resetTime() {
    const l = db.live; if (!l) return;
    if (l.running && !confirm('Zeit dieser Runde zurücksetzen?')) return;
    l.running = false; l.over = false; l.acc = 0; l.dur = durationOf(getEx(l.exId));
    lastBeep = null; keepAwake(false); save(); renderLive();
  },
  score(team, d) {
    const l = db.live; if (!l) return;
    if (d < 0 && scores(l).tot[team] <= 0) return;
    l.events.push({ team, d, round: l.round });
    vibrate(30); save(); updateScores(team);
  },
  undo() {
    const l = db.live; if (!l || !l.events.length) return;
    const e = l.events.pop(); save(); updateScores(e.team);
  },
  newGame() {
    if (!confirm('Neu beginnen? Punkte und Runden werden auf 0 gesetzt.')) return;
    const ex = getEx(db.live.exId);
    db.live = null; keepAwake(false);
    openLive(ex); renderLive();
  },
};

/* ============ Ansichten ============ */
const view = $('#view');

let lastTab = '#/';
function chrome({ title = '', back = null, gear = true, tab = null }) {
  $$('#tabbar a').forEach((a) => a.classList.toggle('active', a.dataset.tab === tab));
  document.body.classList.toggle('has-tabs', !!tab);
  $('#topTitle').textContent = title;
  const bb = $('#backBtn');
  bb.hidden = !back;
  bb.onclick = back ? () => { location.hash = back; } : null;
  $('#gearBtn').hidden = !gear;
  updatePlanBadge();
  window.scrollTo(0, 0);
}

function route() {
  const [a, b] = (location.hash.slice(1) || '/').split('/').filter(Boolean);
  if (!a) return renderHome();
  if (a === 'ex' && getEx(b)) return renderExercise(getEx(b));
  if (a === 'live' && db.live) return renderLive();
  if (a === 'settings') return renderSettings();
  if (a === 'list') return renderList();
  if (a === 'heute') return renderHeute();
  location.hash = '#/';
}
window.addEventListener('hashchange', route);
$('#gearBtn').onclick = () => { location.hash = '#/settings'; };

function teamHead(focus) {
  return `<div class="team-head">
    <img class="crest" src="${esc(TEAM.crest)}" alt="">
    <div class="grow"><div class="tname">${esc(TEAM.name)}</div>
      ${focus ? `<div class="tfocus">${esc(focus)}</div>` : ''}</div>
  </div>`;
}

function bibPicker() {
  return `<div class="bibs">${[0, 1].map((i) => `
      <button class="bib" data-bib="${i}" style="background:${bib(i).color};color:${bib(i).text}">
        <span>${bib(i).name}</span><small>tippen ⇄</small></button>`).join('')}</div>`;
}
function wireBibPicker(rerender) {
  $$('[data-bib]').forEach((b) => b.onclick = () => { swapBib(+b.dataset.bib); rerender(); });
}

const formatHtml = (ex) => (teamCount(ex) === 3
  ? `<span class="va">${esc(ex.format[0])}</span> <span class="vs">gegen</span> <span class="vb">${esc(ex.format[1])}</span> <span class="vs">gegen</span> <span class="vc">${esc(ex.format[2])}</span>`
  : `<span class="va">${esc(ex.format[0])}</span> <span class="vs">${esc(ex.format[1])}</span> <span class="vb">${esc(ex.format[2])}</span>`)
  + (ex.jokers ? ` <span class="vj">+${ex.jokers}&nbsp;Joker</span>` : '');


/* {A} {B} {C} im Übungstext -> Teamname in Leibchenfarbe */
const teamText = (s) => esc(s).replace(/\{([ABC])\}/g, (_, k) => {
  const i = 'ABC'.indexOf(k);
  return `<b style="color:${bib(i).color}">${bib(i).name}</b>`;
});

/* ---- Übungskarte ---- */
const byPlayers = (a, b) => a.players - b.players || (a.jokers || 0) - (b.jokers || 0);
function exCard(ex) {
  return `<button class="ex-card" data-ex="${ex.id}">
      <div class="count"><b>${ex.players}</b><small>Spieler</small></div>
      <div class="grow">
        <div class="t">${esc(ex.title)}</div>
        <div class="f">${formatHtml(ex)}</div>
        <div class="m"><span>Runde ${fmt(durationOf(ex))}</span>${planChip(ex.id)}</div>
      </div>
      <span class="play" data-play="${ex.id}" aria-label="Starten">▶</span>
    </button>`;
}
function wireCards() {
  view.querySelectorAll('[data-ex]').forEach((c) => c.onclick = (ev) => {
    const ex = getEx(c.dataset.ex);
    if (ev.target.closest('[data-plan]')) {
      togglePlan(ex.id);
      if (location.hash.startsWith('#/heute')) return renderHeute();
      $$(`[data-plan="${ex.id}"]`).forEach((el) => { el.outerHTML = planChip(ex.id); });
      return;
    }
    if (ev.target.closest('[data-play]')) { ensureAudio(); openLive(ex); }
    else location.hash = `#/ex/${ex.id}`;
  });
}

/* ---- Startseite ---- */
function renderHome() {
  lastTab = '#/';
  chrome({ tab: 'home' });
  view.innerHTML = `
    ${teamHead('Training')}
    <div class="section-title" style="margin-top:8px">Leibchen heute</div>
    ${bibPicker()}
    <div class="section-title">Übungen</div>
    ${[...EXERCISES].sort(byPlayers).map(exCard).join('')}`;
  wireBibPicker(renderHome);
  wireCards();
}

/* ---- Alle Übungen mit Spieler-Filter ---- */
function renderList() {
  lastTab = '#/list';
  chrome({ title: 'Alle Übungen', tab: 'list' });
  const n = db.today;
  const all = [...EXERCISES].sort(byPlayers);
  const exact = n ? all.filter((e) => e.players === n) : all;
  const near = n ? all.filter((e) => e.players === n + 1) : [];
  view.innerHTML = `
    <div class="today">
      <div class="today-label">Spieler heute</div>
      <div class="today-row">
        <button class="round-btn" id="tMinus" aria-label="Weniger">−</button>
        <div class="today-val">${n || '–'}</div>
        <button class="round-btn" id="tPlus" aria-label="Mehr">+</button>
      </div>
      ${n ? '<button class="btn ghost" id="tClear">Filter aus – alle zeigen</button>' : '<div class="hint">Mit + / − die Anzahl wählen, dann siehst du nur passende Übungen.</div>'}
    </div>
    ${n ? `<div class="section-title">Passt genau (${exact.length})</div>` : '<div class="section-title">Alle Übungen</div>'}
    ${exact.length ? exact.map(exCard).join('') : `<div class="empty">Keine Übung für genau ${n} Spieler.</div>`}
    ${near.length ? `<div class="section-title">Knapp daneben (+1)</div>${near.map(exCard).join('')}` : ''}`;
  const set = (v) => { db.today = v; save(); renderList(); };
  $('#tMinus').onclick = () => set(Math.max(2, (n || 13) - 1));
  $('#tPlus').onclick = () => set(Math.min(40, (n || 11) + 1));
  const c = $('#tClear'); if (c) c.onclick = () => set(null);
  wireCards();
}


/* ---- Heute: markierte Übungen ---- */
function renderHeute() {
  lastTab = '#/heute';
  chrome({ title: 'Heute', tab: 'heute' });
  const list = db.plan.map(getEx).filter(Boolean);
  view.innerHTML = list.length ? `
    <div class="section-title" style="margin-top:8px">${list.length === 1 ? '1 Übung' : `${list.length} Übungen`} für heute</div>
    ${list.map((ex, i) => `<div class="plan-item"><span class="plan-no">${i + 1}</span>${exCard(ex)}</div>`).join('')}
    <button class="btn ghost block" id="planClear">Liste leeren</button>`
    : `<div class="empty" style="margin-top:40px">Noch nichts für heute markiert.<br><br>Tippe bei einer Übung auf <b>+ Heute</b>, dann erscheint sie hier.</div>
       <a class="btn block" href="#/list" style="margin-top:8px">Zu den Übungen</a>`;
  wireCards();
  const c = $('#planClear');
  if (c) c.onclick = () => { if (confirm('Alle Übungen von heute entfernen?')) { db.plan = []; save(); renderHeute(); } };
}

/* ---- Übungsblatt ---- */
function renderExercise(ex) {
  chrome({ back: lastTab });
  const A = bib(0), B = bib(1), C = bib(2);
  const running = db.live && db.live.exId === ex.id;
  view.innerHTML = `
    ${teamHead(ex.focus)}
    <h1 class="ex-title">${esc(ex.title)}</h1>
    <div class="format-row"><div class="ex-format">${formatHtml(ex)}</div><span class="pill">${ex.players} Spieler</span></div>
    <button class="btn block plan-btn ${isPlanned(ex.id) ? 'on' : ''}" id="planBtn">${isPlanned(ex.id) ? '✓ Für heute markiert' : '+ Für heute markieren'}</button>
    ${DIAGRAMS[ex.diagram] ? DIAGRAMS[ex.diagram](A.color, B.color, ex.diagramOpts, C.color) : ''}
    <div class="legend">
      ${teamIdx(ex).map((i) => `<span><i style="background:${bib(i).color}"></i>Team ${bib(i).name}</span>`).join('')}
      ${ex.jokers ? `<span><i style="background:${JOKER.color}"></i>${ex.jokers === 1 ? 'Joker' : `Joker (${ex.jokers})`}</span>` : ''}
      ${ex.legendZone ? `<span><i class="zone"></i>${esc(ex.legendZone)}</span>` : ''}
    </div>
    <div class="section-title">So geht's – Ablauf im Bild</div>
    <ol class="steps">${ex.steps.map((s) => `<li><span>${teamText(s)}</span></li>`).join('')}</ol>
    ${ex.jokerRules ? `<div class="section-title">${ex.jokers === 1 ? 'Joker' : 'Joker'}</div>
    <ul class="points joker">${ex.jokerRules.map((s) => `<li>${teamText(s)}</li>`).join('')}</ul>` : ''}
    <div class="section-title">Punkt</div>
    <ul class="points">${ex.points.map((s) => `<li>${teamText(s)}</li>`).join('')}</ul>
    ${ex.coaching ? `<div class="section-title">Coaching</div>
    <ul class="points coach">${ex.coaching.map((c) => `<li>${teamText(c)}</li>`).join('')}</ul>` : ''}
    ${(ex.coachBlocks || []).map((blk) => `<div class="section-title">${esc(blk.title)}</div>
    <ul class="points coach">${blk.items.map((c) => `<li>${teamText(c)}</li>`).join('')}</ul>`).join('')}
    ${ex.variants ? `<div class="section-title">Steigerung</div>
    <ul class="points">${ex.variants.map((s) => `<li>${teamText(s)}</li>`).join('')}</ul>` : ''}
    ${ex.note ? `<div class="note">${esc(ex.note)}</div>` : ''}
    ${ex.source ? `<div class="source">${esc(ex.source)}</div>` : ''}
    <div class="dock">
      <div class="stepper">
        <button id="dMinus" aria-label="Kürzer">−</button>
        <div class="val">${fmt(durationOf(ex))}<small>pro Runde</small></div>
        <button id="dPlus" aria-label="Länger">+</button>
      </div>
      <button class="btn primary grow" id="go">${running ? '▶ Weiter' : '▶ Start'}</button>
    </div>`;
  const step = (d) => {
    db.durations[ex.id] = Math.min(30 * 60, Math.max(30, durationOf(ex) + d));
    save();
    $('.stepper .val').innerHTML = `${fmt(durationOf(ex))}<small>pro Runde</small>`;
  };
  $('#dMinus').onclick = () => step(-30);
  $('#dPlus').onclick = () => step(30);
  $('#go').onclick = () => { ensureAudio(); openLive(ex); };
  $('#planBtn').onclick = () => {
    togglePlan(ex.id);
    const b = $('#planBtn');
    b.classList.toggle('on', isPlanned(ex.id));
    b.textContent = isPlanned(ex.id) ? '✓ Für heute markiert' : '+ Für heute markieren';
  };
}

/* ---- Live ---- */
function renderLive() {
  const l = db.live;
  if (!l) { location.hash = '#/'; return; }
  const ex = getEx(l.exId);
  chrome({ title: ex.title, back: `#/ex/${ex.id}`, gear: false });
  view.innerHTML = `
    <div class="live">
      <div class="phase" id="phase"></div>
      <div class="clock" id="clock"></div>
      <div class="progress"><div id="prog"></div></div>
      <div class="controls">
        <button class="btn" id="cReset">↺ Zeit</button>
        <button class="btn primary" id="cMain"></button>
        <button class="btn" id="cUndo">↶ Undo</button>
      </div>
      <div class="scores${teamCount(ex) === 3 ? ' three' : ''}">${teamIdx(ex).map((i) => `
        <div class="tile" data-team="${i}" style="background:${bib(i).color};color:${bib(i).text}">
          ${teamCount(ex) === 3 ? `<span class="swap">${bib(i).name}</span>` : `<button class="swap" data-swap="${i}">${bib(i).name} ⇄</button>`}
          <div class="val" id="v${i}">0</div>
          <div class="rnd" id="r${i}"></div>
          <button class="minus" data-minus="${i}" aria-label="Minus">−1</button>
        </div>`).join('')}</div>
      <button class="btn ghost" id="cNew">Neu beginnen (alles auf 0)</button>
    </div>`;
  const main = $('#cMain');
  main.textContent = l.over ? `▶ Runde ${l.round + 1}` : l.running ? '⏸ Pause' : (l.acc > 0 ? '▶ Weiter' : '▶ Start');
  $('#cReset').onclick = live.resetTime;
  main.onclick = live.main;
  $('#cUndo').onclick = live.undo;
  $('#cNew').onclick = live.newGame;
  $('.scores').onclick = (ev) => {
    const sw = ev.target.closest('[data-swap]');
    if (sw) { swapBib(+sw.dataset.swap); return renderLive(); }
    const m = ev.target.closest('[data-minus]');
    if (m) return live.score(+m.dataset.minus, -1);
    const t = ev.target.closest('[data-team]');
    if (t) live.score(+t.dataset.team, 1);
  };
  if (l.running) keepAwake(true);
  updateScores();
  updateClock();
}

function updateClock() {
  const l = db.live, clock = $('#clock');
  if (!l || !clock) return;
  const el = elapsedMs(l) / 1000;
  const rem = Math.max(0, l.dur - el);
  const shown = Math.ceil(rem - 0.0001);
  clock.textContent = fmt(shown);
  clock.className = 'clock' + (l.over ? ' over' : (l.running && shown <= 10 ? ' warn' : ''));
  const ph = $('#phase');
  ph.className = 'phase ' + (l.over ? 'over' : l.running ? 'run' : '');
  ph.textContent = l.over ? `Runde ${l.round} vorbei` : `Runde ${l.round}${!l.running && l.acc > 0 ? ' · pausiert' : ''}`;
  $('#prog').style.width = Math.min(100, (el / l.dur) * 100) + '%';
}

function updateScores(bump) {
  const l = db.live; if (!l) return;
  const { tot, cur } = scores(l);
  tot.forEach((_, i) => {
    const v = $(`#v${i}`); if (!v) return;
    v.textContent = tot[i];
    $(`#r${i}`).textContent = l.round > 1 ? `Runde ${l.round}: ${cur[i]}` : '';
    if (i === bump) { v.classList.remove('bump'); void v.offsetWidth; v.classList.add('bump'); }
  });
  const u = $('#cUndo'); if (u) u.disabled = !l.events.length;
}

/* ---- Einstellungen ---- */
function renderSettings() {
  chrome({ title: 'Einstellungen', back: lastTab, gear: false });
  const s = db.settings;
  view.innerHTML = `
    <div class="panel" style="margin-top:8px">
      <label class="switch"><span>Ton am Ende der Runde</span><input type="checkbox" data-s="sound" ${s.sound ? 'checked' : ''}></label>
      <label class="switch"><span>Countdown-Piepser 3‑2‑1</span><input type="checkbox" data-s="countdown" ${s.countdown ? 'checked' : ''}></label>
      <label class="switch"><span>Vibration</span><input type="checkbox" data-s="vibrate" ${s.vibrate ? 'checked' : ''}></label>
    </div>
    <button class="btn block" id="test" style="margin-top:14px">🔊 Signal testen</button>
    <div class="hint" style="text-align:center;margin-top:16px">Tipp: Medienlautstärke am Handy aufdrehen.<br>App-Version 11</div>`;
  $$('[data-s]').forEach((cb) => cb.onchange = () => { s[cb.dataset.s] = cb.checked; save(); });
  $('#test').onclick = () => { ensureAudio(); signalEnd(); };
}

/* ============ Titel immer passend machen ============ */
/* Verkleinert Überschriften, bis sie in ihre Box passen (lange Wörter wie „Verlagerungsspiel“). */
const FIT = [['.ex-title', 28], ['.ex-card .t', 14], ['.team-head .tname', 16], ['.tile .val', 40], ['.today-val', 40]];
function fitText(el, min) {
  el.style.fontSize = '';
  el.style.overflowWrap = 'normal'; // erst verkleinern, nicht Wörter umbrechen
  let size = parseFloat(getComputedStyle(el).fontSize);
  while (el.scrollWidth > el.clientWidth + 1 && size > min) {
    size = Math.max(min, size - 2);
    el.style.fontSize = size + 'px';
  }
  // Notbremse: passt es selbst in Minimalgrösse nicht, darf das Wort umbrechen
  el.style.overflowWrap = el.scrollWidth > el.clientWidth + 1 ? 'anywhere' : 'normal';
}
function fitAll() { for (const [sel, min] of FIT) $$(sel).forEach((el) => fitText(el, min)); }
let fitQueued = false;
function queueFit() { if (fitQueued) return; fitQueued = true; requestAnimationFrame(() => { fitQueued = false; fitAll(); }); }
new MutationObserver(queueFit).observe(view, { childList: true, subtree: true, characterData: true });
window.addEventListener('resize', queueFit);
if (document.fonts) document.fonts.ready.then(queueFit);

/* ============ Start ============ */
applyColors();
route();
if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
