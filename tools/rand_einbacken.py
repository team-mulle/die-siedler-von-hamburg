# Backt den weichen Übergang vom Spielbrett in die Umgebung fest in die Brettbilder ein (seit 1.0.37).
# Vorher hat das der Browser bei jedem Verschieben mit zwei SVG-Masken ausgerechnet; das war auf iPad/iPhone langsam.
#
# Ergebnis = Brett * a + Umgebung * (1 - a), a = gx * gy  (0 am Rand, 1 ab 14 % nach innen, wie die alten Masken mCx/mCy)
# Betroffen: assets/brett_klein.jpg und die Randkacheln in assets/t1/ und assets/t2/.
#
# ACHTUNG: Nur auf NICHT eingebackene Bilder anwenden (sonst wird der Rand doppelt überblendet).
# Wenn du das Brett neu aus der Photoshop-Datei erzeugst, danach einmal:   python3 tools/rand_einbacken.py --ja
import math, os, sys
from PIL import Image
import numpy as np

CANVAS = dict(x=-1700, y=-1000, size=11811)            # wie js/hilfen.js
BG = dict(x=-3950, y=-4650, w=17000, h=18000)           # Lage von assets/umgebung.jpg (seit 1.0.44, vorher x=-2700, y=-1500, w=14300, h=11800)
MARKE = 'tools/rand_eingebacken.txt'

if '--ja' not in sys.argv:
    sys.exit('Bitte mit --ja aufrufen (siehe Hinweis oben in der Datei).')
if os.path.exists(MARKE):
    sys.exit(f'{MARKE} gibt es schon: die Bilder sind bereits eingebacken. Erst frische Brettbilder einsetzen und die Datei löschen.')

umg = Image.open('assets/umgebung.jpg').convert('RGB')
UW, UH = umg.size

def g(t):
    return np.clip(np.minimum(t, 1 - t) / 0.14, 0, 1)

def backe(pfad, x0, y0, w, h):
    """Bild an pfad deckt die Brett-Einheiten x0..x0+w, y0..y0+h ab."""
    src = Image.open(pfad); q = src.quantization; prog = bool(src.info.get('progressive'))
    im = src.convert('RGB'); W, H = im.size
    # Mitte jedes Pixels in Brett-Einheiten, dann Anteil 0..1 über das ganze Brett
    u = (x0 + (np.arange(W) + 0.5) * w / W - CANVAS['x']) / CANVAS['size']
    v = (y0 + (np.arange(H) + 0.5) * h / H - CANVAS['y']) / CANVAS['size']
    a = g(v)[:, None] * g(u)[None, :]
    if a.min() >= 1:
        return False
    # passender Ausschnitt der Umgebung, auf die Pixelgröße des Bildes gebracht
    sx, sy = UW / BG['w'], UH / BG['h']
    box = ((x0 - BG['x']) * sx, (y0 - BG['y']) * sy, (x0 + w - BG['x']) * sx, (y0 + h - BG['y']) * sy)
    um = umg.transform((W, H), Image.EXTENT, box, Image.BICUBIC)
    out = np.asarray(im, dtype=np.float32) * a[..., None] + np.asarray(um, dtype=np.float32) * (1 - a[..., None])
    Image.fromarray(np.clip(out + 0.5, 0, 255).astype(np.uint8)).save(pfad, qtables=q, subsampling=2, progressive=prog, optimize=True)
    return True

n = 0
n += backe('assets/brett_klein.jpg', CANVAS['x'], CANVAS['y'], CANVAS['size'], CANVAS['size'])
for stufe, k in (('t1', 4), ('t2', 8)):
    T = math.ceil(CANVAS['size'] / k)
    for r in range(k):
        for c in range(k):
            w = min(T, CANVAS['size'] - c * T); h = min(T, CANVAS['size'] - r * T)
            n += backe(f'assets/{stufe}/{r}{c}.jpg', CANVAS['x'] + c * T, CANVAS['y'] + r * T, w, h)
open(MARKE, 'w').write('Rand ist in assets/brett_klein.jpg, assets/t1/ und assets/t2/ eingebacken (tools/rand_einbacken.py).\n')
print(n, 'Bilder eingebacken')
