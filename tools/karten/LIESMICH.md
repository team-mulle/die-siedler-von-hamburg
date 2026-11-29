# Kartengenerator

Hier entstehen die Kartenbilder in `assets/karten/` (Rohstoffkarten, Entwicklungskarten, Sondertafeln).

| Datei | Wofür |
| --- | --- |
| `cards.html` | Aussehen aller Karten (Rahmen, Schrift, Band, Text). Aktuell: `res` (Rohstoffe), `dev3` (Entwicklungskarten), `tile3` (Sondertafeln) |
| `run.cjs` | Titel und Texte der Karten, macht aus `cards.html` die PNG-Bilder in `out/` |
| `src/` | Bilder und Schriften, die die Karten benutzen. `neu_<karte>.jpg` sind die Gemini-Motive |
| `prep.py`, `hoch.py`, `motive.*` | Ältere Hilfsskripte (Rohstoff-Motive freistellen, Motive aufs Kartenformat bringen) |

## Eine Karte neu machen

1. Neues Motiv als `src/neu_<karte>.jpg` ablegen (z. B. `neu_monopol.jpg`), etwa 1200 × 900 Pixel.
   Die Original-Bilder von Gemini liegen in `material/gemini-bilder/`, die Prompts in `material/gemini-prompts-karten.md`.
2. Text oder Titel ändern: in `run.cjs` oben in der Liste `DEV` bzw. `TILES`.
3. Im Terminal, in diesem Ordner:
   ```
   python3 -m http.server 8766
   ```
   und in einem zweiten Terminal-Fenster:
   ```
   node run.cjs
   ```
   (`node run.cjs res` rendert zusätzlich die Rohstoffkarten.) Die Bilder landen in `out/`.
4. Die passenden PNGs aus `out/` als WebP speichern (z. B. mit Vorschau auf dem Mac: Exportieren → Format „WebP“
   oder mit `cwebp -q 85`) und in `assets/karten/` ersetzen, gleicher Dateiname.
5. Neue Version erstellen (siehe `PFLEGE.md`).
