// Rendert alle Karten aus cards.html als PNG (2-fach) nach out/
const { chromium } = require('playwright');
const fs = require('fs');
const RES = [['holz', 'Holz', '#3d6b2a'], ['lehm', 'Lehm', '#a04a22'], ['wolle', 'Wolle', '#7a9a2e'], ['getreide', 'Getreide', '#c08a1a'], ['stahl', 'Stahl', '#4a5560']];
const RED = '#8e2a1f', TEAL = '#2f6b78', GOLD = '#94661c';
const DEV = [
  { id: 'ritter', title: 'Pirat', icon: '<img src="src/chest.png">', acc: RED, img: 'bild_ritter', sub: 'Störtebekers Kogge', text: 'Versetze die <b>Schatzkiste</b>. Danach nimmst du einer Person mit Siedlung oder Stadt an diesem Feld <b>eine</b> Rohstoffkarte weg.' },
  { id: 'monopol', title: 'Monopol', icon: '<span class="ico">⚙️</span>', acc: TEAL, img: 'bild_monopol', sub: 'Fortschritt', text: 'Die Hamburger Pfeffersäcke: Wähle einen Rohstoff. Alle Mitspieler geben dir <b>alle</b> Karten davon.' },
  { id: 'erfindung', title: 'Erfindung', icon: '<span class="ico">⚙️</span>', acc: TEAL, img: 'bild_erfindung', sub: 'Fortschritt', text: 'Wie Heinrich Hertz: Nimm dir <b>zwei</b> Rohstoffkarten deiner Wahl aus dem Vorrat.' },
  { id: 'strassenbau', title: 'Straßenbau', icon: '<span class="ico">⚙️</span>', acc: TEAL, img: 'bild_strassenbau', sub: 'Fortschritt', text: 'Wie bei der Köhlbrandbrücke: Baue sofort <b>zwei</b> Straßen, ohne dafür zu bezahlen.' },
  { id: 'sieg1', title: 'Michel', acc: GOLD, img: 'bild_sieg1', vp: 1, place: 'Hauptkirche St. Michaelis' },
  { id: 'sieg2', title: 'Rathaus', acc: GOLD, img: 'bild_sieg2', vp: 1, place: 'Rathausmarkt' },
  { id: 'sieg3', title: 'Chilehaus', acc: GOLD, img: 'bild_sieg3', vp: 1, place: 'Kontorhausviertel' },
  { id: 'sieg4', title: 'Binnenalster', acc: GOLD, img: 'bild_sieg4', vp: 1, place: 'Alsterschwäne am Jungfernstieg' },
  { id: 'sieg5', title: 'Hamburger Dom', acc: GOLD, img: 'bild_sieg5', vp: 1, place: 'Heiligengeistfeld' },
];
const TILES = [
  { id: 'handelsstrasse', title: 'Längste Handelsstraße', acc: '#6d4c2f', img: 'bild_handelsstrasse', text: 'Diese Tafel erhält, wer als Erstes eine zusammenhängende Handelsstraße aus <b>fünf Straßen</b> besitzt. Baut jemand eine längere, wechselt die Tafel sofort.' },
  { id: 'piratenmacht', title: 'Größte Piratenmacht', acc: RED, img: 'bild_piratenmacht', text: 'Diese Tafel erhält, wer als Erstes <b>drei Piraten</b> ausgespielt hat. Spielt jemand mehr Piraten aus, wechselt die Tafel sofort.' },
];
(async () => {
  fs.mkdirSync(__dirname + '/out', { recursive: true });
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 420, height: 480 }, deviceScaleFactor: 2 });
  p.on('pageerror', (e) => console.log('ERR', e.message));
  await p.goto('http://localhost:8766/cards.html'); await p.waitForFunction('window.ready');
  const shot = async (f) => { await p.evaluate(() => document.fonts.ready); await p.waitForFunction(() => [...document.images].every((i) => i.complete)); await p.waitForTimeout(150); await p.locator('.card').screenshot({ path: __dirname + '/out/' + f, omitBackground: true }); };
  if (process.argv[2] === 'res') for (const [r, n, a] of RES) { await p.evaluate(([r, n, a]) => res(r, n, a), [r, n, a]); await shot('rohstoff_' + r + '.png'); }
  for (const d of DEV) { if (process.argv[2] === 'ritter' && d.id !== 'ritter') continue; await p.evaluate((d) => dev2(d), d); await shot('dev_' + d.id + '.png'); }
  for (const t of TILES) { if (process.argv[2] === 'ritter' && t.id !== 'piratenmacht') continue; await p.evaluate((t) => tile2(t), t); await shot('tafel_' + t.id + '.png'); }
  await b.close(); console.log('fertig');
})();
