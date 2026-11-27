'use strict';

/* ============ Helpers ============ */
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const fmt = (sec) => {
  sec = Math.max(0, Math.round(sec));
  const m = Math.floor(sec / 60), s = sec % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
};
const fmtDate = (ts) => new Date(ts).toLocaleString('de-CH', { weekday: 'short', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
const fmtDay = (ts) => new Date(ts).toLocaleDateString('de-CH', { weekday: 'long', day: '2-digit', month: 'long', year: 'numeric' });
const textOn = (hex) => {
  const h = hex.replace('#', '');
  const r = parseInt(h.slice(0, 2), 16), g = parseInt(h.slice(2, 4), 16), b = parseInt(h.slice(4, 6), 16);
  return (0.299 * r + 0.587 * g + 0.114 * b) > 160 ? '#111' : '#fff';
};

const COLORS = ['#e53935', '#1e88e5', '#fdd835', '#43a047', '#fb8c00', '#8e24aa', '#f5f5f5', '#212121'];
const KEY = 'coach.v1';

/* ============ Data ============ */
function seed() {
  const now = Date.now();
  return {
    version: 1,
    settings: { sound: true, vibrate: true, countdown: true },
    exercises: [
      {
        id: uid(), name: 'Rondo 5 gegen 2', category: 'Aufwärmen',
        description: 'Feld 12×12 m. 5 Spieler am Rand halten den Ball, 2 in der Mitte jagen.\n\nPunkte:\n• Ballbesitz: 10 Pässe in Folge = 1 Punkt\n• Jäger: Ballgewinn = 1 Punkt',
        rounds: 3, roundSec: 180, pauseSec: 60,
        teams: [{ name: 'Ballbesitz', color: '#1e88e5' }, { name: 'Jäger', color: '#e53935' }],
        createdAt: now, updatedAt: now,
      },
      {
        id: uid(), name: '4 gegen 4 auf Minitore', category: 'Spielform',
        description: 'Feld 25×20 m, je 2 Minitore pro Team.\nTor = 1 Punkt, Tor nach Pressing-Ballgewinn = 2 Punkte.',
        rounds: 4, roundSec: 240, pauseSec: 90,
        teams: [{ name: 'Rot', color: '#e53935' }, { name: 'Blau', color: '#1e88e5' }],
        createdAt: now, updatedAt: now,
      },
      {
        id: uid(), name: 'Torschuss nach Doppelpass', category: 'Abschluss',
        description: 'Doppelpass mit Wandspieler an der Strafraumgrenze, dann Abschluss.\nZähle Tore der Gruppe.',
        rounds: 1, roundSec: 600, pauseSec: 0,
        teams: [{ name: 'Tore', color: '#43a047' }],
        createdAt: now, updatedAt: now,
      },
    ],
    results: [],
    live: null,
  };
}

let db;
try { db = JSON.parse(localStorage.getItem(KEY)); } catch { db = null; }
if (!db || !Array.isArray(db.exercises)) db = seed();
db.settings = Object.assign({ sound: true, vibrate: true, countdown: true }, db.settings);
db.results ||= [];

function save() {
  try { localStorage.setItem(KEY, JSON.stringify(db)); }
  catch (e) { alert('Speichern fehlgeschlagen: ' + e.message); }
}
const getEx = (id) => db.exercises.find((e) => e.id === id);
const getRes = (id) => db.results.find((r) => r.id === id);
const categories = () => [...new Set(db.exercises.map((e) => e.category).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'de'));

function exSummary(ex) {
  const t = ex.roundSec ? fmt(ex.roundSec) : 'Stoppuhr';
  const parts = [ex.rounds > 1 ? `${ex.rounds} × ${t}` : t];
  if (ex.rounds > 1 && ex.pauseSec) parts.push(`Pause ${fmt(ex.pauseSec)}`);
  return parts.join(' · ');
}
const teamsLine = (teams) => teams.map((t) => `<span class="dot" style="background:${t.color}"></span> ${esc(t.name)}`).join('&nbsp;&nbsp;');

/* ============ Audio / Vibration / Wake lock ============ */
let actx = null;
function ensureAudio() {
  try {
    if (!actx) actx = new (window.AudioContext || window.webkitAudioContext)();
    if (actx.state === 'suspended') actx.resume();
  } catch { /* no audio */ }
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
function signalPhaseEnd(isFinal) {
  if (isFinal) {
    tone(1000, 0.35, 0); tone(1000, 0.35, 0.45); tone(1000, 0.9, 0.9);
    vibrate([500, 200, 500, 200, 900]);
  } else {
    tone(1000, 0.3, 0); tone(1300, 0.5, 0.35);
    vibrate([400, 150, 400]);
  }
}

let wakeLock = null;
async function keepAwake(on) {
  try {
    if (on && 'wakeLock' in navigator && !wakeLock && document.visibilityState === 'visible') {
      wakeLock = await navigator.wakeLock.request('screen');
      wakeLock.addEventListener('release', () => { wakeLock = null; });
    } else if (!on && wakeLock) {
      await wakeLock.release(); wakeLock = null;
    }
  } catch { /* ignore */ }
}
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && db.live && location.hash.startsWith('#/live')) keepAwake(true);
});

/* ============ Live engine ============ */
function buildPhases(ex) {
  const ph = [];
  const n = Math.max(1, ex.rounds | 0);
  for (let r = 1; r <= n; r++) {
    ph.push({ type: 'work', round: r, dur: ex.roundSec | 0 });
    if (r < n && ex.pauseSec > 0) ph.push({ type: 'pause', round: r, dur: ex.pauseSec | 0 });
  }
  return ph;
}
const elapsedMs = (l) => l.acc + (l.running ? Date.now() - l.startedAt : 0);

function startLive(ex) {
  if (db.live && !confirm(`„${db.live.name}“ läuft noch. Verwerfen und neue Übung starten?`)) return;
  db.live = {
    exerciseId: ex.id, name: ex.name,
    teams: ex.teams.map((t) => ({ ...t })),
    rounds: Math.max(1, ex.rounds | 0),
    phases: buildPhases(ex),
    idx: 0, running: false, startedAt: 0, acc: 0, done: false,
    events: [], createdAt: Date.now(),
  };
  save();
  location.hash = '#/live';
}

function liveScores(l) {
  const per = Array.from({ length: l.rounds }, () => l.teams.map(() => 0));
  for (const e of l.events) per[e.round - 1][e.team] += e.d;
  const tot = l.teams.map((_, i) => per.reduce((s, r) => s + r[i], 0));
  return { per, tot };
}

let lastBeepSec = null;
function tick() {
  const l = db.live;
  if (!l) return;
  let changed = false;
  while (l.running && !l.done) {
    const ph = l.phases[l.idx];
    if (!ph.dur) break; // Stoppuhr
    const el = elapsedMs(l), durMs = ph.dur * 1000;
    if (el < durMs) {
      if (db.settings.countdown) {
        const rem = Math.ceil((durMs - el) / 1000);
        if (rem <= 3 && rem >= 1 && rem !== lastBeepSec) { tone(660, 0.12); lastBeepSec = rem; }
      }
      break;
    }
    const overflow = el - durMs;
    const isLast = l.idx >= l.phases.length - 1;
    if (overflow < 3000) signalPhaseEnd(isLast);
    lastBeepSec = null;
    if (isLast) { l.done = true; l.running = false; l.acc = durMs; keepAwake(false); }
    else { l.idx++; l.acc = 0; l.startedAt = Date.now() - overflow; }
    changed = true;
  }
  if (changed) { save(); if (location.hash.startsWith('#/live')) renderLive(); }
  else updateLiveClock();
}
setInterval(tick, 200);

const live = {
  toggle() {
    const l = db.live; if (!l || l.done) return;
    ensureAudio();
    if (l.running) { l.acc = elapsedMs(l); l.running = false; keepAwake(false); }
    else { l.startedAt = Date.now(); l.running = true; keepAwake(true); }
    save(); renderLive();
  },
  restartPhase() {
    const l = db.live; if (!l) return;
    if (!confirm('Aktuelle Phase neu starten?')) return;
    l.acc = 0; l.startedAt = Date.now(); l.done = false; lastBeepSec = null;
    save(); renderLive();
  },
  skip() {
    const l = db.live; if (!l) return;
    if (l.idx >= l.phases.length - 1) {
      if (!confirm('Das ist die letzte Phase. Übung als beendet markieren?')) return;
      l.acc = elapsedMs(l); l.running = false; l.done = true; keepAwake(false);
    } else {
      l.idx++; l.acc = 0; l.startedAt = Date.now();
    }
    lastBeepSec = null; save(); renderLive();
  },
  back() {
    const l = db.live; if (!l || l.idx === 0) return;
    l.idx--; l.acc = 0; l.startedAt = Date.now(); l.done = false; lastBeepSec = null;
    save(); renderLive();
  },
  addTime(sec) {
    const l = db.live; if (!l) return;
    if (l.phases[l.idx].dur) {
      l.acc -= sec * 1000;
      if (l.done) { l.done = false; }
    }
    save(); renderLive();
  },
  score(team, d) {
    const l = db.live; if (!l) return;
    const round = l.phases[l.idx].round;
    if (d < 0 && liveScores(l).tot[team] <= 0) return;
    l.events.push({ team, d, round, at: Date.now() });
    vibrate(30);
    save();
    updateScores(team);
  },
  undo() {
    const l = db.live; if (!l || !l.events.length) return;
    const e = l.events.pop();
    save(); updateScores(e.team);
  },
  finish() {
    const l = db.live; if (!l) return;
    const { per, tot } = liveScores(l);
    const playedSec = l.phases.slice(0, l.idx).reduce((s, p) => s + (p.type === 'work' ? p.dur : 0), 0)
      + (l.phases[l.idx].type === 'work' ? Math.round(elapsedMs(l) / 1000) : 0);
    const res = {
      id: uid(), exerciseId: l.exerciseId, name: l.name,
      date: l.createdAt, endedAt: Date.now(),
      teams: l.teams, rounds: per, totals: tot, playedSec, note: '',
    };
    db.results.unshift(res);
    db.live = null;
    save(); keepAwake(false);
    location.hash = `#/result/${res.id}`;
  },
  discard() {
    if (!confirm('Laufende Übung verwerfen? Die Punkte gehen verloren.')) return;
    db.live = null; save(); keepAwake(false);
    location.hash = '#/';
  },
};

/* ============ Rendering ============ */
const view = $('#view');
let state = { cat: null, q: '' };

function setChrome({ title, back = null, tab = null, right = '' }) {
  view.onclick = null;
  $('#title').textContent = title;
  const bb = $('#backBtn');
  bb.hidden = !back;
  bb.onclick = back ? () => { location.hash = back; } : null;
  $('#topRight').innerHTML = right;
  $$('#tabbar a').forEach((a) => a.classList.toggle('active', a.dataset.tab === tab));
  document.body.classList.toggle('live-mode', tab === 'live');
  const banner = $('#liveBanner');
  if (db.live && tab !== 'live') {
    banner.hidden = false;
    banner.innerHTML = `<a href="#/live" style="color:inherit;text-decoration:none;display:block">▶ Läuft: ${esc(db.live.name)} – zurück zur Übung</a>`;
  } else banner.hidden = true;
}

function route() {
  const parts = (location.hash.slice(1) || '/').split('/').filter(Boolean);
  window.scrollTo(0, 0);
  const [a, b, c] = parts;
  if (!a) return renderLibrary();
  if (a === 'new') return renderEdit(null);
  if (a === 'ex' && b && c === 'edit') return renderEdit(b);
  if (a === 'ex' && b) return renderExercise(b);
  if (a === 'live') return db.live ? renderLive() : (location.hash = '#/');
  if (a === 'history') return renderHistory();
  if (a === 'result' && b) return renderResult(b);
  if (a === 'settings') return renderSettings();
  location.hash = '#/';
}
window.addEventListener('hashchange', route);

/* ---- Library ---- */
function renderLibrary() {
  setChrome({ title: 'Übungen', tab: 'lib' });
  const cats = categories();
  if (state.cat && !cats.includes(state.cat)) state.cat = null;
  view.innerHTML = `
    <input class="search" id="q" type="search" placeholder="Übung suchen…" value="${esc(state.q)}">
    ${cats.length ? `<div class="chips">
      <button class="chip ${!state.cat ? 'active' : ''}" data-cat="">Alle</button>
      ${cats.map((c) => `<button class="chip ${state.cat === c ? 'active' : ''}" data-cat="${esc(c)}">${esc(c)}</button>`).join('')}
    </div>` : ''}
    <div id="list"></div>
    <button class="fab" id="add" aria-label="Neue Übung">+</button>`;
  const renderList = () => {
    const q = state.q.trim().toLowerCase();
    const items = db.exercises
      .filter((e) => !state.cat || e.category === state.cat)
      .filter((e) => !q || (e.name + ' ' + e.category + ' ' + e.description).toLowerCase().includes(q))
      .sort((x, y) => x.name.localeCompare(y.name, 'de'));
    $('#list').innerHTML = items.length ? items.map((e) => `
      <div class="card ex-card" data-id="${e.id}">
        <div class="grow">
          <div class="name">${esc(e.name)}</div>
          <div class="muted small">${e.category ? `<span class="tag">${esc(e.category)}</span> ` : ''}${exSummary(e)}</div>
          <div class="small" style="margin-top:4px">${teamsLine(e.teams)}</div>
        </div>
        <button class="play-btn" data-play="${e.id}" aria-label="Starten">▶</button>
      </div>`).join('')
      : `<div class="empty">${db.exercises.length ? 'Keine Treffer.' : 'Noch keine Übungen. Tippe auf +, um eine anzulegen.'}</div>`;
  };
  renderList();
  $('#q').oninput = (ev) => { state.q = ev.target.value; renderList(); };
  $$('.chip').forEach((c) => c.onclick = () => { state.cat = c.dataset.cat || null; renderLibrary(); });
  $('#list').onclick = (ev) => {
    const p = ev.target.closest('[data-play]');
    if (p) { ensureAudio(); return startLive(getEx(p.dataset.play)); }
    const card = ev.target.closest('[data-id]');
    if (card) location.hash = `#/ex/${card.dataset.id}`;
  };
  $('#add').onclick = () => { location.hash = '#/new'; };
}

/* ---- Exercise detail ---- */
function resultLine(r) {
  return `<div class="card res-item" data-res="${r.id}">
    <div class="grow"><div>${esc(fmtDate(r.date))}</div>
      ${r.note ? `<div class="muted small">${esc(r.note.slice(0, 80))}</div>` : ''}</div>
    <div class="sc">${r.totals.map((v, i) => `<span style="color:${r.teams[i].color === '#f5f5f5' ? 'inherit' : r.teams[i].color}">${v}</span>`).join(' : ')}</div>
  </div>`;
}

function renderExercise(id) {
  const ex = getEx(id);
  if (!ex) { location.hash = '#/'; return; }
  setChrome({ title: ex.name, back: '#/', tab: 'lib', right: `<button id="editBtn">Bearbeiten</button>` });
  const hist = db.results.filter((r) => r.exerciseId === id);
  view.innerHTML = `
    <div class="card stack">
      ${ex.category ? `<span class="tag">${esc(ex.category)}</span>` : ''}
      <div><strong>${exSummary(ex)}</strong></div>
      <div>${teamsLine(ex.teams)}</div>
      ${ex.description ? `<div class="pre">${esc(ex.description)}</div>` : ''}
    </div>
    <button class="btn primary block" id="start" style="min-height:60px;font-size:20px">▶ Übung starten</button>
    <h2>Verlauf (${hist.length})</h2>
    ${hist.length ? `<div id="hist">${hist.map(resultLine).join('')}</div>` : '<div class="empty">Noch keine Durchgänge gespeichert.</div>'}
    ${hist.length > 1 ? statsBlock(ex, hist) : ''}`;
  $('#editBtn').onclick = () => { location.hash = `#/ex/${id}/edit`; };
  $('#start').onclick = () => { ensureAudio(); startLive(ex); };
  const h = $('#hist');
  if (h) h.onclick = (ev) => { const r = ev.target.closest('[data-res]'); if (r) location.hash = `#/result/${r.dataset.res}`; };
}

function statsBlock(ex, hist) {
  // Durchschnitt pro Team (nach Teamname)
  const by = {};
  for (const r of hist) r.teams.forEach((t, i) => { (by[t.name] ||= []).push(r.totals[i]); });
  return `<h2>Statistik</h2><div class="card"><table class="rounds">
    <thead><tr><th>Team</th><th>Ø</th><th>Max</th><th>Durchgänge</th></tr></thead>
    <tbody>${Object.entries(by).map(([n, v]) => `<tr><td>${esc(n)}</td>
      <td>${(v.reduce((a, b) => a + b, 0) / v.length).toFixed(1)}</td><td>${Math.max(...v)}</td><td>${v.length}</td></tr>`).join('')}
    </tbody></table></div>`;
}

/* ---- Edit ---- */
function renderEdit(id) {
  const orig = id ? getEx(id) : null;
  if (id && !orig) { location.hash = '#/'; return; }
  const ex = orig ? structuredClone(orig) : {
    id: uid(), name: '', category: state.cat || '', description: '',
    rounds: 1, roundSec: 300, pauseSec: 60,
    teams: [{ name: 'Rot', color: '#e53935' }, { name: 'Blau', color: '#1e88e5' }],
  };
  setChrome({ title: orig ? 'Übung bearbeiten' : 'Neue Übung', back: orig ? `#/ex/${id}` : '#/', tab: 'lib' });

  const timeField = (key, label) => `
    <label class="field"><span>${label}</span>
      <div class="time-input">
        <input class="input" type="number" inputmode="numeric" min="0" max="180" data-t="${key}-m" value="${Math.floor(ex[key] / 60)}"> min
        <input class="input" type="number" inputmode="numeric" min="0" max="59" data-t="${key}-s" value="${ex[key] % 60}"> s
      </div></label>`;

  view.innerHTML = `
    <form id="f" class="stack" autocomplete="off">
      <label class="field"><span>Name</span><input class="input" name="name" required value="${esc(ex.name)}" placeholder="z. B. Rondo 4 gegen 2"></label>
      <label class="field"><span>Kategorie</span><input class="input" name="category" list="cats" value="${esc(ex.category)}" placeholder="z. B. Aufwärmen, Spielform, Abschluss">
        <datalist id="cats">${categories().map((c) => `<option value="${esc(c)}">`).join('')}</datalist></label>
      <label class="field"><span>Beschreibung / Regeln / Punktesystem</span><textarea class="input" name="description" placeholder="Feldgrösse, Ablauf, wofür gibt es Punkte…">${esc(ex.description)}</textarea></label>
      <div class="card stack">
        <label class="field"><span>Anzahl Runden</span><input class="input" type="number" inputmode="numeric" min="1" max="50" name="rounds" value="${ex.rounds}"></label>
        ${timeField('roundSec', 'Dauer pro Runde (0 = Stoppuhr ohne Ende)')}
        ${timeField('pauseSec', 'Pause zwischen den Runden')}
      </div>
      <div class="card">
        <div class="field"><span class="muted small">Teams / Punktezähler</span></div>
        <div id="teams"></div>
        <button type="button" class="btn block" id="addTeam">+ Team hinzufügen</button>
      </div>
      <button class="btn primary block" type="submit">Speichern</button>
      ${orig ? '<button class="btn danger block" type="button" id="del">Übung löschen</button>' : ''}
    </form>`;

  const renderTeams = () => {
    $('#teams').innerHTML = ex.teams.map((t, i) => `
      <div class="team-row">
        <span class="dot" style="background:${t.color};width:22px;height:22px"></span>
        <input class="input" data-team="${i}" value="${esc(t.name)}" placeholder="Teamname">
        ${ex.teams.length > 1 ? `<button type="button" class="btn" data-rm="${i}" aria-label="Entfernen">✕</button>` : ''}
      </div>
      <div class="color-pick">${COLORS.map((c) => `<button type="button" style="background:${c}" class="${c === t.color ? 'sel' : ''}" data-col="${i}" data-c="${c}"></button>`).join('')}</div>`).join('');
    $('#addTeam').hidden = ex.teams.length >= 6;
  };
  renderTeams();
  $('#teams').oninput = (ev) => { const i = ev.target.dataset.team; if (i != null) ex.teams[i].name = ev.target.value; };
  $('#teams').onclick = (ev) => {
    const rm = ev.target.closest('[data-rm]'), col = ev.target.closest('[data-col]');
    if (rm) { ex.teams.splice(+rm.dataset.rm, 1); renderTeams(); }
    if (col) { ex.teams[+col.dataset.col].color = col.dataset.c; renderTeams(); }
  };
  $('#addTeam').onclick = () => {
    const used = ex.teams.map((t) => t.color);
    ex.teams.push({ name: `Team ${ex.teams.length + 1}`, color: COLORS.find((c) => !used.includes(c)) || COLORS[0] });
    renderTeams();
  };
  $('#f').onsubmit = (ev) => {
    ev.preventDefault();
    const f = ev.target.elements;
    const t = (k) => Math.max(0, parseInt($(`[data-t="${k}"]`).value, 10) || 0);
    ex.name = f.name.value.trim() || 'Unbenannte Übung';
    ex.category = f.category.value.trim();
    ex.description = f.description.value.trim();
    ex.rounds = Math.min(50, Math.max(1, parseInt(f.rounds.value, 10) || 1));
    ex.roundSec = t('roundSec-m') * 60 + Math.min(59, t('roundSec-s'));
    ex.pauseSec = t('pauseSec-m') * 60 + Math.min(59, t('pauseSec-s'));
    ex.teams = ex.teams.map((tm, i) => ({ ...tm, name: tm.name.trim() || `Team ${i + 1}` }));
    ex.updatedAt = Date.now();
    if (orig) Object.assign(orig, ex);
    else { ex.createdAt = Date.now(); db.exercises.push(ex); }
    save();
    location.hash = `#/ex/${ex.id}`;
  };
  const del = $('#del');
  if (del) del.onclick = () => {
    if (!confirm(`„${orig.name}“ löschen? Gespeicherte Ergebnisse bleiben im Verlauf.`)) return;
    db.exercises = db.exercises.filter((e) => e.id !== id);
    save(); location.hash = '#/';
  };
}

/* ---- Live ---- */
function renderLive() {
  const l = db.live;
  if (!l) { location.hash = '#/'; return; }
  setChrome({ title: l.name, tab: 'live', back: `#/ex/${l.exerciseId}` });
  view.innerHTML = `
    <div class="live">
      <div class="phase" id="phase"></div>
      <div class="clock" id="clock">0:00</div>
      <div class="progress" id="prog"><div></div></div>
      <div class="controls">
        <button class="btn" id="cBack" ${l.idx === 0 ? 'disabled' : ''}>⏮</button>
        <button class="btn primary" id="cToggle">${l.done ? '✔ Fertig' : l.running ? '⏸ Pause' : '▶ Start'}</button>
        <button class="btn" id="cSkip">⏭</button>
      </div>
      <div class="controls2">
        <button class="btn" id="cRestart">↺ Neu</button>
        <button class="btn" id="cPlus">+30 s</button>
        <button class="btn" id="cUndo">↶ Undo</button>
      </div>
      <div class="scores ${l.teams.length === 1 ? 'one' : ''}" id="scores">
        ${l.teams.map((t, i) => `
          <div class="score-tile" data-team="${i}" style="background:${t.color};color:${textOn(t.color)}">
            <div class="tname">${esc(t.name)}</div>
            <div class="tval" id="tv${i}">0</div>
            <div class="tround" id="tr${i}"></div>
            <button class="minus" data-minus="${i}" aria-label="Minus">−1</button>
          </div>`).join('')}
      </div>
      <button class="btn primary block" id="cFinish" style="min-height:56px">Beenden &amp; speichern</button>
      <button class="btn danger block" id="cDiscard">Verwerfen</button>
    </div>`;
  $('#cToggle').onclick = live.toggle;
  $('#cBack').onclick = live.back;
  $('#cSkip').onclick = live.skip;
  $('#cRestart').onclick = live.restartPhase;
  $('#cPlus').onclick = () => live.addTime(30);
  $('#cUndo').onclick = live.undo;
  $('#cFinish').onclick = live.finish;
  $('#cDiscard').onclick = live.discard;
  $('#scores').onclick = (ev) => {
    const m = ev.target.closest('[data-minus]');
    if (m) { ev.stopPropagation(); return live.score(+m.dataset.minus, -1); }
    const tile = ev.target.closest('[data-team]');
    if (tile) live.score(+tile.dataset.team, 1);
  };
  if (l.running) keepAwake(true);
  updateScores();
  updateLiveClock();
}

function updateLiveClock() {
  const l = db.live;
  const clock = $('#clock');
  if (!l || !clock) return;
  const ph = l.phases[l.idx];
  const el = elapsedMs(l) / 1000;
  let shown, frac = 0;
  if (ph.dur) { const rem = Math.max(0, ph.dur - el); shown = Math.ceil(rem - 0.0001); frac = Math.min(1, Math.max(0, el / ph.dur)); }
  else shown = Math.floor(el);
  clock.textContent = fmt(shown);
  clock.classList.toggle('warn', !!ph.dur && ph.type === 'work' && shown <= 10 && !l.done);
  const workCount = l.rounds;
  const phase = $('#phase');
  phase.className = 'phase ' + (l.done ? 'done' : ph.type);
  phase.textContent = l.done ? 'Übung beendet'
    : ph.type === 'pause' ? `Pause – nächste: Runde ${ph.round + 1}/${workCount}`
    : workCount > 1 ? `Runde ${ph.round} / ${workCount}${ph.dur ? '' : ' · Stoppuhr'}` : (ph.dur ? 'Läuft' : 'Stoppuhr');
  if (!l.running && !l.done) phase.textContent += ' · pausiert';
  const prog = $('#prog');
  prog.className = 'progress ' + ph.type;
  prog.firstElementChild.style.width = (ph.dur ? frac * 100 : 0) + '%';
}

function updateScores(bumpTeam) {
  const l = db.live; if (!l) return;
  const { per, tot } = liveScores(l);
  const round = l.phases[l.idx].round;
  l.teams.forEach((_, i) => {
    const v = $(`#tv${i}`); if (!v) return;
    v.textContent = tot[i];
    $(`#tr${i}`).textContent = l.rounds > 1 ? `Runde ${round}: ${per[round - 1][i]}` : '';
    if (i === bumpTeam) { v.classList.remove('bump'); void v.offsetWidth; v.classList.add('bump'); }
  });
  const u = $('#cUndo'); if (u) u.disabled = !l.events.length;
}

/* ---- Result ---- */
function renderResult(id) {
  const r = getRes(id);
  if (!r) { location.hash = '#/history'; return; }
  const exists = !!getEx(r.exerciseId);
  setChrome({ title: r.name, back: exists ? `#/ex/${r.exerciseId}` : '#/history', tab: 'history' });
  const winner = r.totals.length > 1 ? (() => {
    const max = Math.max(...r.totals);
    const w = r.totals.map((v, i) => v === max ? i : -1).filter((i) => i >= 0);
    return w.length === 1 ? `🏆 ${esc(r.teams[w[0]].name)}` : 'Unentschieden';
  })() : '';
  view.innerHTML = `
    <div class="card stack" style="text-align:center">
      <div class="muted">${esc(fmtDate(r.date))} · gespielt ${fmt(r.playedSec || 0)}</div>
      <div class="big-score">${r.teams.map((t, i) => `<div class="team"><span style="color:${t.color === '#f5f5f5' ? 'inherit' : t.color}">${r.totals[i]}</span><small>${esc(t.name)}</small></div>`).join('<div class="muted">:</div>')}</div>
      ${winner ? `<div><strong>${winner}</strong></div>` : ''}
    </div>
    ${r.rounds.length > 1 ? `<div class="card"><table class="rounds">
      <thead><tr><th>Runde</th>${r.teams.map((t) => `<th>${esc(t.name)}</th>`).join('')}</tr></thead>
      <tbody>${r.rounds.map((row, k) => `<tr><td>${k + 1}</td>${row.map((v) => `<td>${v}</td>`).join('')}</tr>`).join('')}</tbody>
      <tfoot><tr><td>Total</td>${r.totals.map((v) => `<td>${v}</td>`).join('')}</tr></tfoot>
    </table></div>` : ''}
    <label class="field"><span>Notiz (z. B. wer war in welchem Team, Beobachtungen)</span>
      <textarea class="input" id="note">${esc(r.note)}</textarea></label>
    <div class="stack" style="margin-top:12px">
      ${exists ? '<button class="btn primary block" id="again">▶ Nochmal starten</button>' : ''}
      <button class="btn danger block" id="delRes">Ergebnis löschen</button>
    </div>`;
  $('#note').oninput = (ev) => { r.note = ev.target.value; save(); };
  const again = $('#again');
  if (again) again.onclick = () => { ensureAudio(); startLive(getEx(r.exerciseId)); };
  $('#delRes').onclick = () => {
    if (!confirm('Ergebnis löschen?')) return;
    db.results = db.results.filter((x) => x.id !== id);
    save(); history.back();
  };
}

/* ---- History ---- */
function renderHistory() {
  setChrome({ title: 'Verlauf', tab: 'history' });
  if (!db.results.length) { view.innerHTML = '<div class="empty">Noch keine Ergebnisse. Starte eine Übung und tippe am Ende auf „Beenden &amp; speichern“.</div>'; return; }
  const groups = new Map();
  for (const r of [...db.results].sort((a, b) => b.date - a.date)) {
    const k = fmtDay(r.date);
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(r);
  }
  view.innerHTML = [...groups].map(([day, list]) => `
    <h2>${esc(day)}</h2>
    ${list.map((r) => `<div class="card res-item" data-res="${r.id}">
      <div class="grow"><div><strong>${esc(r.name)}</strong></div>
        <div class="muted small">${new Date(r.date).toLocaleTimeString('de-CH', { hour: '2-digit', minute: '2-digit' })} · ${r.teams.map((t) => esc(t.name)).join(' – ')}</div></div>
      <div class="sc">${r.totals.join(' : ')}</div></div>`).join('')}`).join('');
  view.onclick = (ev) => {
    if (!location.hash.startsWith('#/history')) return;
    const r = ev.target.closest('[data-res]'); if (r) location.hash = `#/result/${r.dataset.res}`;
  };
}

/* ---- Settings ---- */
function renderSettings() {
  setChrome({ title: 'Einstellungen', tab: 'settings' });
  const s = db.settings;
  view.innerHTML = `
    <div class="card">
      <label class="switch"><span>Ton am Ende jeder Phase</span><input type="checkbox" data-s="sound" ${s.sound ? 'checked' : ''}></label>
      <label class="switch"><span>Countdown-Piepser (3‑2‑1)</span><input type="checkbox" data-s="countdown" ${s.countdown ? 'checked' : ''}></label>
      <label class="switch"><span>Vibration</span><input type="checkbox" data-s="vibrate" ${s.vibrate ? 'checked' : ''}></label>
      <button class="btn block" id="test" style="margin-top:8px">🔊 Signal testen</button>
    </div>
    <h2>Daten sichern</h2>
    <div class="card stack">
      <div class="muted small">Alle Daten liegen nur auf diesem Handy. Mach ab und zu ein Backup, z. B. in Google Drive.</div>
      <button class="btn block" id="exp">⬇ Backup exportieren</button>
      <label class="btn block">⬆ Backup importieren<input type="file" id="imp" accept="application/json,.json" hidden></label>
    </div>
    <div class="muted small" style="text-align:center;margin-top:20px">${db.exercises.length} Übungen · ${db.results.length} Ergebnisse</div>`;
  $$('[data-s]').forEach((cb) => cb.onchange = () => { s[cb.dataset.s] = cb.checked; save(); });
  $('#test').onclick = () => { ensureAudio(); signalPhaseEnd(false); };
  $('#exp').onclick = () => {
    const data = { ...db, live: null };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `coach-backup-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  };
  $('#imp').onchange = async (ev) => {
    const file = ev.target.files[0]; if (!file) return;
    try {
      const data = JSON.parse(await file.text());
      if (!Array.isArray(data.exercises) || !Array.isArray(data.results)) throw new Error('Keine gültige Coach-Sicherung');
      if (!confirm(`Backup mit ${data.exercises.length} Übungen und ${data.results.length} Ergebnissen laden? Die aktuellen Daten werden ersetzt.`)) return;
      db = { ...seed(), ...data, live: null };
      db.settings = Object.assign({ sound: true, vibrate: true, countdown: true }, db.settings);
      save(); alert('Backup geladen.'); renderSettings();
    } catch (e) { alert('Import fehlgeschlagen: ' + e.message); }
  };
}

/* ============ Boot ============ */
route();
if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
