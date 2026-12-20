# Pflege-Handbuch: Die Siedler von Hamburg

Dieses Handbuch erklärt, wie du die Web-App selbst pflegst: Werte ändern, neue Versionen veröffentlichen,
Fehler finden und notfalls zurück zur letzten guten Version. Du brauchst dafür kein Abo.

**Die App im Internet:** https://team-mulle.github.io/die-siedler-von-hamburg/

---

## 1. Das Wichtigste in Kürze

- Die App besteht nur aus Dateien (HTML, CSS, JavaScript, Bilder). Es gibt keinen Server und keine Datenbank.
- **Das Repository auf GitHub ist das Original.** Was dort auf `main` liegt, ist nach ein paar Minuten live.
- Bei jedem Hochladen prüft GitHub automatisch, ob alles funktioniert. Nur wenn die Prüfung grün ist, geht die neue Version live.
- **Nichts geht verloren.** Jede frühere Version liegt auf GitHub und lässt sich in Minuten wiederherstellen (Abschnitt 6, Ablauf D).
- Spielwerte stehen in `js/einstellungen.js`, Texte in `js/texte.js`, `js/places.js` und `js/rules.js`.
- Das App-Symbol entsteht mit `node tools/logo/run.cjs` (Server auf 8080 nötig) aus `tools/logo/logo.html`.
- Wahlregeln werden vor dem Spiel in der Wartehalle unter „Optionen“ eingeschaltet, z. B. die Sonderbauphase (seit 1.0.27, Standard aus). Die Option steht in `js/main.js` bei `opt-sbp`, die Regel selbst in `js/engine.js`.

---

## 2. Einmal einrichten (am Mac, alles kostenlos)

1. **GitHub Desktop** installieren: https://desktop.github.com – mit deinem GitHub-Konto anmelden,
   dann „Clone a repository“ → `team-mulle/die-siedler-von-hamburg`. Ordner merken, z. B. `~/Documents/GitHub/die-siedler-von-hamburg`.
2. **VS Code** installieren: https://code.visualstudio.com – dort im Menü „Datei → Ordner öffnen“ den Ordner von Schritt 1 öffnen.
   Für Deutsch: links auf das Erweiterungen-Symbol, „German Language Pack“ installieren.
3. **Node.js** installieren (Version „LTS“): https://nodejs.org – damit laufen die Prüfungen.
4. Einmalig im Terminal von VS Code (Menü „Terminal → Neues Terminal“):
   ```
   npm install --no-save playwright
   npx playwright install chromium
   ```
   Das lädt den Test-Browser für den Rauchtest.
5. **KI-Hilfe (kostenlos):** In VS Code die Erweiterung „GitHub Copilot“ installieren und mit GitHub anmelden
   (Copilot Free) – oder „Gemini Code Assist“. Beide lesen die Datei `AGENTS.md`, in der das Projekt für KI-Helfer beschrieben ist.

Für kleine Änderungen reicht auch **github.com im Browser**, sogar am iPad (Ablauf A).

---

## 3. Wo steht was?

| Datei | Was drin steht | Ändern? |
| --- | --- | --- |
| `js/einstellungen.js` | **Alle Spielwerte:** Baukosten, Figuren, Kartenanzahl, Siegpunkte zum Gewinnen, Tausch 3:1, Handlimit, Sondertafeln, Farben, Wahrzeichen-Belohnungen, Wartezeit bei Computer-Tauschangeboten (`BOT_ANGEBOT_WARTEN_S`) | Ja, dafür ist sie da |
| `js/texte.js` | Texte der Entwicklungskarten und „Wissenswertes“ hinter dem Info-Punkt (i) auf Karten und Tafeln | Ja |
| `js/places.js` | Wissenswertes hinter dem Info-Punkt (i) an den Stadtteil-Bildern (`PLACE_INFO`) und an den Wahrzeichen (`LANDMARK_INFO`); Absätze mit `\n\n` trennen. Nur geprüfte Fakten hineinschreiben (Stand 1.0.23: alle Wahrzeichen-Texte mit Quellen geprüft) | Ja |
| `js/icons.js` | Menü-Symbole im Spielstil (Regeln, Verlauf, Roboter, Pokal …) als kleine Zeichnungen; im Programm `ICON('name')` | Selten |
| `js/rules.js` | Spielregeln im Menü, die Kurz-Einführung und (seit 1.0.40) die Anleitung „Als App speichern“ für iPhone, Android, Mac und Windows (Knopf auf der Startseite, nur im Browser sichtbar; dieselben Texte druckt `tools/druck/`). Zahlen in `${...}` kommen automatisch aus `einstellungen.js`. Rohstoffe, Entwicklungskarten, Gebäude, Siegpunkte und Sondertafeln werden beim Anzeigen automatisch als Bilder dargestellt – einfach das Wort schreiben (z. B. „2 Stahl“, „Entwicklungskarte“) | Ja, Text schon; `${...}` stehen lassen |
| `js/changelog.js` | Versionsverlauf (wird von `tools/neue_version.py` ergänzt) | Selten von Hand |
| `js/engine.js` | Spielregeln als Programm (was ist erlaubt, wer bekommt was) | Nur mit Vorsicht |
| `js/main.js` | Alles, was man sieht und antippt; `VERSION` steht oben | Nur mit Vorsicht |
| `js/symbole.js` | Wie Rohstoffe, Entwicklungskarten, Gebäude und Siegpunkte als Bildchen in Texten erscheinen (Spielverlauf, Einführung, Regeln) | Selten |
| `js/feedback.js` | Feedback-Fenster und Versand per Mail (`FEEDBACK_URL`) | Selten |
| `js/entwickler.js` | Der Entwicklermodus (Abschnitt 7) | Selten |
| `js/modell3d.js` | Das drehbare 3D-Modell der Wahrzeichen | Selten |
| `js/brett3d.js` | Seit 1.0.46 (vorläufig): die 3D-Ansicht des ganzen Bretts, Knopf „3D“ über den Zoom-Knöpfen (Abschnitt 6 I) | Mit Vorsicht |
| `js/hilfen.js` | Kleine Hilfen (`$`, `LS`, `toast`) und feste Maße von Brett und Karten | Nur mit Vorsicht |
| `js/bot.js` | Wie die Computer-Gegner spielen | Mit Vorsicht |
| `js/net.js` | Verbindung zwischen Geräten | **Möglichst nicht anfassen** |
| `js/board.js` | Spielbrett, aus der Photoshop-Datei erzeugt | **Nie von Hand** |
| `assets/brett_klein.jpg` | Brettbild (2400 px, ganze Photoshop-Datei verkleinert). Ändert sich nur ein Feld, den Ausschnitt aus der PSB einsetzen statt alles neu | Selten |
| `assets/brett3d/` | Seit 1.0.46: Höhenkarte (`hoehe.png`) und Zahlenchips (`zahlen.jpg`) für die 3D-Ansicht. **Nicht von Hand**, sondern mit `python3 tools/brett3d_daten.py` aus den Kacheln erzeugen | Über das Werkzeug |
| `assets/t1/`, `assets/t2/` | Dasselbe Brett in Kacheln für scharfes Heranzoomen (t2 = volle Auflösung). Ein geändertes Feld muss auch hier rein, sonst sieht man beim Zoomen das alte | Selten |
| `sw.js` | Offline-Speicher (Liste aller Dateien) | **Nie von Hand**, wird erzeugt |
| `css/style.css` | Aussehen (Farben, Größen, Abstände). Neues steht unten mit Versionsnummer im Kommentar. Bildschirmgrößen: Hochformat `(max-width: 900px), (orientation: portrait)`, Handy quer `(orientation: landscape) and (max-height: 520px)` (dort auch Startseite nebeneinander und kompakte Fenster), alles andere ist Tablet/Laptop | Mit Vorsicht |
| `assets/` | Bilder: Brett-Kacheln, Karten, Figuren, Stadtteile, 3D-Modelle, Rohstofffelder als Sechsecke (`assets/felder/`) | Bild austauschen: ja, gleicher Name |
| `assets/logo.png`, `assets/icon-*.png` | Spieldeckel-Logo und App-Symbole. **Nicht von Hand**, sondern `tools/logo/logo.html` ändern und mit laufendem `python3 -m http.server 8080` dann `node tools/logo/run.cjs` ausführen. Die Ecken des Logos sind gleich gerundet wie die goldene Linie (Außenradius 52 = Abstand 18 + Radius 34). Ändert sich der Radius, auch `border-radius` von `.logo-word`/`.ho-logo` in `css/style.css` anpassen (Prozent: Radius ÷ 1600 bzw. ÷ 1000) | Über das Werkzeug |
| `assets/lib/`, `css/fonts.css` | Mitgelieferte Bibliotheken (3D, Mehrgeräte, QR-Code) und Schriften, siehe `assets/lib/LIESMICH.md` | Nein |
| `tools/` | Werkzeuge und Prüfungen (siehe Abschnitt 9) | Selten |
| `material/` | Gemini-Bilder, Prompts, Liste der großen Originale (`ORIGINALE.md`) | Ja |

---

## 4. Eine neue Version erstellen

Jede Änderung, die live gehen soll, bekommt eine neue Versionsnummer. Dafür gibt es ein Skript, das alles auf einmal erledigt
(Versionsnummer hochzählen, Eintrag im Versionsverlauf, Offline-Speicher neu erzeugen):

```
python3 tools/neue_version.py "Was ist neu" "Noch etwas Neues"
```

Jeder Text in Anführungszeichen wird ein Punkt im Versionsverlauf, den die Spieler in der App hinter dem (i) neben der Versionsnummer sehen.
Schreib ihn so, dass Mitspieler ihn verstehen, z. B. `"Stadt kostet jetzt 2 Stahl"`.

Danach mit GitHub Desktop hochladen (Abschnitt 6, Ablauf B, Schritte 5–6).

**Vergessen?** Kein Problem: Die automatische Prüfung merkt es (rotes Kreuz) und die alte Version bleibt online.

**Handbuch mitpflegen:** Hat sich mit der neuen Version etwas an Dateien, Abläufen oder Werkzeugen geändert, gehört das auch in dieses Handbuch und in `AGENTS.md`. Das Skript erinnert am Ende daran.

---

## 5. Die automatische Prüfung

Bei jedem Hochladen startet GitHub kostenlos einen Rechner, der zwei Prüfungen macht:

1. `tools/pruefen.mjs` – passen Versionsnummer, Versionsverlauf und Offline-Speicher zusammen? Sind die Einstellungen gültig?
   Dann spielt der Rechner 21 ganze Spiele mit 2 bis 8 Computer-Gegnern und schaut, ob keines hängen bleibt und keine Karten verloren gehen.
2. `tools/rauchtest.cjs` – öffnet die App in einem Browser (iPhone- und iPad-Größe), startet ein Spiel, öffnet Menü, Regeln und Entwicklermodus
   und meldet jede JavaScript-Fehlermeldung.

**Wo sehe ich das Ergebnis?** Auf github.com im Repository oben auf „Actions“, oder in GitHub Desktop neben der Änderung.
Grüner Haken = live. Rotes Kreuz = nicht live, du bekommst eine Mail. Klick auf den roten Lauf, dann auf den Schritt mit dem Kreuz:
Dort steht in Klartext, was nicht stimmt (Zeilen mit `FEHLER`).

**Selbst prüfen, bevor du hochlädst** (im Terminal von VS Code):
```
node tools/pruefen.mjs
```
und für den Browser-Test zwei Terminals:
```
python3 -m http.server 8080
node tools/rauchtest.cjs
```

**Großer Gerätetest** (seit 1.0.41, dauert gut 30 Minuten, nur bei größeren Änderungen am Aussehen): mit laufendem
`python3 -m http.server 8080` dann `node tools/geraetetest.cjs`. Er spielt auf rund 110 Handy- und Tablet-Profilen (hoch und quer)
und 13 Bildschirmgrößen je ein Spiel mit 6 Personen an und meldet JavaScript-Fehler, Knöpfe außerhalb des Bildschirms,
verdeckte Knöpfe und ein zu kleines Spielbrett. Nur einige Geräte: `node tools/geraetetest.cjs "iPhone SE"`. Mit `SHOTS=1` davor gibt es
Bildschirmfotos im Ordner `geraetetest-ergebnis/` (wird nicht hochgeladen). Wichtig: Der Test läuft in Chrome; Safari und Firefox werden
nur nachgeahmt (Bildschirmgröße, Touch, Kennung). Auf echten iPhones/iPads lohnt sich also trotzdem ein kurzer Blick.

**Zufallstest** (seit 1.0.45, für eine gründliche Prüfung, z. B. nachts): `node tools/zufallstest.cjs 1 5` spielt 5 ganze Spiele,
indem er wild auf Knöpfe, Fenster und das Brett tippt (Startzahl 1, eine andere Zahl gibt andere Spiele; `KLEIN=1` davor nur kleine iPhones).
`node tools/zufallstest_netz.cjs 1` macht dasselbe mit zwei Geräten (Gastgeber und Handy) und prüft, ob beide denselben Spielverlauf zeigen.
Gemeldet werden JavaScript-Fehler und Stillstand (dann liegt ein Bild `stillstand_….png` im Ordner). Ein Stillstand kann auch am Test liegen,
etwa wenn er lange zufällig die falschen Karten wählt – das Bild zeigt es.

---

## 6. Abläufe

### A. Eine Zahl oder einen Text ändern (5 Minuten, geht auch am iPad)

1. Auf github.com das Repository öffnen, dann `js/einstellungen.js` (oder `js/texte.js`, `js/places.js`, `js/rules.js`).
2. Auf das Stift-Symbol tippen, Wert ändern.
3. Dann `js/main.js` öffnen und oben bei `const VERSION = '1.0.18'` (Beispiel, steht dort die aktuelle Nummer) die letzte Zahl um eins erhöhen.
4. `js/changelog.js` öffnen und unter `export const CHANGELOG = [` eine Zeile einfügen, nach dem Muster der anderen:
   `{ v: '1.0.19', d: '2026-12-01 18:30', items: ['Stadt kostet jetzt 2 Stahl'] },`
5. Jeweils unten „Commit changes“. Die Prüfung erzeugt den Offline-Speicher dann selbst neu.
6. 3–5 Minuten warten, App schließen und neu öffnen. Sie holt sich die neue Version selbst.

Am Mac ist Ablauf B bequemer, weil `tools/neue_version.py` Schritte 3–4 übernimmt.

### B. Eine größere Änderung (am Mac)

1. GitHub Desktop: „Fetch origin“ bzw. „Pull origin“, damit du den neuesten Stand hast.
2. In VS Code ändern.
3. Ausprobieren: im Terminal `python3 -m http.server 8080`, dann im Browser http://localhost:8080 öffnen.
   Mit dem Entwicklermodus (Abschnitt 7) kommst du schnell in die passende Spielsituation.
4. `python3 tools/neue_version.py "Was ist neu"` und `node tools/pruefen.mjs`.
5. GitHub Desktop: links unten eine kurze Beschreibung eintippen, „Commit to main“.
6. „Push origin“. Nach 3–5 Minuten ist die Version live, wenn die Prüfung grün ist.
7. Auf iPad und iPhone kurz ansehen.

### C. Einem gemeldeten Fehler nachgehen

1. Feedback-Mail lesen (kommt über Formspree). Darin stehen automatisch Version, Gerät, Bildschirm, Spieler und die letzten Fehlermeldungen der App.
   Hat die Person „Spielstand mitschicken“ angehakt, steht der ganze Spielstand mit in der Mail.
2. Lässt sich der Fehler nachstellen? Am besten den Spielstand vom betroffenen Gerät holen:
   aus der Feedback-Mail (Feld „Spielstand zum Laden“) oder vom Gerät über Entwicklermodus → „Spielstand kopieren“.
   Am Mac im Entwicklermodus einfügen und laden.
3. Am iPad die Fehlermeldungen sehen: iPad per Kabel an den Mac, auf dem iPad „Einstellungen → Apps → Safari → Erweitert → Web-Inspektor“ an,
   am Mac in Safari „Entwickler → (dein iPad) → Siedler“. Fehler stehen rot in der „Konsole“.
4. Mit der KI deiner Wahl besprechen: `AGENTS.md`, die betroffene Datei und die Fehlermeldung mitgeben.
5. Weiter wie bei Ablauf B.

### D. Etwas ist kaputt: zurück zur letzten guten Version

1. GitHub Desktop, Reiter „History“, die fehlerhafte Änderung anklicken.
2. Rechtsklick → „Revert Changes in Commit“, dann „Push origin“.
3. Nach wenigen Minuten läuft wieder die vorige Version. Danach in Ruhe den Fehler suchen.

Am Browser geht es auch: auf github.com die Änderung unter „Commits“ öffnen. Einen „Revert“-Knopf gibt es dort nur bei Pull Requests;
im Zweifel GitHub Desktop nehmen.

### E. Eine Karte oder Grafik austauschen

- **Einfach:** neues Bild mit genau gleichem Namen und gleicher Größe in `assets/…` ablegen, dann Ablauf B.
- **Kartenbilder neu erzeugen:** siehe `tools/karten/LIESMICH.md`.

### F. Fehler und Ideen sammeln (Merkliste auf GitHub)

Damit nichts verloren geht, sammelst du Fehler und Ideen als „Issues“ im Repository. Das ist eine kostenlose To-do-Liste direkt neben dem Code.

1. Auf github.com das Repository öffnen, Reiter „Issues“, dann „New issue“.
2. Vorlage „Fehler“ oder „Idee“ wählen und ausfüllen. Bei Fehlern die Felder aus der Feedback-Mail mit hineinkopieren.
3. Wenn du die Änderung machst, schreibe in die Commit-Beschreibung `fixes #12` (mit der Nummer des Issues; GitHub versteht dafür nur englische Wörter wie fixes oder closes). Dann schließt GitHub das Issue von selbst.
4. Einer KI kannst du einfach den Text des Issues mitgeben, zusammen mit `AGENTS.md`.

Die Vorlagen liegen in `.github/ISSUE_TEMPLATE/` und lassen sich dort anpassen.

### G. Damit das Spiel auf iPad und iPhone flüssig bleibt (seit 1.0.36)

- Das Brett besteht aus drei übereinanderliegenden Ebenen: unten `#svg` (Brettbild, Rand, Zahlen), darüber `#svg-glow` (Leuchten nach dem Würfeln), oben `#svg-oben` (Straßen, Figuren, Ziele). So muss beim Pulsieren nicht das ganze Brett neu gemalt werden.
- Seit 1.0.44 zeigt das Brett nie mehr als den Pergament-Hintergrund (`BG` in hilfen.js): Beim Herauszoomen und beim Knopf ⤢ wird der Ausschnitt notfalls passend verkleinert, damit keine Ränder zu sehen sind (`clampV()` in main.js). Dafür ist der Hintergrund `assets/umgebung.jpg` seit 1.0.44 größer, so passt der ganze Tisch auch auf dem iPhone hochkant. Wer das Bild austauscht, muss `BG` in `js/hilfen.js` und `tools/rand_einbacken.py` mitändern.
- Beim Verschieben und Zoomen wird das Bild sofort mitbewegt (`#pan`) und in jedem Bild neu gezeichnet (seit 1.0.37, vorher erst beim Loslassen: das ließ leere Stellen). Scharfe Kacheln laden schon während der Bewegung.
- Der weiche Übergang vom Brett in die Umgebung ist seit 1.0.37 fest in `assets/brett_klein.jpg`, `assets/t1/` und `assets/t2/` eingebacken (`tools/rand_einbacken.py`, Merkzettel `tools/rand_eingebacken.txt`). Neue Brettbilder aus der Photoshop-Datei danach einmal mit `python3 tools/rand_einbacken.py --ja` behandeln. Ein ausgebessertes Feld in der Mitte (wie die Lehm-6 oder der Kirchwerder-Grundriss in 1.0.38) braucht das nicht.
- Ein Wahrzeichen tauschen (Beispiel Kirchwerder Wiesen V2, 1.0.38): Grundriss mit `tools/psbausschnitt.py` aus der PSB holen und mit `tools/brett_einsetzen.py` einsetzen; Infobild `assets/wahrzeichen/<name>.jpg` (Brettausschnitt ohne Sechseck-Linien); Umriss `assets/figuren/umriss_<name>.png` und dessen Maße in `LM_UMRISS`/`LM_OUT` (`js/hilfen.js`) und `tools/wahrzeichen/lmman.json`; 3D-Modell `assets/modelle/<name>.stl` (auf 24 000 Dreiecke verkleinert); Bronze-Figur `assets/figuren/<name>.png` (mit `tools/wahrzeichen/render2.html`, Blick 60°, Maße in `LM_FIG`).
- Neue Dauer-Animationen (`infinite`) am besten nur in der oberen Ebene; keine SVG-Masken oder Filter über das ganze Brett legen, das bremst Safari stark.

### I. Die 3D-Ansicht des Bretts (vorläufig, seit 1.0.46)

- Der Knopf **3D** über den Zoom-Knöpfen schaltet um, **2D** wieder zurück. Das Gerät merkt sich die Wahl (`svh-3d`). Ohne Knopfdruck ändert sich am Spiel nichts, die 3D-Dateien werden dann gar nicht geladen.
- Bedienen: ein Finger verschiebt, zwei Finger zoomen und drehen, zwei Finger gemeinsam hoch/runter neigen das Brett (wie Google Maps). Am Mac: Maus ziehen verschiebt, rechte Maustaste (oder Umschalttaste) dreht und neigt, Mausrad zoomt. Knopf ⤢: zurück zur Draufsicht, nochmal: wieder schräg.
- So funktioniert es: Das Brettbild liegt auf einer Geländefläche. Die Höhen kommen aus `assets/brett3d/hoehe.png` (Felder erhaben, Wege tiefer, Medaillons und Namensbänder als flache Plaketten, Relief aus der Helligkeit). Weil jede Stelle ihre Farbe aus dem Bild an derselben Stelle bekommt, sieht das Brett von genau oben aus wie in 2D. Die Zahlen schweben als Plättchen (`assets/brett3d/zahlen.jpg`).
- Figuren, Straßen, Ziele und das Leuchten liest `sync()` in `js/brett3d.js` aus den 2D-Ebenen. Neue Dinge auf dem Brett also wie bisher in 2D einbauen, die 3D-Ansicht übernimmt sie (Bilder in `#l-pieces` stehen als Figuren auf, Straßen liegen flach). Antippen geht an dieselbe Stelle wie in 2D (`onBoardTap`).
- Ändert sich das Brettbild (neue Kacheln), danach `python3 tools/brett3d_daten.py` laufen lassen (braucht `pip3 install numpy scipy pillow`; mit `--bild` entsteht ein Prüfbild).
- Speicher und Akku: Es wird nur gezeichnet, wenn sich etwas bewegt; scharfe Kacheln nur für die Nähe und höchstens 7 gleichzeitig (`CAP`); die Seitenteile (Lager, Vorrat, Wahrzeichen-Liste) gibt es nur in 2D.
- Wieder ganz entfernen: In `js/main.js` den Knopf `z3d` und `toggle3d` herausnehmen (oder einfach die Version zurücknehmen, Abschnitt 6 D).

### H. Fenster (Spielregeln, Menü, Karten …)

- Alle Fenster entstehen über `modal()` in `js/main.js`. Das Schließen-Kreuz sitzt dort in einer Leiste ohne Höhe (`.xbar`), die beim Scrollen oben klebt (`position: sticky` in `css/style.css`). So bleibt das Kreuz seit 1.0.43 auch ganz unten in den Spielregeln sichtbar.
- Neue Fenster also immer mit `modal(...)` bauen, dann haben sie das mitwandernde Kreuz automatisch. Fenster ohne Kreuz (z. B. Karten abgeben) bekommen `{ noClose: true }`.

---

## 7. Der Entwicklermodus

Zum Testen, ohne ein halbes Spiel zu spielen.

- **Einschalten:** 5-mal schnell auf „Version …“ tippen (auf dem Startbildschirm oder unten im Menü). Genauso wieder aus.
- Danach gibt es im Menü (☰) und auf dem Startbildschirm den Knopf **🛠 Entwicklermodus**.

| Knopf | Was er macht |
| --- | --- |
| +5 von jedem Rohstoff | Die gewählte Person bekommt 5 Karten von jedem Rohstoff aus dem Vorrat |
| Entwicklungskarte geben | Die gewählte Karte wandert aus dem Stapel zur Person und ist sofort spielbar |
| Nächsten Wurf festlegen | Der nächste Wurf (auch von Computer-Gegnern) zeigt die gewählte Zahl |
| Spielstand kopieren | Kopiert das ganze Spiel als Text, z. B. um einen Fehler nachzustellen |
| Spielstand laden | Lädt einen kopierten Spielstand; alle Plätze werden an diesem Gerät gespielt |
| Offline-Speicher leeren | Löscht alle gespeicherten Dateien der App und lädt neu. Hilft, wenn ein Gerät eine alte Version zeigt |

Jede Änderung am Spiel steht mit 🛠 im Spielverlauf. Spielwerte ändern geht nur am Gerät des Gastgebers.

**Ältere Version ausprobieren (seit 1.0.25):** Im Entwicklermodus steht im Versionsverlauf (das „i“ neben der Versionsnummer) bei allen älteren Versionen (ab 1.0.0) der Knopf **„Diese Version ausprobieren“**. Die alte Version öffnet sich unter `…/v/<Version>/`, oben steht „Testversion … · zur aktuellen Version“. Sie hat ihren **eigenen Speicher**: Dein echtes Spiel, deine Einstellungen und der Offline-Speicher der aktuellen Version bleiben unberührt. Einen Spielstand kannst du über „Spielstand kopieren“ / „Spielstand laden“ mitnehmen. Die alten Versionen legt die automatische Veröffentlichung selbst ab (`tools/alte_versionen.py`), du musst dafür nichts tun. Platz sparen: Große Dateien (Bilder, Skripte) liegen nur einmal auf der Seite und werden von allen Versionen gemeinsam genutzt (Ordner `_dateien/`). Alle Versionen zusammen brauchen so etwa 110 MB von 1 GB, die GitHub Pages erlaubt. Wird es einmal knapp: im Workflow hinter `alte_versionen.py _site` eine Zahl schreiben (z. B. `10`), dann werden nur so viele alte Versionen abgelegt. Die frühen Stände 1.0.0 bis 1.0.6 hatten noch keine Nummer im Commit; sie werden über die Uhrzeit im Versionsverlauf zugeordnet.

---

## 8. Häufige Probleme

| Problem | Lösung |
| --- | --- |
| Ein Gerät zeigt noch die alte Version | App ganz schließen und neu öffnen. Hilft das nicht: Entwicklermodus → „Offline-Speicher leeren“ |
| Prüfung rot: „sw.js gehört zur aktuellen Version“ | `python3 tools/mksw.py` ausführen und hochladen – oder einfach `tools/neue_version.py` benutzen |
| Prüfung rot: „Versionsverlauf beginnt mit der aktuellen Version“ | In `js/changelog.js` fehlt oben der Eintrag für die neue `VERSION` |
| App startet nicht mehr (leerer Bildschirm) | Meist fehlt ein Komma, eine Klammer oder ein Anführungszeichen in der zuletzt geänderten Datei. Ablauf D, dann die Änderung noch einmal sorgfältig machen |
| Apostroph im Text bricht etwas | In Texten mit `'...'` braucht ein Apostroph einen Schrägstrich davor: `\'` |
| Mehrgeräte-Spiel verbindet nicht | Die Vermittlungsdienste sind kostenlos und ohne Garantie (Abschnitt 10). Ein Gerät für alle geht immer |
| Deploy rot mit „Pages“-Fehler | Auf github.com: Settings → Pages → „Source“ muss auf „GitHub Actions“ stehen |
| Deploy rot mit „Deployment failed, try again later“ oder „No artifacts named github-pages“ | Kurze Störung bei GitHub. Seit 2.12.2026 versucht der Ablauf es nach 45 Sekunden selbst ein zweites Mal; nur wenn auch das scheitert, kommt eine rote Mail. Auf github.com unter „Actions“ den Lauf öffnen und „Re-run all jobs“ tippen (nicht nur die fehlgeschlagenen, sonst meldet GitHub „Multiple artifacts“) |

---

## 9. Werkzeuge in `tools/`

| Datei | Wofür |
| --- | --- |
| `neue_version.py` | Neue Version erstellen (Abschnitt 4) |
| `mksw.py` | Offline-Speicher `sw.js` neu erzeugen |
| `alte_versionen.py` | Legt beim Veröffentlichen alle älteren Versionen nach `v/<Version>/` (eigener Speicher, Hinweisleiste, große Dateien gemeinsam in `_dateien/`). Läuft automatisch |
| `pruefen.mjs` | Prüfung ohne Browser (Abschnitt 5) |
| `rauchtest.cjs` | Prüfung im Browser (Abschnitt 5) |
| `geraetetest.cjs` | Seit 1.0.41: großer Layout- und Fehlertest auf allen Geräteprofilen (Abschnitt 5) |
| `zufallstest.cjs`, `zufallstest_netz.cjs` | Seit 1.0.45: ganze Spiele mit zufälligem Tippen, an einem bzw. zwei Geräten (Abschnitt 5) |
| `botsim.mjs`, `simulate.mjs`, `zahlensim.mjs` | Viele Spiele simulieren, Zahlenverteilung auswerten (`node tools/zahlensim.mjs`) |
| `uitest*.cjs`, `nettest.cjs` | Ältere Einzeltests aus den Feedback-Runden, teilweise mit Bildschirmfotos |
| `psbscan.py`, `psbext.py`, `geometry.py`, `board_raw.json`, `crop.json` | Spielbrett aus der Photoshop-Datei auslesen und `js/board.js` erzeugen |
| `psbausschnitt.py`, `brett_einsetzen.py` | Seit 1.0.38: einen Ausschnitt aus der Photoshop-Datei holen (mit Schritt 8 auch als Übersicht, um zwei Fassungen zu vergleichen) und ihn in `brett_klein.jpg` und die Kacheln `t1`/`t2` einsetzen. So kam der neue Kirchwerder-Grundriss aus `Die Siedler von Hamburg_V3.psb` ins Spiel |
| `karten/` | Kartengenerator (siehe `karten/LIESMICH.md`) |
| `wahrzeichen/`, `figuren_render.html` | 3D-Bilder der Wahrzeichen und Spielfiguren rendern |
| `brett3d_daten.py` | Seit 1.0.46: Höhenkarte und Zahlenchips für die 3D-Ansicht aus den Brett-Kacheln (Abschnitt 6 I) |
| `rand_einbacken.py` | Backt den Übergang vom Brett in die Umgebung in Brettbild und Kacheln ein (nur einmal pro frischem Brett, siehe Abschnitt G) |
| `druck/` | Seit 1.0.40: Druckblatt „Online spielen und als App speichern“ (Seite 4 der gedruckten Spielanleitung). Die Texte kommen aus `js/rules.js` (`ONLINE_ARTEN`, `ALS_APP`, `ALS_APP_TIPPS`), also gleich wie in der App. PDF neu machen: `python3 -m http.server 8080`, dann `node tools/druck/run.cjs online.pdf`. Ändert sich ein Browser-Menü, nur `rules.js` anpassen und das PDF neu erzeugen |
| `kartenrueckseiten.py`, `glowmaske.py`, `fix86.py` | Einzelne Grafiken erzeugen bzw. korrigieren (`glowmaske.py` erzeugt seit 1.0.36 `assets/glowmaske_alpha.png`, die Maske fürs Leuchten der gewürfelten Felder) (`fix86.py` ist seit 1.0.30 überholt: die Lehm-6 unten rechts stammt jetzt aus der Photoshop-Datei V2) |

---

## 10. Fremde Dienste und Kosten

Alles läuft heute für **0 €**. Bibliotheken (3D, Mehrgeräte, QR-Code) und Schriften liefert die App seit 1.0.19 selbst mit (`assets/lib/`), sie hängt also nicht mehr an unpkg.com oder Google Fonts.

| Dienst | Wofür | Wenn er ausfällt |
| --- | --- | --- |
| GitHub (Repository, Pages, Actions) | Code, Veröffentlichung, Prüfung | App nicht erreichbar; installierte Apps laufen offline weiter |
| Codeberg (freiwillig) | Zweite Sicherung des Repositorys (Abschnitt 11) | Nur die Sicherung fehlt |
| PeerJS-Server (in `js/net.js`) | Geräte finden sich über den Raumcode | Kein Mehrgeräte-Spiel |
| MQTT-Vermittler shiftr.io (Port 443), emqx, hivemq, mosquitto (in `js/net.js`) | Ausweichweg, wenn sich Geräte nicht direkt erreichen (Mobilfunk, getrennte oder strenge Netze). Gastgeber und Mitspieler nutzen alle gleichzeitig und treffen sich so immer. Kommt über die direkte Leitung nichts an, wechselt ein Gerät nach 4 Sekunden selbst dorthin. Wenn es hakt: auf dem betroffenen Gerät Feedback schicken, darin steht unter „Verbindung“, welche Wege geklappt haben. Einen TURN-Server gibt es nicht mehr (der kostenlose openrelay.metered.ca ist seit Ende 2026 abgeschaltet) | Nur der Ausweichweg fehlt |
| Formspree (`FEEDBACK_URL` in `js/feedback.js`) | Feedback per Mail, 50 Nachrichten im Monat frei | Feedback bleibt nur auf dem Gerät |

---

## 11. Sicherungen

- **Code:** GitHub + dein Klon auf dem Mac (GitHub Desktop) + Time Machine.
- **Spiegel auf Codeberg** (falls das GitHub-Konto einmal gesperrt wird): Der Ablauf `.github/workflows/spiegel.yml`
  kopiert das Repository bei jedem Hochladen und jeden Montag nach https://codeberg.org. Er tut nichts, bis du ihn einmal einrichtest:
  1. Auf codeberg.org ein kostenloses Konto anlegen und ein **leeres** Repository `die-siedler-von-hamburg` erstellen (ohne README).
  2. Auf Codeberg: Profilbild → Einstellungen → Anwendungen → „Zugangstoken erstellen“, Berechtigung „repository: Lesen und Schreiben“. Den Schlüssel kopieren.
  3. Auf GitHub im Repository: Settings → Secrets and variables → Actions.
     Unter „Secrets“ ein neues Secret `CODEBERG_TOKEN` mit dem Schlüssel, unter „Variables“ eine Variable `CODEBERG_USER` mit deinem Codeberg-Namen.
  4. Auf GitHub unter „Actions“ → „Spiegel nach Codeberg“ → „Run workflow“. Nach einer Minute ist alles auf Codeberg.
- **Große Originale** (Photoshop-Datei, STL, Fotos): siehe `material/ORIGINALE.md`. Auf externe Festplatte und in einen Cloud-Speicher.
- **Notfall-Veröffentlichung ohne GitHub:** Die App ist nur ein Ordner mit Dateien. Bei https://app.netlify.com/drop
  den ganzen Ordner ins Browserfenster ziehen, fertig ist eine neue Adresse.
