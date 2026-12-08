// Erzeugt das Druckblatt „Online spielen und als App speichern“ als A4-PDF (+ Vorschau-PNG).
// Vorher im Repo-Ordner: python3 -m http.server 8080
// Aufruf: node tools/druck/run.cjs [ziel.pdf]   (Standard: online_als_app.pdf im aktuellen Ordner)
const { chromium } = require('playwright');
const ziel = process.argv[2] || 'online_als_app.pdf';
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 794, height: 1123 }, deviceScaleFactor: 2 });
  p.on('pageerror', (e) => console.error('Fehler:', e.message));
  await p.goto('http://localhost:8080/tools/druck/online.html');
  await p.waitForSelector('body[data-fertig]');
  await p.evaluate(() => document.fonts.ready);
  const zuHoch = await p.evaluate(() => document.querySelector('.tipps').getBoundingClientRect().bottom > document.querySelector('.fuss').getBoundingClientRect().top - 4);
  if (zuHoch) console.warn('Achtung: Inhalt reicht bis in die Fußzeile – Text kürzen.');
  await p.screenshot({ path: ziel.replace(/\.pdf$/, '.png') });
  await p.pdf({ path: ziel, format: 'A4', printBackground: true, preferCSSPageSize: true });
  console.log('fertig:', ziel);
  await b.close();
})();
