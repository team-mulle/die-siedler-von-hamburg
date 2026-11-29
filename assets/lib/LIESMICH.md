# Mitgelieferte Bibliotheken und Schriften

Seit Version 1.0.19 lädt die App diese Dateien von hier statt aus dem Internet (unpkg.com, Google Fonts).
So hängt sie nur noch an GitHub und den Verbindungsdiensten für das Mehrgeräte-Spiel.

| Datei | Was | Version | Lizenz |
| --- | --- | --- | --- |
| `three/` | three.js (3D-Ansicht der Wahrzeichen) mit STLLoader, OrbitControls, RoomEnvironment | 0.170.0 | MIT (`three/LICENSE`) |
| `peerjs.min.js` | PeerJS (Mehrgeräte-Spiel) | 1.5.4 | MIT (`LICENSE-peerjs.txt`) |
| `mqtt.min.js` | MQTT.js (Ausweichweg im Mobilfunk) | 5.10.1 | MIT (`LICENSE-mqtt.txt`) |
| `qrcode.js` | qrcode-generator (QR-Code zum Beitreten) | 1.4.4 | MIT, Kazuhiko Arase |
| `fonts/` | Schriften „IM Fell English SC“ und „Alegreya“ | Google Fonts | SIL Open Font License 1.1 (https://openfontlicense.org) |

Aktualisieren ist normalerweise nicht nötig. Falls doch: neue Datei von https://www.npmjs.com holen
(z. B. `npm pack peerjs@1.5.4`, darin `dist/peerjs.min.js`), hier ersetzen, Version in dieser Tabelle ändern,
neue App-Version erstellen und gründlich testen (besonders Mehrgeräte-Spiel).
