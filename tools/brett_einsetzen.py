# Setzt einen Ausschnitt aus der PSB (volle Auflösung, z. B. von tools/psbausschnitt.py) in assets/brett_klein.jpg und die Kacheln t1/t2 ein.
# Aufruf im Spielordner: python3 tools/brett_einsetzen.py AUSSCHNITT.png X0 Y0   (X0/Y0 = linke obere Ecke in PSB-Pixeln)
# Der Rand ist nicht betroffen, solange der Ausschnitt nicht im äußeren Randbereich liegt (siehe rand_einbacken.py).
import sys, math
from PIL import Image
import numpy as np
crop = Image.open(sys.argv[1]).convert('RGB'); X0, Y0 = int(sys.argv[2]), int(sys.argv[3])
CW, CH = crop.size; M = 8   # Rand, der nicht eingesetzt wird (Filter-Randeffekte)
S = 11811
def patch(path, x0, y0, w, h):
    ix0, iy0 = max(x0, X0 + M), max(y0, Y0 + M); ix1, iy1 = min(x0 + w, X0 + CW - M), min(y0 + h, Y0 + CH - M)
    if ix0 >= ix1 or iy0 >= iy1: return False
    src = Image.open(path); q = src.quantization; prog = bool(src.info.get('progressive')); im = src.convert('RGB'); W, H = im.size
    sx, sy = W / w, H / h
    px0, py0 = math.ceil((ix0 - x0) * sx), math.ceil((iy0 - y0) * sy); px1, py1 = math.floor((ix1 - x0) * sx), math.floor((iy1 - y0) * sy)
    box = ((x0 + px0 / sx) - X0, (y0 + py0 / sy) - Y0, (x0 + px1 / sx) - X0, (y0 + py1 / sy) - Y0)
    piece = crop.transform((px1 - px0, py1 - py0), Image.EXTENT, box, Image.BICUBIC if sx >= 1 else Image.LANCZOS) if sx >= 1 else crop.crop(tuple(int(round(b)) for b in box)).resize((px1 - px0, py1 - py0), Image.LANCZOS)
    im.paste(piece, (px0, py0))
    im.save(path, qtables=q, subsampling=2, progressive=prog, optimize=True)
    print('eingesetzt', path, (px0, py0, px1, py1)); return True
patch('assets/brett_klein.jpg', 0, 0, S, S)
for st, k in (('t1', 4), ('t2', 8)):
    T = math.ceil(S / k)
    for r in range(k):
        for c in range(k):
            patch(f'assets/{st}/{r}{c}.jpg', c * T, r * T, min(T, S - c * T), min(T, S - r * T))
