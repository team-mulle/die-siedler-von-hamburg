const { chromium } = require('playwright'); const fs = require('fs');
const ROT = { elbphilharmonie: 90, museumsdorf: 90 };
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1024, height: 1024 } });
  p.on('pageerror', (e) => console.log('ERR', e.message));
  await p.goto('http://localhost:8765/render2.html'); await p.waitForFunction('window.ready');
  const L = ['flughafen','fischmarkt','hafen','elbphilharmonie','doveelbe','kirchwerder','museumsdorf','leuchtturm','galopprennbahn','volksparkstadion','planetarium','moorguertel'];
  const meta = {};
  for (const n of L) {
    const half = await p.evaluate(async ([n, r]) => { const o = { elev: 60, az: -90, rotZ: r, autoHalf: true }; await renderModel(n, 'bronze', o); return o.fixedHalf; }, [n, ROT[n] || 0]);
    await p.locator('canvas').screenshot({ path: 'out3/fig_' + n + '.png', omitBackground: true });
    const size = await p.evaluate(() => window.lastSize);
    await p.evaluate(async ([n, r]) => { await renderModel(n, 'bronze', { elev: 89.9, az: -90, rotZ: r, autoHalf: true }); }, [n, ROT[n] || 0]);
    await p.locator('canvas').screenshot({ path: 'out3/top_' + n + '.png', omitBackground: true });
    meta[n] = { half, size }; console.log(n, half, size);
  }
  fs.writeFileSync('out3/meta.json', JSON.stringify(meta));
  await b.close();
})();
