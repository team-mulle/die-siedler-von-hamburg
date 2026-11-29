// Prüfung ohne Browser: passt alles zusammen, und laufen ganze Spiele fehlerfrei durch?
// Läuft automatisch auf GitHub (siehe .github/workflows/pruefung.yml).
// Von Hand:  node tools/pruefen.mjs
// Bei einem Fehler endet das Skript mit "FEHLER" und Exit-Code 1.
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import * as E from '../js/engine.js';
import * as S from '../js/einstellungen.js';
import { BOARD } from '../js/board.js';
import { botAct, botFallback } from '../js/bot.js';
import { CHANGELOG } from '../js/changelog.js';
import { RULES_HTML, TUTORIAL } from '../js/rules.js';
import { CARD_INFO } from '../js/texte.js';
import { PLACE_INFO } from '../js/places.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const fehler = [];
const pruefe = (ok, text) => { console.log((ok ? 'ok     ' : 'FEHLER ') + text); if (!ok) fehler.push(text); };

// 1. Versionsnummer, Versionsverlauf und Offline-Speicher passen zusammen
const main = readFileSync(join(ROOT, 'js/main.js'), 'utf8');
const VERSION = main.match(/const VERSION = '([^']+)'/)[1];
pruefe(CHANGELOG[0].v === VERSION, `Versionsverlauf beginnt mit der aktuellen Version (${VERSION}, im Verlauf: ${CHANGELOG[0].v})`);
pruefe(new Set(CHANGELOG.map((c) => c.v)).size === CHANGELOG.length, 'Jede Version steht nur einmal im Versionsverlauf');
const sw = readFileSync(join(ROOT, 'sw.js'), 'utf8');
const cache = sw.match(/const CACHE = '([^']+)'/)[1];
pruefe(cache === 'siedler-hh-' + VERSION, `sw.js gehört zur aktuellen Version (${cache}). Sonst: python3 tools/mksw.py`);
const FILES = JSON.parse(sw.match(/const FILES = (\[.*?\]);/s)[1]);
const fehlt = FILES.filter((f) => f !== './' && !existsSync(join(ROOT, f)));
pruefe(!fehlt.length, 'Alle Dateien aus sw.js gibt es wirklich' + (fehlt.length ? ': ' + fehlt.slice(0, 5).join(', ') : ''));
const eigene = [...readdirSync(join(ROOT, 'js')).map((f) => './js/' + f), ...readdirSync(join(ROOT, 'css')).map((f) => './css/' + f)].filter((f) => !f.split('/').pop().startsWith('.'));
const nichtDrin = eigene.filter((f) => !FILES.includes(f));
pruefe(!nichtDrin.length, 'Alle Programmdateien stehen in sw.js' + (nichtDrin.length ? ': ' + nichtDrin.join(', ') + ' (python3 tools/mksw.py ausführen)' : ''));

// 2. Einstellungen sind sinnvoll
const zahl = (n) => Number.isInteger(n) && n >= 0;
pruefe(Object.values(S.COST).every((c) => Object.entries(c).every(([r, n]) => E.RES.includes(r) && zahl(n))), 'Baukosten nutzen nur holz, lehm, wolle, getreide, stahl mit ganzen Zahlen');
pruefe(Object.values(S.LIMITS).every((n) => zahl(n) && n > 0) && zahl(S.BANK_PER_RES) && S.BANK_PER_RES > 0, 'Figuren und Vorrat sind positive ganze Zahlen');
pruefe(Object.keys(S.ENTWICKLUNGSKARTEN).every((k) => E.DEV_NAME[k]) && Object.values(S.ENTWICKLUNGSKARTEN).every(zahl), 'Entwicklungskarten haben bekannte Namen und ganze Zahlen');
const lmBrett = new Set(BOARD.vertices.filter((v) => v.landmark).map((v) => v.landmark));
pruefe([...lmBrett].every((k) => S.LANDMARKS[k]), 'Jedes Wahrzeichen auf dem Brett steht in einstellungen.js');
pruefe(Object.values(S.LANDMARKS).every((L) => L.reward && (L.reward.res ? Object.keys(L.reward.res).every((r) => E.RES.includes(r)) : L.reward.dev || L.reward.road)), 'Jedes Wahrzeichen hat eine gültige Belohnung');
pruefe(S.COLORS.length >= S.MAX_PLAYERS, `Genug Farben für ${S.MAX_PLAYERS} Personen`);
pruefe(S.ZIEL.punkteWenige > 0 && S.ZIEL.punkteViele > 0, 'Siegpunkt-Ziele sind gesetzt');

// 3. Texte vorhanden
pruefe(RULES_HTML.length > 1000 && !RULES_HTML.includes('undefined'), 'Spielregeln sind vollständig');
pruefe(TUTORIAL.every((t) => t.t && t.x && !t.x.includes('undefined')), 'Kurz-Einführung ist vollständig');
pruefe(Object.values(CARD_INFO).every((i) => i.t && i.x) && Object.values(PLACE_INFO).every((i) => i.t && i.x), 'Alle Info-Texte haben Überschrift und Text');

// 4. Ganze Spiele mit Computer-Gegnern
let fertig = 0, stillstand = 0, verloren = 0, zuege = 0, versuche = 0;
const N = +(process.argv[2] || 21);
for (let g = 0; g < N; g++) {
  const n = 2 + (g % 7);
  let s = E.newGame(BOARD, Array.from({ length: n }, (_, i) => ({ name: 'B' + i, color: S.COLORS[i].id, device: 'bot', level: g % 4 === 1 && i % 2 ? 'leicht' : undefined })), { randomNumbers: g % 2 === 0 });
  for (let steps = 0; s.phase !== 'gameover' && steps < 30000; steps++) {
    let moved = false;
    for (let i = 0; i < n && !moved; i++) {
      const a = botAct(s, i); if (!a) continue;
      try { s = E.apply(s, i, a); moved = true; }
      catch (e) { versuche++; const f = botFallback(s, i); if (f) { try { s = E.apply(s, i, f); moved = true; } catch (_) {} } }
    }
    if (!moved) { stillstand++; break; }
    if (E.RES.some((k) => s.bank[k] + s.players.reduce((a, p) => a + p.res[k], 0) !== S.BANK_PER_RES)) { verloren++; break; }
  }
  if (s.phase === 'gameover') { fertig++; zuege += s.turn; }
}
pruefe(!stillstand, `Kein Spiel bleibt hängen (${stillstand} von ${N})`);
pruefe(!verloren, `Keine Rohstoffkarten gehen verloren (${verloren} von ${N})`);
pruefe(fertig >= N - 1, `Spiele werden zu Ende gespielt (${fertig} von ${N}, im Schnitt ${Math.round(zuege / Math.max(fertig, 1))} Züge)`);
if (versuche) console.log(`Hinweis: Computer-Gegner haben ${versuche}-mal einen ungültigen Zug versucht.`);

if (fehler.length) { console.log(`\n${fehler.length} FEHLER – bitte beheben, bevor die Version live geht.`); process.exit(1); }
console.log('\nAlles in Ordnung.');
