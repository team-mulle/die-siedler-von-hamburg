# Neue Version erstellen – erledigt alle drei Pflichtschritte auf einmal:
#   1. VERSION in js/main.js um eins hochzählen (1.0.15 -> 1.0.16)
#   2. Eintrag oben in js/changelog.js mit Datum und Uhrzeit (deutsche Zeit)
#   3. sw.js neu erzeugen, damit alle Geräte die neue Version laden
#
# Aufruf (im Terminal, im Ordner des Spiels):
#   python3 tools/neue_version.py "Was ist neu" "Noch etwas Neues"
# Jeder Text in Anführungszeichen wird ein Punkt im Versionsverlauf der App.
# Andere Versionsnummer:  python3 tools/neue_version.py --version 1.1.0 "Großes Update"
import os, re, sys, subprocess, json
from datetime import datetime
try:
    from zoneinfo import ZoneInfo
    jetzt = datetime.now(ZoneInfo('Europe/Berlin'))
except Exception:
    jetzt = datetime.now()

os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
args = sys.argv[1:]
neu = None
if len(args) >= 2 and args[0] == '--version':
    neu = args[1]; args = args[2:]
if not args:
    print('Bitte beschreiben, was neu ist, z. B.:\n  python3 tools/neue_version.py "Neue Karte für den Hafen"')
    sys.exit(1)

main = open('js/main.js', encoding='utf-8').read()
alt = re.search(r"const VERSION = '([^']+)'", main).group(1)
if not neu:
    teile = alt.split('.'); teile[-1] = str(int(teile[-1]) + 1); neu = '.'.join(teile)
main = main.replace(f"const VERSION = '{alt}'", f"const VERSION = '{neu}'", 1)
open('js/main.js', 'w', encoding='utf-8').write(main)

cl = open('js/changelog.js', encoding='utf-8').read()
eintrag = "  { v: %s, d: %s, items: %s },\n" % (json.dumps(neu).replace('"', "'"), "'" + jetzt.strftime('%Y-%m-%d %H:%M') + "'", json.dumps(args, ensure_ascii=False))
pos = cl.index('export const CHANGELOG = [\n') + len('export const CHANGELOG = [\n')
cl = cl[:pos] + eintrag + cl[pos:]
open('js/changelog.js', 'w', encoding='utf-8').write(cl)

subprocess.run([sys.executable, 'tools/mksw.py'], check=True)
print(f'Version {alt} -> {neu} erstellt. Jetzt testen, dann mit GitHub Desktop hochladen (Commit + Push).')
print('Nicht vergessen: Haben sich Dateien, Abläufe oder Werkzeuge geändert? Dann PFLEGE.md und AGENTS.md mit anpassen.')
