// UI-Test 10 (1.0.9): 8 Spieler, Sonderbauphase, Tausch mit Zusagen/Gegenangebot, Meine Karten,
// verdeckte Hand, kompakte Spielerleiste, nur Spielbrett, Regeln
const { chromium } = require('playwright');
const OUT = process.argv[2] || '.';
(async () => {
  const b = await chromium.launch();
  for (const vp of [{ n: 'tab', w: 1180, h: 820 }, { n: 'phone', w: 390, h: 844 }]) {
    const ctx = await b.newContext({ viewport: { width: vp.w, height: vp.h }, deviceScaleFactor: 1, hasTouch: vp.n === 'phone' });
    const p = await ctx.newPage();
    const errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
    await p.goto('http://localhost:8080/');
    await p.evaluate(() => { localStorage.clear(); localStorage.setItem('svh-tut-done', 'true'); });
    await p.reload();
    await p.click('#new');
    for (const nm of ['Hein', 'Deern']) { await p.fill('#np', nm); await p.click('#addp'); }
    for (let k = 0; k < 4; k++) await p.click('#addbot');
    const lobbyTxt = await p.evaluate(() => document.querySelector('#app').innerText.replace(/\s+/g, ' '));
    console.log(vp.n, 'Lobby:', lobbyTxt.includes('gibt es die Sonderbauphase') ? 'Hinweis Sonderbauphase ok' : 'kein Hinweis', '| Spieler', await p.evaluate(() => window.__app.lobby.players.length));
    await p.screenshot({ path: OUT + `/${vp.n}_lobby8.png` });
    await p.click('#start'); await p.waitForSelector('#game');
    const info = await p.evaluate(async () => {
      const { botAct } = await import('./js/bot.js'); const E = await import('./js/engine.js');
      const a = window.__app;
      for (let k = 0; k < 6000 && a.state.turn < 24 && a.state.phase !== 'gameover'; k++) {
        const s = a.state; let moved = false;
        for (let i = 0; i < s.players.length; i++) { const x = botAct(s, i); if (x) { try { a.state = E.apply(s, i, x); moved = true; break; } catch (e) {} } }
        if (!moved) break;
      }
      return { turn: a.state.turn, phase: a.state.phase, sbp: a.state.sbp, n: a.state.players.length, bank: a.state.bank };
    });
    console.log(vp.n, 'Stand:', JSON.stringify(info));
    // Ein Mensch (Sitz 0) ist am Zug, Hauptphase
    await p.evaluate(() => {
      const a = window.__app; const s = a.state;
      s.current = 0; s.phase = 'main'; s.pending = null; s.trade = null; s.hasBuilt = false; s.devPlayed = false; s.freeRoads = 0; s.sbpState = null;
      s.players[0].res = { holz: 3, lehm: 2, wolle: 2, getreide: 2, stahl: 3 };
      a.ui.revealed = 0; a.__render();
    });
    await p.waitForTimeout(800);
    await p.evaluate(() => { document.querySelector('#handover')?.remove(); document.querySelector('.news')?.remove(); document.querySelector('#modal-root').innerHTML = ''; });
    await p.screenshot({ path: OUT + `/${vp.n}_8spieler.png` });
    // Tauschangebot an alle, Spieler 2 (selbes Gerät) sagt zu, Bot macht Gegenangebot
    await p.evaluate(() => {
      const a = window.__app;
      a.__testAct(0, { type: 'offer', give: { holz: 1 }, get: { wolle: 1 } });
      const s = a.state; s.players[1].res.wolle = Math.max(1, s.players[1].res.wolle); s.players[4].res.wolle = Math.max(2, s.players[4].res.wolle);
      a.__testAct(1, { type: 'accept' });
      a.__testAct(4, { type: 'counter', give: { wolle: 2 }, get: { holz: 1, stahl: 1 } });
      a.__render();
    });
    await p.waitForTimeout(500);
    const ban = await p.evaluate(() => document.querySelector('#banner')?.innerText.replace(/\s+/g, ' '));
    console.log(vp.n, 'Banner:', ban);
    await p.screenshot({ path: OUT + `/${vp.n}_tausch.png` });
    const t = await p.evaluate(() => { const a = window.__app; a.__testAct(0, { type: 'confirm', with: 1 }); a.__render(); return { trade: a.state.trade, log: a.state.log.slice(-2).map((l) => l.t) }; });
    console.log(vp.n, 'Nach Bestätigen:', JSON.stringify(t));
    // Zug beenden -> Sonderbauphase
    await p.evaluate(() => { const a = window.__app; a.__testAct(0, { type: 'endturn' }); a.ui.revealed = a.state.current; a.__render(); });
    await p.waitForTimeout(500);
    await p.evaluate(() => { document.querySelector('#handover')?.remove(); document.querySelector('.news')?.remove(); });
    const sb = await p.evaluate(() => ({ ph: window.__app.state.phase, q: window.__app.state.sbpState, st: document.querySelector('#status')?.innerText, hand: document.querySelector('#hand')?.innerText.replace(/\s+/g, ' ') }));
    console.log(vp.n, 'Sonderbauphase:', JSON.stringify(sb));
    await p.screenshot({ path: OUT + `/${vp.n}_sbp.png` });
    // Bot ist am Zug -> Hand verdeckt mit "Karten von"
    await p.evaluate(() => { const a = window.__app; const s = a.state; s.phase = 'main'; s.sbpState = null; s.current = 5; a.__render(); });
    await p.waitForTimeout(400);
    await p.evaluate(() => { document.querySelector('#handover')?.remove(); document.querySelector('.news')?.remove(); });
    console.log(vp.n, 'Verdeckt:', await p.evaluate(() => document.querySelector('#hand')?.innerText.replace(/\s+/g, ' ')));
    await p.screenshot({ path: OUT + `/${vp.n}_verdeckt.png` });
    await p.click('#hand [data-my="2"]'); await p.waitForTimeout(200);
    await p.screenshot({ path: OUT + `/${vp.n}_meinekarten1.png` });
    await p.click('#mc-show'); await p.waitForTimeout(300);
    await p.screenshot({ path: OUT + `/${vp.n}_meinekarten2.png` });
    await p.evaluate(() => { document.querySelector('#modal-root').innerHTML = ''; });
    // Gerät nur als Spielbrett
    await p.evaluate(() => { const a = window.__app; for (const q of a.lobby.players) if (q.device !== 'bot') q.device = 'fremd'; for (const q of a.state.players) if (q.device !== 'bot') q.device = 'fremd'; a.state.dice = [4, 5]; a.__render(); });
    await p.waitForTimeout(500);
    console.log(vp.n, 'Spielbrett:', await p.evaluate(() => document.querySelector('#hand')?.innerText.replace(/\s+/g, ' ')));
    await p.screenshot({ path: OUT + `/${vp.n}_nurbrett.png` });
    // Regeln
    await p.evaluate(() => { document.querySelector('#menu').click(); });
    await p.waitForTimeout(200); await p.click('#m-rules'); await p.waitForTimeout(300);
    await p.evaluate(() => { const el = [...document.querySelectorAll('.rules h3')].find((h) => h.textContent.includes('Sonderbau')); el?.scrollIntoView(); });
    await p.screenshot({ path: OUT + `/${vp.n}_regeln.png` });
    console.log(vp.n, errs.length ? errs : 'keine Fehler');
    await ctx.close();
  }
  await b.close();
})();
