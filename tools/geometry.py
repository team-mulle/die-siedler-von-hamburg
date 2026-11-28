import json, math, sys
d = json.load(open('/mnt/user-data/uploads/Desktop/Siedler-Export/ebenen.json'))
L = [l for l in d['layers'] if not l.get('marker')]
def ctr(l): return ((l['left']+l['right'])/2, (l['top']+l['bottom'])/2)
TYPE = {'Stahl':'stahl','Schaf':'wolle','Lehm':'lehm','Holz':'holz','Getreide':'getreide'}
hexes = []
for l in L:
    p = l.get('path','')
    if p.startswith('Rohstoffzahlen/') and l['name'] == 'Ring Rohstoffzahl':
        g = p.split('/')[1]
        txt = [x['name'] for x in L if x.get('path') == p and x.get('text')][0]
        num = int(txt.strip('.'))
        hexes.append(dict(type=TYPE[g.split(' ')[0]], number=num, cx=ctr(l)[0], cy=ctr(l)[1], group=g))
# Wüste = Tile ohne Zahl im Rohstofffeld
tiles = [l for l in L if (l.get('path','') in ('Rohstoffe/Rohstofffelder','Rohstoffelder Grenze')) and l['name'].startswith('Gemini')]
for t in tiles:
    c = ctr(t)
    if min(math.hypot(c[0]-h['cx'], c[1]-h['cy']) for h in hexes) > 300:
        hexes.append(dict(type='wueste', number=None, cx=c[0], cy=c[1], group=t['name']))
print('hexes', len(hexes), sum(h['type']=='wueste' for h in hexes))
# Raster einrasten: Spalten 941/2, Zeilen 815; Hex-Zentren aus Hexfeld-Ebenen
grid = [ctr(l) for l in L if l.get('path','').startswith('Hexfeld/') and not l.get('group')]
for h in hexes:
    g = min(grid, key=lambda c: math.hypot(c[0]-h['cx'], c[1]-h['cy']))
    h['dist'] = round(math.hypot(g[0]-h['cx'], g[1]-h['cy'])); h['cx'], h['cy'] = g
print('max snap', max(h['dist'] for h in hexes))
R = 545; W = 941/2
verts = []
def vid(x, y):
    for v in verts:
        if abs(v['x']-x) < 40 and abs(v['y']-y) < 40: return v['id']
    verts.append(dict(id=len(verts), x=x, y=y, kind='cross')); return len(verts)-1
edges = {}
for k, h in enumerate(hexes):
    h['id'] = k
    pts = [(h['cx'], h['cy']-R), (h['cx']+W, h['cy']-R/2), (h['cx']+W, h['cy']+R/2), (h['cx'], h['cy']+R), (h['cx']-W, h['cy']+R/2), (h['cx']-W, h['cy']-R/2)]
    h['verts'] = [vid(*p) for p in pts]
    for i in range(6):
        a, b = sorted((h['verts'][i], h['verts'][(i+1)%6]))
        edges[(a, b)] = 1
def snap(x, y):
    v = min(verts, key=lambda v: math.hypot(v['x']-x, v['y']-y)); return v, math.hypot(v['x']-x, v['y']-y)
LMKEY = {'Flughafen':'flughafen','Planetarium':'planetarium','Museumsdorf Volksdorf':'museumsdorf','Volksparkstadion':'volksparkstadion','Leuchtturm Rissen':'leuchtturm','Fischmarkt':'fischmarkt','Galopprennbahn':'galopprennbahn','Elbphilharmonie':'elbphilharmonie','Hamburger Hafen':'hafen','Dove-Elbe':'doveelbe','Moorgürtel':'moorguertel','Kirchwerder Wiesen':'kirchwerder'}
for l in L:
    p = l.get('path','')
    if p.startswith('Siedlungen/') and 'ddr4haddr4' in l['name']:
        v, dd = snap(*ctr(l)); name = p.split('/')[1]
        assert v['kind'] == 'cross', (name, v)
        v['kind'] = 'settle'; v['name'] = name; print('S', name, round(dd))
    if p.startswith('Wahrzeichen/') and l['name'].startswith('Farbfüllung'):
        name = p.split('/')[1]
        v, dd = snap(*ctr(l))
        assert v['kind'] == 'cross', (name, v)
        v['kind'] = 'landmark'; v['landmark'] = LMKEY[name]; v['name'] = name; print('L', name, round(dd), [round(l['left']), round(l['top']), round(l['right']), round(l['bottom'])])
board = dict(hexes=[dict(id=h['id'], type=h['type'], number=h['number'], x=round(h['cx']), y=round(h['cy']), verts=h['verts']) for h in hexes],
             vertices=[dict((k, (round(v2) if isinstance(v2, float) else v2)) for k, v2 in v.items()) for v in verts],
             edges=[dict(id=i, a=a, b=b) for i, (a, b) in enumerate(sorted(edges))])
json.dump(board, open('/home/user/siedler/tools/board_raw.json', 'w'), ensure_ascii=False)
print(len(verts), len(edges))
from collections import Counter
print(Counter(h['type'] for h in hexes), sorted(Counter(h['number'] for h in hexes if h['number']).items()))
