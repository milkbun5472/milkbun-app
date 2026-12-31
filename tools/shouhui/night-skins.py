"""怦然失序两套夜里的皮肤：雨夜路口、黑白键。python3 tools/shouhui/night-skins.py <输出目录>"""
import sys, os, math, random
sys.path.insert(0, os.path.dirname(__file__))
from PIL import Image
from hand import Canvas, arc, SS
from kit import INK, curve, poly, oval, full, tile, mottle

out = sys.argv[1] if len(sys.argv) > 1 else "."
os.makedirs(out, exist_ok=True)
C, S_ = math.cos, math.sin
box = lambda x, y, w, h: (lambda d, S: d.rectangle([x * S, y * S, (x + w) * S, (y + h) * S], fill=255))


def ground(name, base, spots, seed, size=200, much=.55, grain=.05):
    c = Canvas(size, size, seed=seed); mottle(c, base, spots, scale=26, seed=seed, much=much, grain=grain); tile(c.img.resize((size, size), Image.LANCZOS)).save(f"{out}/{name}.png")


# ═════ 雨夜路口 ═════
def brolly(name, a, b, deep, lite, seed):
    """一把撑开的小伞：六片伞面深浅相间，边上一兜一兜的。"""
    c = Canvas(200, 96, seed=seed); X = [10, 42, 80, 120, 158, 190]; top = (100, 10); dome = lambda x: curve([(x, 66), ((x * .82 + 100 * .18), 40 - abs(x - 100) * -.02), ((x * .5 + 100 * .5), 19), top])
    c.line(curve([(100, 60), (100, 84), (107, 91), (114, 84)]), INK, 5, .2, taper=False); c.line(curve([(100, 60), (100, 84), (107, 91), (114, 84)]), "#c99a5a", 2.6, .2, taper=False)
    edge = lambda x0, x1: curve([(x0, 66), ((x0 + x1) / 2, 58), (x1, 66)])
    for i in range(5):
        p = dome(X[i]) + dome(X[i + 1])[::-1] + edge(X[i], X[i + 1])[::-1]; full(c, poly(p), a if i % 2 == 0 else b, bleed=1.2, edge=.4, grain=.14)
    c.wash(poly(curve([(150, 60), (186, 64), (160, 38), (118, 16), (142, 38), (150, 60)])), deep, alpha=.42, bleed=5); c.line(curve([(38, 48), (56, 28), (80, 18)]), lite, 4, .3, .9)
    for x in X[1:-1]: c.line(dome(x), deep, 1.5, .3, .8)
    c.line(dome(10) + dome(190)[::-1], INK, 2.6, .4, taper=False)
    for i in range(5): c.line(edge(X[i], X[i + 1]), INK, 2.2, .3, taper=False)
    for x in X: full(c, oval(x, 67, 2.4, 2.4), INK, bleed=.6, edge=0)
    c.line([(100, 10), (100, 2)], INK, 3.4, .2, taper=False)
    for x, y in ((62, 46), (92, 36), (128, 48), (30, 58)): full(c, oval(x, y, 2, 3), "#f4ffff", bleed=.8, edge=0)
    c.save(f"{out}/brolly-{name}.png")


brolly("a", "#f7b23c", "#ffcd6a", "#a35e0c", "#fff0c4", 61); brolly("b", "#d4f1f2", "#a9dbe0", "#3f8791", "#ffffff", 62); brolly("ta", "#b993e6", "#d2b7f3", "#5f3d91", "#f3e8ff", 63); brolly("slide", "#ff7f6b", "#ffa593", "#a32f22", "#ffdcd2", 64)
# 水洼
c = Canvas(200, 76, seed=65); q = curve([(12, 40), (34, 20), (72, 14), (108, 18), (146, 11), (182, 26), (190, 44), (166, 60), (126, 57), (88, 66), (44, 60), (12, 40)])
full(c, poly(q), "#4d9ba4", bleed=1.5, edge=.5, grain=.1); c.wash(poly([(100 + (x - 100) * .76, 39 + (y - 39) * .66) for x, y in q]), "#bfe9ea", alpha=.7, bleed=6, edge=.1); c.wash(oval(74, 34, 22, 6), "#ffd98a", alpha=.75, bleed=5, edge=0); c.line(q, "#eafafa", 3, .5, .95, taper=False)
c.line(curve([(120, 44), (140, 47), (160, 42)]), "#f4ffff", 2, .3, .9); c.line(curve([(36, 42), (52, 46), (66, 44)]), "#f4ffff", 1.8, .3, .8); c.save(f"{out}/puddle.png")
# 踩出来的水
c = Canvas(200, 120, seed=66)
for a, b, w, al in ((64, 20, 3.4, .95), (92, 30, 2, .7)): c.line([(100 + a * C(math.radians(t)), 88 + b * S_(math.radians(t))) for t in range(-165, 180, 6)], "#f0ffff", w, .8, al)
for x, h, k in ((52, 44, -9), (74, 66, -5), (100, 78, 0), (126, 64, 5), (148, 42, 9)): q = curve([(x - 6, 84), (x - 3 + k * .5, 84 - h * .55), (x + k, 84 - h), (x + 4 + k * .5, 84 - h * .5), (x + 6, 84)]); full(c, poly(q), "#e4fbfb", bleed=1, edge=.4); c.line(q, "#2a6a75", 1.3, .3, .85)
for x, y, s in ((34, 30, 5), (62, 10, 5), (138, 12, 6), (168, 32, 5)): q = curve([(x, y - s * 1.5), (x + s * .8, y + s * .2), (x, y + s), (x - s * .8, y + s * .2), (x, y - s * 1.5)]); full(c, poly(q), "#f2ffff", bleed=.8, edge=.4); c.line(q, "#2a6a75", 1.1, .2, .8)
c.save(f"{out}/plash.png")
# 路灯、红绿灯、湿叶子
c = Canvas(110, 300, seed=67); c.line(curve([(22, 306), (22, 120), (24, 46), (44, 24), (66, 30)]), INK, 9, .3, taper=False); c.line(curve([(22, 306), (22, 120), (24, 46), (44, 24), (66, 30)]), "#3d6470", 5.4, .3, taper=False)
q = [(50, 36), (82, 36), (91, 58), (41, 58), (50, 36)]; full(c, poly(q), "#33545f", bleed=1, edge=.4); c.line(q, INK, 2.2, .3, taper=False); full(c, oval(66, 63, 19, 12), "#fff0bd", bleed=1.5, edge=.2); c.line(arc(66, 60, 20, 10, 170, 24), INK, 2, .3, taper=False); full(c, box(14, 196, 16, 8), "#33545f", bleed=1); c.line([(13, 196), (31, 196)], INK, 1.8, .2, taper=False); c.line([(13, 205), (31, 205)], INK, 1.8, .2, taper=False); c.save(f"{out}/lamp.png")
c = Canvas(64, 210, seed=68); c.line([(32, 126), (32, 216)], INK, 9, .3, taper=False); c.line([(32, 126), (32, 216)], "#3d6470", 5.4, .3, taper=False)
q = [(12, 10), (52, 10), (53, 128), (11, 128), (12, 10)]; full(c, poly(q), "#2b4954", bleed=1.5, edge=.5); c.line(q, INK, 2.6, .4, taper=False)
for y, k in ((32, "#ff6a55"), (69, "#6b5a34"), (106, "#2f5d52")): full(c, oval(32, y, 13, 13), k, bleed=1.2, edge=.5); c.line(arc(32, y, 13, 0, 356, 30), INK, 1.8, .3, taper=False); c.line(arc(32, y - 2, 16, 195, 345, 20), INK, 2.4, .3, taper=False)
full(c, oval(27, 27, 4, 3), "#ffe1d8", bleed=1, edge=0); c.save(f"{out}/signal.png")
c = Canvas(90, 84, seed=69); q = curve([(12, 70), (16, 36), (44, 12), (76, 12), (74, 44), (48, 68), (12, 70)]); full(c, poly(q), "#d9822b", edge=.6, grain=.2); c.wash(poly(curve([(12, 70), (48, 68), (74, 44), (76, 12), (52, 44), (12, 70)])), "#8a4312", alpha=.45, bleed=5); c.line(q, INK, 2, .5); c.line(curve([(4, 80), (30, 52), (68, 18)]), INK, 1.7, .3)
for t in (.3, .5, .7): x, y = 12 + 60 * t, 72 - 56 * t; c.line([(x, y), (x + 2, y - 15)], INK, 1, .3, .7); c.line([(x, y), (x + 16, y + 1)], INK, 1, .3, .7)
c.save(f"{out}/wetleaf.png")
# 街：后面那层，远处一排亮着窗的楼
c = Canvas(390, 420, seed=70); rng = random.Random(70); mottle(c, "#12333e", ["#1a4552", "#0c2831"], seed=70); x = -6
while x < 396:
    w, h = rng.uniform(44, 78), rng.uniform(150, 300); full(c, box(x, 420 - h, w, h + 10), rng.choice(["#1b4350", "#173a46", "#205060"]), bleed=1.5, edge=.3); c.line([(x, 422), (x, 420 - h), (x + w, 420 - h), (x + w, 422)], "#0a2129", 2, .5, taper=False)
    for i in range(int(w // 17)):
        for j in range(int(h // 25)):
            if rng.random() < .55: full(c, box(x + 8 + i * 16, 420 - h + 12 + j * 24, 8, 12), rng.choice(["#ffc65a", "#ffdf9c", "#f08a5a", "#8fd0d4"]), bleed=1, edge=.3)
    x += w + rng.uniform(-3, 5)
c.save(f"{out}/street.png")
ground("wet", "#17414d", ["#225866", "#0f303a", "#2c6a72"], 71, much=.4)


# ═════ 黑白键 ═════
def felt(name, a, deep, lite, trim, seed):
    """一条包边的绒：上下两道金线，绒面有毛。"""
    c = Canvas(200, 62, seed=seed); rng = random.Random(seed); q = curve([(8, 12), (60, 9), (130, 11), (192, 9), (194, 30), (192, 52), (130, 50), (70, 53), (8, 51), (6, 31), (8, 12)], 10)
    full(c, poly(q), a, bleed=1, edge=.5, grain=.26); c.wash(poly([(12, 34), (190, 34), (190, 50), (12, 50)]), deep, alpha=.5, bleed=6)
    for _ in range(46): x, y = rng.uniform(14, 184), rng.uniform(17, 44); c.line([(x, y), (x + rng.uniform(3, 8), y - rng.uniform(1, 4))], rng.choice([lite, deep]), .9, .2, .5)
    c.line([(18, 20), (92, 18)], lite, 4, .3, .6)
    for y in (13.5, 48.5): c.line([(11, y), (189, y)], trim, 2.6, .3, .95, taper=False)
    c.line(q, "#0d0b0c", 2.2, .4, taper=False); c.save(f"{out}/felt-{name}.png")


felt("a", "#c9182f", "#6d0717", "#f0687a", "#e9bf63", 81); felt("b", "#f6efe2", "#b9a98f", "#ffffff", "#2a2526", 82); felt("ta", "#7e90ad", "#3c4a66", "#cbd7ea", "#eee3c9", 83); felt("slide", "#dba63a", "#7d5410", "#fbe3a0", "#fff4d2", 84)
# 琴键
c = Canvas(100, 170, seed=85); q = [(4, 0), (96, 0), (96, 156), (90, 165), (10, 165), (4, 156), (4, 0)]
full(c, poly(q), "#f8f2e6", bleed=1.2, edge=.35, grain=.1); c.wash(box(4, 0, 9, 160), "#cdbfa6", alpha=.6, bleed=3); c.wash(box(8, 146, 84, 18), "#c9baa0", alpha=.7, bleed=4); c.line(q, "#141112", 2.4, .4, taper=False); c.line(curve([(66, 60), (70, 84), (64, 110)]), "#cdbfa6", 1, .4, .6); c.line([(24, 14), (24, 92)], "#ffffff", 4, .3, .9); c.save(f"{out}/ivory.png")
c = Canvas(44, 104, seed=86); q = [(5, 0), (39, 0), (39, 90), (34, 99), (10, 99), (5, 90), (5, 0)]; full(c, poly(q), "#1c191b", bleed=1, edge=.3); full(c, poly([(11, 0), (33, 0), (31, 80), (13, 80)]), "#38343a", bleed=2, edge=.3); c.line([(17, 6), (17, 62)], "#8d8790", 2.6, .3, .8); c.line(q, "#0a0809", 2.4, .3, taper=False); c.save(f"{out}/ebony.png")
# 黄铜横条，一截 104
c = Canvas(156, 30, seed=87); full(c, box(-9, 6, 174, 17), "#c99a3f", bleed=1, edge=.4, grain=.2); c.line([(-9, 10), (165, 10)], "#fbe6ab", 3, .3, .9, taper=False); c.line([(-9, 19.5), (165, 19.5)], "#7a5315", 2, .3, .7, taper=False)
for y in (6, 23): c.line([(-20, y), (176, y)], "#120e0c", 2, .3, taper=False)
for x in (26, 78, 130): full(c, oval(x, 14.5, 3.4, 3.4), "#7a5315", bleed=.7); full(c, oval(x - 1, 13.6, 1.3, 1.3), "#fff0c4", bleed=.4, edge=0)
c.img.crop((26 * SS, 0, 130 * SS, 30 * SS)).resize((208, 60), Image.LANCZOS).save(f"{out}/brass.png")
# 幕布：左边一幅（右边翻过来），金绳束着
c = Canvas(96, 430, seed=88); q = curve([(-6, -8), (92, -8), (88, 60), (70, 140), (44, 214), (32, 244), (46, 290), (58, 360), (60, 436), (-6, 436), (-6, -8)], 14); full(c, poly(q), "#b3132b", bleed=1.5, edge=.3, grain=.18)
for i, x in enumerate((12, 30, 50, 70)): c.wash(poly(curve([(x, -8), (x + 9, -8), (x * .9 + 6, 120), (x * .42 + 8, 240), (x * .42 + 3, 240), (x * .8, 120), (x, -8)])), "#5e0615", alpha=.75, bleed=4, edge=.2); c.line(curve([(x + 12, 0), (x * .94 + 12, 110), (x * .44 + 12, 226)]), "#ef5b70", 2.2, .5, .55)
for x in (12, 32, 48): c.wash(poly(curve([(x * .5 + 4, 250), (x * .5 + 9, 250), (x + 8, 340), (x + 9, 436), (x + 1, 436), (x, 340), (x * .5 + 4, 250)])), "#5e0615", alpha=.7, bleed=4, edge=.2)
c.line(q[14:-28], "#140609", 2.4, .5, taper=False)
for y, w in ((236, 7), (246, 7)): c.line(curve([(-4, y), (16, y + 4), (38, y)]), "#140609", w + 2.4, .3, taper=False); c.line(curve([(-4, y), (16, y + 4), (38, y)]), "#e2b352", w - 1, .3, taper=False)
for k in range(-3, 4): c.line(curve([(26 + k * 1.2, 256), (26 + k * 2.2, 276), (26 + k * 2.8, 300 - abs(k) * 2)]), "#e2b352", 2.2, .4, .95)
full(c, oval(26, 256, 7, 6), "#e2b352", bleed=1, edge=.5); c.line(arc(26, 256, 7, 0, 356, 20), "#140609", 1.6, .2, taper=False); c.save(f"{out}/drape.png")
# 玫瑰
c = Canvas(120, 120, seed=89)
for pts in ([(56, 74), (26, 84), (10, 108), (38, 110), (60, 92), (56, 74)], [(66, 74), (96, 82), (112, 104), (84, 110), (64, 92), (66, 74)]): q = curve(pts); full(c, poly(q), "#39502f", edge=.6); c.line(q, "#0d0b0c", 1.9, .4); c.line([pts[0], pts[2]], "#0d0b0c", 1.2, .3, .8)
for r, k, n, o in ((40, "#a70f26", 5, .3), (29, "#c9182f", 5, .9), (18, "#de3a50", 4, .2)):
    for i in range(n): a = o + i * math.tau / n; q = [(60 + r * .5 * C(a) + r * .56 * C(t), 54 + r * .5 * S_(a) + r * .5 * S_(t)) for t in [j / 18 * math.tau for j in range(19)]]; full(c, poly(q), k, bleed=1.4, edge=.6); c.line(q, "#3d0410", 1.7, .4, .9, taper=False)
c.line([(60 + (2 + t * 1.15) * C(t * 1.05), 54 + (2 + t * 1.05) * S_(t * 1.05)) for t in [i * .22 for i in range(48)]], "#3d0410", 1.8, .3, .95); c.save(f"{out}/rose.png")
# 按中飘出来的音符
c = Canvas(200, 120, seed=90); G = "#f1d28a"
for x, y, s, two in ((46, 66, .9, 0), (88, 54, 1.15, 1), (156, 64, .85, 0)):
    st = lambda px: [(px, y), (px + 1, y - 36 * s)]
    for px in ([x, x + 24 * s] if two else [x]): full(c, oval(px - 6 * s, y + 1, 8 * s, 6 * s), G, bleed=.8, edge=.4); c.line(arc(px - 6 * s, y + 1, 7.4 * s, 0, 356, 20), "#120e0c", 1.2, .2, .8, taper=False); c.line(st(px), G, 3.6 * s, .2, 1, taper=False)
    if two: c.line([(x, y - 36 * s), (x + 24 * s + 1, y - 38 * s)], G, 7 * s, .2, 1, taper=False)
    else: c.line(curve([(x + 1, y - 36 * s), (x + 12 * s, y - 26 * s), (x + 11 * s, y - 14 * s)]), G, 4 * s, .3)
for a in (-2.8, -2.2, -.95, -.35): c.line([(100 + 56 * C(a), 104 + 40 * S_(a)), (100 + 84 * C(a), 104 + 62 * S_(a))], G, 3, .5, .9)
c.save(f"{out}/melody.png")
ground("lacquer", "#171516", ["#242022", "#0e0c0d"], 91, much=.4, grain=.09); ground("scarlet", "#b5142c", ["#c9263d", "#940d22"], 92, much=.32)
print("ok", out)
