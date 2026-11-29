const { chromium } = require('playwright');
const OUT = process.argv[2];
(async () => {
  const b = await chromium.launch();
  for (const vp of [{ n: 'tab', w: 1180, h: 820 }, { n: 'phone', w: 390, h: 844 }]) {
    const p = await b.newPage({ viewport: { width: vp.w, height: vp.h } });
    const errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
    await p.goto('http://localhost:8080/'); await p.evaluate(() => { localStorage.clear(); localStorage.setItem('svh-tut-done', 'true'); }); await p.reload();
    await p.click('#new'); await p.click('#start'); await p.waitForSelector('#game');
    await p.evaluate(() => { document.querySelector('#menu').click(); }); await p.waitForTimeout(200);
    const has = await p.evaluate(() => [...document.querySelectorAll('.modal button')].map((b) => b.id + ':' + b.innerText).join(' | '));
    console.log(has);
    const cb = await p.$('#m-cards'); if (cb) { await cb.click(); await p.waitForTimeout(800); await p.screenshot({ path: OUT + `/${vp.n}_karten.png` }); }
    await p.click('.cg .idot[data-info="strassenbau"]'); await p.waitForTimeout(300);
    await p.screenshot({ path: OUT + `/${vp.n}_info.png` });
    console.log(vp.n, await p.evaluate(() => document.querySelector('.infopop h3')?.innerText), errs.length ? errs : 'keine Fehler');
    await p.close();
  }
  await b.close();
})();
