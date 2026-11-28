// UI-Test: lokales Spiel auf "iPad" durchspielen bis zur Bauphase, Screenshots
const { chromium } = require('playwright');
const OUT = process.argv[2] || '.';
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1180, height: 820 }, hasTouch: true });
  const p = await ctx.newPage();
  const errs = [];
  p.on('pageerror', (e) => errs.push('pageerror ' + e.message));
  p.on('console', (m) => { if (m.type() === 'error') errs.push('console ' + m.text()); });
  await p.goto('http://localhost:8080/');
  await p.screenshot({ path: OUT + '/1_start.png' });
  await p.click('#new');
  await p.fill('#np', 'Johannes'); await p.click('#addp');
  await p.screenshot({ path: OUT + '/2_lobby.png' });
  await p.click('#opt-priv'); // Sichtschutz aus für den Test
  await p.click('#start');
  await p.waitForSelector('#game');
  await p.waitForTimeout(800);
  await p.screenshot({ path: OUT + '/3_tutorial.png' });
  await p.click('#t-skip');
  // Startwürfeln
  for (let i = 0; i < 12; i++) {
    const ph = await p.evaluate(() => window.__app.state.phase);
    if (ph !== 'startroll') break;
    await p.click('[data-a="startroll"]'); await p.waitForTimeout(100);
  }
  // Aufbau: Ziele antippen über das SVG (echte Klicks auf Elemente)
  for (let i = 0; i < 20; i++) {
    const ph = await p.evaluate(() => window.__app.state.phase);
    if (ph !== 'setup') break;
    const sel = (await p.$('[data-tv]')) ? '[data-tv]' : '[data-te]';
    const els = await p.$$(sel);
    const el = els[Math.floor(Math.random() * els.length)];
    const bb = await el.boundingBox();
    await p.mouse.click(bb.x + bb.width / 2, bb.y + bb.height / 2);
    await p.waitForTimeout(80);
  }
  await p.waitForTimeout(400);
  await p.screenshot({ path: OUT + '/4_nach_aufbau.png' });
  await p.click('[data-a="roll"]'); await p.waitForTimeout(700);
  await p.screenshot({ path: OUT + '/5_gewuerfelt.png' });
  const st = await p.evaluate(() => { const s = window.__app.state; return { phase: s.phase, pending: s.pending, cur: s.current, res: s.players.map((x) => x.res), roads: Object.keys(s.roads).length, b: Object.keys(s.buildings).length }; });
  console.log(JSON.stringify(st));
  // Stadtteil-Info
  await p.evaluate(() => window.__app.state.pending && null);
  const spot = await p.$('[data-info]');
  if (spot) { const bb = await spot.boundingBox(); await p.mouse.click(bb.x + bb.width / 2, bb.y + 8); await p.waitForTimeout(300); await p.screenshot({ path: OUT + '/6_info.png' }); }
  await p.keyboard.press('Escape');
  await p.evaluate(() => { document.querySelector('#modal-root').innerHTML = ''; });
  // Regeln
  await p.click('#menu'); await p.click('#m-rules'); await p.waitForTimeout(200); await p.screenshot({ path: OUT + '/7_regeln.png' });
  await p.evaluate(() => { document.querySelector('#modal-root').innerHTML = ''; });
  // iPhone Hochformat
  await p.setViewportSize({ width: 390, height: 844 }); await p.waitForTimeout(400);
  await p.screenshot({ path: OUT + '/8_iphone.png' });
  console.log(errs.join('\n') || 'keine Fehler');
  await b.close();
})();
