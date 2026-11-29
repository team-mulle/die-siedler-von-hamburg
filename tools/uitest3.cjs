// UI-Test 3: Computer-Gegner, Zufallsmodus, Farbwahl, Info-Dialoge, Rauben, Feedback, 3D-Ansicht
const { chromium } = require('playwright');
const path = require('path');
const OUT = process.argv[2] || '.';
const THREE = process.env.THREE_DIR; // lokales three-Paket, falls unpkg nicht erreichbar
(async () => {
  const b = await chromium.launch();
  const p = await (await b.newContext({ viewport: { width: 1280, height: 860 } })).newPage();
  const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  p.on('console', (m) => { if (m.type() === 'error' && !/ERR_TUNNEL|Failed to load resource/.test(m.text())) errs.push(m.text()); });
  if (THREE) await p.route(/unpkg\.com\/three@0\.170\.0\/(.*)/, (r) => { const rel = r.request().url().split('three@0.170.0/')[1]; r.fulfill({ path: path.join(THREE, rel), contentType: 'application/javascript' }); });
  await p.goto('http://localhost:8080/');
  await p.evaluate(() => { localStorage.clear(); localStorage.setItem('svh-tut-done', 'true'); });
  await p.reload();
  await p.screenshot({ path: OUT + '/u0_start.png' });
  await p.click('#new');
  await p.click('[data-del="1"]');
  await p.click('#addbot'); await p.click('#addbot');
  await p.click('[data-pick="0"]'); await p.click('[data-setcol="gruen"]');
  await p.check('#opt-rnd');
  await p.screenshot({ path: OUT + '/u1_lobby.png' });
  console.log('Spieler', JSON.stringify(await p.evaluate(() => window.__app.lobby.players)));
  await p.click('#start'); await p.waitForSelector('#game');
  console.log('Zufallsmodus', await p.evaluate(() => window.__app.state.randomNumbers), 'Chips:', await p.evaluate(() => document.querySelectorAll('#l-chips .chip').length));
  const clickTarget = async () => { const sel = (await p.$('[data-tv]')) ? '[data-tv]' : '[data-te]'; const els = await p.$$(sel); if (!els.length) return false; const bb = await els[Math.floor(Math.random() * els.length)].boundingBox(); await p.mouse.click(bb.x + bb.width / 2, bb.y + bb.height / 2); { const ok = await p.$('[data-a="tentok"]'); if (ok) await ok.click(); } return true; };
  let shotRoll = false, shotSteal = false;
  for (let k = 0; k < 500; k++) {
    const st = await p.evaluate(() => { const s = window.__app.state; return { ph: s.phase, cur: s.current, pend: s.pending, tu: s.turn }; });
    if (st.tu > 16 || st.ph === 'gameover') break;
    if (await p.$('#handover button')) await p.click('#handover button');
    if (await p.$('.cardback')) { if (!shotSteal) { await p.screenshot({ path: OUT + '/u5_steal.png' }); shotSteal = true; } await p.click('.cardback'); await p.waitForTimeout(600); continue; }
    if (st.pend?.discard?.[0] != null) {
      await p.evaluate(() => { const a = window.__app; const s = a.state; const need = s.pending.discard[0]; const r = { holz: 0, lehm: 0, wolle: 0, getreide: 0, stahl: 0 }; let n = need; for (const k of Object.keys(r)) { const t = Math.min(n, s.players[0].res[k]); r[k] = t; n -= t; } a.__testAct(0, { type: 'discard', res: r }); });
      await p.waitForTimeout(200); continue;
    }
    await p.evaluate(() => document.querySelector(".news button")?.click());
    if (st.cur === 0) {
      if (st.ph === 'startroll') await p.click('[data-a="startroll"]');
      else if (st.pend?.robber) { const els = await p.$$('[data-th]'); const bb = await els[3].boundingBox(); await p.mouse.click(bb.x + bb.width / 2, bb.y + bb.height / 2); { const ok = await p.$('[data-a="tentok"]'); if (ok) await ok.click(); } }
      else if (st.ph === 'setup') await clickTarget();
      else if (st.ph === 'roll') { await p.click('[data-a="roll"]'); await p.waitForTimeout(400); if (!shotRoll) { await p.screenshot({ path: OUT + '/u3_roll.png' }); shotRoll = true; } }
      else if (st.ph === 'main' && !st.pend) {
        await p.evaluate(() => { const s = window.__app.state; Object.assign(s.players[0].res, { holz: 3, lehm: 3, wolle: 2, getreide: 4, stahl: 4 }); });
        for (const kind of ['settlement', 'city', 'road']) { const bt = await p.$(`[data-b="${kind}"]:not([disabled])`); if (bt) { await bt.click(); await p.waitForTimeout(100); await clickTarget(); await p.waitForTimeout(150); } }
        const et = await p.$('[data-a="endturn"]'); if (et) await et.click();
      }
    }
    await p.waitForTimeout(250);
  }
  const s = await p.evaluate(() => { const s = window.__app.state; return { phase: s.phase, turn: s.turn, b: Object.values(s.buildings).map((x) => x.owner + x.type[0]).join(' '), roads: Object.keys(s.roads).length, ly: s.lastYield && s.lastYield.roll, log: s.log.slice(-8).map((l) => l.t) }; });
  console.log(JSON.stringify(s, null, 1));
  await p.evaluate(() => (document.querySelector('#modal-root').innerHTML = ''));
  await p.screenshot({ path: OUT + '/u4_board.png' });
  for (let z = 0; z < 5; z++) await p.click('#zin');
  await p.waitForTimeout(2000);
  console.log('Kacheln', await p.evaluate(() => [...document.querySelectorAll('#l-tiles image')].map((i) => i.dataset.t).join(',')));
  await p.screenshot({ path: OUT + '/u6_zoom.png' });
  await p.click('#zfit'); for (let z = 0; z < 4; z++) await p.click('#zout'); await p.waitForTimeout(800);
  await p.screenshot({ path: OUT + '/u7_far.png' });
  await p.click('#zfit'); await p.waitForTimeout(300);
  const des = await p.evaluate(() => window.__app.state.board.hexes.find((h) => h.type === 'wueste').id);
  const box = await (await p.$(`[data-hinfo="${des}"]`)).boundingBox();
  await p.mouse.click(box.x + box.width / 2, box.y + box.height * 0.85);
  await p.waitForTimeout(300); await p.screenshot({ path: OUT + '/u8_desert.png' });
  await p.evaluate(() => (document.querySelector('#modal-root').innerHTML = ''));
  const lm = await p.$('.spot-hit[data-info="26"]'); const lb = await lm.boundingBox();
  await p.mouse.click(lb.x + lb.width / 2, lb.y + lb.height / 2);
  await p.waitForTimeout(7000); await p.screenshot({ path: OUT + '/u9_3d.png' });
  console.log('3D-Canvas:', !!(await p.$('.view3d canvas')));
  await p.evaluate(() => (document.querySelector('#modal-root').innerHTML = ''));
  const st = await p.$('.spot-hit[data-info="1"]'); const sb = await st.boundingBox();
  await p.mouse.click(sb.x + sb.width / 2, sb.y + sb.height / 2); await p.waitForTimeout(300);
  console.log('Info:', (await p.textContent('#modal-root')).replace(/\s+/g, ' ').slice(0, 200));
  await p.evaluate(() => (document.querySelector('#modal-root').innerHTML = ''));
  await p.click('#menu'); await p.click('#m-fb'); await p.fill('#ft', 'Testfeedback: Handel mit Computer klappt.'); await p.click('#fs');
  await p.click('#menu'); await p.click('#m-fb'); await p.click('#fl'); await p.waitForTimeout(200);
  await p.screenshot({ path: OUT + '/u10_feedback.png' });
  console.log('Feedback gespeichert:', await p.evaluate(() => JSON.parse(localStorage.getItem('svh-feedback')).length));
  console.log(errs.join('\n') || 'keine Fehler');
  await b.close();
})();
