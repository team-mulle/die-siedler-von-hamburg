#!/usr/bin/env python3
"""Erzeugt die Daten für die 3D-Ansicht des Bretts (js/brett3d.js) aus den Brett-Kacheln.

  python3 tools/brett3d_daten.py [--bild]

Ergebnis in assets/brett3d/:
  hoehe.png   Höhenkarte 1024×1024 über das ganze Brettbild (CANVAS), 1 Grauwert = 1 Brett-Einheit.
              Felder (Rohstoff-Sechsecke) sind erhaben, die Wege dazwischen bleiben unten,
              Stadtteil-Medaillons und Namensbänder sind flache Plaketten.
  zahlen.jpg  Die gedruckten Zahlenchips aller Felder (Zelle = Feld-Nummer), für die schwebenden Zahlen.
Mit --bild entsteht zusätzlich /tmp/brett3d_pruefung.jpg zum Ansehen.
Ändert sich das Brett (neue Kacheln in assets/t1, assets/t2), dieses Werkzeug einfach erneut laufen lassen.
Braucht numpy, scipy und Pillow.
"""
import json, os, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage as nd

Image.MAX_IMAGE_PIXELS = None
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
A = lambda *p: os.path.join(ROOT, *p)
CX, CY, SIZE = -1700, -1000, 11811            # CANVAS in hilfen.js
HEX_R, HEX_W = 545, 470.5                      # wie hilfen.js
OUT = 1024                                     # Größe der Höhenkarte
U = 4.0                                        # Arbeitsauflösung: Brett-Einheiten pro Pixel
H = 70                                         # Höhe der Felder über den Wegen
PLAKETTE = H + 8                               # Höhe der Medaillons/Namensbänder
RELIEF = {'lehm': 120, 'holz': 70, 'stahl': 45, 'wueste': 45, 'getreide': 25, 'wolle': 20}
CHIP_R = 132                                   # Radius der gedruckten Zahlenchips
ZELLE, CHIP_CROP = 224, 136                    # Atlas: Zellgröße in Pixeln, Ausschnitt-Radius in Einheiten

board = json.loads(open(A('js', 'board.js'), encoding='utf-8').read().split('=', 1)[1].strip().rstrip(';'))

# --- Brettbild in Arbeitsauflösung aus den t1-Kacheln (halbe Auflösung) ---
half = Image.new('RGB', (1476 * 4, 1476 * 4))
for r in range(4):
    for c in range(4):
        half.paste(Image.open(A('assets', 't1', f'{r}{c}.jpg')), (c * 1476, r * 1476))
N = int(round(SIZE / U))
img = np.asarray(half.resize((N, N), Image.LANCZOS)).astype(np.float32)
R, G, B = img[..., 0], img[..., 1], img[..., 2]
lum = 0.3 * R + 0.59 * G + 0.11 * B
px = lambda x, y: ((x - CX) / U, (y - CY) / U)   # Brett-Einheiten -> Pixel

def poly_mask(pts):
    m = Image.new('L', (N, N), 0); ImageDraw.Draw(m).polygon([px(x, y) for x, y in pts], fill=1)
    return np.asarray(m).astype(bool)

def hex_pts(h, sc):
    return [(h['x'] + dx * sc, h['y'] + dy * sc) for dx, dy in [(0, -HEX_R), (HEX_W, -HEX_R / 2), (HEX_W, HEX_R / 2), (0, HEX_R), (-HEX_W, HEX_R / 2), (-HEX_W, -HEX_R / 2)]]

# Wegfarbe (helles Cremegelb) – alles andere innerhalb eines Sechsecks ist Land
weg = (np.abs(R - 252) + np.abs(G - 218) + np.abs(B - 128) < 70) & (R - B > 95) & (lum > 195)
weg = nd.binary_opening(weg, iterations=1)

height = np.zeros((N, N), np.float32)
yy, xx = np.mgrid[0:N, 0:N]
fine = nd.gaussian_filter(lum, 30 / U / 2.355 * 2)
det_all = fine - nd.gaussian_filter(lum, 260 / U / 2.355 * 2)
for h in board['hexes']:
    # nur im Fenster um das Feld rechnen (schneller)
    m = int(HEX_R / U) + 4; cx, cy = px(h['x'], h['y'])
    b0, b1, a0, a1 = int(cy) - m, int(cy) + m, int(cx) - m, int(cx) + m
    W = (slice(b0, b1), slice(a0, a1))
    inside = poly_mask(hex_pts(h, 0.985))[W]
    land = inside & ~weg[W]
    land = nd.binary_opening(land, iterations=2)
    lab, n = nd.label(land)
    k = lab[int(cy) - b0, int(cx) - a0]
    if k == 0 and n:  # Mitte ist kein Land (z. B. heller Chip) -> größtes Stück
        k = 1 + int(np.argmax(nd.sum(land, lab, range(1, n + 1))))
    land = nd.binary_fill_holes(lab == k)
    land = nd.binary_closing(land, iterations=3) & inside
    land = nd.binary_fill_holes(land)
    # Relief: Helligkeits-Details (helle Kuppen, dunkle Senken), zum Rand hin auslaufend, unter dem Chip flach
    a = RELIEF.get(h['type'], 20)
    det = det_all[W]
    s = det[land].std() or 1
    rel = np.clip(0.45 + det / s / 3.2, 0, 1)
    dist = nd.distance_transform_edt(land) * U
    fall = np.clip(dist / 110, 0, 1); fall = fall * fall * (3 - 2 * fall)
    rc = np.hypot((xx[W] - cx) * U, (yy[W] - cy) * U)
    chip = np.clip((rc - (CHIP_R + 30)) / 70, 0, 1)
    hh = H + a * rel * fall * chip
    height[W] = np.where(land, np.maximum(height[W], hh), height[W])

# --- Plaketten: Medaillons der Stadtteile und Namensbänder ---
banner = (R > 205) & (G > 195) & (B > 160) & (R - B < 75)
plak = np.zeros((N, N), bool)
def add_rect(x0, y0, x1, y1):
    a0, b0 = px(x0, y0); a1, b1 = px(x1, y1)
    plak[max(0, int(b0)):int(b1) + 1, max(0, int(a0)):int(a1) + 1] = True
def add_circle(x, y, r):
    a, b = px(x, y); m = int(r / U) + 2; W = (slice(int(b) - m, int(b) + m), slice(int(a) - m, int(a) + m))
    plak[W] |= np.hypot(xx[W] - a, yy[W] - b) <= r / U
def banner_box(v, y0, y1, xr):
    """Namensband unter einem Punkt finden: größtes helles Stück im Suchfenster."""
    a0, b0 = px(v['x'] - xr, v['y'] + y0); a1, b1 = px(v['x'] + xr, v['y'] + y1)
    a0, b0, a1, b1 = int(a0), int(b0), int(a1), int(b1)
    win = nd.binary_closing(banner[b0:b1, a0:a1], iterations=3)
    lab, n = nd.label(win)
    if not n: return None
    k = 1 + int(np.argmax(nd.sum(win, lab, range(1, n + 1))))
    sl = nd.find_objects((lab == k).astype(np.int32))[0]
    pad = 14
    return (CX + (a0 + sl[1].start) * U - pad, CY + (b0 + sl[0].start) * U - pad, CX + (a0 + sl[1].stop) * U + pad, CY + (b0 + sl[0].stop) * U + pad)
gefunden = {}
for v in board['vertices']:
    if v['kind'] == 'settle':
        add_circle(v['x'], v['y'] - 43, 154)
        bb = banner_box(v, 70, 200, 200)
        if bb: add_rect(*bb)
    elif v['kind'] == 'landmark':
        bb = banner_box(v, 30, 340, 330)
        if bb: add_rect(*bb); gefunden[v['landmark']] = bb
# Plaketten-Kanten etwas runden
plak = nd.binary_closing(plak, iterations=2)
height = np.where(plak, PLAKETTE, height)

hm = Image.fromarray(np.clip(height + 0.5, 0, 255).astype(np.uint8), 'L').resize((OUT, OUT), Image.BILINEAR)
os.makedirs(A('assets', 'brett3d'), exist_ok=True)
hm.save(A('assets', 'brett3d', 'hoehe.png'), optimize=True)

# --- Zahlen-Atlas aus voller Auflösung (t2) ---
T2 = 1477
cache = {}
def t2(r, c):
    if (r, c) not in cache: cache[(r, c)] = Image.open(A('assets', 't2', f'{r}{c}.jpg')).convert('RGB')
    return cache[(r, c)]
def crop_full(x, y, rad):
    x0, y0 = int(x - CX - rad), int(y - CY - rad); w = 2 * rad
    out = Image.new('RGB', (w, w))
    for r in range(y0 // T2, (y0 + w) // T2 + 1):
        for c in range(x0 // T2, (x0 + w) // T2 + 1):
            out.paste(t2(r, c), (c * T2 - x0, r * T2 - y0))
    return out
hexes = board['hexes']; cols = 7; rows = (len(hexes) + cols - 1) // cols
atlas = Image.new('RGB', (cols * ZELLE, rows * ZELLE), (0, 0, 0))
for h in hexes:
    i = h['id']
    atlas.paste(crop_full(h['x'], h['y'], CHIP_CROP).resize((ZELLE, ZELLE), Image.LANCZOS), ((i % cols) * ZELLE, (i // cols) * ZELLE))
atlas.save(A('assets', 'brett3d', 'zahlen.jpg'), quality=82, optimize=True)
print('hoehe.png', os.path.getsize(A('assets', 'brett3d', 'hoehe.png')), 'Bytes; zahlen.jpg', os.path.getsize(A('assets', 'brett3d', 'zahlen.jpg')), 'Bytes;', 'Bänder gefunden:', len(gefunden), '/ 12')

if '--bild' in sys.argv:
    base = Image.fromarray(img.astype(np.uint8)).resize((1600, 1600))
    hcol = Image.fromarray(np.clip(height * 1.6, 0, 255).astype(np.uint8)).resize((1600, 1600)).convert('RGB')
    Image.blend(base, hcol, 0.6).save('/tmp/brett3d_pruefung.jpg', quality=85)
