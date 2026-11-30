// =====================================================================
//  EINSTELLUNGEN – alle Spielwerte an einer Stelle
// =====================================================================
// Hier kannst du Zahlen ändern, ohne den Programmcode zu verstehen.
// Regeln im Menü, Tutorial und Hinweise im Spiel übernehmen die Werte automatisch.
//
// So geht's:
//  - Nur die Zahlen (und Texte in Anführungszeichen) ändern, nicht die Namen davor.
//  - Kommas und Klammern stehen lassen. Fehlt eins, startet die App nicht –
//    die automatische Prüfung auf GitHub meldet das dann mit einem roten Kreuz.
//  - Die Rohstoffe heißen immer: holz, lehm, wolle, getreide, stahl.
//  - Nach einer Änderung eine neue Version erstellen (siehe PFLEGE.md).
// =====================================================================

// Was kostet was? (Anzahl Karten pro Rohstoff)
export const COST = {
  road: { holz: 1, lehm: 1 },                              // Straße
  settlement: { holz: 1, lehm: 1, wolle: 1, getreide: 1 }, // Siedlung
  city: { stahl: 3, getreide: 2 },                         // Stadt
  dev: { getreide: 1, wolle: 1, stahl: 1 },                // Entwicklungskarte
  landmark: { stahl: 2, getreide: 1 },                     // Wahrzeichen
};

// Wie viele Figuren hat jede Person?
export const LIMITS = { road: 15, settlement: 5, city: 4 }; // Straßen, Siedlungen, Städte

// Wie viele Karten liegen von jedem Rohstoff im Vorrat?
export const BANK_PER_RES = 24;

// Entwicklungskarten im Stapel
export const ENTWICKLUNGSKARTEN = {
  ritter: 20,      // Pirat
  sieg: 5,         // Siegpunkt (es gibt 5 verschiedene Bilder)
  erfindung: 3,
  monopol: 3,
  strassenbau: 3,
};

// Siegpunkte zum Gewinnen
export const ZIEL = {
  wenigeSpieler: 3,      // bis zu so vielen Personen gilt ...
  punkteWenige: 12,      // ... dieses Ziel,
  punkteViele: 10,       // sonst dieses.
};

// Tausch mit dem Vorrat: so viele gleiche Karten gegen 1 beliebige
export const VORRAT_TAUSCH = 3;

// Bei einer 7: Wer MEHR als so viele Karten hat, gibt die Hälfte ab
export const HANDLIMIT = 7;

// Sondertafeln
export const HANDELSSTRASSE_MIN = 5;  // so viele Straßen am Stück für die Längste Handelsstraße
export const PIRATENMACHT_MIN = 3;    // so viele ausgespielte Piraten für die Größte Piratenmacht
export const TAFEL_PUNKTE = 2;        // Siegpunkte pro Sondertafel

// Spielerzahl
export const MAX_PLAYERS = 8;
// Computer-Gegner: höchstens ein Tauschangebot pro Runde (alle Computer zusammen), danach so viele Sekunden warten
export const BOT_ANGEBOT_WARTEN_S = 8;

export const SBP_FROM = 6; // ab so vielen Personen gibt es die Sonderbauphase

// Spielerfarben (Name und Farbcode)
export const COLORS = [
  { id: 'rot', name: 'Rot', hex: '#b3261e' },
  { id: 'blau', name: 'Blau', hex: '#1f4e9c' },
  { id: 'weiss', name: 'Weiß', hex: '#f2efe6' },
  { id: 'orange', name: 'Orange', hex: '#e07a12' },
  { id: 'gruen', name: 'Grün', hex: '#2e7d32' },
  { id: 'braun', name: 'Braun', hex: '#6d4c2f' },
  { id: 'lila', name: 'Lila', hex: '#6a3d9a' },
  { id: 'tuerkis', name: 'Türkis', hex: '#138d90' },
];

// Wahrzeichen und ihre Belohnung beim Bauen (zusätzlich zu 1 Siegpunkt).
// Möglich sind:  res: { holz: 1, ... }  = Rohstoffe,  dev: 1 = Entwicklungskarten,  road: 1 = kostenlose Straße
// Den Namen vor dem Doppelpunkt (z. B. flughafen) und "img" nicht ändern, sie gehören zum Spielbrett.
export const LANDMARKS = {
  flughafen: { name: 'Flughafen', reward: { res: { wolle: 1, lehm: 1 } }, img: 'flugzeug' },
  planetarium: { name: 'Planetarium', reward: { res: { stahl: 1, lehm: 1 } }, img: 'planetarium' },
  museumsdorf: { name: 'Museumsdorf Volksdorf', reward: { dev: 1 }, img: 'museumsdorf' },
  volksparkstadion: { name: 'Volksparkstadion', reward: { res: { holz: 1, getreide: 1 } }, img: 'volksparkstadion' },
  leuchtturm: { name: 'Leuchtturm Wittenbergen', reward: { res: { lehm: 1, getreide: 1 } }, img: 'leuchtturm' },
  fischmarkt: { name: 'Fischmarkt', reward: { road: 1 }, img: 'fischauktionshalle' },
  galopprennbahn: { name: 'Galopprennbahn', reward: { res: { holz: 1, wolle: 1 } }, img: 'hufeisen' },
  elbphilharmonie: { name: 'Elbphilharmonie', reward: { road: 1 }, img: 'elbphilharmonie' },
  hafen: { name: 'Hamburger Hafen', reward: { res: { holz: 1, getreide: 1 } }, img: 'containerschiff' },
  doveelbe: { name: 'Dove-Elbe', reward: { road: 1 }, img: 'kanu' },
  moorguertel: { name: 'Moorgürtel', reward: { dev: 1 }, img: 'baumstumpf' },
  kirchwerder: { name: 'Kirchwerder Wiesen', reward: { dev: 2 }, img: 'vogelnest' },
};
