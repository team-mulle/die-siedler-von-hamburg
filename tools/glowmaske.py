# Maske für das Würfel-Leuchten (CSS-Maske, seit 1.0.36 als Alpha-Bild): undurchsichtig = sichtbar, weich ausgesparte Medaillons, Namensbänder und Wahrzeichen-Umrisse
import json, re
from PIL import Image, ImageDraw, ImageFilter
src = open('js/board.js').read(); BOARD = json.loads(src[src.index('{'):src.rindex('}') + 1])
main = open('js/main.js').read()
OUT = json.loads(re.search(r'const LM_OUT = (\{.*?\});', main).group(1))
CX, CY, S, SC = -1700, -1000, 11811, 0.2
im = Image.new('L', (int(S * SC), int(S * SC)), 255); d = ImageDraw.Draw(im)
P = lambda x, y: ((x - CX) * SC, (y - CY) * SC)
def rr(x0, y0, x1, y1, r):
    a, b = P(x0, y0), P(x1, y1); d.rounded_rectangle((a[0], a[1], b[0], b[1]), r * SC, fill=0)
for v in BOARD['vertices']:
    if v['kind'] == 'settle':
        cx, cy = P(v['x'], v['y'] - 43); r = 185 * SC; d.ellipse((cx - r, cy - r, cx + r, cy + r), fill=0)
        rr(v['x'] - 175, v['y'] + 30, v['x'] + 175, v['y'] + 175, 40)
    elif v['kind'] == 'landmark' and v.get('landmark') in OUT:
        dx, dy, w, h = OUT[v['landmark']]; x, y = v['x'] + dx, v['y'] + dy
        rr(x - w / 2 - 35, y - h / 2 - 35, x + w / 2 + 35, y + h / 2 + 35, 60)
        rr(v['x'] - 330, y + h / 2 - 25, v['x'] + 330, y + h / 2 + 175, 50)
im = im.filter(ImageFilter.GaussianBlur(8))
out = Image.new('LA', im.size, 255); out.putalpha(im)
out.save('assets/glowmaske_alpha.png', optimize=True); print(im.size)
