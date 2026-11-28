const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1024, height: 1024 } });
  await p.goto('http://localhost:8765/render2.html'); await p.waitForFunction('window.ready');
  await p.evaluate(() => renderModel('stoertebeker', 'bronze', { elev: 8, az: -70 })); await p.locator('canvas').screenshot({ path: 'out3/stoertebeker.png', omitBackground: true });
  await b.close();
})();
