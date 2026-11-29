// Spielregeln (nach Johannes' PDF) und Tutorial-Schritte
export const RULES_HTML = `
<h3>Ziel des Spiels</h3>
<p>Wer als Erste/r im Spiel zu zweit oder dritt <b>12</b> bzw. zu viert bis acht <b>10 Siegpunkte</b> während des eigenen Zuges erreicht, gewinnt.</p>
<table>
<tr><th>Siegpunkte</th><th></th></tr>
<tr><td>Siedlung</td><td class="sptd"><img class="spimg" src="assets/sp.png" alt=""> 1</td></tr>
<tr><td>Stadt</td><td class="sptd"><img class="spimg" src="assets/sp.png" alt=""><img class="spimg" src="assets/sp.png" alt=""> 2</td></tr>
<tr><td>Gebautes Wahrzeichen</td><td class="sptd"><img class="spimg" src="assets/sp.png" alt=""> 1 (für den Bauherrn)</td></tr>
<tr><td>Längste Handelsstraße</td><td class="sptd"><img class="spimg" src="assets/sp.png" alt=""><img class="spimg" src="assets/sp.png" alt=""> 2</td></tr>
<tr><td>Größte Piratenmacht</td><td class="sptd"><img class="spimg" src="assets/sp.png" alt=""><img class="spimg" src="assets/sp.png" alt=""> 2</td></tr>
<tr><td>Siegpunktkarte</td><td class="sptd"><img class="spimg" src="assets/sp.png" alt=""> 1 (geheim)</td></tr>
</table>

<h3>Material</h3>
<p>Pro Spieler 5 Siedlungen, 4 Städte, 15 Straßen. Dazu die Schatzkiste (Räuber), 120 Rohstoffkarten (je 24 Holz, Lehm, Wolle, Getreide, Stahl) und 34 Entwicklungskarten: 20 Piraten, 5 Siegpunktkarten, 3 Erfindung, 3 Monopol, 3 Straßenbau.</p>

<h3>Spielbeginn</h3>
<p>Reihum wird mit beiden Würfeln gewürfelt, die höchste Augensumme beginnt. Der Beginner setzt eine Siedlung auf einen freien Stadtteil und eine Straße daran. Im Uhrzeigersinn folgen alle anderen. Danach setzt jeder eine zweite Siedlung mit Straße, diesmal in umgekehrter Reihenfolge. Für die zweite Siedlung erhält man die Rohstoffe der angrenzenden Felder.</p>
<p>Die Schatzkiste startet auf den Boberger Dünen, dem einzigen Feld ohne Zahl. Sie wird immer auf die Zahl eines Feldes gestellt und verdeckt sie: Dieses Feld bringt dann keinen Ertrag.</p>

<h3>Ein Spielzug</h3>
<p><b>1. Ertrag:</b> Würfeln. Jedes Feld mit der gewürfelten Zahl bringt Erträge: pro angrenzender Siedlung 1 Karte, pro Stadt 2 Karten.</p>
<p><b>2. Handel:</b> Der Spieler am Zug darf mit allen Mitspielern tauschen (die anderen nur mit ihm, nicht untereinander). Mit dem Vorrat kann er beliebig oft <b>3 gleiche gegen 1 beliebige</b> Karte tauschen.</p>
<p>Ein Tauschangebot geht an alle. Wer möchte, sagt zu oder macht ein Gegenangebot. Der Spieler am Zug sucht sich dann aus, mit wem er tauscht.</p>
<p><b>3. Bauen:</b> Straßen, Siedlungen, Städte, Wahrzeichen bauen und Entwicklungskarten kaufen. Wer gebaut hat, darf in diesem Zug nicht mehr handeln.</p>

<h3>Sonderbauphase (ab 6 Spielern)</h3>
<p>Ab 6 Spielern dürfen nach jedem Zug alle anderen der Reihe nach noch bauen oder Entwicklungskarten kaufen, bevor der nächste Spieler würfelt. In der Sonderbauphase wird nicht gehandelt und keine Entwicklungskarte ausgespielt.</p>

<h3>Baukosten</h3>
<table>
<tr><td>Straße</td><td>Holz, Lehm</td></tr>
<tr><td>Siedlung</td><td>Holz, Lehm, Wolle, Getreide</td></tr>
<tr><td>Stadt</td><td>3 Stahl, 2 Getreide</td></tr>
<tr><td>Entwicklungskarte</td><td>Getreide, Wolle, Stahl</td></tr>
<tr><td>Wahrzeichen</td><td>2 Stahl, Getreide</td></tr>
</table>

<h3>Straßen</h3>
<p>Ein Weg ist eine Kante eines Sechsecks, auf jedem Weg liegt höchstens eine Straße. Neue Straßen schließen an eigene Siedlungen oder eigene Straßen an.</p>
<p>Man kann keinen Siedlungs- oder Wahrzeichenplatz überspringen: Erst muss dort gebaut werden, dann darf dahinter weitergebaut werden. Über eine fremde Siedlung darf man nie hinwegbauen, über eine eigene schon. Wahrzeichen sind neutral: Ist es gebaut, dürfen alle darüber hinweg bauen, egal wer es errichtet hat.</p>

<h3>Siedlung und Stadt</h3>
<p>Siedlungen stehen nur auf den vorgegebenen Stadtteilen, an die eine eigene Straße grenzt. Eine Stadt ersetzt eine eigene Siedlung und bringt doppelte Erträge.</p>

<h3>Wahrzeichen</h3>
<p>Jedes Wahrzeichen hat genau einen Platz an einer Kreuzung. Bauen darf es, wer eine eigene Straße an diesem Platz hat. Es kostet 2 Stahl und 1 Getreide, ist danach neutral und bringt dem Bauherrn 1 Siegpunkt plus eine Belohnung:</p>
<table>
<tr><th>Wahrzeichen</th><th>Belohnung</th></tr>
<tr><td>Flughafen</td><td>Wolle, Lehm</td></tr>
<tr><td>Planetarium</td><td>Stahl, Lehm</td></tr>
<tr><td>Museumsdorf Volksdorf</td><td>Entwicklungskarte</td></tr>
<tr><td>Volksparkstadion</td><td>Holz, Getreide</td></tr>
<tr><td>Leuchtturm Wittenbergen</td><td>Lehm, Getreide</td></tr>
<tr><td>Fischmarkt</td><td>Kostenlose Straße</td></tr>
<tr><td>Galopprennbahn</td><td>Holz, Wolle</td></tr>
<tr><td>Elbphilharmonie</td><td>Kostenlose Straße</td></tr>
<tr><td>Hamburger Hafen</td><td>Holz, Getreide</td></tr>
<tr><td>Dove-Elbe</td><td>Kostenlose Straße</td></tr>
<tr><td>Moorgürtel</td><td>Entwicklungskarte</td></tr>
<tr><td>Kirchwerder Wiesen</td><td>2 Entwicklungskarten</td></tr>
</table>

<h3>Entwicklungskarten</h3>
<p>Gekaufte Karten bleiben geheim. Im eigenen Zug darf man zu einem beliebigen Zeitpunkt eine Karte ausspielen, aber nicht eine, die man in diesem Zug gekauft hat.</p>
<p><b>Pirat:</b> Schatzkiste auf ein anderes Feld versetzen. Danach nimmst du einer Person mit Siedlung oder Stadt an diesem Feld eine Rohstoffkarte weg.<br>
<b>Straßenbau:</b> Sofort 2 Straßen kostenlos bauen.<br>
<b>Erfindung:</b> 2 Rohstoffe nach Wahl aus dem Vorrat nehmen.<br>
<b>Monopol:</b> Einen Rohstoff bestimmen, alle Mitspieler geben dir alle Karten davon.<br>
<b>Siegpunkt:</b> Bleibt geheim und zählt 1 Punkt. Aufgedeckt wird beim Sieg.</p>

<h3>Die 7 und die Schatzkiste</h3>
<p>Bei einer 7 gibt es keine Erträge. Wer mehr als 7 Karten hat, gibt die Hälfte ab (abgerundet, z.B. 4 von 9). Dann versetzt der Spieler die Schatzkiste auf ein anderes Feld und raubt einem Mitspieler an diesem Feld eine Karte. Solange die Schatzkiste auf einem Feld steht, bringt es keine Erträge.</p>

<h3>Die Schatzkiste auf den Boberger Dünen</h3>
<p>Die Boberger Dünen sind das einzige Feld ohne Zahl. Hier startet die Schatzkiste.</p>
<p><b>Zurück auf die Dünen:</b> Wer die Schatzkiste von einem Rohstofffeld zurück auf die Boberger Dünen stellt, nimmt sich 1 Rohstoff dieses Feldes aus dem Vorrat (solange dort noch Karten liegen).</p>
<p><b>Kein Raub auf den Dünen:</b> Steht die Schatzkiste auf den Dünen, darf man den Siedlungen dort (z.B. Lohbrügge) keine Karte wegnehmen.</p>

<h3>Längste Handelsstraße</h3>
<p>Wer zuerst einen zusammenhängenden Straßenzug aus mindestens 5 Straßen hat (Abzweigungen zählen nicht), erhält 2 Siegpunkte. Fremde Siedlungen unterbrechen den Straßenzug, Wahrzeichen und eigene Siedlungen nicht. Wer einen längeren Straßenzug baut, übernimmt die Karte.</p>

<h3>Größte Piratenmacht</h3>
<p>Wer zuerst 3 Piraten ausgespielt hat, erhält 2 Siegpunkte. Wer später mehr Piraten ausspielt, übernimmt sie.</p>

<h3>Stadtteile</h3>
<p>Jeder Siedlungsplatz zeigt ein Bauwerk aus dem Stadtteil, z.B. Eppendorf das Holthusenbad. Tippe auf einen Stadtteil, um das Bild groß zu sehen.</p>
`;

export const TUTORIAL = [
  { t: 'Moin und willkommen!', x: 'Diese kurze Einführung zeigt dir in 7 Schritten, wie das Spiel funktioniert. Du kannst sie jederzeit überspringen und später im Menü (☰) wieder aufrufen.' },
  { t: 'Das Spielbrett', x: 'Ziehe mit einem Finger, um das Brett zu verschieben, und zoome mit zwei Fingern oder den Knöpfen + und −. Tippe auf einen Stadtteil oder ein Wahrzeichen, um sein Bild zu sehen.' },
  { t: 'Startaufstellung', x: 'Zuerst würfelt jeder einmal, wer die höchste Zahl hat, beginnt. Dann setzt jeder reihum eine Siedlung auf einen leuchtenden Stadtteil und eine Straße daran, danach in umgekehrter Reihenfolge eine zweite. Die zweite Siedlung bringt sofort Rohstoffe.' },
  { t: 'Würfeln und Ernten', x: 'Zu Beginn deines Zuges tippst du auf „Würfeln“. Alle Felder mit der gewürfelten Zahl liefern Rohstoffe an angrenzende Siedlungen (1 Karte) und Städte (2 Karten). Deine Karten siehst du unten.' },
  { t: 'Handeln', x: 'Über „Handeln“ tauschst du 3 gleiche Karten gegen 1 beliebige aus dem Vorrat oder machst Mitspielern ein Angebot. Sie können zusagen oder ein Gegenangebot machen, du wählst dann aus. Achtung: Nach dem ersten Bauen darfst du in diesem Zug nicht mehr handeln.' },
  { t: 'Bauen', x: 'Wähle Straße, Siedlung, Stadt oder Wahrzeichen. Alle erlaubten Plätze leuchten auf, tippe einen an. Die Baukosten stehen immer am Rand. Wahrzeichen bringen 1 Siegpunkt und eine Belohnung, und erst wenn sie gebaut sind, darf man über ihren Platz hinweg weiterbauen.' },
  { t: 'Zug beenden und gewinnen', x: 'Mit „Zug beenden“ ist der Nächste dran (ab 6 Spielern dürfen vorher alle anderen in der Sonderbauphase noch bauen). Bei einer 7 wandert die Schatzkiste und es wird geraubt. Wer zuerst 10 Siegpunkte hat (zu zweit oder dritt 12), gewinnt. Viel Spaß in Hamburg!' },
];
