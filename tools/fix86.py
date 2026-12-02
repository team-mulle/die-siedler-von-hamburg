# Lehmfeld unten rechts: gedruckte 8 durch eine 6 ersetzen.
# ÜBERHOLT seit 1.0.30: Die 6 kommt jetzt direkt aus der Photoshop-Datei V2 (Zahlenchip ins assets/brett_klein.jpg eingesetzt).
# Basis ist das Original-Lehmplättchen (mit 8). Die 8 wird entfernt und die 6 aus dem Wolle-6-Plättchen
# (gleiche Schrift und Größe) genau an die Stelle der 8 gesetzt (gleiche Mitte, gleiche Grundlinie).
from PIL import Image; import numpy as np, cv2
Image.MAX_IMAGE_PIXELS = None
base = np.asarray(Image.open('brett/clean_full_vor86.png').convert('RGB')).copy()
R = 190
def crop(A, x, y): px, py = x + 1700, y + 1000; return A[py - R:py + R, px - R:px + R]
def digit(ch):
    lum = ch.astype(int).mean(2)
    yy, xx = np.mgrid[0:2 * R, 0:2 * R]; inside = (yy - R) ** 2 + (xx - R) ** 2 < 110 ** 2
    m = ((lum < 100) & inside).astype(np.uint8)
    n, lab, st, _ = cv2.connectedComponentsWithStats(m, 8)
    # Ziffer = größte Komponente(n) nahe der Mitte
    keep = np.zeros_like(m)
    for k in range(1, n):
        x, y, w, h, a = st[k]
        if a > 300 and abs(x + w / 2 - R) < 70 and abs(y + h / 2 - R) < 70: keep[lab == k] = 1
    ys, xs = np.nonzero(keep); return keep, lum, (xs.min(), ys.min(), xs.max(), ys.max())
c8 = crop(base, 7030, 6535).copy(); k8, l8, b8 = digit(c8)
c6 = crop(base, 4676, 4091).copy(); k6, l6, b6 = digit(c6)
print('8', b8, '6', b6)
# 8 entfernen
m8 = cv2.dilate(k8.astype(np.uint8) * 255, np.ones((11, 11), np.uint8))
fill = cv2.inpaint(c8, m8, 15, cv2.INPAINT_TELEA)
# Glyph-Alpha der 6 (weiche Kante aus Helligkeit, nur im Bereich der Ziffer)
reg = cv2.dilate(k6.astype(np.uint8), np.ones((7, 7), np.uint8)).astype(bool)
bg6 = np.median(l6[cv2.dilate(k6.astype(np.uint8), np.ones((25, 25), np.uint8)).astype(bool) & ~reg])
ink = np.median(l6[k6.astype(bool)])
a6 = np.clip((bg6 - l6) / (bg6 - ink) * 1.2, 0, 1) * reg
# Verschieben: Mitte und Unterkante der 6 auf die der 8
dx = (b8[0] + b8[2]) / 2 - (b6[0] + b6[2]) / 2; dy = b8[3] - b6[3]
M = np.float32([[1, 0, dx], [0, 1, dy]]); a6 = cv2.warpAffine(a6.astype(np.float32), M, (2 * R, 2 * R))
inkc = np.median(c8[k8.astype(bool)], axis=0)
out = (fill * (1 - a6[..., None]) + inkc * a6[..., None]).astype(np.uint8)
A = base; px, py = 7030 + 1700, 6535 + 1000; A[py - R:py + R, px - R:px + R] = out
Image.fromarray(A).save('brett/clean_full.png')
Image.fromarray(np.hstack([c8, out, c6])).save('six2.png'); print('ok', dx, dy, inkc)
