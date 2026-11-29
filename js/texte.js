// =====================================================================
//  TEXTE – Kartentexte und Wissenswertes
// =====================================================================
// Hier stehen die Texte der Entwicklungskarten und die Texte hinter dem
// kleinen Info-Punkt (i) auf Karten und Tafeln.
// Wissenswertes zu den Stadtteil-Bildern steht in places.js, die Spielregeln in rules.js.
//
// Regeln beim Ändern:
//  - Nur zwischen den Anführungszeichen '...' schreiben.
//  - Ein Apostroph im Text braucht einen Schrägstrich davor: \'
//  - t: ist die Überschrift, x: der Text.
// =====================================================================

export const DEV_NAME = { ritter: 'Pirat', sieg: 'Siegpunkt', erfindung: 'Erfindung', monopol: 'Monopol', strassenbau: 'Straßenbau' };
export const DEV_TEXT = {
  ritter: 'Versetze die Schatzkiste. Danach nimmst du einer Person, die an diesem Feld eine Siedlung oder Stadt hat, eine Rohstoffkarte weg.',
  sieg: 'Zählt 1 Siegpunkt. Bleibt geheim, bis du gewinnst.',
  erfindung: 'Nimm dir 2 Rohstoffkarten deiner Wahl aus dem Vorrat.',
  monopol: 'Bestimme einen Rohstoff. Alle Mitspieler geben dir alle Karten dieses Rohstoffs.',
  strassenbau: 'Baue sofort 2 Straßen kostenlos.',
};

// Wissenswertes zu den Kartenmotiven: der kleine Info-Punkt auf jeder Karte
export const CARD_INFO = {
  ritter: { t: 'Klaus Störtebeker', x: 'Um 1400 war Klaus Störtebeker der bekannteste Seeräuber in Nord- und Ostsee. Er gehörte zu den Vitalienbrüdern, die sich auch „Likedeeler“ nannten, „Gleichteiler“, weil sie ihre Beute gerecht teilten. Sie überfielen vor allem Handelsschiffe der Hanse. Mit Koggen wie auf dem Bild, den typischen Hanse-Schiffen, segelten sie über die Meere. 1401 stellte eine Hamburger Flotte Störtebeker vor Helgoland. Er wurde auf dem Grasbrook in Hamburg hingerichtet. Heute erinnert ein Denkmal in der HafenCity an ihn.' },
  monopol: { t: 'Die Hamburger Pfeffersäcke', x: '„Pfeffersäcke“ ist ein alter Spitzname für die reichen Hamburger Kaufleute. Gewürze wie Pfeffer waren lange sehr kostbar, und wer mit ihnen handelte, konnte ein Vermögen machen. In der Speicherstadt lagerten Kaffee, Tee, Gewürze und Teppiche. Sie wurde ab 1883 gebaut und ist der größte auf Eichenpfählen gegründete Lagerhauskomplex der Welt. Seit 2015 ist sie zusammen mit dem Kontorhausviertel UNESCO-Welterbe. Wer wie auf der Karte einen Rohstoff ganz für sich hat, besitzt ein Monopol und kann den Preis bestimmen.' },
  erfindung: { t: 'Heinrich Hertz', x: 'Heinrich Hertz wurde 1857 in Hamburg geboren. Als Physiker in Karlsruhe wies er 1886 bis 1888 als Erster nach, dass es elektromagnetische Wellen gibt. Damit legte er den Grundstein für Radio, Fernsehen, Handy und WLAN. Nach ihm ist die Einheit Hertz (Hz) benannt, die angibt, wie oft etwas pro Sekunde schwingt. In Hamburg trägt der Fernsehturm seinen Namen: Der Heinrich-Hertz-Turm ist 279 Meter hoch und wurde 1968 fertig.' },
  strassenbau: { t: 'Die Köhlbrandbrücke', x: 'Die Köhlbrandbrücke überspannt den Köhlbrand, einen Arm der Elbe mitten im Hamburger Hafen. Sie wurde 1974 eröffnet und ist mit ihren Rampen rund 3,6 Kilometer lang. Damit ist sie eine der längsten Brücken Deutschlands. Ihre Fahrbahn hängt an schräg gespannten Stahlseilen, die an zwei hohen Pylonen befestigt sind. Unter ihr fahren große Containerschiffe hindurch, und sie verbindet die Hafengebiete auf beiden Seiten. So wie die Brücke Straßen über das Wasser führt, baust du mit dieser Karte zwei Straßen auf einmal.' },
  sieg1: { t: 'Der Michel', x: 'Die Hauptkirche St. Michaelis, kurz „Michel“, ist das bekannteste Wahrzeichen Hamburgs. Ihr Turm ist 132 Meter hoch, und die Turmuhr ist die größte Kirchturmuhr Deutschlands: Jedes Zifferblatt hat 8 Meter Durchmesser. Nach einem großen Brand 1906 wurde die Kirche wieder aufgebaut. Für viele Seeleute war der Michel früher das erste Zeichen dafür, dass sie wieder zu Hause sind. Jeden Tag bläst ein Türmer vom Turm einen Choral in alle vier Himmelsrichtungen.' },
  sieg2: { t: 'Das Rathaus', x: 'Das Hamburger Rathaus wurde von 1886 bis 1897 aus Sandstein gebaut. Es hat 647 Räume und einen 112 Meter hohen Turm. Weil der Boden an der Alster weich ist, steht es auf rund 4.000 Holzpfählen aus Eiche. Hier arbeiten der Senat, also die Landesregierung, und die Bürgerschaft, das Parlament Hamburgs. Davor liegt der Rathausmarkt, auf dem Märkte und Feste stattfinden.' },
  sieg3: { t: 'Das Chilehaus', x: 'Das Chilehaus im Kontorhausviertel wurde 1922 bis 1924 nach Plänen des Architekten Fritz Höger gebaut. Der Bauherr Henry B. Sloman war durch den Handel mit Salpeter aus Chile reich geworden, daher der Name. Mit seiner spitzen Ecke sieht das Haus aus wie der Bug eines Schiffes. Für die Fassade wurden fast 5 Millionen dunkle Klinkersteine verbaut. Seit 2015 gehört es zum UNESCO-Welterbe.' },
  sieg4: { t: 'Binnenalster und Alsterschwäne', x: 'Die Alster ist ein Fluss, der mitten in Hamburg zu zwei Seen aufgestaut ist, der Binnen- und der Außenalster. Am Jungfernstieg an der Binnenalster flanierten schon vor über hundert Jahren die Hamburger. Die Alsterschwäne stehen seit Jahrhunderten unter dem Schutz der Stadt, und ein „Schwanenvater“ kümmert sich um sie. Im Winter bringt er sie in ein geschütztes Winterquartier. Ein alter Spruch sagt: Solange es Schwäne auf der Alster gibt, bleibt Hamburg eine freie Stadt.' },
  sieg5: { t: 'Der Hamburger Dom', x: 'Der Hamburger Dom ist kein Gebäude, sondern das größte Volksfest im Norden. Er findet dreimal im Jahr auf dem Heiligengeistfeld statt, als Frühlings-, Sommer- und Winterdom. Der Name kommt vom alten Mariendom: Im Mittelalter durften Händler, Gaukler und Quacksalber bei schlechtem Wetter in dieser Kirche ihre Stände aufbauen. Die Kirche wurde Anfang des 19. Jahrhunderts abgerissen, das Fest mit dem Namen „Dom“ blieb.' },
  longest: { t: 'Hamburg, Stadt des Handels', x: 'Hamburg wurde durch den Handel groß. Im Mittelalter war es eine wichtige Stadt der Hanse, eines Bundes von Kaufmannsstädten an Nord- und Ostsee. Über einen Landweg nach Lübeck kamen Waren von der Nordsee zur Ostsee, ohne dass Schiffe um ganz Dänemark segeln mussten. Auf solchen Straßen zogen Fuhrwerke mit Fässern, Kisten und Säcken. Bis heute nennt sich Hamburg „Tor zur Welt“, und sein Hafen ist der größte Deutschlands.' },
  army: { t: 'Die Vitalienbrüder', x: 'Die Vitalienbrüder waren eine Gruppe von Seeräubern um 1400. Ihr Name kommt von „Viktualien“, also Lebensmitteln: Zuerst versorgten sie die belagerte Stadt Stockholm mit Nahrung, später kaperten sie auf eigene Rechnung Handelsschiffe. Ihre bekanntesten Anführer waren Klaus Störtebeker und Gödeke Michels. Die Hanse und vor allem Hamburg schickten Kriegsschiffe gegen sie. 1401 wurden die Anführer gefangen und in Hamburg hingerichtet.' },
};
