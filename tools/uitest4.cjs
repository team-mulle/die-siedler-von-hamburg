// UI-Test 4: Wüsten-Info und Karte ziehen per Klick
const { chromium } = require('playwright');
const OUT = process.argv[2] || '.';
(async () => {
  const b = await chromium.launch();
  const p = await (await b.newContext({ viewport: { width: 1180, height: 820 } })).newPage();
  const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.goto('http://localhost:8080/');
  await p.evaluate(() => { localStorage.clear(); localStorage.setItem('svh-tut-done', 'true'); });
  await p.reload();
  await p.click('#new'); await p.click('[data-del="1"]'); await p.click('#addbot'); await p.click('#start'); await p.waitForSelector('#game');
  // Aufbau erzwingen: Mensch beginnt
  await p.evaluate(() => { const a = window.__app; a.state.current = 0; });
  for (let k = 0; k < 80; k++) {
    const st = await p.evaluate(() => ({ ph: window.__app.state.phase, cur: window.__app.state.current }));
    if (st.ph === 'roll' || st.ph === 'main') break;
    if (st.cur === 0) {
      if (st.ph === 'startroll') await p.click('[data-a="startroll"]');
      else { const sel = (await p.$('[data-tv]')) ? '[data-tv]' : '[data-te]'; const el = await p.$(sel); if (el) { const bb = await el.boundingBox(); await p.mouse.click(bb.x + bb.width / 2, bb.y + bb.height / 2); { const ok = await p.$('[data-a="tentok"]'); if (ok) await ok.click(); } } }
    }
    await p.waitForTimeout(300);
  }
  await p.waitForTimeout(1500);
  // Wüste antippen (Mitte des Feldes, abseits der Kreuzungen)
  const des = await p.evaluate(() => window.__app.state.board.hexes.find((h) => h.type === 'wueste').id);
  const box = await (await p.$(`[data-hinfo="${des}"]`)).boundingBox();
  await p.mouse.click(box.x + box.width / 2, box.y + box.height / 2 + 15);
  await p.waitForTimeout(300); await p.screenshot({ path: OUT + '/v1_desert.png' });
  console.log('Wüste:', (await p.textContent('#modal-root')).replace(/\s+/g, ' ').slice(0, 120));
  await p.evaluate(() => (document.querySelector('#modal-root').innerHTML = ''));
  // Rauben: Mensch am Zug, Schatzkiste auf ein Feld mit Bot-Gebäude
  await p.evaluate(() => {
    const a = window.__app; const s = a.state; const E = s;
    s.current = 0; s.phase = 'main'; s.pending = { robber: true };
    s.players[1].res = { holz: 2, lehm: 1, wolle: 0, getreide: 1, stahl: 1 };
    a.__botHex = s.board.hexes.find((h) => h.verts.some((v) => s.buildings[v]?.owner === 1) && h.id !== s.robber && !h.verts.some((v) => s.buildings[v]?.owner === 0)).id;
    a.__testAct(0, { type: 'robber', hex: a.__botHex });
  });
  await p.waitForSelector('.cardback'); await p.waitForTimeout(200);
  console.log('Verdeckte Karten:', (await p.$$('.cardback')).length);
  await p.screenshot({ path: OUT + '/v2_steal.png' });
  const before = await p.evaluate(() => JSON.stringify(window.__app.state.players[0].res));
  await (await p.$$('.cardback'))[2].click(); await p.waitForTimeout(800);
  const after = await p.evaluate(() => ({ r: window.__app.state.players[0].res, pend: window.__app.state.pending, bot: window.__app.state.players[1].res }));
  console.log('vorher', before, 'nachher', JSON.stringify(after));
  console.log(errs.join('\n') || 'keine Fehler');
  await b.close();
})();
