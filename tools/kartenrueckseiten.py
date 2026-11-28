# Kartenrückseiten nach Johannes' Vorbild: grau, große helle Scheibe mit Wolken,
# Hamburger Silhouette (Michel, Giebelhäuser, Bäume) auf einem Hügel, weißer runder Rand.
from PIL import Image, ImageDraw, ImageFilter
import random, math, sys

W, H = 600, 900
OUT = sys.argv[1]

def make(dark, seed):
    rnd = random.Random(seed)
    sky_top, sky_bot = ((88, 84, 82), (118, 114, 110)) if dark else ((168, 166, 162), (184, 182, 178))
    disc_c = (226, 224, 220) if dark else (228, 227, 224)
    hill_c = (52, 48, 46) if dark else (150, 148, 145)
    sil_c = (40, 36, 34) if dark else (132, 130, 127)
    im = Image.new('RGB', (W, H))
    d = ImageDraw.Draw(im)
    for y in range(H):
        t = y / H
        d.line([(0, y), (W, y)], fill=tuple(int(sky_top[k] * (1 - t) + sky_bot[k] * t) for k in range(3)))
    # große Scheibe, unten vom Horizont abgeschnitten
    cx, cy, r = W * 0.5, H * 0.62, W * 0.44
    disc = Image.new('L', (W, H), 0); ImageDraw.Draw(disc).ellipse((cx - r, cy - r, cx + r, cy + r), fill=255)
    disc = disc.filter(ImageFilter.GaussianBlur(2))
    im.paste(Image.new('RGB', (W, H), disc_c), (0, 0), disc)
    # Wolkenbänder über der Scheibe
    cl = Image.new('L', (W, H), 0); cd = ImageDraw.Draw(cl)
    for k in range(9):
        y = cy - r * 0.8 + k * r * 0.2 + rnd.uniform(-8, 8)
        x0 = rnd.uniform(-60, W * 0.4); w = rnd.uniform(W * 0.35, W * 0.8); h = rnd.uniform(8, 22)
        cd.ellipse((x0, y - h, x0 + w, y + h), fill=int(rnd.uniform(90, 170)))
    cl = cl.filter(ImageFilter.GaussianBlur(9))
    cloud_c = (150, 146, 142) if dark else (196, 194, 190)
    mask = Image.composite(cl, Image.new('L', (W, H), 0), disc)
    im.paste(Image.new('RGB', (W, H), cloud_c), (0, 0), mask.point(lambda v: int(v * 0.75)))
    # Hügel
    hz = H * 0.70
    hill = [(0, H)] + [(x, hz + 10 - 18 * math.sin(math.pi * x / W) + 3 * math.sin(x / 23)) for x in range(0, W + 1, 6)] + [(W, H)]
    d.polygon(hill, fill=hill_c)
    # Silhouette: Bäume, Giebelhäuser, Michel-Turm, Kran
    S = Image.new('L', (W, H), 0); sd = ImageDraw.Draw(S)
    base = hz - 7
    def house(x, w, h, roof):
        sd.rectangle((x, base - h, x + w, base + 6), fill=255)
        sd.polygon([(x - 2, base - h), (x + w / 2, base - h - roof), (x + w + 2, base - h)], fill=255)
    for x, rr in [(170, 22), (192, 26), (214, 20), (395, 18)]:
        sd.ellipse((x - rr, base - rr * 2.1, x + rr, base + 2), fill=255)
    house(232, 22, 24, 18); house(256, 20, 30, 16); house(278, 24, 22, 20)
    # Michel: Schaft, Absätze, Laterne, Spitze
    mx = 322
    sd.rectangle((mx - 11, base - 74, mx + 11, base + 6), fill=255)
    sd.rectangle((mx - 8, base - 92, mx + 8, base - 74), fill=255)
    sd.ellipse((mx - 9, base - 104, mx + 9, base - 86), fill=255)
    sd.rectangle((mx - 5, base - 114, mx + 5, base - 98), fill=255)
    sd.polygon([(mx - 4, base - 114), (mx, base - 140), (mx + 4, base - 114)], fill=255)
    house(337, 40, 26, 16)
    # Hafenkran
    sd.rectangle((418, base - 46, 422, base + 6), fill=255)
    sd.polygon([(408, base - 46), (452, base - 50), (452, base - 46), (408, base - 42)], fill=255)
    sd.line((420, base - 46, 446, base - 30), fill=255, width=2)
    S = S.filter(ImageFilter.GaussianBlur(0.8))
    im.paste(Image.new('RGB', (W, H), sil_c), (0, 0), S)
    # Körnung
    g = Image.effect_noise((W, H), 22).convert('L')
    im = Image.blend(im, Image.merge('RGB', (g, g, g)), 0.10)
    # weißer abgerundeter Rand
    B = 40; R = 52
    card = Image.new('RGBA', (W + 2 * B, H + 2 * B), (0, 0, 0, 0))
    frame = Image.new('L', card.size, 0); ImageDraw.Draw(frame).rounded_rectangle((0, 0, card.width - 1, card.height - 1), R, fill=255)
    card.paste(Image.new('RGBA', card.size, (240, 238, 232, 255)), (0, 0), frame)
    card.paste(im, (B, B))
    return card.resize((card.width // 2, card.height // 2), Image.LANCZOS)

make(False, 3).save(OUT + '/rueckseite_rohstoff.png', optimize=True)
make(True, 5).save(OUT + '/rueckseite_entwicklung.png', optimize=True)
