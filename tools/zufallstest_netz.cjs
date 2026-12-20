// Zufallstest mit zwei Geräten (1.0.45): Gastgeber (2 Personen + Computer) und Handy (1 Person) über nachgeahmtes PeerJS (mockpeer.js).
// Beide tippen wild, geprüft werden Fehler, Stillstand und ob der Spielverlauf auf dem Handy dem des Gastgebers entspricht.
// Start: python3 -m http.server 8080, dann  node tools/zufallstest_netz.cjs <Startzahl>
const { chromium } = require('playwright');
const fs = require('fs');
const seed = +process.argv[2] || 1; let r = seed; const rnd = () => { r = (r * 1103515245 + 12345) % 2147483648; return r / 2147483648; };
const PICK = (x) => {
  const vis = (el) => { if (el.closest('.modal, #handover, .ipbox')) el.scrollIntoView({block:'center'}); const r = el.getBoundingClientRect(); if (r.width < 2 || r.height < 2) return null; const cx = r.left + r.width/2, cy = r.top + r.height/2; if (cx < 0 || cy < 0 || cx >= innerWidth || cy >= innerHeight) return null; return [cx, cy]; };
  const pickOne = (els) => { els = els.map((e) => [e, vis(e)]).filter((q) => q[1]); if (!els.length) return null; const q = els[Math.floor(x * els.length)]; return { xy: q[1] }; };
  const ho = document.querySelector('.infopop button, #handover button, .news button, .newcards:not(.out)'); if (ho) return pickOne([ho]);
  const cnt = document.querySelector('#modal-root #cnt'); if (cnt && /\//.test(cnt.textContent)) { const [a, b2] = cnt.textContent.split('/').map((z) => parseInt(z)); if (a < b2) return pickOne([...document.querySelectorAll('#modal-root .pick:not(.off) .tcard:not(.leer)')]); if (a > b2) return pickOne([...document.querySelectorAll('#modal-root [data-m]')]); } const okb = document.querySelector('#modal-root #ok:not([disabled])'); if (okb && x < 0.5) return pickOne([okb]); const m = document.querySelector('#modal-root .modal'); if (m) return pickOne([...m.querySelectorAll('button:not([disabled]), [data-pick]')]);
  const ban = [...document.querySelectorAll('#banner button, .tradebar button, .offer button')]; if (ban.length && x < 0.5) return pickOne(ban);
  const board = [...document.querySelectorAll('[data-tv], [data-te], [data-th]')]; if (board.length && x < 0.7) return pickOne(board);
  const hand = [...document.querySelectorAll('#hand button, #hand .dcard')].filter((e) => !e.classList.contains('off'));
  if (hand.length) return pickOne(hand);
  return pickOne(ban);
};
(async () => {
  const b = await chromium.launch();
  const host = await (await b.newContext({ viewport: { width: 1180, height: 820 }, hasTouch: true })).newPage();
  const cli = await (await b.newContext({ viewport: rnd() < 0.5 ? { width: 390, height: 844 } : { width: 844, height: 390 }, hasTouch: true, isMobile: true })).newPage();
  const reg = {}; const mock = fs.readFileSync(__dirname + '/mockpeer.js', 'utf8');
  for (const pg of [host, cli]) {
    await pg.addInitScript(mock);
    await pg.exposeFunction('__bus', async (kind, arg) => {
      if (kind === 'register') { if (reg[arg.id]) return false; reg[arg.id] = pg; return true; }
      const tp = reg[arg.to]; if (!tp) return false;
      if (kind === 'connect') { await tp.evaluate(([to, cid, from]) => window.__mock_incoming(to, cid, from), [arg.to, arg.cid, arg.from]); return true; }
      if (kind === 'send') { tp.evaluate(([cid, d]) => window.__mock_data(cid, d), [arg.cid, arg.data]).catch(() => {}); return true; }
    });
  }
  const errs = [];
  for (const [n, p] of [['HOST', host], ['CLI', cli]]) { p.on('pageerror', (e) => errs.push(n + ' pageerror ' + e.message + ' ' + (e.stack||'').split('\n').slice(1,3).join('|'))); p.on('console', (m) => { if ((m.type() === 'error' && !/WebSocket|ERR_|Failed to load/.test(m.text())) || /fehlgeschlagen/.test(m.text())) errs.push(n + ' ' + m.text().slice(0, 200)); }); }
  for (const p of [host, cli]) { await p.goto('http://localhost:8080/'); await p.evaluate(() => { localStorage.clear(); localStorage.setItem('svh-tut-done', 'true'); localStorage.setItem('svh-voice', 'false'); }); }
  await host.reload(); await host.click('#new'); await host.fill('#np', 'Hanna'); await host.click('#addp'); await host.click('#addbot');
  await host.click('#net'); await host.waitForSelector('.room .code', { timeout: 20000 });
  await host.waitForFunction(() => document.querySelector('.room')?.textContent.includes('bereit'), null, { timeout: 20000 });
  const code = await host.textContent('.room .code');
  await cli.goto('http://localhost:8080/?join=' + code); await cli.waitForSelector('#jn'); await cli.fill('#jn', 'Handy'); await cli.click('#jgo');
  await cli.waitForSelector('#np', { timeout: 30000 }); await cli.fill('#np', 'Clara'); await cli.click('#addp');
  await host.waitForFunction(() => window.__app.lobby.players.length >= 4, null, { timeout: 15000 });
  if (rnd() < 0.5) await host.click('#opt-sbp');
  await host.click('#start'); await cli.waitForSelector('#game', { timeout: 15000 });
  let last = '', lastChange = Date.now(), steps = 0, mism = 0;
  while (steps++ < 8000) {
    const st = await host.evaluate(() => { const s = window.__app.state; return s ? { ph: s.phase, cur: s.current, seq: s.seq, log: s.log.length, turn: s.turn } : null; });
    if (!st || st.ph === 'gameover') break; // null: Spiel vorbei und schon „Neues Spiel“ angetippt
    const key = JSON.stringify(st); if (key !== last) { last = key; lastChange = Date.now(); }
    if (Date.now() - lastChange > 60000) { errs.push('STILLSTAND ' + key + ' host:' + await host.evaluate(() => (document.querySelector('#hint')?.innerText||'') + ' | ' + (document.querySelector('#modal-root')?.innerText||'').slice(0,150) + ' pending ' + JSON.stringify(window.__app.state.pending) + ' trade ' + JSON.stringify(window.__app.state.trade)) + ' cli:' + await cli.evaluate(() => (document.querySelector('#hint')?.innerText||'') + ' | ' + (document.querySelector('#hand')?.innerText||'').replace(/\s+/g,' ').slice(0,150) + ' | modal ' + (document.querySelector('#modal-root')?.innerText||'').slice(0,150))); await cli.screenshot({ path: `stillstand_netz_${seed}.png` }); await host.screenshot({ path: `stillstand_netz_gastgeber_${seed}.png` }); break; }
    // Client-Stand mit Gastgeber vergleichen (nach Ruhe)
    if (steps % 50 === 0) { await cli.waitForTimeout(1200); const a = await host.evaluate(() => window.__app.state.seq + ':' + window.__app.state.log.length); const c = await cli.evaluate(() => window.__app.state ? window.__app.state.seq + ':' + window.__app.state.log.length : '-'); if (a !== c) { mism++; if (mism > 2) { const hl = await host.evaluate(() => window.__app.state.log.slice(-60).map(l=>l.n+' '+l.t)); const cl = await cli.evaluate(() => window.__app.state.log.slice(-60).map(l=>l.n+' '+l.t)); const miss = hl.filter(x=>!cl.includes(x)); errs.push('Client hinkt hinterher ' + a + ' vs ' + c + ' fehlt beim Client: ' + JSON.stringify(miss.slice(0,6)) + ' extra: ' + JSON.stringify(cl.filter(x=>!hl.includes(x)).slice(0,6))); } } else mism = 0; }
    for (const p of [host, cli]) { const t = await p.evaluate(PICK, rnd()).catch(() => null); if (t) await p.mouse.click(t.xy[0], t.xy[1]).catch(() => {}); }
    await host.waitForTimeout(100);
  }
  const fin = await host.evaluate(() => window.__app.state ? `${window.__app.state.phase} Zug ${window.__app.state.turn} Sieger ${window.__app.state.winner}` : 'vorbei (Neues Spiel angetippt)');
  const fh = await host.evaluate(() => localStorage.getItem('svh-fehler')); const fc = await cli.evaluate(() => localStorage.getItem('svh-fehler'));
  console.log('Netz seed', seed, '=>', fin, 'Schritte', steps, errs.length ? '\n  FEHLER: ' + [...new Set(errs)].slice(0, 10).join('\n  ') : 'ok', (fh && fh !== '[]' ? '\n  host svh-fehler ' + fh.slice(0, 500) : ''), (fc && fc !== '[]' ? '\n  cli svh-fehler ' + fc.slice(0, 500) : ''));
  await b.close();
})();
