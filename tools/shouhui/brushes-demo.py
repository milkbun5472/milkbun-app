"""笔刷一览：每种笔刷画一笔，拼成一张示意图。python3 tools/shouhui/brushes-demo.py <输出.png>"""
import sys, os, math
sys.path.insert(0, os.path.dirname(__file__))
from hand import Canvas
from PIL import Image, ImageDraw, ImageFont

out = sys.argv[1] if len(sys.argv) > 1 else "brushes.png"
W, H = 260, 150
F = "/usr/share/fonts/truetype/wqy/wqy-zenhei.ttc"
wave = [(20 + i * 11, 82 + 26 * math.sin(i / 3.2)) for i in range(21)]
cells = [
    ("墨线 line", lambda c: c.line(wave, "#3a2a22", 1.6)),
    ("淡彩 wash", lambda c: c.wash(lambda d, S: d.ellipse([60 * S, 40 * S, 200 * S, 125 * S], fill=255), "#6b9bd1", alpha=.8)),
    ("铅笔 pencil", lambda c: [c.pencil([(x, y + k * 7) for x, y in wave], "#3f3f3f", 1.2) for k in (-1, 0, 1)]),
    ("毛笔 brush", lambda c: c.brush(wave, "#1f1a17", 9, dry=.4)),
    ("蜡笔 crayon", lambda c: [c.crayon([(x, y + k * 9) for x, y in wave], col, 7) for k, col in ((-1, "#e0703f"), (0, "#e8b23a"), (1, "#5aa36c"))]),
    ("马克笔 marker", lambda c: [c.marker([(x, y + k * 10) for x, y in wave], col, 9) for k, col in ((-1, "#3d7bd9"), (0, "#e5577a"), (1, "#3d7bd9"))]),
    ("点画 stipple", lambda c: c.stipple(lambda d, S: d.ellipse([70 * S, 35 * S, 190 * S, 128 * S], fill=255), "#2b2b2b", .5)),
    ("甩墨 splatter", lambda c: (c.splatter(130, 80, 60, "#b33a3a", 60), c.splatter(90, 70, 25, "#2b2b2b", 20))),
    ("水粉 gouache", lambda c: (c.gouache(lambda d, S: d.rounded_rectangle([40 * S, 35 * S, 220 * S, 125 * S], 18 * S, fill=255), "#f0b44c"), c.gouache(lambda d, S: d.ellipse([95 * S, 50 * S, 165 * S, 115 * S], fill=255), "#c9453a", angle=-30))),
]
sheet = Image.new("RGB", (W * 3, (H + 26) * 3), "#f6f1e7"); dd = ImageDraw.Draw(sheet); f = ImageFont.truetype(F, 15)
for k, (name, fn) in enumerate(cells):
    c = Canvas(W, H, seed=k + 3); fn(c)
    tmp = f"/tmp/_b{k}.png"; c.save(tmp); im = Image.open(tmp)
    x, y = (k % 3) * W, (k // 3) * (H + 26)
    sheet.paste(im, (x, y + 22), im); dd.text((x + 12, y + 6), name, fill="#6b5d4c", font=f)
sheet.save(out); print("ok", out)
