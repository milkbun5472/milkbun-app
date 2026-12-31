"""把手绘皮肤的图压小、塞进 造物集作品/怦然失序.html 的 ART 那一段。python3 tools/shouhui/pack-skins.py"""
import base64, io, json, os, re, subprocess, sys, tempfile
from PIL import Image
here = os.path.dirname(os.path.abspath(__file__)); html = os.path.join(here, "../../造物集作品/怦然失序.html"); d = tempfile.mkdtemp()
for f in ("sweet-skins.py", "goldfish-pool.py", "night-skins.py"): subprocess.run([sys.executable, os.path.join(here, f), d], check=True)
SETS = {
    "soda": "orange lime ice mint bubble fizz jelly-a jelly-b jelly-ta jelly-slide straw soda-sky soda-glass",
    "techo": "washi-a washi-b washi-ta washi-slide ruler burst clip leaf flower grid card",
    "cake": "berry cream lace sprinkle eclair-a eclair-b eclair-ta eclair-slide cake-wall biscuit",
    "rain": "brolly-a brolly-b brolly-ta brolly-slide puddle plash lamp signal wetleaf street wet",
    "piano": "felt-a felt-b felt-ta felt-slide ivory ebony brass drape rose melody lacquer scarlet",
    "fish": "fish-red fish-white fish-ta fish-gold tail-red tail-white tail-ta tail-gold lantern-red lantern-yellow net-red net-white net-handle water splash",
}
art = {}
for k, names in SETS.items():
    art[k] = {}
    for n in names.split():
        b = io.BytesIO(); Image.open(f"{d}/{n}.png").save(b, "WEBP", quality=82, method=6); art[k][n] = "data:image/webp;base64," + base64.b64encode(b.getvalue()).decode()
s = open(html, encoding="utf8").read(); new = "/*ART*/const ART=" + json.dumps(art, separators=(",", ":")) + ";/*ART-END*/"
s, n = re.subn(r"/\*ART\*/.*?/\*ART-END\*/", lambda m: new, s, flags=re.S); assert n == 1, n
open(html, "w", encoding="utf8").write(s); print({k: sum(map(len, v.values())) // 1024 for k, v in art.items()}, "KB")
