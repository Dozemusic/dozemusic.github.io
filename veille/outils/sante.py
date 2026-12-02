#!/usr/bin/env python3
"""Gardien DOZE : contrôle de santé (lancé par le robot à chaque passage : python3 -I veille/outils/sante.py).
Affiche une ligne par contrôle : OK / ATTENTION / PANNE, puis un résumé. N'utilise que la clé publique de config.js.
Le registre des risques et la réponse prévue pour chacun sont dans veille/GARDIEN.md."""
import json, os, re, subprocess, sys, urllib.request
from collections import Counter
from datetime import datetime, timezone

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
cfg = open(os.path.join(ROOT, "config.js"), encoding="utf-8").read()
URL = re.search(r'supabaseUrl:\s*"([^"]+)"', cfg).group(1)
KEY = re.search(r'supabaseAnonKey:\s*"([^"]+)"', cfg).group(1)
H = {"apikey": KEY, "Authorization": "Bearer " + KEY}
res = []
def note(level, code, msg): res.append((level, code, msg)); print(f"{ {'OK': '✅', 'ATTENTION': '⚠️ ', 'PANNE': '❌'}[level]} [{code}] {msg}")
def get(url, method="GET", timeout=30, raw=False):
    req = urllib.request.Request(url, headers=H, method=method, data=b"{}" if method == "POST" else None)
    with urllib.request.urlopen(req, timeout=timeout) as r:
        body = r.read(); return body if raw else json.loads(body or b"null")

# 1. Code publié : syntaxe et numéros de version cohérents
try:
    subprocess.run(["node", "--check", os.path.join(ROOT, "app.js")], check=True, capture_output=True)
    subprocess.run(["node", "-e", "new Function(require('fs').readFileSync(process.argv[1],'utf8'))", os.path.join(ROOT, "sw.js")], check=True, capture_output=True)
    v = re.search(r'const VERSION = "([\d.]+)"', open(os.path.join(ROOT, "app.js")).read()).group(1)
    idx, sw, rd = (open(os.path.join(ROOT, f)).read() for f in ("index.html", "sw.js", "README.md"))
    bad = [f for f, txt, pat in (("index.html", idx, f"app.js?v={v}"), ("sw.js", sw, f'"ecrin-{v}"'), ("README.md", rd, f"Version {v}")) if pat not in txt]
    note("ATTENTION" if bad else "OK", "CODE", f"version {v}" + (f" absente de {', '.join(bad)}" if bad else ", syntaxe correcte, numéros cohérents"))
except Exception as e: note("PANNE", "CODE", f"erreur de syntaxe ou fichier illisible : {e}")

# 2. Publication GitHub Pages
try:
    out = subprocess.run(["gh", "api", "repos/Dozemusic/dozemusic.github.io/actions/runs?per_page=1", "--jq", ".workflow_runs[0]|[.status,.conclusion,.head_sha[:7]]|@tsv"], capture_output=True, text=True, timeout=60).stdout.split()
    note("OK" if out[:2] == ["completed", "success"] else "PANNE", "PAGES", "dernière publication : " + " ".join(out))
except Exception as e: note("ATTENTION", "PAGES", f"état de la publication inconnu : {e}")

# 3. Base Supabase et catalogue
tracks = []
try:
    tracks = get(URL + "/rest/v1/tracks?select=id,title,source,suno_id,audio_url,hidden,created_at&order=created_at.desc")
    vis = [t for t in tracks if not t.get("hidden")]
    note("OK", "BASE", f"Supabase répond : {len(vis)} titres visibles ({len(tracks) - len(vis)} masqués)")
except Exception as e: note("PANNE", "BASE", f"Supabase ne répond pas : {e}")
if tracks:
    hosts = Counter(re.sub(r"^https://([^/]+)/.*", r"\1", t["audio_url"]) for t in tracks)
    ext = sum(n for h, n in hosts.items() if "supabase.co" not in h)
    share = ext / len(tracks)
    note("ATTENTION" if share > .1 else "OK", "DEPENDANCE",
         f"{ext}/{len(tracks)} titres encore chez Suno (lecture via le lecteur officiel Suno en attendant) ; à l'abri dans le stockage DOZE : {len(tracks) - ext}. Indépendance = réimporter les fichiers d'origine (Studio / Remplacer les sons)")
    last = datetime.fromisoformat(tracks[0]["created_at"].replace("Z", "+00:00")); age = (datetime.now(timezone.utc) - last).days
    note("ATTENTION" if age >= 3 else "OK", "NOUVEAUTES", f"dernier titre ajouté il y a {age} jour(s) (« {tracks[0]['title']} »)")

# 4. Robot suno-sync : version déployée et ce que Suno accepte vu du serveur
sid = next((t["suno_id"] for t in tracks if t.get("suno_id")), None)
if sid:
    try:
        j = get(f"{URL}/functions/v1/suno-sync?probe={sid}", "POST", timeout=120)
        if isinstance(j, dict) and "tests" in j:
            ok = [x for x in j["tests"] if x.get("status") in (200, 206)]
            # Un .m4a CloudFront accepté ne veut rien dire : il est chiffré (muet). On ne migre jamais ça.
            usable = [x for x in ok if "cloudfront.net" not in x.get("url", "")]
            note("ATTENTION", "SUNO", f"Suno refuse ses MP4/MP3 ; le .m4a accepté est chiffré (inutilisable). Lecture via le lecteur officiel Suno ; indépendance réelle par l'import des fichiers d'origine (Studio/Remplacer les sons). Migration auto désactivée." if not usable else f"{len(usable)} adresse(s) audio réellement exploitable(s)")
        else:
            note("ATTENTION", "ROBOT", "suno-sync répond avec l'ancienne version (pas de diagnostic) : redéploiement à faire par Charles")
    except Exception as e: note("PANNE", "ROBOT", f"suno-sync ne répond pas : {e}")

# 5. Référencement
try:
    n = open(os.path.join(ROOT, "sitemap.xml")).read().count("<url>")
    vis = len([t for t in tracks if not t.get("hidden")])
    note("OK" if not tracks or n >= vis + 1 else "ATTENTION", "SITEMAP", f"{n} adresses dans sitemap.xml pour {vis} titres" + ("" if not tracks or n >= vis + 1 else " : relancer veille/outils/partage.py"))
except Exception as e: note("ATTENTION", "SITEMAP", str(e))

worst = "PANNE" if any(r[0] == "PANNE" for r in res) else "ATTENTION" if any(r[0] == "ATTENTION" for r in res) else "OK"
print(f"\nBILAN : {worst} — {sum(r[0] == 'OK' for r in res)} OK, {sum(r[0] == 'ATTENTION' for r in res)} attention, {sum(r[0] == 'PANNE' for r in res)} panne(s)")
sys.exit(0)
