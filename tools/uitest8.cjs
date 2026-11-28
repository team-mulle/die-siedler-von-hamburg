// UI-Test 8: Neuigkeiten (ausgespielte Karten), Handel mit Kartenbildern, Hinweise, Baukosten einklappen, Endergebnis, Regeln
const { chromium } = require('playwright');
const OUT = process.argv[2] || '.';
(async () => {
  const b = await chromium.launch();
  const p = await (await b.newContext({ viewport: { width: 1180, height: 820 } })).newPage();
  const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.goto('http://localhost:8080/');
  await p.evaluate(() => { localStorage.clear(); localStorage.setItem('svh-tut-done', 'true'); });
  await p.reload();
  await p.click('#new'); await p.click('#addbot'); await p.click('#start'); await p.waitForSelector('#game');
  await p.evaluate(async () => {
    const { botAct } = await import('./js/bot.js'); const E = await import('./js/engine.js'); const a = window.__app;
    for (let k = 0; k < 4000 && a.state.turn < 12; k++) { const s = a.state; let mv = false; for (let i = 0; i < s.players.length; i++) { const x = botAct(s, i); if (x) { try { a.state = E.apply(s, i, x); mv = true; break; } catch (e) {} } } if (!mv) break; }
    a.ui.revealed = a.state.current; a.__render();
  });
  await p.waitForTimeout(500);
  await p.evaluate(() => { document.querySelectorAll('#handover,.news,.newcards').forEach((x) => x.remove()); document.querySelector('#modal-root').innerHTML = ''; });
  // Bot (Sitz 2) spielt Monopol und Erfindung -> Neuigkeit für den Menschen
  const r = await p.evaluate(async () => {
    const E = await import('./js/engine.js'); const a = window.__app; const s = JSON.parse(JSON.stringify(a.state));
    const me = 0; const bot = 2; s.players[me].res.holz = 2; s.players[me].res.stahl = 4;
    s.players[bot].dev.push({ type: 'monopol', turn: -1 });
    const keep = 0; s.current = bot; s.phase = 'main'; s.pending = null; s.devPlayed = false; s.freeRoads = 0;
    let t = E.apply(s, bot, { type: 'playdev', card: 'monopol', res: 'holz' });
    t.current = keep; t.phase = 'main'; t.devPlayed = false; t.hasBuilt = false; a.ui.revealed = keep; a.state = t; a.__render();
    return { me, log: t.log.slice(-1)[0] };
  });
  await p.waitForTimeout(3000);
  console.log(await p.evaluate(() => JSON.stringify({ ho: !!document.querySelector('#handover'), nc: !!document.querySelector('.newcards'), news: localStorage.getItem('svh-news'), last: window.__app.state.log.slice(-1)[0].n, ph: window.__app.state.phase, cur: window.__app.state.current })));
  console.log('Neuigkeit:', await p.evaluate(() => document.querySelector('.news')?.innerText.replace(/\s+/g, ' ')), JSON.stringify(r.log.ev));
  await p.screenshot({ path: OUT + '/n_news.png' });
  await p.evaluate(() => document.querySelector('.news button')?.click());
  // Handel
  await p.evaluate(() => { const a = window.__app; a.state.phase = 'main'; a.state.hasBuilt = false; a.state.pending = null; a.__render(); });
  await p.click('[data-a="trade"]'); await p.waitForTimeout(300);
  await p.screenshot({ path: OUT + '/o_handel.png' });
  await p.click('#g [data-r="lehm"]'); await p.waitForTimeout(200);
  console.log('Hinweis Handel:', await p.evaluate(() => document.querySelector('.toast')?.innerText));
  await p.click('[data-tab="p"]'); await p.waitForTimeout(200);
  await p.screenshot({ path: OUT + '/p_handel2.png' });
  await p.evaluate(() => { document.querySelector('#modal-root').innerHTML = ''; });
  // Baukosten einklappen
  await p.click('#costs-t'); await p.waitForTimeout(300); await p.screenshot({ path: OUT + '/q_eingeklappt.png' });
  await p.click('#costs-t'); await p.waitForTimeout(200);
  // Regeln
  await p.evaluate(() => document.querySelector('#menu')?.click()); await p.waitForTimeout(200);
  await p.evaluate(() => document.querySelector('#m-rules')?.click()); await p.waitForTimeout(300);
  await p.evaluate(() => document.querySelector('.rules table')?.scrollIntoView()); await p.screenshot({ path: OUT + '/r_regeln.png' });
  await p.evaluate(() => { document.querySelector('#modal-root').innerHTML = ''; });
  // Zwei gleiche Entwicklungskarten, eine neu
  await p.evaluate(() => { const a = window.__app; const s = a.state; s.players[s.current].dev.push({ type: 'ritter', turn: -1 }, { type: 'ritter', turn: -1 }, { type: 'ritter', turn: s.turn }); a.__render(); });
  await p.waitForTimeout(300); await p.screenshot({ path: OUT + '/s_hand.png', clip: { x: 0, y: 690, width: 1180, height: 130 } });
  // Endergebnis mit Siegpunktkarte
  await p.evaluate(async () => { const a = window.__app; const s = a.state; s.players[1].dev.push({ type: 'sieg', turn: -1 }); s.phase = 'gameover'; s.winner = 0; a.__render(); });
  await p.waitForTimeout(3500); await p.evaluate(() => window.__app.__render()); await p.waitForTimeout(500); await p.screenshot({ path: OUT + '/t_ende.png' });
  console.log(errs.length ? errs : 'keine Fehler'); await b.close();
})();
