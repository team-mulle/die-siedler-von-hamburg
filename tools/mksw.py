# Erzeugt sw.js mit der Liste der vorab zu speichernden Dateien.
# Aufruf:  python3 tools/mksw.py
# Die Cache-Version ist die App-Version aus js/main.js (VERSION). Neue Version = neuer Cache,
# dadurch holen sich alle Geräte die neuen Dateien. Normalerweise ruft tools/neue_version.py das auf.
import os, sys, json, re
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
ver = sys.argv[1] if len(sys.argv) > 1 else re.search(r"const VERSION = '([^']+)'", open('js/main.js', encoding='utf-8').read()).group(1)
skip = ('assets/t1/', 'assets/t2/', 'assets/modelle/', 'assets/brett3d/')  # werden beim ersten Gebrauch gespeichert
files = ['./']
for root in ['index.html', 'manifest.webmanifest', 'css', 'js', 'assets']:
    if os.path.isfile(root): files.append('./' + root); continue
    for d, _, fs in os.walk(root):
        for f in sorted(fs):
            if f.startswith('.'): continue  # z. B. .DS_Store vom Mac nicht mitnehmen
            p = os.path.join(d, f).replace('\\', '/')
            if not p.startswith(skip): files.append('./' + p)
files = sorted(set(files))
sw = f"""// Service Worker: macht das Spiel offline spielbar
const CACHE = 'siedler-hh-{ver}';
const FILES = {json.dumps(files)};
self.addEventListener('install', (e) => {{ e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, {{ cache: 'reload' }})))).then(() => self.skipWaiting())); }});
self.addEventListener('activate', (e) => {{ e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); }});
const put = (req, r) => {{ if (r && r.ok) {{ const cp = r.clone(); caches.open(CACHE).then((c) => c.put(req, cp)); }} return r; }};
self.addEventListener('fetch', (e) => {{
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  // Eigene Dateien: erst Cache, dann Netz (große Kacheln und 3D-Modelle werden beim ersten Laden gespeichert).
  // Fremde (Schriften, PeerJS, three.js): Netz, sonst Cache.
  // Seite selbst: erst Netz (damit neue Versionen ankommen), offline aus dem Cache
  if (e.request.mode === 'navigate') {{ e.respondWith(fetch(e.request, {{ cache: 'no-store' }}).catch(() => caches.match('./', {{ ignoreSearch: true }}))); return; }}
  if (u.origin === location.origin) {{
    e.respondWith(caches.match(e.request, {{ ignoreSearch: true }}).then((r) => r || fetch(e.request).then((n) => (/\\/assets\\/(t1|t2|modelle)\\//.test(u.pathname) ? put(e.request, n) : n))));
  }} else if (/fonts\\.(googleapis|gstatic)\\.com|unpkg\\.com/.test(u.host)) {{
    e.respondWith(fetch(e.request).then((r) => put(e.request, r)).catch(() => caches.match(e.request)));
  }}
}});
"""
open('sw.js', 'w', encoding='utf-8').write(sw)
print('sw.js erzeugt: Cache', 'siedler-hh-' + ver + ',', len(files), 'Dateien')
