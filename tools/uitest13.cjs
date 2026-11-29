// UI-Test 13 (1.0.12): Versionsverlauf, Leuchten der Schatzkiste bei einer 7
const { chromium } = require('playwright');
const OUT = process.argv[2] || '.';
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  const errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  await p.goto('http://localhost:8080/'); await p.evaluate(() => { localStorage.clear(); localStorage.setItem('svh-tut-done', 'true'); }); await p.reload();
  await p.click('#vinfo'); await p.waitForTimeout(300);
  console.log('Verlauf:', await p.evaluate(() => document.querySelectorAll('.cl').length), await p.evaluate(() => document.querySelector('.cl .clh')?.innerText));
  await p.screenshot({ path: OUT + '/verlauf.png' });
  await p.evaluate(() => { document.querySelector('#modal-root').innerHTML = ''; });
  await p.click('#new'); await p.click('#addbot'); await p.click('#start'); await p.waitForSelector('#game');
  await p.evaluate(async () => {
    const { botAct } = await import('./js/bot.js'); const E = await import('./js/engine.js'); const a = window.__app;
    for (let k = 0; k < 3000 && a.state.turn < 8; k++) { const s = a.state; let moved = false; for (let i = 0; i < s.players.length; i++) { const x = botAct(s, i); if (x) { try { a.state = E.apply(s, i, x); moved = true; break; } catch (e) {} } } if (!moved) break; }
    const s = a.state; s.lastYield = { roll: 7, seq: 999, hexes: [], want: null, turn: s.turn }; a.ui.revealed = s.current; a.__render();
    const h = s.board.hexes[s.robber]; const V = a.ui.view; V.w = 2600; V.h = 2600 * 2; V.x = h.x - 1300; V.y = h.y - 2600; document.querySelector('#svg').setAttribute('viewBox', `${V.x} ${V.y} ${V.w} ${V.h}`);
  });
  await p.evaluate(() => { document.querySelector('#handover')?.remove(); document.querySelector('#modal-root').innerHTML = ''; });
  await p.waitForTimeout(3200); await p.evaluate(() => { document.querySelector('.flipwrap')?.remove(); const g = document.querySelector('#l-flash polygon'); const bb = g.getBBox(); const V = window.__app.ui.view; V.w = 3000; V.h = 3000; V.x = bb.x + bb.width / 2 - 1500; V.y = bb.y + bb.height / 2 - 1500; document.querySelector('#svg').setAttribute('viewBox', `${V.x} ${V.y} ${V.w} ${V.h}`); }); await p.waitForTimeout(1500);
  console.log('Leuchten:', await p.evaluate(() => document.querySelectorAll('#l-flash .blocked').length));
  await p.screenshot({ path: OUT + '/sieben.png' });
  console.log(errs.length ? errs : 'keine Fehler');
  await b.close();
})();
