// Mehrgeräte-Test: Gastgeber (iPad) + Mitspieler (iPhone) über PeerJS
const { chromium } = require('playwright');
const OUT = process.argv[2] || '.';
(async () => {
  const b = await chromium.launch();
  const host = await (await b.newContext({ viewport: { width: 1180, height: 820 } })).newPage();
  const cli = await (await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })).newPage();
  const reg = {};
  const fs = require('fs'); const mock = fs.readFileSync(__dirname + '/mockpeer.js', 'utf8');
  for (const pg of [host, cli]) {
    await pg.addInitScript(mock);
    await pg.exposeFunction('__bus', async (kind, arg) => {
      if (kind === 'register') { if (reg[arg.id]) return false; reg[arg.id] = pg; return true; }
      const tp = reg[arg.to]; if (!tp) return false;
      if (kind === 'connect') { await tp.evaluate(([to, cid, from]) => window.__mock_incoming(to, cid, from), [arg.to, arg.cid, arg.from]); return true; }
      if (kind === 'send') { tp.evaluate(([cid, d]) => window.__mock_data(cid, d), [arg.cid, arg.data]).catch(() => {}); return true; }
    });
  }
  for (const [n, p] of [['HOST', host], ['CLI', cli]]) { p.on('pageerror', (e) => console.log(n, 'pageerror', e.message)); p.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') console.log(n, m.type(), m.text().slice(0, 200)); }); }
  await host.goto('http://localhost:8080/');
  await host.click('#new');
  await host.click('#net');
  await host.waitForSelector('.room .code', { timeout: 20000 });
  await host.waitForFunction(() => document.querySelector('.room')?.textContent.includes('bereit'), null, { timeout: 20000 });
  const code = await host.textContent('.room .code');
  console.log('code', code);
  await cli.goto('http://localhost:8080/?join=' + code);
  await cli.waitForSelector('#jn');
  await cli.fill('#jn', 'iPhone Anna');
  await cli.click('#jgo');
  await cli.waitForSelector('#np', { timeout: 30000 });
  await cli.fill('#np', 'Anna'); await cli.click('#addp');
  await host.waitForFunction(() => window.__app.lobby.players.length === 3, null, { timeout: 15000 });
  await host.screenshot({ path: OUT + '/n1_host_lobby.png' });
  await host.click('#opt-priv');
  await host.click('#start');
  await cli.waitForSelector('#game', { timeout: 15000 });
  await host.click('#t-skip').catch(() => {});
  await cli.click('#t-skip').catch(() => {});
  // Spielen bis Hauptphase: wer dran ist, klickt
  for (let i = 0; i < 60; i++) {
    const s = await host.evaluate(() => ({ ph: window.__app.state.phase, cur: window.__app.state.current, dev: window.__app.lobby.players[window.__app.state.current].device === localStorage.getItem('svh-dev').replace(/"/g, '') }));
    if (s.ph === 'main' || s.ph === 'roll') break;
    const p = s.dev ? host : cli;
    if (s.ph === 'startroll') { await p.click('[data-a="startroll"]'); }
    else {
      const sel = (await p.$('[data-tv]')) ? '[data-tv]' : '[data-te]';
      const els = await p.$$(sel); if (!els.length) { await p.waitForTimeout(300); continue; }
      const el = els[Math.floor(Math.random() * els.length)]; const bb = await el.boundingBox();
      if (!bb) { await p.waitForTimeout(300); continue; }
      await p.mouse.click(bb.x + bb.width / 2, bb.y + bb.height / 2); { const ok = await p.$('[data-a="tentok"]'); if (ok) await ok.click(); }
    }
    await p.waitForTimeout(400);
  }
  await cli.waitForTimeout(800);
  await cli.screenshot({ path: OUT + '/n2_cli_game.png' });
  await host.screenshot({ path: OUT + '/n3_host_game.png' });
  const cs = await cli.evaluate(() => ({ ph: window.__app.state.phase, hands: window.__app.state.players.map((p) => p.res ? 'sichtbar' : 'verdeckt:' + p.handCount) }));
  console.log('client sieht', JSON.stringify(cs));
  await b.close();
})();
