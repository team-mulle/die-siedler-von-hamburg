// UI-Test 5: Spiel mit Bot-Hilfe für den Menschen vorspulen, dann Ansichten (iPad Retina, iPhone) prüfen
const { chromium } = require('playwright');
const OUT = process.argv[2] || '.';
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1180, height: 820 }, deviceScaleFactor: 2 });
  const p = await ctx.newPage();
  const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.goto('http://localhost:8080/');
  await p.evaluate(() => { localStorage.clear(); localStorage.setItem('svh-tut-done', 'true'); });
  await p.reload();
  await p.click('#new'); await p.click('#addbot'); await p.click('#addbot'); await p.click('#start'); await p.waitForSelector('#game');
  await p.evaluate(async () => {
    const { botAct } = await import('./js/bot.js'); const E = await import('./js/engine.js');
    const a = window.__app;
    for (let k = 0; k < 4000 && a.state.turn < 40 && a.state.phase !== 'gameover'; k++) {
      let s = a.state; let moved = false;
      for (let i = 0; i < s.players.length; i++) { const x = botAct(s, i); if (x) { try { a.state = E.apply(s, i, x); moved = true; break; } catch (e) { window.__e = e.message; } } }
      if (!moved) { window.__stuck = (window.__stuck || 0) + 1; await new Promise((r) => setTimeout(r, 50)); }
    }
    a.ui.revealed = a.state.current;
  });
  await p.evaluate(() => window.__app.__render());
  await p.waitForTimeout(400);
  await p.evaluate(() => { document.querySelector('#handover')?.remove(); document.querySelector('#modal-root').innerHTML = ''; });
  await p.evaluate(() => { const a = window.__app; const s = a.state; const v = s.current; s.players[v].dev.push({ type: 'ritter', turn: -1 }, { type: 'sieg', turn: -1 }, { type: 'monopol', turn: -1 }); s.longest = v; s.army = 0; a.__render(); document.querySelector('#handover')?.remove(); }); await p.waitForTimeout(800); await p.screenshot({ path: OUT + '/w1_ipad.png' }); await p.click('.dcard'); await p.waitForTimeout(500); await p.screenshot({ path: OUT + '/w4_dev.png' }); await p.evaluate(() => (document.querySelector('#modal-root').innerHTML = '')); await p.click('#menu'); await p.click('#m-cards'); await p.waitForTimeout(1200); await p.screenshot({ path: OUT + '/w5_cards.png' }); await p.evaluate(() => (document.querySelector('#modal-root').innerHTML = ''));
  for (let z = 0; z < 5; z++) await p.click('#zin');
  await p.waitForTimeout(2500);
  console.log('Kacheln', await p.evaluate(() => [...document.querySelectorAll('#l-tiles image')].map((i) => i.dataset.t).join(',')));
  await p.screenshot({ path: OUT + '/w2_zoom.png' });
  await p.setViewportSize({ width: 390, height: 844 }); await p.click('#zfit'); await p.waitForTimeout(800);
  await p.screenshot({ path: OUT + '/w3_iphone.png' });
  console.log(await p.evaluate(() => ({ e: window.__e, stuck: window.__stuck, turn: window.__app.state.turn, b: Object.keys(window.__app.state.buildings).length })));
  console.log(errs.join('\n') || 'keine Fehler');
  await b.close();
})();
