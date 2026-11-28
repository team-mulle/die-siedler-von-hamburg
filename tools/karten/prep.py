# Bildmaterial für die Karten aus Johannes' Design-Backup vorbereiten
from PIL import Image, ImageDraw, ImageFilter, ImageChops
import numpy as np, glob, os
B = '/mnt/project-files/backup-design/CLAUDE_261030 Die Siedler von Hamburg/02 Footage/Gemini/'
OUT = os.path.dirname(os.path.abspath(__file__)) + '/src/'
R = sorted(glob.glob(B + 'Rohstofffelder/*.jpeg'))

def cutout(path, name):
    im = Image.open(path).convert('RGB'); a = np.asarray(im).astype(int)
    sat = a.max(2) - a.min(2); val = a.min(2)
    mx = a.max(2)
    cand = ((sat < 22) & ((np.abs(mx - 199) < 16) | (mx > 236))).astype(np.uint8) * 255
    m = Image.fromarray(cand).filter(ImageFilter.MaxFilter(5)).point(lambda v: 128 if v > 0 else 0)
    W, H = m.size
    for x in range(0, W, 8):
        for y in (0, H - 1):
            if m.getpixel((x, y)) == 128: ImageDraw.floodfill(m, (x, y), 255)
    for y in range(0, H, 8):
        for x in (0, W - 1):
            if m.getpixel((x, y)) == 128: ImageDraw.floodfill(m, (x, y), 255)
    bg = np.asarray(m) == 255
    alpha = Image.fromarray(np.where(bg, 0, 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(3)).filter(ImageFilter.GaussianBlur(1.0))
    im.putalpha(alpha)
    im = im.crop(alpha.getbbox()); im.thumbnail((700, 700), Image.LANCZOS)
    im.save(OUT + name + '.png'); print(name, im.size)

for i, n in [(0, 'item_wolle'), (10, 'item_holz'), (12, 'item_stahl'), (20, 'item_lehm'), (21, 'item_getreide')]:
    cutout(R[i], n)

def hexcrop(i, name):
    im = Image.open(R[i]).convert('RGB'); W, H = im.size
    # Innenrechteck des Sechsecks (Mitte des Bildes)
    cw, ch = int(W * 0.46), int(H * 0.44)
    x0, y0 = (W - cw) // 2, int(H * 0.28)
    c = im.crop((x0, y0, x0 + cw, y0 + ch)); c.thumbnail((800, 800), Image.LANCZOS)
    c.save(OUT + name + '.jpg', quality=88); print(name, c.size)

for i, n in [(17, 'feld_holz'), (2, 'feld_lehm'), (18, 'feld_wolle'), (23, 'feld_getreide'), (9, 'feld_stahl')]:
    hexcrop(i, n)

S = B + 'Siedlungen/'
for f, n in [('Wedel', 'bild_ritter'), ('Poppenbüttel', 'bild_monopol'), ('Finkenwerder', 'bild_erfindung'), ('Neuenfelde', 'bild_strassenbau'),
             ('Blankenese', 'bild_sieg1'), ('Bergstedt', 'bild_sieg2'), ('Lohbrügge', 'bild_sieg3'), ('Fischbek', 'bild_sieg4'), ('Eppendorf', 'bild_sieg5'),
             ('Harburg', 'bild_handelsstrasse'), ('Eissendorf', 'bild_eissendorf')]:
    p = [q for q in glob.glob(S + '*') if os.path.basename(q).startswith(f) or os.path.basename(q).startswith(f.encode('utf-8').decode('utf-8'))]
    if not p:
        import unicodedata
        p = [q for q in glob.glob(S + '*') if unicodedata.normalize('NFC', os.path.basename(q)).startswith(f)]
    im = Image.open(p[0]).convert('RGB'); im.thumbnail((900, 900), Image.LANCZOS)
    im.save(OUT + n + '.jpg', quality=88); print(n, im.size)
ribbon = Image.open(B + 'Gemini_Generated_Image_c4g71zc4g71zc4g7.jpeg')
print('ok')
