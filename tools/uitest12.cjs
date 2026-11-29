// UI-Test 12 (1.0.11): 6 Spieler, Würfelzahlen beim Weitergeben, Monopol mit Karten, Raub-Animation zum Räuber
const { chromium } = require('playwright');
const OUT = process.argv[2] || '.';
(async () => {
  const b = await chromium.launch();
  for (const vp of [{ n: 'phone', w: 390, h: 844 }, { n: 'tab', w: 1180, h: 820 }]) {
    const p = await b.newPage({ viewport: { width: vp.w, height: vp.h } });
    const errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
    await p.goto('http://localhost:8080/'); await p.evaluate(() => { localStorage.clear(); localStorage.setItem('svh-tut-done', 'true'); localStorage.setItem('svh-voice', 'false'); }); await p.reload();
    await p.click('#new'); await p.fill('#np', 'Rewe'); await p.click('#addp');
    for (let k = 0; k < 3; k++) await p.click('#addbot');
    await p.click('#start'); await p.waitForSelector('#game');
    await p.evaluate(async () => {
      const { botAct } = await import('./js/bot.js'); const E = await import('./js/engine.js'); const a = window.__app;
      for (let k = 0; k < 6000 && a.state.turn < 18; k++) { const s = a.state; let moved = false;
        for (let i = 0; i < s.players.length; i++) { const x = botAct(s, i); if (x) { try { a.state = E.apply(s, i, x); moved = true; break; } catch (e) {} } } if (!moved) break; }
      a.ui.revealed = -1; a.__render();
    });
    await p.waitForTimeout(800);
    const ho = await p.evaluate(() => document.querySelector('#handover')?.innerText.replace(/\s+/g, ' '));
    console.log(vp.n, 'Weitergeben:', ho);
    await p.screenshot({ path: OUT + `/${vp.n}_weitergeben.png` });
    await p.evaluate(() => { document.querySelector('#handover button')?.click(); });
    await p.waitForTimeout(600);
    await p.screenshot({ path: OUT + `/${vp.n}_spiel6.png` });
    await p.evaluate(() => { document.querySelector('.news')?.remove(); document.querySelector('#modal-root').innerHTML = ''; const a = window.__app; const s = a.state; s.current = 0; a.ui.revealed = 0; const c = 0; s.phase = 'main'; s.pending = null; s.devPlayed = false; s.players[c].dev = s.players[c].dev || []; s.players[c].dev.push({ type: 'monopol', turn: -1 }); a.__render(); });
    await p.waitForTimeout(300);
    await p.evaluate(() => { const a = window.__app; const c = a.state.current; document.querySelector('#modal-root').innerHTML = ''; });
    const opened = await p.evaluate(() => { const d = [...document.querySelectorAll('#hand [data-dev="monopol"]')]; if (d[0]) { d[0].click(); return true; } return false; });
    await p.waitForTimeout(300);
    if (opened) { await p.click('.mono .tcard[data-r="stahl"]'); await p.waitForTimeout(250); }
    console.log(vp.n, 'Monopol-Dialog:', opened, await p.evaluate(() => document.querySelectorAll('.mono .tcard').length));
    await p.screenshot({ path: OUT + `/${vp.n}_monopol.png` });
    console.log(vp.n, errs.length ? errs : 'keine Fehler');
    await p.close();
  }
  await b.close();
})();
