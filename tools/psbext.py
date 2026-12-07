#!/usr/bin/env python3
# Extrahiert aus einer PSB: Gesamtbild (verkleinert) und einzelne Ebenen als PNG – speicherschonend.
# psbext.py FILE layers.json merged OUT.png SCALE
# psbext.py FILE layers.json layer IDX OUT.png [SCALE]
import sys, json, struct, zlib
from PIL import Image
import numpy as np

def read_rows(f, comp, h, w, nch, psb, depth=8):
    """Generator: liefert pro Kanal ein (h,w) uint8-Array, zeilenweise dekodiert."""
    cnt_size = 4 if psb else 2
    if comp == 1:
        fmt = '>%d%s' % (h * nch, 'I' if psb else 'H')
        counts = struct.unpack(fmt, f.read(cnt_size * h * nch))
        k = 0
        for c in range(nch):
            arr = np.empty((h, w), np.uint8)
            for y in range(h):
                data = f.read(counts[k]); k += 1
                arr[y] = np.frombuffer(Image.frombytes('L', (w, 1), data, 'packbits', 'L').tobytes(), np.uint8)
            yield arr
    elif comp == 0:
        for c in range(nch):
            yield np.frombuffer(f.read(h * w), np.uint8).reshape(h, w)
    else:
        raise SystemExit('Kompression %d nicht unterstützt' % comp)

def shrink(arr, s):
    if s == 1: return arr
    h, w = arr.shape
    H, W = h // s, w // s
    return arr[:H * s, :W * s].reshape(H, s, W, s).mean(axis=(1, 3)).astype(np.uint8)

def merged(path, meta, out, s):
    f = open(path, 'rb'); f.seek(meta['merged_offset'])
    comp = struct.unpack('>H', f.read(2))[0]
    h, w = meta['height'], meta['width']
    chans = []
    for c, arr in enumerate(read_rows(f, comp, h, w, meta['channels'], meta['psb'])):
        if c < 3: chans.append(shrink(arr, s))
        del arr
    Image.fromarray(np.dstack(chans), 'RGB').save(out)

def layer(path, meta, i, out, s=1):
    ly = [l for l in meta['layers'] if l['i'] == i][0]
    h, w = ly['bottom'] - ly['top'], ly['right'] - ly['left']
    f = open(path, 'rb'); off = ly['data']
    planes = {}
    for cid, ln in ly['chans']:
        f.seek(off)
        comp = struct.unpack('>H', f.read(2))[0]
        if cid in (0, 1, 2, -1) and h > 0 and w > 0:
            if comp in (0, 1):
                planes[cid] = shrink(next(read_rows(f, comp, h, w, 1, meta['psb'])), s)
            elif comp in (2, 3):
                raw = zlib.decompress(f.read(ln - 2))
                a = np.frombuffer(raw, np.uint8).reshape(h, w)
                if comp == 3:
                    a = np.cumsum(a, axis=1, dtype=np.uint8)
                planes[cid] = shrink(a, s)
        off += ln
    rgb = [planes.get(c) for c in (0, 1, 2)]
    if any(p is None for p in rgb): raise SystemExit('Keine Pixel')
    a = planes.get(-1)
    if a is None: a = np.full_like(rgb[0], 255)
    Image.fromarray(np.dstack(rgb + [a]), 'RGBA').save(out)
    print(out, ly['name'], ly['left'], ly['top'], w, h)

if __name__ == '__main__':
    path, mj, mode = sys.argv[1:4]
    meta = json.load(open(mj))
    if mode == 'merged': merged(path, meta, sys.argv[4], int(sys.argv[5]))
    elif mode == 'layer': layer(path, meta, int(sys.argv[4]), sys.argv[5], int(sys.argv[6]) if len(sys.argv) > 6 else 1)
    elif mode == 'layers':  # viele: idx:out:scale ...
        for spec in sys.argv[4:]:
            i, out, s = spec.split(':')
            try: layer(path, meta, int(i), out, int(s))
            except SystemExit as e: print('FEHLER', i, e)
