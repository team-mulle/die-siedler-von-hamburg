// UI-Test 14 (1.0.14): Startaufstellung mit Bestätigen, Hinweis nach dem Bauen, Endwertung, Fläche bis unten
const { chromium } = require('playwright');
const OUT = process.argv[2] || '.';
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  const errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  await p.goto('http://localhost:8080/'); await p.evaluate(() => { localStorage.clear(); localStorage.setItem('svh-tut-done', 'true'); localStorage.setItem('svh-voice', 'false'); }); await p.reload();
  await p.click('#new'); await p.click('#start'); await p.waitForSelector('#game');
  for (let k = 0; k < 4 && await p.$('[data-a="startroll"]'); k++) { await p.click('[data-a="startroll"]'); await p.waitForTimeout(400); await p.evaluate(() => { document.querySelector('#handover button')?.click(); document.querySelector('.news button')?.click(); }); }
  await p.waitForTimeout(500);
  const el = await p.$('[data-tv]'); const bb = await el.boundingBox(); await p.mouse.click(bb.x + bb.width / 2, bb.y + bb.height / 2); await p.waitForTimeout(400);
  console.log('Vorgemerkt:', await p.evaluate(() => [!!document.querySelector('.ghost'), document.querySelector('#hand .actions')?.innerText.replace(/\s+/g, ' '), document.querySelector('#hint')?.innerText, Object.keys(window.__app.state.buildings).length]));
  await p.screenshot({ path: OUT + '/setup_vormerken.png' });
  await p.click('[data-a="tentok"]'); await p.waitForTimeout(400);
  console.log('Bestätigt:', await p.evaluate(() => [Object.keys(window.__app.state.buildings).length, window.__app.state.setup.step]));
  // Hauptphase: Siedlung bauen, Hinweis muss weg sein
  await p.evaluate(async () => {
    const { botAct } = await import('./js/bot.js'); const E = await import('./js/engine.js'); const a = window.__app;
    for (let k = 0; k < 3000 && a.state.phase !== 'main'; k++) { const s = a.state; let moved = false; for (let i = 0; i < s.players.length; i++) { const x = botAct(s, i); if (x && x.type !== 'endturn') { try { a.state = E.apply(s, i, x); moved = true; break; } catch (e) {} } } if (!moved) break; }
    const s = a.state; s.phase = 'main'; s.pending = null; s.hasBuilt = false; const P = s.players[s.current]; P.res = { holz: 5, lehm: 5, wolle: 5, getreide: 5, stahl: 5 }; a.ui.revealed = s.current; a.__render();
  });
  await p.evaluate(() => { document.querySelector('#handover button')?.click(); document.querySelector('.news button')?.click(); });
  await p.click('[data-b="road"]'); await p.waitForTimeout(200);
  const hintBefore = await p.evaluate(() => document.querySelector('#hint')?.style.display !== 'none' && document.querySelector('#hint')?.innerText);
  const e2 = await p.$('[data-te]'); const b2 = await e2.boundingBox(); await p.mouse.click(b2.x + b2.width / 2, b2.y + b2.height / 2); await p.waitForTimeout(400);
  console.log('Hinweis vorher:', hintBefore, '| nachher sichtbar:', await p.evaluate(() => document.querySelector('#hint')?.style.display !== 'none'));
  // Endwertung
  await p.evaluate(() => { const a = window.__app; const s = a.state; s.phase = 'gameover'; s.winner = 1; a.__render(); });
  await p.waitForTimeout(500);
  console.log('Endwertung:', await p.evaluate(() => document.querySelector('.endtab')?.innerText.replace(/\s+/g, ' ')));
  await p.screenshot({ path: OUT + '/endwertung.png' });
  console.log('Fläche:', await p.evaluate(() => { const r = document.body.getBoundingClientRect(); return [r.top, r.bottom, innerHeight, getComputedStyle(document.documentElement).backgroundColor]; }));
  console.log(errs.length ? errs : 'keine Fehler');
  await b.close();
})();
