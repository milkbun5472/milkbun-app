"""年末的信：信封、蜡封、邮戳、梅枝。python3 tools/shouhui/year-letter.py <输出目录>"""
import sys, os, math, random
sys.path.insert(0, os.path.dirname(__file__))
from hand import Canvas, arc

out = sys.argv[1] if len(sys.argv) > 1 else "."
os.makedirs(out, exist_ok=True)
INK, RED, DEEP, GOLD = "#3b2420", "#a8231f", "#7a1418", "#c99a4a"

# ── 信封 360×240 ──
c = Canvas(360, 240, seed=21)
c.wash(lambda d, S: d.rounded_rectangle([14 * S, 20 * S, 346 * S, 226 * S], 6 * S, fill=255), RED, alpha=1, bleed=3, grain=.1)
c.wash(lambda d, S: d.polygon([(16 * S, 24 * S), (180 * S, 132 * S), (344 * S, 24 * S)], fill=255), DEEP, alpha=.55, bleed=4, edge=.5)
c.wash(lambda d, S: d.polygon([(16 * S, 222 * S), (150 * S, 128 * S), (210 * S, 128 * S), (344 * S, 222 * S)], fill=255), DEEP, alpha=.22, bleed=6)
c.line([(15, 26), (15, 224), (345, 224), (345, 26), (15, 26)], INK, 1.3, .5)
c.line([(16, 26), (180, 134), (344, 26)], INK, 1.2, .7)
c.line([(18, 222), (150, 130)], INK, .9, .6, .6); c.line([(342, 222), (210, 130)], INK, .9, .6, .6)
# 金线回纹
c.line([(28, 210), (110, 210)], GOLD, 1.1, .3, .85); c.line([(250, 210), (332, 210)], GOLD, 1.1, .3, .85)
c.save(f"{out}/envelope.png")

# ── 蜡封 96×96 ──
c = Canvas(96, 96, seed=5)
rng = random.Random(4)
blob = [(48 + (36 + rng.uniform(-4, 3)) * math.cos(t), 48 + (36 + rng.uniform(-4, 3)) * math.sin(t)) for t in [i / 22 * math.tau for i in range(22)]]
c.wash(lambda d, S: d.polygon([(x * S, y * S) for x, y in blob], fill=255), DEEP, alpha=.95, bleed=3, edge=.6)
c.wash(lambda d, S: d.ellipse([22 * S, 22 * S, 74 * S, 74 * S], fill=255), RED, alpha=.7, bleed=3)
c.line(arc(48, 48, 25, 0, 360, 60, .8, rng), INK, .9, .3, .7, taper=False)
c.text((48, 49), "福", 26, "#f3d9a8", alpha=.85)
c.save(f"{out}/seal.png")

# ── 邮戳 110×110 ──
c = Canvas(110, 110, seed=9)
c.line(arc(55, 55, 46, -80, 260, 80, 1.2), DEEP, 1.6, .5, .8, taper=False)
c.line(arc(55, 55, 40, -80, 260, 80, 1.0), DEEP, .8, .4, .6, taper=False)
c.text((55, 40), "2026", 15, DEEP, alpha=.8)
c.text((55, 64), "新年", 19, DEEP, alpha=.8)
for k in range(4): c.line([(4, 30 + k * 7), (20, 30 + k * 7 + 1)], DEEP, .9, .8, .55)
c.save(f"{out}/postmark.png")

# ── 梅枝 220×160 ──
c = Canvas(220, 160, seed=13)
c.line([(8, 150), (60, 112), (104, 96), (150, 60), (206, 30)], INK, 3.2, 1.2)
c.line([(104, 96), (128, 120), (160, 128)], INK, 2, .9)
c.line([(150, 60), (162, 28)], INK, 1.6, .8)
rng = random.Random(8)
for (x, y, r) in [(62, 104, 9), (108, 88, 10), (150, 52, 9), (200, 26, 7), (162, 122, 8), (128, 116, 6), (164, 24, 6), (40, 128, 5)]:
    pet = [(x + r * .55 * math.cos(math.tau * k / 5 + .3), y + r * .55 * math.sin(math.tau * k / 5 + .3)) for k in range(5)]
    for (px, py) in pet:
        c.wash(lambda d, S, px=px, py=py: d.ellipse([(px - r * .55) * S, (py - r * .55) * S, (px + r * .55) * S, (py + r * .55) * S], fill=255), "#d84a4a", alpha=.75, bleed=2, edge=.5)
    c.wash(lambda d, S: d.ellipse([(x - 1.6) * S, (y - 1.6) * S, (x + 1.6) * S, (y + 1.6) * S], fill=255), GOLD, alpha=.9, bleed=1)
c.save(f"{out}/plum.png")
print("ok", out)
