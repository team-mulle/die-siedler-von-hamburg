// UI-Test 9: Regeln mit Siegpunkt-Bildern, Raub-Info mit Karte, Zoom-Reset, Versionsnummer, Sicherheitsabfrage, Rohstoff-Info
const { chromium } = require('playwright');
const OUT = process.argv[2] || '.';
(async () => {
  const b = await chromium.launch();
  for (const vp of [{ width: 1180, height: 820, n: 'tab' }, { width: 390, height: 844, n: 'phone' }]) {
    const p = await (await b.newContext({ viewport: vp, deviceScaleFactor: 1 })).newPage();
    const errs = []; p.on('pageerror', (e) => errs.push(e.message));
    await p.goto('http://localhost:8080/');
    await p.evaluate(() => { localStorage.clear(); localStorage.setItem('svh-tut-done', 'true'); });
    await p.reload();
    await p.click('#new'); await p.click('#addbot'); await p.click('#start'); await p.waitForSelector('#game');
    await p.evaluate(async () => {
      const { botAct } = await import('./js/bot.js'); const E = await import('./js/engine.js'); const a = window.__app;
      for (let k = 0; k < 4000 && a.state.turn < 8; k++) { const s = a.state; let mv = false; for (let i = 0; i < s.players.length; i++) { const x = botAct(s, i); if (x) { try { a.state = E.apply(s, i, x); mv = true; break; } catch (e) {} } } if (!mv) break; }
      a.ui.revealed = a.state.current; a.__render();
    });
    await p.waitForTimeout(400);
    await p.evaluate(() => { document.querySelectorAll('#handover,.news,.newcards').forEach((x) => x.remove()); document.querySelector('#modal-root').innerHTML = ''; });
    // reinzoomen, dann Spielerwechsel -> Grundansicht
    for (let k = 0; k < 4; k++) { await p.click('#zin'); await p.waitForTimeout(80); }
    const before = await p.evaluate(() => document.querySelector('#svg').getAttribute('viewBox'));
    await p.evaluate(() => { const a = window.__app; const s = JSON.parse(JSON.stringify(a.state)); s.current = (s.current + 1) % 2; s.phase = 'roll'; s.pending = null; a.state = s; a.ui.revealed = s.current; a.__render(); });
    await p.waitForTimeout(600);
    console.log(vp.n, 'Zoom vorher', before, 'nachher', await p.evaluate(() => document.querySelector('#svg').getAttribute('viewBox')));
    await p.evaluate(() => { document.querySelectorAll('#handover,.news,.newcards').forEach((x) => x.remove()); });
    await p.screenshot({ path: OUT + `/${vp.n}_grundansicht.png` });
    // Raub: Bot raubt Sitz 0 einen Rohstoff -> Neuigkeit mit Karte
    await p.evaluate(async () => {
      const E = await import('./js/engine.js'); const a = window.__app; const s = JSON.parse(JSON.stringify(a.state));
      s.players[0].res = { holz: 0, lehm: 0, wolle: 3, getreide: 0, stahl: 0 };
      const hx = s.board.hexes.find((h) => h.id !== s.robber && h.verts.some((v) => s.buildings[v]?.owner === 0));
      s.current = 2; s.phase = 'main'; s.pending = { robber: true };
      let t = E.apply(s, 2, { type: 'robber', hex: hx.id });
      if (t.pending?.steal) t = E.apply(t, 2, { type: 'steal', victim: 0 });
      t.current = 0; t.phase = 'roll'; t.pending = null; a.ui.revealed = 0; a.state = t; a.__render();
    });
    await p.waitForTimeout(3000);
    console.log(vp.n, 'Raub-Info:', await p.evaluate(() => document.querySelector('.news')?.innerText.replace(/\s+/g, ' ')));
    await p.screenshot({ path: OUT + `/${vp.n}_raub.png` });
    await p.evaluate(() => document.querySelector('.news button')?.click());
    // Regeln
    await p.evaluate(() => document.querySelector('#menu').click()); await p.waitForTimeout(200);
    await p.screenshot({ path: OUT + `/${vp.n}_menu.png` });
    await p.evaluate(() => document.querySelector('#m-rules').click()); await p.waitForTimeout(300);
    await p.screenshot({ path: OUT + `/${vp.n}_regeln.png` });
    await p.evaluate(() => { document.querySelector('#modal-root').innerHTML = ''; });
    // Rohstofffeld-Info
    await p.evaluate(() => { const h = window.__app.state.board.hexes.find((x) => x.type === 'stahl'); document.querySelector(`[data-hinfo="${h.id}"]`)?.dispatchEvent(new MouseEvent('click', { bubbles: true })); });
    await p.waitForTimeout(300); await p.screenshot({ path: OUT + `/${vp.n}_feld.png` });
    console.log(vp.n, errs.length ? errs : 'keine Fehler');
    await p.close();
  }
  // Sicherheitsabfrage
  const p = await (await b.newContext({ viewport: { width: 1180, height: 820 } })).newPage();
  await p.goto('http://localhost:8080/'); await p.evaluate(() => localStorage.setItem('svh-tut-done', 'true'));
  await p.click('#new'); await p.click('#start'); await p.waitForSelector('#game');
  await p.goto('http://localhost:8080/'); await p.waitForTimeout(600);
  console.log('Automatisch zurück ins Spiel:', await p.evaluate(() => !!document.querySelector('#game')));
  await p.evaluate(() => localStorage.setItem('svh-last', 'null')); await p.goto('http://localhost:8080/'); await p.waitForTimeout(300);
  await p.click('#new'); await p.waitForTimeout(200);
  console.log('Abfrage:', await p.evaluate(() => document.querySelector('.modal h2')?.innerText), '| Version:', await p.evaluate(() => document.querySelector('.version')?.innerText));
  await p.screenshot({ path: OUT + '/start_abfrage.png' });
  await b.close();
})();
