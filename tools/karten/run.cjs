// Rendert alle Karten aus cards.html als PNG (2-fach) nach out/
const { chromium } = require('playwright');
const fs = require('fs');
const RES = [['holz', 'Holz', '#3d6b2a'], ['lehm', 'Lehm', '#a04a22'], ['wolle', 'Wolle', '#7a9a2e'], ['getreide', 'Getreide', '#c08a1a'], ['stahl', 'Stahl', '#4a5560']];
const RED = '#8e2a1f', TEAL = '#2f6b78', GOLD = '#94661c';
const GEAR = `<svg viewBox="0 0 40 40" width="34" height="34"><g fill="#2f6b78"><path d="M17 3h6l1 5 4 2 4-3 4 4-3 4 2 4 5 1v6l-5 1-2 4 3 4-4 4-4-3-4 2-1 5h-6l-1-5-4-2-4 3-4-4 3-4-2-4-5-1v-6l5-1 2-4-3-4 4-4 4 3 4-2z"/></g><circle cx="20" cy="20" r="6.5" fill="#f8efd8"/></svg>`;
const DEV = [
  { id: 'ritter', band: 'Pirat', title: 'Störtebekers Kogge', icon: '<img src="src/truhe.png">', acc: RED, pos: '40% 30%', text: 'Versetze die <b>Schatzkiste</b>. Danach nimmst du einer Person mit Siedlung oder Stadt an diesem Feld <b>eine</b> Rohstoffkarte weg.' },
  { id: 'monopol', band: 'Fortschritt', title: 'Monopol', icon: GEAR, acc: TEAL, text: 'Die Hamburger Pfeffersäcke: Wähle einen Rohstoff. Alle Mitspieler geben dir <b>alle</b> Karten davon.' },
  { id: 'erfindung', band: 'Fortschritt', title: 'Erfindung', icon: GEAR, acc: TEAL, pos: '70% center', text: 'Wie Heinrich Hertz: Nimm dir <b>zwei</b> Rohstoffkarten deiner Wahl aus dem Vorrat.' },
  { id: 'strassenbau', band: 'Fortschritt', title: 'Straßenbau', icon: GEAR, acc: TEAL, text: 'Wie bei der Köhlbrandbrücke: Baue sofort <b>zwei</b> Straßen, ohne dafür zu bezahlen.' },
  { id: 'sieg1', band: 'Michel', title: 'Michel', acc: GOLD, vp: 1, place: 'Hauptkirche St. Michaelis' },
  { id: 'sieg2', band: 'Rathaus', title: 'Rathaus', acc: GOLD, vp: 1, place: 'Rathausmarkt' },
  { id: 'sieg3', band: 'Chilehaus', title: 'Chilehaus', acc: GOLD, vp: 1, place: 'Kontorhausviertel' },
  { id: 'sieg4', band: 'Binnenalster', title: 'Binnenalster', acc: GOLD, vp: 1, place: 'Alsterschwäne am Jungfernstieg' },
  { id: 'sieg5', band: 'Hamburger Dom', title: 'Hamburger Dom', acc: GOLD, vp: 1, place: 'Heiligengeistfeld' },
];
const TILES = [
  { id: 'handelsstrasse', title: 'Längste Handelsstraße', acc: '#6d4c2f', icon: '<img src="src/b_road.png">', text: 'Diese Tafel erhält, wer als Erstes eine zusammenhängende Handelsstraße aus <b>fünf Straßen</b> besitzt. Baut jemand eine längere, wechselt die Tafel sofort.' },
  { id: 'piratenmacht', title: 'Größte Piratenmacht', acc: RED, icon: '<img src="src/truhe.png">', text: 'Diese Tafel erhält, wer als Erstes <b>drei Piraten</b> ausgespielt hat. Spielt jemand mehr Piraten aus, wechselt die Tafel sofort.' },
];
(async () => {
  fs.mkdirSync(__dirname + '/out', { recursive: true });
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 420, height: 480 }, deviceScaleFactor: 2 });
  p.on('pageerror', (e) => console.log('ERR', e.message));
  await p.goto('http://localhost:8766/cards.html'); await p.waitForFunction('window.ready');
  const shot = async (f) => { await p.evaluate(() => document.fonts.ready); await p.waitForFunction(() => [...document.images].every((i) => i.complete)); await p.waitForTimeout(150); await p.locator('.card').screenshot({ path: __dirname + '/out/' + f, omitBackground: true }); };
  if (process.argv[2] === 'res') for (const [r, n, a] of RES) { await p.evaluate(([r, n, a]) => res(r, n, a), [r, n, a]); await shot('rohstoff_' + r + '.png'); }
  for (const d of DEV) { if (process.argv[2] === 'ritter' && d.id !== 'ritter') continue; await p.evaluate((d) => dev3(d), d); await shot('dev_' + d.id + '.png'); }
  for (const t of TILES) { if (process.argv[2] === 'ritter' && t.id !== 'piratenmacht') continue; await p.evaluate((t) => tile3(t), t); await shot('tafel_' + t.id + '.png'); }
  await b.close(); console.log('fertig');
})();
