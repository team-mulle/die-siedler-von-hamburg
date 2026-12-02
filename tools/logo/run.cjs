// Erzeugt assets/logo.png (Spieldeckel) und die App-Symbole aus tools/logo/logo.html.
// Vorher im Repo: python3 -m http.server 8080
const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1700, height: 2200 } });
  await p.goto('http://localhost:8080/tools/logo/logo.html'); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(500);
  const out = (f) => path.join(__dirname, '..', '..', 'assets', f);
  await (await p.$('#lid')).screenshot({ path: out('logo.png'), omitBackground: true });
  const icon = await p.$('#icon');
  for (const [f, s] of [['icon-512.png', 512], ['icon-192.png', 192], ['icon-180.png', 180]]) {
    // etwas Rand um das Sechseck, damit Android/iOS beim Abrunden der Ecken nichts abschneiden (seit 1.0.29)
    await p.evaluate((s) => { const e = document.querySelector('#icon'); e.setAttribute('width', s); e.setAttribute('height', s); e.setAttribute('viewBox', '-120 -120 1264 1264'); e.style.background = '#3b2414'; }, s);
    await icon.screenshot({ path: out(f) });
  }
  // maskierbares Symbol: viel Rand (sichere Zone = innerer Kreis), damit Android es rund oder eckig zuschneiden kann
  await p.evaluate(() => { const e = document.querySelector('#icon'); e.setAttribute('width', 512); e.setAttribute('height', 512); e.setAttribute('viewBox', '-260 -260 1544 1544'); e.style.background = '#3b2414'; });
  await icon.screenshot({ path: out('icon-maskable-512.png') });
  await b.close(); console.log('Logo und App-Symbole erzeugt.');
})();
