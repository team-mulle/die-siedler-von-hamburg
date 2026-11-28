# Motive (1200x900) auf Hochformat (Karte) bzw. Tafelformat erweitern, mit Papier und Tusche-Schraffur
from PIL import Image, ImageFilter, ImageOps, ImageChops
import numpy as np, os, sys
D = os.path.dirname(os.path.abspath(__file__)); SRC = sys.argv[1]  # Ordner mit src/pergament.jpg
MAP = {'pirat': 'ritter', 'monopol': 'monopol', 'erfindung': 'erfindung', 'strassenbau': 'strassenbau', 'michel': 'sieg1', 'rathaus': 'sieg2',
       'chilehaus': 'sieg3', 'alster': 'sieg4', 'dom': 'sieg5', 'handelsstrasse': 'handelsstrasse', 'piratenmacht': 'piratenmacht'}
perg = Image.open(SRC + '/src/pergament.jpg').convert('RGB')
def extend(im, W, H, top, mh):
    w, h = im.size; s = max(W / w, mh / h); im = im.resize((int(w * s), int(h * s)), Image.LANCZOS)
    x0 = (im.width - W) // 2; im = im.crop((x0, 0, x0 + W, im.height)); h = im.height
    out = Image.new('RGB', (W, H))
    out.paste(im, (0, top))
    # oben: oberste Zeilen gestreckt und weichgezeichnet (Himmel)
    if top > 0:
        strip = im.crop((0, 0, W, 40)).resize((W, top + 40)).filter(ImageFilter.GaussianBlur(12))
        out.paste(strip.crop((0, 0, W, top)), (0, 0))
    # unten: gespiegelt (Wasser/Boden), abgedunkelt und weich
    rest = H - top - h
    if rest > 0:
        m = ImageOps.flip(im.crop((0, h - rest, W, h))).filter(ImageFilter.GaussianBlur(5))
        m = Image.blend(m, Image.new('RGB', m.size, (70, 50, 30)), .25); out.paste(m, (0, top + h))
    # Übergänge weich
    a = np.asarray(out).astype(float)
    for y0 in (top, top + h):
        if 0 < y0 < H:
            band = a[max(0, y0 - 10):y0 + 10].mean(0)
    o = Image.fromarray(a.astype(np.uint8))
    p = perg.resize((W, H)); o = ImageChops.multiply(o, Image.blend(Image.new('RGB', (W, H), 'white'), p, .45))
    return o
for k, n in MAP.items():
    im = Image.open(D + '/out_motive/' + k + '.png').convert('RGB')
    if n in ('handelsstrasse', 'piratenmacht'): o = extend(im, 760, 880, 30, 580)
    else: o = extend(im, 600, 900, 70, 560)
    o.save(SRC + '/src/bild_' + n + '_h.jpg', quality=90); print(n, o.size)
