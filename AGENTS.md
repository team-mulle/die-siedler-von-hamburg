# Anleitung für KI-Helfer (Copilot, Gemini, Claude, ChatGPT …)

Projekt: „Die Siedler von Hamburg“, eine Hamburg-Variante eines Siedler-Brettspiels als Web-App (PWA) für iPad und iPhone.
Der Besitzer ist kein Profi-Entwickler und schreibt Deutsch. **Antworte auf Deutsch, in einfacher Sprache,
erkläre kurz das Warum und ändere so wenig wie möglich.** Das Pflege-Handbuch für Menschen ist `PFLEGE.md`.

## Aufbau

- Reines HTML/CSS/JavaScript (ES-Module), **kein Build-Schritt, kein Framework, kein npm-Paket zur Laufzeit.**
  Bitte so lassen: keine Frameworks, keine Bundler, kein TypeScript einführen.
- Gehostet auf GitHub Pages; Veröffentlichung über `.github/workflows/pruefung.yml` (Prüfung, dann Deploy).
- `index.html` lädt `js/main.js`. Bibliotheken (three.js per importmap, PeerJS, MQTT, QR-Code) und Schriften (`css/fonts.css`) liegen in `assets/lib/` (siehe `assets/lib/LIESMICH.md`); nichts von CDNs laden.

| Datei | Inhalt |
| --- | --- |
| `js/einstellungen.js` | Alle Spielwerte (Kosten, Limits, Kartenzahlen, Ziele, Farben, Wahrzeichen). Werte hier ändern, nicht in engine.js |
| `js/engine.js` | Spiellogik, reine Funktionen ohne DOM. `newGame`, `apply(state, seat, action)`, `legal`. Exportiert die Einstellungen weiter |
| `js/main.js` | Oberfläche (Brett, Hand, Dialoge, Lobby). `VERSION` oben. Gastgeber hält den Zustand (`app.state`), `runAction` wendet Aktionen an, `syncAll` verteilt. Exportiert `app`, `modal`, `render` usw. für die Teil-Dateien |
| `js/hilfen.js` | `$`, `esc`, `LS`, `toast`, Bildpfade (`CARD_RES`, `TAFEL` …) und feste Maße (Brett, Wahrzeichen-Figuren). Ohne Spielzustand |
| `js/symbole.js` | Einheitliche Symbolik: `resChips`, `BI`, `DEV_ICON`, `DEV_CHIP`, `withBuildIcons`, `logHTML` (2. Argument Farbe: „würfelt N“ wird zum Würfel `dieChip` in Spielerfarbe, Farbe über `rollColor(l)` in main.js), `rulesWith*` |
| `js/feedback.js`, `js/entwickler.js`, `js/modell3d.js` | Feedback-Dialog und Versand, Entwicklermodus, 3D-Ansicht der Wahrzeichen. feedback.js und entwickler.js importieren `app`, `modal` … aus main.js (Kreis-Import, funktioniert, weil sie erst beim Antippen laufen; auf oberster Ebene dort nichts aus main.js aufrufen) |
| `js/net.js` | Mehrgeräte (PeerJS/WebRTC, MQTT-Ausweichweg). Heikel, nur mit gutem Grund ändern. Seit 1.0.31: Gastgeber abonniert alle `BROKERS` (erster über Port 443), Mitspieler nimmt den ersten erreichbaren; kein TURN mehr (openrelay tot). `hello` und `sync` tragen die Version (`v`); bei Abweichung Toast beim Gastgeber bzw. `versionHint()` beim Mitspieler. Seit 1.0.32: direkte Leitung zählt erst, wenn Daten ankommen (`directOk`), sonst nach 4 s Vermittler; Mitspieler nutzt dann alle Vermittler und nimmt den, über den der Gastgeber antwortet; Gastgeber startet Vermittler sofort und antwortet auf ein Hallo über den Vermittler immer dort. `NETZLOG` (Verbindungsschritte) geht mit dem Feedback mit. Testschalter in der Adresse: `?relay`, `?nopeer`, `?nobroker=0,2`, `?taub` |
| `js/bot.js` | Computer-Gegner (`botAct`, `botFallback`) |
| `js/texte.js`, `js/places.js`, `js/rules.js` | Texte (`places.js`: `PLACE_INFO` Stadtteile, `LANDMARK_INFO` Wahrzeichen); `rules.js` nutzt Template-Strings mit Werten aus `einstellungen.js` |
| `js/rules.js` (1.0.40) | `ALS_APP_HTML` = Anleitung „Als App speichern“ (Startseiten-Knopf `#alsapp` nur ohne Standalone, `istApp()`/`alsAppDialog()` in main.js; auch am Ende der Spielregeln). Daten `ONLINE_ARTEN`/`ALS_APP`/`ALS_APP_TIPPS` nutzt auch `tools/druck/online.html` + `run.cjs` (Druckblatt = Seite 4 des Infoblatts 05). Browser-Knöpfe als Symbole `ICON('teilen'|'mehr'|'menue'|'homeplus'|'installieren', 'knopf')` |
| `js/icons.js` | Menü-/Oberflächen-Symbole als Inline-SVG im Spielstil: `ICON(name)`. Keine Emojis in der Oberfläche |
| `tools/logo/` | `logo.html` (SVG) + `run.cjs` erzeugen `assets/logo.png` und `assets/icon-*.png` – Logo/Symbole nur dort ändern. App-Symbole haben Rand (viewBox in run.cjs), das maskierbare viel Rand für Android. Seit 1.0.39 sind Außenecke (rx 52) und Rahmenlinien (rx 34 bei 18, rx 20 bei 32) gleich gerundet; CSS-`border-radius` des Logos in Prozent (3.25% / 5.2%) |
| `js/changelog.js` | Versionsverlauf, neueste Version zuerst |
| `js/board.js` | Generiert aus der Photoshop-Datei – nie von Hand ändern. Brettbild `assets/brett_klein.jpg` = ganze PSB (11811 px) auf 2400 px; Lehm-6 unten rechts seit 1.0.30 aus PSB V2 (`fix86.py` überholt). Beim Heranzoomen kommen die Kacheln `assets/t1/` (4×4, halbe Auflösung) und `assets/t2/` (8×8, volle Auflösung); ändert sich etwas im Brett, auch dort einsetzen (seit 1.0.35 Lehm-6 in t1/22,23 und t2/45,46,55,56; seit 1.0.38 Kirchwerder-Grundriss V2 aus `Die Siedler von Hamburg_V3.psb` in t1/22,32 und t2/55,65, Werkzeuge `tools/psbausschnitt.py` + `tools/brett_einsetzen.py`). Zum Wahrzeichen gehören außerdem `assets/wahrzeichen/<name>.jpg`, `assets/figuren/<name>.png` + `umriss_<name>.png` (Maße `LM_FIG`/`LM_UMRISS`/`LM_OUT` in hilfen.js) und `assets/modelle/<name>.stl` |
| `sw.js` | Service Worker, generiert mit `python3 tools/mksw.py` – nie von Hand ändern |
| `tools/alte_versionen.py` | Beim Deploy (Workflow, `fetch-depth: 0`): alle älteren Versionen aus der Git-Geschichte nach `_site/v/<Version>/` + `v/versionen.json` (optional Anzahl als 2. Argument); Commit-Titel müssen mit „Version X.Y.Z“ beginnen, Stände vor 1.0.7 werden per Uhrzeit aus changelog.js zugeordnet. Dateien ab 20 KB liegen nur einmal (gleich wie aktuell: `../../<pfad>`, sonst `_dateien/<sha1>`); ein eigener `v/<V>/sw.js` (ohne Cache) leitet um, `index.html` startet die Module erst, wenn er steuert. Testversionen bekommen localStorage-Vorsilbe `svh-test-<V>:`. Commits ohne App-Änderung nicht mit „Version“ beginnen. Knopf nur im Entwicklermodus (`changelogDialog`) |

## Regeln für Änderungen

1. Jede veröffentlichte Änderung braucht eine neue Version: `python3 tools/neue_version.py "Text für Spieler"`.
   Das erhöht `VERSION` in `js/main.js`, ergänzt `js/changelog.js` (deutsche Zeit) und erzeugt `sw.js` neu (Cache-Name = `siedler-hh-<VERSION>`).
2. Neue Dateien in `js/`, `css/` oder `assets/` landen nur über `tools/mksw.py` im Offline-Speicher.
3. Vor dem Hochladen: `node tools/pruefen.mjs` (Konsistenz + 21 Bot-Spiele) und mit `python3 -m http.server 8080` dann `node tools/rauchtest.cjs` (Playwright).
4. Neue Regel oder Einstellung: Wert in `einstellungen.js`, Logik in `engine.js`, Text in `rules.js` (mit `${...}`), ggf. Prüfung in `tools/pruefen.mjs`.
5. Einheitliche Symbolik: Rohstoffe immer als Kartenbild (`resChips`), Entwicklungskarten als Rückseite (`DEV_CHIP`) bzw. einzeln mit ihrem Kartenbild (`DEV_ICON`), Gebäude mit `BI(k)` (Wörter wie Straße/Siedlung/Stadt/Wahrzeichen werden per `withBuildIcons` automatisch bebildert), Rohstofffelder als Sechseck `assets/felder/<rohstoff>.png`, Menü-Symbole mit `ICON(name)`, Siegpunkte mit `assets/sp.png`. In den Regeln erledigen das `rulesWithSymbols`, `rulesWithCards` und `rulesWithVP` in symbole.js, in Spielverlauf und Einführung `logHTML`.
6. Texte für Spieler auf Deutsch, Du-Form, kurze Sätze. Rohstoffe heißen Holz, Lehm, Wolle, Getreide, Stahl (nicht Erz). Der Räuber heißt Schatzkiste, der Ritter Pirat, die Wüste Boberger Dünen.
7. Spielzustand ist JSON-serialisierbar und wird über das Netz verschickt; keine Funktionen oder Klassen in den Zustand legen.
8. Der Entwicklermodus (5-mal auf die Versionsnummer tippen) gibt Rohstoffe, Karten, feste Würfe und kann Spielstände laden – nützlich zum Nachstellen von Fehlern.
9. Mit jeder Version `PFLEGE.md` und diese Datei prüfen und mitändern, wenn sich Dateien, Abläufe oder Werkzeuge geändert haben (Wunsch des Besitzers).

Mehrgeräte-Ablauf (seit 1.0.22): Ist eine Person, auf die das Spiel wartet, über 20 s offline, zeigt der Gastgeber `#offline` (`offlineNotice()` in main.js); „Computer spielt für …“ setzt `device = 'bot'` und merkt `awayFrom`, beim nächsten `hello` des Geräts wird zurückgetauscht. Sonderbauphase überspringt Personen ohne Baumöglichkeit (`canSbp` in engine.js). Seit 1.0.27 ist sie ein Schalter in der Wartehalle (`L.opts.sbp`, Standard aus; `newGame` bekommt `sbp`, ohne Angabe gilt weiter `SBP_FROM`). Handeln nach dem Bauen ist erlaubt (Regel entfernt, `s.hasBuilt` nutzt nur noch der Computer-Gegner). Zuganfang am gemeinsamen Gerät: `handover()` zeigt neue Rohstoffe und Neuigkeiten (`newsEvents`, `newsItem`) mit; der Tipp auf „Meine Karten zeigen“ markiert alles als gesehen, danach kommen keine weiteren Fenster. Erscheint der Sichtschutz, entfernt `handover()` noch offene `.news`/`.newcards` der vorigen Person (seit 1.0.42). `notify()` meldet per Toast auch Bauen (Straße, Siedlung, Stadt) von Personen, die nicht an diesem Gerät sitzen.

Layout: Hochformat, Tablet und ein eigenes Querformat fürs Handy (`@media (orientation: landscape) and (max-height: 520px)` in `css/style.css`); dort stehen die Handkarten als Spalte, die Knöpfe daneben (`#hand` als Grid). Der Sichtschutz beim Weitergeben ist `handover()` in main.js (Pergament-Karte `.ho-card`). Seit 1.0.26 im Handy-Querformat: Startseite als Raster (`.title-card.start`), Fenster kompakt (`.modal …`), Baukosten standardmäßig zu; im Hochformat (Media-Query `(orientation: portrait), (max-width: 900px) and (min-height: 521px)`, nie fürs Handy-Querformat, sonst fehlt dort das Spielfeld wie in 1.0.27) `#game, #game.costs-closed` mit `minmax(0, 1fr)`, damit nichts die Seite verbreitert (sonst schob der lange Kopfzeilentext in der Sonderbauphase „Fertig“ aus dem Bild). Meldungen (`#toast`) rutschen bei offenem Fenster nach unten. Grundansicht des Bretts: `app.ui.resetView` (auch beim ersten Aufbau); auf breiten Bildschirmen zeigt sie Lager und Wahrzeichen-Liste ganz.

Geschwindigkeit (seit 1.0.36): Brett = drei SVGs in `#pan` (`#svg` Untergrund/Brett/Rand/Chips/`l-hexhit`, `#svg-glow` nur `l-flash` mit CSS-Maske `assets/glowmaske_alpha.png`, Lage per `--gm-x/-y/-s` in `apply()`, `#svg-oben` Spots/Straßen/Figuren/Ziele, `pointer-events` nur auf den Gruppen). Gesten in `setupBoard()` bewegen `#pan` per CSS-Transform (`preview()`) und ziehen per `requestAnimationFrame` einmal pro Bild die viewBox aller drei SVGs nach (`apply(true)`; 1.0.36 tat das erst beim Loslassen, das gab leere Flächen). `scheduleTiles` drosselt statt zu verzögern (Kacheln auch während der Geste). Brettrand ist in `brett_klein.jpg`/`t1`/`t2` eingebacken (`tools/rand_einbacken.py`, keine Masken `mCx/mCy` mehr), Seit 1.0.44 verkleinert `clampV()` den Ausschnitt so, dass er nie über `BG` hinausreicht (sonst sah man Ränder), Herauszoomen höchstens bis knapp über `TABLE`; `#perg-rand` bleibt nur als Notfall-Hintergrund. `assets/umgebung.jpg` ist seit 1.0.44 größer (`BG` 17000×18000, ohne Brandrand, außen gespiegelt und kontrastarm), der eingebackene Brettrand wurde per Differenz angepasst (vorher lag unten ein schwarzer Streifen im Brettbild). Kacheln werden vor dem Einsetzen per `decode()` entpackt. Keine Masken/Filter/Dauer-Animationen über das ganze Brett legen.

Live-Meldungen (seit 1.0.39): `notifyHTML(l)` in main.js ersetzt in Toasts die Wörter Siedlung/Stadt/Straße durch die Figur in Spielerfarbe (`assets/pieces/<art>_<farbe>.png`) und zeigt beim Wahrzeichen Name + Figur (`assets/figuren/<name>.png`, Zeile `.trow`). Spielfeldrand: `SIDE.tafeln` (freie Sondertafeln unten links, passt unter 8 Lager), Vorrat und Wahrzeichen rechts tiefer (`SIDE.piles`/`SIDE.lm`), `TABLE.w` 12100.

Tippen (seit 1.0.41): `tooFast()` in main.js lässt nach einem Tipp auf einen Hand-Knopf 350 ms keinen weiteren zu (Doppeltipp „Würfeln“ beendete sonst sofort den Zug); `app.ui.overlayTap` (Sichtschutz-Knopf, neue Karten fliegen) sperrt Brett-Tipps ebenso kurz. `.newcards.out` hat `pointer-events: none`. `placeYield()` schiebt den Wurf-Kasten unter ein Tauschangebot, begrenzt ihn über den Zoom-Knöpfen bzw. blendet ihn aus, wenn kein Platz ist. Mausrad/Trackpad (`wheel` in `setupBoard`): seitliches Wischen verschiebt, ctrlKey (Trackpad-Zoom) und senkrechtes Rad zoomen, `deltaMode` (Firefox Zeilen) beachtet. Niedrige Handys hoch (`max-height: 640px`) haben eine kompaktere Hand.

Knöpfe: `.btn.ghost` = unauffälliger Knopf; das Leuchten/Blinken gilt nur für Vorschau-Figuren `image.ghost` (vor 1.0.44 blinkten sonst die Startseiten-Knöpfe).

Fenster (seit 1.0.43): `modal()` in main.js setzt das Kreuz in `.xbar` (sticky, Höhe 0) als erstes Kind von `.modal`, damit es beim Scrollen sichtbar bleibt. Neue Fenster nur über `modal()`.

Rückgängig: `undoLabel()` in main.js legt fest, welche Aktionen zurückgenommen werden können (Bauen, Tausch mit dem Vorrat, Erfindung). Geraubte Karte: am gemeinsamen Gerät nur sichtbar, wenn die Hand des Räubers gerade aufgedeckt ist (`stealFlip`).

Infotexte (`places.js`, `texte.js`) enthalten nur Fakten, die mit einer Quelle geprüft sind; Unsicheres weglassen (Wunsch des Besitzers).

## Testhilfen

Fehlermeldungen der App landen in `FEHLER` (localStorage `svh-fehler`, letzte 10) und gehen mit jedem Feedback mit (`geraetInfo()` in main.js, Versand in feedback.js). `kompakt()`/`vollstaendig()` packen den Spielstand ohne das feste Brett.

`window.__app` ist der App-Zustand; `__app.__testAct(seat, action)` führt eine Aktion aus, `__app.__render()` zeichnet neu.
Beispiele für Browser-Tests: `tools/rauchtest.cjs`, ältere in `tools/uitest*.cjs`. Großer Layout-Test über alle Playwright-Geräteprofile hoch/quer + Desktop-Größen: `tools/geraetetest.cjs` (seit 1.0.41, nur Chromium; `SHOTS=1`, `LONG=1`, Filter als Argument).

Fehler und Ideen sammelt der Besitzer als GitHub-Issues (Vorlagen in `.github/ISSUE_TEMPLATE/`). Bei Commits, die ein Issue erledigen, `fixes #<Nummer>` in die Beschreibung schreiben.
