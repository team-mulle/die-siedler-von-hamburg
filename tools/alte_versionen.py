# Legt die letzten älteren Versionen zum Ausprobieren in Unterordner (v/<Version>/).
# Läuft automatisch beim Veröffentlichen (.github/workflows/pruefung.yml). Aufruf von Hand:
#   python3 tools/alte_versionen.py <Zielordner> [Anzahl]
# Braucht die ganze Git-Geschichte (git fetch --unshallow). Jede Version ist der neueste Commit
# mit „Version X.Y.Z“ am Anfang der Beschreibung.
# Damit eine Testversion nichts am echten Spiel verändert, bekommt sie:
#  - einen eigenen Speicher (localStorage-Schlüssel mit Vorsilbe svh-test-<Version>:)
#  - einen eigenen Offline-Speicher (Cache-Name test-siedler-hh-<Version>), der die anderen nicht löscht
#  - oben eine kleine Leiste „Testversion … – zur aktuellen Version“
import io, json, os, re, subprocess, sys, tarfile

ziel = sys.argv[1] if len(sys.argv) > 1 else '_site'
anzahl = int(sys.argv[2]) if len(sys.argv) > 2 else 5
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
aktuell = re.search(r"const VERSION = '([^']+)'", open('js/main.js', encoding='utf-8').read()).group(1)

log = subprocess.run(['git', 'log', '--format=%H %s', 'HEAD'], capture_output=True, text=True, check=True).stdout.splitlines()
gesehen, liste = set(), []
for zeile in log:
    sha, _, titel = zeile.partition(' ')
    m = re.match(r'Version (\d+\.\d+\.\d+)\b', titel)
    if not m or m.group(1) in gesehen or m.group(1) == aktuell: continue
    gesehen.add(m.group(1)); liste.append((m.group(1), sha))
    if len(liste) >= anzahl: break

def leiste(v):
    return ("<script>(function(){var P='svh-test-" + v + ":',S=Storage.prototype,g=S.getItem,s=S.setItem,r=S.removeItem,k=S.key;"
            "S.getItem=function(x){return g.call(this,P+x)};S.setItem=function(x,y){return s.call(this,P+x,y)};S.removeItem=function(x){return r.call(this,P+x)};"
            "S.clear=function(){for(var i=this.length-1;i>=0;i--){var n=k.call(this,i);if(n&&n.indexOf(P)===0)r.call(this,n)}};"
            "addEventListener('DOMContentLoaded',function(){var d=document.createElement('a');d.href='../../';d.textContent='Testversion " + v + " · zur aktuellen Version';"
            "d.style.cssText='position:fixed;left:50%;transform:translateX(-50%);top:calc(2px + env(safe-area-inset-top));z-index:9999;background:#8e2a14;color:#fff6df;font:600 12px sans-serif;padding:3px 10px;border-radius:10px;white-space:nowrap;text-decoration:none;box-shadow:0 2px 6px #0006;opacity:.92';"
            "document.body.appendChild(d)})})();</script>")

fertig = []
for v, sha in liste:
    ordner = os.path.join(ziel, 'v', v)
    os.makedirs(ordner, exist_ok=True)
    daten = subprocess.run(['git', 'archive', '--format=tar', sha], capture_output=True, check=True).stdout
    with tarfile.open(fileobj=io.BytesIO(daten)) as t:
        t.extractall(ordner, members=[m for m in t.getmembers() if not m.name.startswith(('.github', 'tools', 'material'))], filter='data')
    idx = os.path.join(ordner, 'index.html')
    if not os.path.exists(idx): continue
    h = open(idx, encoding='utf-8').read()
    h = h.replace('<head>', '<head>' + leiste(v), 1)
    open(idx, 'w', encoding='utf-8').write(h)
    sw = os.path.join(ordner, 'sw.js')
    if os.path.exists(sw):
        t = open(sw, encoding='utf-8').read()
        t = t.replace("const CACHE = 'siedler-hh-", "const CACHE = 'test-siedler-hh-")
        t = t.replace('ks.filter((k) => k !== CACHE)', "ks.filter((k) => k !== CACHE && k.startsWith('test-'))")
        open(sw, 'w', encoding='utf-8').write(t)
    fertig.append(v)

os.makedirs(os.path.join(ziel, 'v'), exist_ok=True)
json.dump(fertig, open(os.path.join(ziel, 'v', 'versionen.json'), 'w'))
print('Ältere Versionen zum Ausprobieren:', ', '.join(fertig) or 'keine')
