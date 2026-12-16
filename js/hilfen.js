// Kleine Hilfen und feste Maße, die überall gebraucht werden (ohne Spielzustand).
import * as E from './engine.js';

export const $ = (sel, el = document) => el.querySelector(sel);
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const LS = {
  get(k, d = null) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (_) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (_) {} },
  del(k) { try { localStorage.removeItem(k); } catch (_) {} },
};
export const RES_IMG = (r) => `assets/felder/${r}.png`; // ganze Felder ohne Zahl (aus den Gemini-Bildern)
export const VP_FOR = { settlement: 1, city: 2, landmark: 1 };
export const CARD_RES = (r) => `assets/karten/rohstoff_${r}.webp`;
export const CARD_DEV = (t, k = 0) => `assets/karten/dev_${t === 'sieg' ? 'sieg' + (1 + (k % 5)) : t}.webp`;
export const TAFEL = { longest: 'assets/karten/tafel_handelsstrasse.webp', army: 'assets/karten/tafel_piratenmacht.webp' };
export const colorHex = (id) => (E.COLORS.find((c) => c.id === id) || E.COLORS[0]).hex;
export const gameKey = (s) => s.gameId || (s.log[0]?.t + s.players.length);
const HEX_R = 545, HEX_W = 470.5;
export const BOT_NAMES = ['Fiete', 'Hein', 'Jette', 'Klaas', 'Tine', 'Onno'];
export const CANVAS = { x: -1700, y: -1000, size: 11811 }; // ganzes Bild aus der Photoshop-Datei in Brett-Koordinaten
export const PIPS = (n) => (n ? 6 - Math.abs(7 - n) : 0);
// Wahrzeichen-Figuren: Bildrechteck relativ zum Wahrzeichen-Punkt, so dass die Figur genau auf ihrem gedruckten Umriss steht
// gedruckte Umrisse auf dem Brett: Mitte relativ zum Wahrzeichen-Punkt und Größe [dx, dy, w, h]
const LM_OUT = {"flughafen": [0, -15, 450, 420], "fischmarkt": [0, -96, 480, 195], "hafen": [0, -15, 468, 120], "elbphilharmonie": [0, -24, 318, 465], "doveelbe": [0, -15, 450, 120], "kirchwerder": [1, -20, 374, 374], "museumsdorf": [0, -84, 390, 315], "leuchtturm": [0, -30, 150, 150], "galopprennbahn": [0, -114, 390, 345], "volksparkstadion": [0, -39, 450, 375], "planetarium": [0, 15, 300, 420], "moorguertel": [0, 15, 360, 360]};
export const LM_FIG = {"flughafen": {"x": -222, "y": -215, "w": 444, "h": 377}, "fischmarkt": {"x": -233, "y": -224, "w": 466, "h": 210}, "hafen": {"x": -264, "y": -94, "w": 527, "h": 119}, "elbphilharmonie": {"x": -158, "y": -401, "w": 316, "h": 576}, "doveelbe": {"x": -233, "y": -98, "w": 465, "h": 118}, "kirchwerder": {"x": -186, "y": -236, "w": 374, "h": 346}, "museumsdorf": {"x": -193, "y": -269, "w": 386, "h": 315}, "leuchtturm": {"x": -75, "y": -290, "w": 150, "h": 325}, "galopprennbahn": {"x": -189, "y": -287, "w": 379, "h": 327}, "volksparkstadion": {"x": -224, "y": -244, "w": 449, "h": 367}, "planetarium": {"x": -171, "y": -359, "w": 341, "h": 536}, "moorguertel": {"x": -183, "y": -188, "w": 366, "h": 357}};
export const LM_UMRISS = {"flughafen": [0, -15, 450, 420], "fischmarkt": [0, -96, 480, 195], "hafen": [0, -15, 468, 120], "elbphilharmonie": [0, -24, 318, 465], "doveelbe": [0, -15, 450, 120], "kirchwerder": [1, -20, 374, 374], "museumsdorf": [0, -84, 390, 315], "leuchtturm": [0, -30, 150, 150], "galopprennbahn": [0, -114, 390, 345], "volksparkstadion": [0, -39, 450, 375], "planetarium": [0, 15, 300, 420], "moorguertel": [0, 15, 360, 360]}; // [Mitte x, Mitte y, Breite, Höhe] des Umrisses relativ zur Kreuzung
// Spielfeldrand: links die Lager der Spieler, unten links die freien Sondertafeln (passt auch mit 8 Lagern darüber),
// rechts Kartenstapel und Wahrzeichen (seit 1.0.39 tiefer und weiter rechts, damit sie in der Grundansicht ganz zu sehen sind)
export const SIDE = { lager: { x: -1400, y: 1050, w: 1130, h: 720 }, tafeln: { x: -1400, y: 6950 }, piles: { x: 8800, y: 1300 }, lm: { x: 8800, y: 2890, w: 1650, h: 410 } };
export const TABLE = { x: -1500, y: -300, w: 12100, h: 9300 };
export const BG = { x: -3950, y: -4650, w: 17000, h: 18000 }; // großes Pergament unter dem Brett (seit 1.0.44 größer, damit der ganze Tisch auch hochkant passt)

export function toast(msg, err, html) {
  const t = document.createElement('div'); if (html) t.innerHTML = msg; else t.textContent = msg; if (err) t.className = 'err';
  const box = $('#toast'); box.appendChild(t); setTimeout(() => t.remove(), 3500);
  while (box.children.length > 3) box.firstChild.remove(); // nicht stapeln
}

export const hexPts = (h, sc = 0.94) => [[0, -HEX_R], [HEX_W, -HEX_R / 2], [HEX_W, HEX_R / 2], [0, HEX_R], [-HEX_W, HEX_R / 2], [-HEX_W, -HEX_R / 2]].map(([x, y]) => `${h.x + x * sc},${h.y + y * sc}`).join(' ');
export const sumR = (v) => E.RES.reduce((a, r) => a + v[r], 0);
