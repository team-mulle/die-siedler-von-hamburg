// Rendert die eigenen Motive aus motive.html als PNG (2-fach) nach out_motive/
const { chromium } = require('playwright'); const fs = require('fs');
(async () => {
  fs.mkdirSync(__dirname + '/out_motive', { recursive: true });
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 620, height: 470 }, deviceScaleFactor: 2 });
  p.on('pageerror', (e) => console.log('ERR', e.message));
  await p.goto('file://' + __dirname + '/motive.html'); await p.waitForFunction('window.ready');
  for (const k of await p.evaluate(() => window.KEYS)) { await p.evaluate((k) => draw(k), k); await p.waitForTimeout(100); await p.locator('#s svg').screenshot({ path: __dirname + '/out_motive/' + k + '.png', omitBackground: true }); }
  await b.close(); console.log('fertig');
})();
