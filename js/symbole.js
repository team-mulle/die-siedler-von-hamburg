// Einheitliche Symbolik: Rohstoffe als Kartenbilder, Entwicklungskarten als Rückseite, Gebäude mit Bau-Symbol,
// Siegpunkte mit assets/sp.png – im Spiel, im Spielverlauf, in der Einführung und in den Regeln.
import * as E from './engine.js';
import { CARD_RES, esc, TAFEL } from './hilfen.js';

export const CHEST = '<img class="chest" src="assets/figuren/schatztruhe.png" alt="">';
// Entwicklungskarten überall mit ihrem eigenen Kartenbild (einheitlich, auch Pirat, Straßenbau und Siegpunkt)
export const DEV_ICON = Object.fromEntries(['ritter', 'strassenbau', 'erfindung', 'monopol', 'sieg'].map((t) => [t, `<img class="hicon flat card" src="assets/karten/dev_${t === 'sieg' ? 'sieg1' : t}.webp" alt="">`])); // jede Entwicklungskarte mit ihrem Kartenbild
// Gebäude-Wörter bekommen ihr Bau-Symbol davor (Straße, Siedlung, Stadt, Wahrzeichen) – einheitlich in Regeln, Verlauf, Einführung
const BUILD_WORDS = /(?<![A-Za-zÄÖÜäöüß>-])(Straßen?|Siedlung(?:en)?|Stadt|Städte[n]?|Wahrzeichen)(?![A-Za-zÄÖÜäöüß-])(?![^<]*>)/g;
const BUILD_OF = (w) => (w.startsWith('Stra') ? 'road' : w.startsWith('Sied') ? 'settlement' : w.startsWith('St') ? 'city' : 'landmark');
function withBuildIcons(html) { return html.replace(BUILD_WORDS, (w) => `<span class="bword">${BI(BUILD_OF(w))}${w}</span>`); }
// Texte mit Rohstoffen: „2 Holz“ wird zu zwei kleinen Holzkarten
const RES_WORDS = new RegExp('(\\d+) (Holz|Lehm|Wolle|Getreide|Stahl)\\b', 'g');
// Würfelzahl als Würfel in der Farbe der Person, die gewürfelt hat
function hell(hex) { const m = /^#?([0-9a-f]{6})$/i.exec(hex || ''); if (!m) return true; const v = parseInt(m[1], 16); return (0.299 * (v >> 16) + 0.587 * ((v >> 8) & 255) + 0.114 * (v & 255)) > 170; }
export const dieChip = (n, color) => `<span class="ldie ${hell(color) ? 'light' : ''}" style="--pc:${color || '#fffdf5'}">${n}</span>`;
export function logHTML(t, color) {
  if (color !== undefined) return logHTML(t).replace(/würfelt (\d+)\./, (m, n) => `würfelt ${dieChip(n, color)}`);
  const N2R = { Holz: 'holz', Lehm: 'lehm', Wolle: 'wolle', Getreide: 'getreide', Stahl: 'stahl' };
  return withBuildIcons(esc(t)).replace(/\b(Entwicklungskarten?)\b/g, (w) => `<span class="lchips">${DEV_CHIP()}</span>${w}`).replace(RES_WORDS, (m, n, w) => { n = +n; const r = N2R[w]; return n <= 4 ? `<span class="lchips" title="${n} ${w}">${resChips({ [r]: n })}</span>` : `<span class="lchips" title="${n} ${w}">${n}×${resChips({ [r]: 1 })}</span>`; });
}
// Kosten und Belohnungen als kleine Kartenbilder
export function resChips(cost) {
  return E.RES.filter((r) => cost[r]).map((r) => Array.from({ length: cost[r] }, () => `<span class="ccard" style="background-image:url(${CARD_RES(r)})" title="${E.RES_NAME[r]}"></span>`).join('')).join('');
}
export function rewardIcons(L) {
  let h = '';
  if (L.reward.res) h += resChips(L.reward.res);
  if (L.reward.road) h += `<span class="ricon" title="1 Straße gratis" style="background-image:url(assets/icons/b_road.png)"></span>`;
  if (L.reward.dev) for (let n = 0; n < L.reward.dev; n++) h += `<span class="ccard" title="${L.reward.dev} Entwicklungskarten" style="background-image:url(assets/karten/rueckseite_entwicklung.png)"></span>`;
  return h + `<span class="vpicon" title="1 Siegpunkt">+1 SP</span>`;
}

export const BI = (k) => `<img class="bi bi-${k}" src="assets/icons/b_${k}.png" alt="">`;
// Spielregeln: Rohstoff-Angaben in Tabellen als Kartenbilder zeigen
export function rulesWithCards(html) {
  const NAME2R = Object.fromEntries(E.RES.map((r) => [E.RES_NAME[r], r]));
  const words = E.RES.map((r) => E.RES_NAME[r]).join('|');
  const cell = new RegExp(`<td>((?:(?:\\d+ )?(?:${words})(?:, | und )?)+)</td>`, 'g');
  return html.replace(cell, (m, inner) => {
    const cost = {}; for (const [, n, w] of inner.matchAll(new RegExp(`(?:(\\d+) )?(${words})`, 'g'))) cost[NAME2R[w]] = (cost[NAME2R[w]] || 0) + (+n || 1);
    return `<td><span class="rulecards">${resChips(cost)}</span></td>`;
  }).replace(new RegExp(`(<p>[^]*?</p>)`, 'g'), (para) => para.replace(new RegExp(`\\b(${words})\\b(?![^<]*>)`, 'g'), (w) => `<span class="lchips">${resChips({ [NAME2R[w]]: 1 })}</span>${w}`));
}
// Einheitliche Symbolik in den Regeln: Entwicklungskarten als Kartenrückseite, Gebäude mit ihrem Bau-Symbol,
// die einzelnen Entwicklungskarten mit ihrem Bild – genauso wie im Spiel.
const DEV_CHIP = (n = 1) => Array.from({ length: n }, () => `<span class="ccard" title="Entwicklungskarte" style="background-image:url(assets/karten/rueckseite_entwicklung.png)"></span>`).join('');
const ROAD_CHIP = '<span class="ricon" title="Kostenlose Straße" style="background-image:url(assets/icons/b_road.png)"></span>';
export function rulesWithSymbols(html) {
  const BUILD = { 'Straße': 'road', 'Siedlung': 'settlement', 'Stadt': 'city', 'Wahrzeichen': 'landmark', 'Gebautes Wahrzeichen': 'landmark' };
  const DEVB = { 'Pirat': 'ritter', 'Straßenbau': 'strassenbau', 'Erfindung': 'erfindung', 'Monopol': 'monopol', 'Siegpunkt': 'sieg' };
  return html
    .replace(/<tr><td>Entwicklungskarte<\/td>/g, `<tr><td>${BI('dev')}Entwicklungskarte</td>`)
    .replace(/<td>(?:(\d+) )?Entwicklungskarten?<\/td>/g, (m, n) => `<td><span class="rulecards">${DEV_CHIP(+n || 1)}</span></td>`)
    .replace(/<td>(?:(\d+) )?[Kk]ostenlose Straßen?<\/td>/g, (m, n) => `<td><span class="rulecards">${ROAD_CHIP.repeat(+n || 1)}</span></td>`)
    .replace(/<tr><td>(Straße|Siedlung|Stadt|Wahrzeichen|Gebautes Wahrzeichen)<\/td>/g, (m, w) => `<tr><td>${BI(BUILD[w])}${w}</td>`)
    .replace(/<tr><td>(Längste Handelsstraße|Größte Piratenmacht)<\/td>/g, (m, w) => `<tr><td><img class="hicon card" src="${TAFEL[w[0] === 'L' ? 'longest' : 'army']}" alt="">${w}</td>`)
    .replace(/<b>(Pirat|Straßenbau|Erfindung|Monopol|Siegpunkt):<\/b>/g, (m, w) => `${DEV_ICON[DEVB[w]]}<b>${w}:</b>`)
    .replace(/(<p>[^]*?<\/p>)/g, (para) => withBuildIcons(para.replace(/\b(Entwicklungskarten?)\b(?![^<]*>)/g, (w) => `<span class="lchips">${DEV_CHIP()}</span>${w}`)));
}
export function rulesWithVP(html) { return html.replace(/(\d+|einen|eine|ein) Siegpunkte?n?(?! [a-z]*karte)(?![^<]*<\/t[hd]>)(?=[ .,:;)<])/g, (m) => `<span class="spword"><img class="spimg" src="assets/sp.png" alt="">${m}</span>`); }
