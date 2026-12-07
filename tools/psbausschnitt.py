#!/usr/bin/env python3
# Holt einen Ausschnitt in voller Auflösung aus dem Gesamtbild einer PSB (speicherschonend, liest nur die nötigen Zeilen).
# Aufruf: python3 tools/psbausschnitt.py DATEI.psb AUS.png x0 y0 x1 y1 [schritt]
#   x0 y0 x1 y1 = PSB-Pixel (Brett-Einheiten + 1700 / + 1000). schritt > 1 = nur jede n-te Zeile/Spalte (Übersicht, z. B. 8).
# Tipp: zwei Fassungen mit schritt 8 vergleichen zeigt, wo sich etwas geändert hat (so bei Kirchwerder Wiesen V2, 1.0.38).
import sys, os, struct, numpy as np
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from psbscan import scan
path, out = sys.argv[1], sys.argv[2]
x0, y0, x1, y1 = map(int, sys.argv[3:7]); step = int(sys.argv[7]) if len(sys.argv) > 7 else 1
m = scan(path); h, w, nch, psb = m['height'], m['width'], m['channels'], m['psb']
x1 = min(x1, w); y1 = min(y1, h)
f = open(path, 'rb'); f.seek(m['merged_offset'])
comp = struct.unpack('>H', f.read(2))[0]; assert comp == 1, 'nur RLE-Kompression'
counts = np.frombuffer(f.read((4 if psb else 2) * h * nch), '>u4' if psb else '>u2').astype(np.int64)
rows = list(range(y0, y1, step)); rs = set(rows); res = []
for c in range(min(nch, 3)):
    arr = np.zeros((len(rows), len(range(x0, x1, step))), np.uint8); j = 0
    for y in range(h):
        n = int(counts[c * h + y])
        if y in rs:
            row = np.frombuffer(Image.frombytes('L', (w, 1), f.read(n), 'packbits', 'L').tobytes(), np.uint8)
            arr[j] = row[x0:x1:step]; j += 1
        else:
            f.seek(n, 1)
    res.append(arr)
Image.fromarray(np.dstack(res)).save(out); print('gespeichert', out)
