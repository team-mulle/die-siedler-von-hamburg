# Legt ältere Versionen zum Ausprobieren in Unterordner (v/<Version>/). Nur im Entwicklermodus erreichbar.
# Läuft automatisch beim Veröffentlichen (.github/workflows/pruefung.yml). Aufruf von Hand:
#   python3 tools/alte_versionen.py <Zielordner> [Anzahl]      (ohne Anzahl: alle Versionen)
# Braucht die ganze Git-Geschichte (git fetch --unshallow).
#
# Welche Version ist welcher Commit?
#  - Commits, deren Beschreibung mit „Version X.Y.Z“ beginnt (neuester Commit je Version).
#  - Die frühen Stände vor 1.0.7 hatten noch keine Nummer: Sie werden über die Zeit im Versionsverlauf
#    (js/changelog.js, deutsche Zeit) der nachträglichen Nummer 1.0.0 bis 1.0.6 zugeordnet.
#
# Platz sparen: Jede Datei ab 20 KB wird nur EINMAL abgelegt. Ist sie gleich wie in der aktuellen Version,
# nutzt die alte Version die aktuelle Datei, sonst liegt sie einmal in _dateien/<Prüfsumme>. Ein eigener
# kleiner Service Worker pro alter Version leitet die Anfragen dorthin um. Beim ersten Öffnen registriert
# die Seite ihn und lädt sich einmal neu.
#
# Damit eine Testversion nichts am echten Spiel verändert, bekommt sie:
#  - einen eigenen Speicher (localStorage-Schlüssel mit Vorsilbe svh-test-<Version>:)
#  - einen Service Worker, der keinen Offline-Speicher anlegt und keinen löscht
#  - oben eine kleine Leiste „Testversion … · zur aktuellen Version“
import datetime, hashlib, io, json, os, re, subprocess, sys, tarfile

ziel = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else '_site')
anzahl = int(sys.argv[2]) if len(sys.argv) > 2 else 10**6
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
aktuell = re.search(r"const VERSION = '([^']+)'", open('js/main.js', encoding='utf-8').read()).group(1)
GROSS = 20 * 1024
OHNE = ('.github/', 'tools/', 'material/')

def git(*a, text=True):
    return subprocess.run(['git', *a], capture_output=True, text=text, check=True).stdout

# Versionsverlauf: Nummer -> Zeitpunkt (deutsche Zeit)
eintraege = [(v, datetime.datetime.strptime(d, '%Y-%m-%d %H:%M')) for v, d in re.findall(r"v: '([\d.]+)', d: '([\d-]+ [\d:]+)'", open('js/changelog.js', encoding='utf-8').read())]
eintraege.sort(key=lambda x: x[1])
def deutsche_zeit(utc):  # Winterzeit (MEZ) bzw. Sommerzeit (MESZ), einfache Regel ohne Zusatzpaket
    y = utc.year
    start = max(datetime.datetime(y, 3, d, 1) for d in range(25, 32) if datetime.date(y, 3, d).weekday() == 6)
    ende = max(datetime.datetime(y, 10, d, 1) for d in range(25, 32) if datetime.date(y, 10, d).weekday() == 6)
    return utc + datetime.timedelta(hours=2 if start <= utc < ende else 1)

liste, gesehen, nummeriert_ab = [], set(), None
for zeile in git('log', '--format=%H %ct %s', 'HEAD').splitlines():
    sha, ts, titel = zeile.split(' ', 2)
    m = re.match(r'Version (\d+\.\d+\.\d+)\b', titel)
    if m: v = m.group(1); nummeriert_ab = int(ts)
    elif nummeriert_ab is not None and int(ts) < nummeriert_ab:
        # früher Stand ohne Nummer: letzte Nummer im Versionsverlauf bis zu diesem Zeitpunkt (+2 Minuten Spielraum)
        t = deutsche_zeit(datetime.datetime.fromtimestamp(int(ts), datetime.timezone.utc).replace(tzinfo=None)) + datetime.timedelta(minutes=2)
        frueher = [v for v, d in eintraege if d <= t]
        if not frueher: continue
        v = frueher[-1]
    else: continue
    if v in gesehen or v == aktuell: continue
    gesehen.add(v); liste.append((v, sha))
    if len(liste) >= anzahl: break

# Prüfsummen der aktuellen Version (gleiche Datei am gleichen Platz wird wiederverwendet)
def pruef(b): return hashlib.sha1(b).hexdigest()
aktuelle = {}
for d, _, fs in os.walk('.'):
    if d.startswith(('./.git', './_site')): continue
    for f in fs:
        p = os.path.join(d, f)[2:].replace('\\', '/')
        if os.path.getsize(p) >= GROSS: aktuelle[p] = pruef(open(p, 'rb').read())

def kopf(v):
    return ("<script>(function(){var P='svh-test-" + v + ":',S=Storage.prototype,g=S.getItem,s=S.setItem,r=S.removeItem,k=S.key;"
            "S.getItem=function(x){return g.call(this,P+x)};S.setItem=function(x,y){return s.call(this,P+x,y)};S.removeItem=function(x){return r.call(this,P+x)};"
            "S.clear=function(){for(var i=this.length-1;i>=0;i--){var n=k.call(this,i);if(n&&n.indexOf(P)===0)r.call(this,n)}};"
            "var sw=navigator.serviceWorker;window.__svhStart=function(l){var me=new URL('sw.js',location.href).href,f='svh-neu';"
            # Achtung: Ist die echte App installiert, steuert zunächst deren Service Worker die Seite. Nur der eigene zählt.
            "if(!sw||(sw.controller&&sw.controller.scriptURL===me)||sessionStorage.getItem(f))return l();document.documentElement.style.visibility='hidden';"
            "sw.register('sw.js').then(function(){return sw.ready}).then(function(){sessionStorage.setItem(f,'1');location.reload()},function(){document.documentElement.style.visibility='';l()})};"
            "addEventListener('DOMContentLoaded',function(){var d=document.createElement('a');d.href='../../';d.textContent='Testversion " + v + " \\u00b7 zur aktuellen Version';"
            "d.style.cssText='position:fixed;left:50%;transform:translateX(-50%);top:calc(2px + env(safe-area-inset-top));z-index:9999;background:#8e2a14;color:#fff6df;font:600 12px sans-serif;padding:3px 10px;border-radius:10px;text-decoration:none;box-shadow:0 2px 6px #0006;opacity:.92;white-space:nowrap';"
            "document.body.appendChild(d)})})();</script>")

SW = """// Service Worker einer Testversion (erzeugt von tools/alte_versionen.py): leitet große Dateien auf die gemeinsame Ablage um.
const MAP = %s;
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  const u = new URL(e.request.url), base = new URL(self.registration.scope);
  if (u.origin !== base.origin || !u.pathname.startsWith(base.pathname)) return;
  const t = MAP[decodeURIComponent(u.pathname.slice(base.pathname.length))];
  // neue Antwort ohne fremde Adresse, damit relative Importe im Ordner der Testversion bleiben
  if (t) e.respondWith(fetch(new URL(t, base)).then((r) => r.blob().then((b) => new Response(b, { status: r.status, headers: r.headers }))));
});
"""

geteilt = set(); fertig = []; os.makedirs(os.path.join(ziel, '_dateien'), exist_ok=True)
for v, sha in liste:
    ordner = os.path.join(ziel, 'v', v); os.makedirs(ordner, exist_ok=True)
    karte = {}
    with tarfile.open(fileobj=io.BytesIO(git('archive', '--format=tar', sha, text=False))) as t:
        for m in t.getmembers():
            if not m.isfile() or m.name.startswith(OHNE) or m.name.endswith('.md') or m.name == 'sw.js': continue
            b = t.extractfile(m).read(); name = m.name
            if len(b) >= GROSS and name != 'index.html':
                h = pruef(b)
                if aktuelle.get(name) == h: karte[name] = '../../' + name
                else:
                    endung = os.path.splitext(name)[1].lower()
                    if h not in geteilt:
                        open(os.path.join(ziel, '_dateien', h + endung), 'wb').write(b); geteilt.add(h)
                    karte[name] = '../../_dateien/' + h + endung
                continue
            p = os.path.join(ordner, name); os.makedirs(os.path.dirname(p), exist_ok=True); open(p, 'wb').write(b)
    idx = os.path.join(ordner, 'index.html')
    if not os.path.exists(idx): continue
    h = open(idx, encoding='utf-8').read()
    # Hauptskripte erst starten, wenn der Service Worker die Seite steuert (sonst fehlen die geteilten Dateien)
    skripte = re.findall(r'<script type="module" src="([^"]+)"></script>', h)
    h = re.sub(r'<script type="module" src="[^"]+"></script>', '', h)
    lader = "<script>__svhStart(function(){" + "".join("var e=document.createElement('script');e.type='module';e.src=%s;document.body.appendChild(e);" % json.dumps(s) for s in skripte) + "})</script>"
    h = h.replace('<head>', '<head>' + kopf(v), 1).replace('</body>', lader + '</body>', 1)
    open(idx, 'w', encoding='utf-8').write(h)
    open(os.path.join(ordner, 'sw.js'), 'w', encoding='utf-8').write(SW % json.dumps(karte, ensure_ascii=False))
    fertig.append(v)

json.dump(fertig, open(os.path.join(ziel, 'v', 'versionen.json'), 'w'))
print('Ältere Versionen zum Ausprobieren:', ', '.join(fertig) or 'keine', '| gemeinsam abgelegte Dateien:', len(geteilt))
