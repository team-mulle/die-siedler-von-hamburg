# Die Siedler von Hamburg

Hamburg-Variante des Siedler-Brettspiels als Web-App (PWA) für iPad und iPhone.
Spielbar an einem Gerät, an mehreren Geräten oder gemischt (bis 6 Personen).

**Spielen:** https://team-mulle.github.io/die-siedler-von-hamburg/
Auf dem iPad in Safari öffnen → Teilen → „Zum Home-Bildschirm“.

- `js/engine.js` Spielregeln, `js/board.js` Brett (aus der Photoshop-Datei erzeugt), `js/main.js` Oberfläche, `js/net.js` Mehrgeräte-Spiel (PeerJS)
- `tools/` Skripte zum Auslesen der PSB-Datei und Tests (`node tools/simulate.mjs`)
- Nach Änderungen die Cache-Version in `sw.js` erhöhen.
