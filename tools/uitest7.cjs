// UI-Test 7: Spielfeldrand, Figuren auf Umrissen, Leuchten, Rückgängig, Handel am selben Gerät, Raub-Animation
const { chromium } = require('playwright');
const OUT = process.argv[2] || '.';
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1180, height: 820 }, deviceScaleFactor: 1 });
  const p = await ctx.newPage();
  const errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  await p.goto('http://localhost:8080/');
  await p.evaluate(() => { localStorage.clear(); localStorage.setItem('svh-tut-done', 'true'); });
  await p.reload();
  await p.click('#new'); await p.click('#addbot'); await p.click('#start'); await p.waitForSelector('#game');
  // Spiel vorspulen (alle Sitze per Bot-Logik), Wahrzeichen bauen lassen
  await p.evaluate(async () => {
    const { botAct } = await import('./js/bot.js'); const E = await import('./js/engine.js');
    const a = window.__app;
    for (let k = 0; k < 4000 && a.state.turn < 30 && a.state.phase !== 'gameover'; k++) {
      let s = a.state; let moved = false;
      for (let i = 0; i < s.players.length; i++) { const x = botAct(s, i); if (x) { try { a.state = E.apply(s, i, x); moved = true; break; } catch (e) {} } }
      if (!moved) break;
    }
    const s = a.state; const lm = s.board.vertices.filter((v) => v.kind === 'landmark');
    lm.slice(0, 12).forEach((v, k) => { if (k % 3 !== 2) s.landmarks[v.id] = k % 2; });
    a.ui.revealed = s.current; a.__render();
  });
  // bis der Mensch (Sitz 0 oder 1 auf diesem Gerät) würfeln muss
  await p.waitForTimeout(500);
  await p.evaluate(() => { document.querySelector('#handover')?.remove(); document.querySelector('#modal-root').innerHTML = ''; });
  await p.click('#zfit'); await p.waitForTimeout(300); await p.click('#zfit'); await p.waitForTimeout(1500);
  await p.screenshot({ path: OUT + '/a_tisch.png' });
  // Zoom auf Wahrzeichen-Bereich
  const zoomTo = async (x, y, w) => { await p.evaluate(([x, y, w]) => { const V = window.__app.ui.view; V.w = w; V.h = w * 0.66; V.x = x - w / 2; V.y = y - V.h / 2; document.querySelector('#svg').setAttribute('viewBox', `${V.x} ${V.y} ${V.w} ${V.h}`); }, [x, y, w]); await p.waitForTimeout(1500); };
  await zoomTo(4400, 4600, 3000); await p.screenshot({ path: OUT + '/b_mitte.png' });
  await zoomTo(9400, 3600, 3400); await p.screenshot({ path: OUT + '/c_rand_rechts.png' });
  await zoomTo(-500, 3500, 3400); await p.screenshot({ path: OUT + '/d_rand_links.png' });
  // Würfeln, Leuchten
  const r = await p.evaluate(async () => {
    const a = window.__app; const s = a.state; const E = await import('./js/engine.js');
    return { cur: s.current, phase: s.phase, dev: a.lobby.players.map((q) => q.device) };
  });
  console.log(JSON.stringify(r));
  console.log('Fehler', errs.length ? errs : 'keine');
  await b.close();
})();
