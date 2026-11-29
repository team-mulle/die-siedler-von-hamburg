// UI-Test 2: Sichtschutz, echte Würfel, Bank-Tausch, Bauen, Entwicklungskarte
const { chromium } = require('playwright');
const OUT = process.argv[2] || '.';
(async () => {
  const b = await chromium.launch();
  const p = await (await b.newContext({ viewport: { width: 1180, height: 820 } })).newPage();
  const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.goto('http://localhost:8080/');
  await p.evaluate(() => localStorage.setItem('svh-tut-done', 'true'));
  await p.click('#new'); await p.click('#start'); await p.waitForSelector('#game');
  const clickTarget = async () => { const sel = (await p.$('[data-tv]')) ? '[data-tv]' : '[data-te]'; const els = await p.$$(sel); if (!els.length) return false; const bb = await els[Math.floor(Math.random() * els.length)].boundingBox(); await p.mouse.click(bb.x + bb.width / 2, bb.y + bb.height / 2); { const ok = await p.$('[data-a="tentok"]'); if (ok) await ok.click(); } await p.waitForTimeout(60); return true; };
  for (let i = 0; i < 30; i++) {
    const ph = await p.evaluate(() => window.__app.state.phase);
    if (ph === 'startroll') await p.click('[data-a="startroll"]');
    else if (ph === 'setup') await clickTarget(); else break;
    await p.waitForTimeout(60);
  }
  await p.waitForTimeout(300);
  console.log('Sichtschutz sichtbar:', !!(await p.$('#handover')));
  await p.screenshot({ path: OUT + '/t1_handover.png' });
  await p.click('#handover button');
  await p.evaluate(() => { const a = window.__app; const c = a.state.current; Object.assign(a.state.players[c].res, { holz: 5, lehm: 5, wolle: 4, getreide: 5, stahl: 5 }); a.state.realDice = true; });
  await p.click('[data-a="roll"]'); await p.waitForSelector('[data-d="0"] [data-n="3"]');
  await p.click('[data-d="0"] [data-n="3"]'); await p.click('[data-d="1"] [data-n="5"]'); await p.click('#ok'); await p.waitForTimeout(300);
  console.log('nach Würfeln', await p.evaluate(() => [window.__app.state.phase, JSON.stringify(window.__app.state.dice)]));
  await p.click('[data-a="trade"]'); await p.click('#g [data-r="holz"]'); await p.click('#r [data-r="wolle"]'); await p.click('#go'); await p.waitForTimeout(300);
  await p.screenshot({ path: OUT + '/t2_trade.png' });
  await p.evaluate(() => { document.querySelector('#modal-root').innerHTML = ''; });
  await p.click('[data-b="road"]'); await p.waitForTimeout(150); await clickTarget();
  await p.waitForTimeout(150);
  await p.click('[data-b="road"]'); await p.waitForTimeout(150); await clickTarget();
  await p.waitForTimeout(150);
  if (!(await p.$('[data-b="settlement"][disabled]'))) { await p.click('[data-b="settlement"]'); await p.waitForTimeout(150); await clickTarget(); }
  await p.click('[data-a="buydev"]'); await p.waitForTimeout(200);
  await p.screenshot({ path: OUT + '/t3_built.png' });
  const st = await p.evaluate(() => { const s = window.__app.state; return { roads: Object.keys(s.roads).length, b: Object.keys(s.buildings).length, dev: s.players[s.current].dev, hasBuilt: s.hasBuilt, log: s.log.slice(-6).map((l) => l.t) }; });
  console.log(JSON.stringify(st, null, 1));
  await p.click('[data-a="endturn"]'); await p.waitForTimeout(300);
  console.log('Sichtschutz nach Zugende:', !!(await p.$('#handover')));
  console.log(errs.join('\n') || 'keine Fehler');
  await b.close();
})();
