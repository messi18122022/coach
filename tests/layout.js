// Layout-Prüfung: Nichts darf über den Bildschirm- oder Kartenrand ragen, keine Wörter dürfen
// umgebrochen werden, die Play-Taste darf keinen Text verdecken.
// Läuft für alle Seiten und Übungen auf mehreren Handybreiten.
//
//   node tests/layout.js        (startet selbst einen kleinen Server für app/)
//
// Exit-Code 1 bei Problemen – dann wird die App nicht veröffentlicht.
const { chromium } = require('playwright');
const http = require('http');
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..', 'app');
const TYPES = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2' };
const WIDTHS = [320, 360, 393, 412];

const server = http.createServer((req, res) => {
  let u = decodeURIComponent(req.url.split('?')[0]);
  if (u.endsWith('/')) u += 'index.html';
  const f = path.join(ROOT, u);
  if (!f.startsWith(ROOT) || !fs.existsSync(f)) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' });
  res.end(fs.readFileSync(f));
});

function check() {
  const W = innerWidth, out = [];
  const skip = (el) => (el.closest('svg') && el.tagName !== 'svg') || el.closest('.dock') || el.closest('.stripe');
  document.querySelectorAll('main *, header *').forEach((el) => {
    if (skip(el)) return;
    const r = el.getBoundingClientRect(); if (!r.width) return;
    const name = `${el.tagName.toLowerCase()}.${el.className} "${(el.textContent || '').trim().slice(0, 28)}"`;
    if (r.right > W + 1 || r.left < -1) out.push(`${name} ragt aus dem Bildschirm`);
    const pr = el.parentElement.getBoundingClientRect();
    if (getComputedStyle(el).position !== 'absolute' && (r.right > pr.right + 1 || r.left < pr.left - 1)) out.push(`${name} ragt aus seiner Box`);
    if (el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).textOverflow !== 'ellipsis') out.push(`${name} Inhalt breiter als Box`);
  });
  document.querySelectorAll('.ex-title, .ex-card .t, .team-head .tname').forEach((el) => {
    if (el.style.overflowWrap === 'anywhere') out.push(`Wort umgebrochen: "${el.textContent}"`);
  });
  document.querySelectorAll('.ex-card').forEach((c) => {
    if (c.querySelector('.grow').getBoundingClientRect().right > c.querySelector('.play').getBoundingClientRect().left + 1)
      out.push(`Play-Taste verdeckt Text: "${c.querySelector('.t').textContent}"`);
  });
  if (document.documentElement.scrollWidth > W) out.push('Seite horizontal scrollbar');
  return [...new Set(out)];
}

(async () => {
  await new Promise((r) => server.listen(0, r));
  const base = `http://localhost:${server.address().port}/`;
  const browser = await chromium.launch();
  let checked = 0; const problems = [];
  for (const width of WIDTHS) {
    const ctx = await browser.newContext({ viewport: { width, height: 800 }, isMobile: true, hasTouch: true });
    const p = await ctx.newPage();
    const errors = []; p.on('pageerror', (e) => errors.push(e.message));
    await p.goto(base); await p.waitForTimeout(300);
    const ids = await p.evaluate(() => EXERCISES.map((e) => e.id));
    const views = ['#/', '#/list', '#/settings', '#/heute', ...ids.map((i) => '#/ex/' + i), ...ids.map((i) => ({ live: i })), { list: 8 }, { list: 11 }, { plan: true }];
    for (const v of views) {
      if (typeof v === 'string') await p.goto(base + v);
      else if (v.live) await p.evaluate((id) => { db.live = null; openLive(getEx(id)); for (let i = 0; i < 123; i++) db.live.events.push({ team: 0, d: 1, round: 1 }); renderLive(); }, v.live);
      else if (v.plan) await p.evaluate(() => { db.plan = EXERCISES.map((e) => e.id); location.hash = '#/heute'; renderHeute(); });
      else await p.evaluate((n) => { db.today = n; location.hash = '#/list'; renderList(); }, v.list);
      await p.waitForTimeout(100); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(60);
      const bad = await p.evaluate(check);
      checked++;
      if (bad.length) problems.push(`[${width}px] ${JSON.stringify(v)}\n    ${bad.slice(0, 5).join('\n    ')}`);
    }
    if (errors.length) problems.push(`[${width}px] JavaScript-Fehler: ${errors.join('; ')}`);
    await ctx.close();
  }
  await browser.close(); server.close();
  if (problems.length) {
    console.error(`Layout-Prüfung FEHLGESCHLAGEN (${problems.length} von ${checked} Ansichten):\n` + problems.join('\n'));
    process.exit(1);
  }
  console.log(`Layout-Prüfung ok: ${checked} Ansichten auf ${WIDTHS.join('/')} px`);
})();
