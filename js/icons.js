// Symbole im Stil des Spiels (Tinte auf Pergament, Bronze-Akzente) statt bunter Emojis.
// Verwendung: ICON('regeln') liefert ein kleines Bild für Knöpfe und Überschriften.
const INK = '#4a2e1a', PAPER = '#f6e7c6', BRONZE = '#c8963e', DARK = '#8a5a2b';
const S = `fill="none" stroke="${INK}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"`;

const P = {
  // Schriftrolle
  regeln: `<path d="M8 6h15a3 3 0 0 1 3 3v15H11a3 3 0 0 1-3-3z" fill="${PAPER}" ${S}/><path d="M8 6a3 3 0 0 0-3 3v2h3" fill="${BRONZE}" ${S}/><path d="M26 24a3 3 0 0 1-3 3H11a3 3 0 0 0 3-3z" fill="${BRONZE}" ${S}/><path d="M12 11h10M12 15h10M12 19h7" ${S}/>`,
  // Kompass
  einfuehrung: `<circle cx="16" cy="16" r="11" fill="${PAPER}" ${S}/><circle cx="16" cy="16" r="8" ${S} stroke-width="1"/><path d="M16 6l3 10-3 10-3-10z" fill="${BRONZE}" ${S}/><path d="M16 6l3 10h-6z" fill="${DARK}" ${S}/><circle cx="16" cy="16" r="1.4" fill="${INK}"/>`,
  // Logbuch
  verlauf: `<path d="M4 8c4-2 8-2 12 1 4-3 8-3 12-1v17c-4-2-8-2-12 1-4-3-8-3-12-1z" fill="${PAPER}" ${S}/><path d="M16 9v17" ${S}/><path d="M7 12c2-1 4-1 6 0M7 16c2-1 4-1 6 0M19 12c2-1 4-1 6 0M19 16c2-1 4-1 6 0" ${S} stroke-width="1.2"/><path d="M22 6v8l2-1.5 2 1.5V6.5" fill="${BRONZE}" ${S} stroke-width="1.2"/>`,
  // Handy und Tablet
  geraete: `<rect x="4" y="7" width="16" height="20" rx="2" fill="${PAPER}" ${S}/><rect x="18" y="12" width="10" height="15" rx="2" fill="${BRONZE}" ${S}/><path d="M10 24h4M21.5 24.5h3" ${S}/>`,
  // Funkmast mit Wellen
  einladen: `<path d="M16 14l-5 14M16 14l5 14M12.5 23h7" ${S}/><circle cx="16" cy="12" r="2.5" fill="${BRONZE}" ${S}/><path d="M10.5 7.5a8 8 0 0 0 0 9M21.5 7.5a8 8 0 0 1 0 9M7 4.5a12 12 0 0 0 0 15M25 4.5a12 12 0 0 1 0 15" ${S}/>`,
  // Schiffsglocke für die Würfelansage
  ton: `<path d="M9 22c1-2 1-6 1-9a6 6 0 0 1 12 0c0 3 0 7 1 9z" fill="${BRONZE}" ${S}/><path d="M7 22h18" ${S}/><circle cx="16" cy="25" r="2" fill="${PAPER}" ${S}/><path d="M16 4v3" ${S}/><path d="M26 10a6 6 0 0 1 0 7M28.5 7.5a10 10 0 0 1 0 12" ${S} stroke-width="1.4"/>`,
  tonaus: `<path d="M9 22c1-2 1-6 1-9a6 6 0 0 1 12 0c0 3 0 7 1 9z" fill="${PAPER}" ${S}/><path d="M7 22h18" ${S}/><circle cx="16" cy="25" r="2" fill="${PAPER}" ${S}/><path d="M16 4v3" ${S}/><path d="M5 5l22 22" stroke="#a3201a" stroke-width="2.2" stroke-linecap="round"/>`,
  // Feder und Tintenfass
  feedback: `<path d="M6 27h14" ${S}/><path d="M9 27v-4h8v4" fill="${INK}" ${S}/><path d="M13 23C14 15 19 8 27 4c-1 8-6 14-12 17" fill="${PAPER}" ${S}/><path d="M13 23l9-13" ${S} stroke-width="1.2"/>`,
  // Hammer und Schraubenschlüssel
  entw: `<path d="M7 25L19 13" stroke="${DARK}" stroke-width="3.2" stroke-linecap="round"/><path d="M15 9l5-3 6 6-3 5z" fill="${BRONZE}" ${S}/><path d="M25 25L13 13" stroke="${INK}" stroke-width="3" stroke-linecap="round"/><path d="M12.5 12.5a4 4 0 1 1-4-6l2.5 2.5 2-.5.5-2-2.5-2.5a4 4 0 0 1 1.5 8.5z" fill="${PAPER}" ${S}/>`,
  // Haus mit Tür (zum Startbildschirm)
  start: `<path d="M5 15L16 6l11 9" ${S}/><path d="M8 13v13h16V13" fill="${PAPER}" ${S}/><path d="M13 26v-7h6v7" fill="${BRONZE}" ${S}/><path d="M21 9V5h3v6.5" ${S}/>`,
  // Roboter (Computer-Gegner)
  roboter: `<path d="M16 4v4" ${S}/><circle cx="16" cy="4" r="1.6" fill="${BRONZE}" ${S}/><rect x="7" y="8" width="18" height="14" rx="4" fill="${PAPER}" ${S}/><circle cx="12.5" cy="14" r="2.2" fill="${BRONZE}" ${S}/><circle cx="19.5" cy="14" r="2.2" fill="${BRONZE}" ${S}/><path d="M12 18.5h8" ${S}/><path d="M4 13v4M28 13v4" ${S}/><path d="M11 22v4h10v-4" fill="${DARK}" ${S}/>`,
  // Pokal
  pokal: `<path d="M10 5h12v6a6 6 0 0 1-12 0z" fill="${BRONZE}" ${S}/><path d="M10 7H6a4 4 0 0 0 4 6M22 7h4a4 4 0 0 1-4 6" ${S}/><path d="M16 17v5M11 27h10l-1.5-5h-7z" fill="${DARK}" ${S}/>`,
  // Würfel
  wuerfel: `<rect x="5" y="5" width="22" height="22" rx="5" fill="#fffdf5" ${S}/><circle cx="11" cy="11" r="2" fill="${INK}"/><circle cx="16" cy="16" r="2" fill="${INK}"/><circle cx="21" cy="21" r="2" fill="${INK}"/>`,
  // Handy
  handy: `<rect x="9" y="4" width="14" height="24" rx="2.5" fill="${PAPER}" ${S}/><path d="M14 24.5h4" ${S}/>`,
  // 1.0.40: Geräte und Browser-Knöpfe für die Anleitung „Als App speichern“
  tablet: `<rect x="5" y="4" width="22" height="25" rx="2.5" fill="${PAPER}" ${S}/><circle cx="16" cy="26" r="1" fill="${INK}"/>`,
  laptop: `<rect x="7" y="7" width="18" height="13" rx="1.5" fill="${PAPER}" ${S}/><path d="M3 24h26l-2 3H5z" fill="${BRONZE}" ${S}/>`,
  pc: `<rect x="4" y="5" width="24" height="16" rx="1.5" fill="${PAPER}" ${S}/><path d="M13 21l-1 5h8l-1-5M10 27h12" ${S}/>`,
  // Teilen-Knopf (Kasten mit Pfeil nach oben)
  teilen: `<path d="M11 12H8v15h16V12h-3" ${S}/><path d="M16 4v15M11.5 8.5L16 4l4.5 4.5" ${S}/>`,
  // „Zum Home-Bildschirm“ (Kasten mit Plus)
  homeplus: `<rect x="6" y="6" width="20" height="20" rx="4" ${S}/><path d="M16 11v10M11 16h10" ${S}/>`,
  // Drei Punkte nebeneinander (Safari-Menü im iPhone, Edge)
  mehr: `<circle cx="9" cy="16" r="2" fill="${INK}"/><circle cx="16" cy="16" r="2" fill="${INK}"/><circle cx="23" cy="16" r="2" fill="${INK}"/>`,
  // Drei Punkte untereinander (Chrome-Menü)
  menue: `<circle cx="16" cy="8" r="2" fill="${INK}"/><circle cx="16" cy="16" r="2" fill="${INK}"/><circle cx="16" cy="24" r="2" fill="${INK}"/>`,
  // Installieren (Bildschirm mit Pfeil nach unten)
  installieren: `<rect x="4" y="6" width="24" height="17" rx="2" ${S}/><path d="M12 27h8" ${S}/><path d="M16 9v9M12 14l4 4 4-4" ${S}/>`,
};

export function ICON(name, cls = '') {
  if (name === 'karten') return `<img class="gi ${cls}" src="assets/karten/rueckseite_rohstoff.png" alt="">`;
  const p = P[name]; if (!p) return '';
  return `<svg class="gi ${cls}" viewBox="0 0 32 32" aria-hidden="true">${p}</svg>`;
}
