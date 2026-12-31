"""怦然失序三套皮肤的手绘素材：橘子汽水、草莓蛋糕、拼贴手账。python3 tools/shouhui/sweet-skins.py <输出目录>"""
import sys, os, math, random
sys.path.insert(0, os.path.dirname(__file__))
from hand import Canvas, arc, SS
from kit import INK, curve, poly, oval, flip, full, tile, mottle
from PIL import Image

out = sys.argv[1] if len(sys.argv) > 1 else "."
os.makedirs(out, exist_ok=True)
C, S_ = math.cos, math.sin


def rr(x, y, w, h, r, n=8):
    """圆角矩形的边线点。"""
    p = []
    for cx, cy, a in ((x + w - r, y + r, -90), (x + w - r, y + h - r, 0), (x + r, y + h - r, 90), (x + r, y + r, 180)):
        p += [(cx + r * C(math.radians(a + 90 * i / n)), cy + r * S_(math.radians(a + 90 * i / n))) for i in range(n + 1)]
    return p + [p[0]]


def paper(name, base, spots, seed, lines=None, size=200):
    c = Canvas(size, size, seed=seed); rng = random.Random(seed)
    mottle(c, base, spots, seed=seed)
    if lines: lines(c, rng)
    im = c.img.resize((size, size), Image.LANCZOS); tile(im).save(f"{out}/{name}.png")


# ═════ 橘子汽水 ═════
def slice_(name, r, rind, pith, flesh, deep, seed, n=9):
    c = Canvas(r * 2 + 12, r * 2 + 12, seed=seed); o = r + 6; rng = random.Random(seed)
    ring = [(o + r * (1 + rng.uniform(-.012, .012)) * C(t), o + r * (1 + rng.uniform(-.012, .012)) * S_(t)) for t in [i / 40 * math.tau for i in range(41)]]
    full(c, poly(ring), rind, edge=.5); full(c, oval(o, o, r * .88, r * .88), pith, bleed=2)
    for i in range(n):
        a0, a1 = i * math.tau / n + .07, (i + 1) * math.tau / n - .07; m = (a0 + a1) / 2
        p = [(o + r * .1 * C(m), o + r * .1 * S_(m)), (o + r * .72 * C(a0), o + r * .72 * S_(a0))] + [(o + r * .82 * C(a0 + (a1 - a0) * k / 5), o + r * .82 * S_(a0 + (a1 - a0) * k / 5)) for k in range(1, 5)] + [(o + r * .72 * C(a1), o + r * .72 * S_(a1)), (o + r * .1 * C(m), o + r * .1 * S_(m))]
        full(c, poly(p), flesh, bleed=2, edge=.6, grain=.3)
        for _ in range(4):
            a, q = rng.uniform(a0 + .08, a1 - .08), rng.uniform(.34, .66); c.line([(o + r * q * C(a), o + r * q * S_(a)), (o + r * (q + .1) * C(a), o + r * (q + .1) * S_(a))], "#fff3d6", r * .022, .2, .8)
        c.line(p, deep, .9, .4, .6)
    c.line(ring, INK, 2, .5, taper=False); c.save(f"{out}/{name}.png")


slice_("orange", 78, "#f58a1f", "#fff1d2", "#ffab42", "#c25a0c", 3)
slice_("lime", 54, "#77b13a", "#f5fbdf", "#bfe06c", "#5c8f2a", 9, 8)


def jelly(name, base, deep, lite, seed):
    c = Canvas(200, 72, seed=seed); p = rr(8, 8, 184, 54, 24); rng = random.Random(seed)
    full(c, poly(p), base, bleed=1.5, edge=.55, grain=.12)
    c.wash(poly(rr(14, 38, 172, 22, 11)), deep, alpha=.5, bleed=4, edge=.2)
    full(c, poly(rr(26, 15, 82, 11, 5.5)), lite, bleed=1.5, edge=.1); full(c, oval(122, 20, 6, 4.6), lite, bleed=1, edge=.1)
    for _ in range(9):
        x, y, r = rng.uniform(26, 176), rng.uniform(32, 55), rng.uniform(1.8, 4); c.line(arc(x, y, r, 0, 350, 16), lite, 1.2, .2, .9, taper=False)
    c.line(p, INK, 2.6, .5, taper=False); c.line(curve([(150, 55), (172, 50), (184, 36)]), deep, 1.6, .3, .7)
    c.save(f"{out}/jelly-{name}.png")


jelly("a", "#ff8a35", "#c44d0a", "#ffe0bd", 11); jelly("b", "#46aec2", "#176b7f", "#d3f4f8", 12); jelly("ta", "#b97fd6", "#6b3b8c", "#f0dcfb", 13); jelly("slide", "#ffcb2e", "#c48a06", "#fff6cc", 14)
# 吸管：一截 104 宽，接得上
c = Canvas(156, 40, seed=15)
full(c, lambda d, S: d.rectangle([-9 * S, 9 * S, 165 * S, 31 * S], fill=255), "#fffaf2", bleed=1.2, edge=.3)
for x in range(-26, 182, 26): c.wash(poly([(x, 9.5), (x + 13, 9.5), (x + 5, 30.500), (x - 8, 30.500)]), "#ef4a3c", alpha=1, bleed=1, edge=.35); c.wash(poly([(x, 9.5), (x + 13, 9.5), (x + 5, 30.500), (x - 8, 30.500)]), "#ef4a3c", alpha=1, bleed=1, edge=0, grain=0)
for y, w in ((9, 2), (31, 2.4)): c.line([(-20, y), (176, y)], INK, w, .35, taper=False)
c.img.crop((26 * SS, 0, 130 * SS, 40 * SS)).resize((208, 80), Image.LANCZOS).save(f"{out}/straw.png")
# 冰块、薄荷
c = Canvas(110, 100, seed=16); f1, f2, f3 = [(18, 36), (58, 22), (94, 38), (54, 54), (18, 36)], [(18, 36), (54, 54), (56, 92), (22, 72), (18, 36)], [(54, 54), (94, 38), (90, 74), (56, 92), (54, 54)]
for f, k in ((f1, "#f2fcfd"), (f2, "#c4eaf0"), (f3, "#dbf4f7")): full(c, poly(f), k, bleed=1.5, edge=.5); c.line(f, INK, 1.7, .4)
c.line([(30, 50), (31, 66)], "#ffffff", 3, .3); c.line([(68, 60), (82, 53)], "#ffffff", 2.6, .3); c.save(f"{out}/ice.png")
c = Canvas(120, 90, seed=18)
for pts, col in (([(60, 78), (30, 70), (8, 44), (14, 20), (44, 34), (60, 78)], "#5fae5a"), ([(60, 78), (58, 44), (76, 10), (104, 22), (98, 56), (60, 78)], "#79c06a")):
    q = curve(pts); full(c, poly(q), col, edge=.5); c.line(q, INK, 1.7, .5); m = pts[2] if pts[1][0] < 50 else pts[2]; e = ((pts[2][0] + pts[3][0]) / 2 + 3, (pts[2][1] + pts[3][1]) / 2 + 5); c.line(curve([(60, 78), ((60 + e[0]) / 2, (78 + e[1]) / 2 + 2), e]), "#2f6b34", 1.4, .4)
    for t in (.3, .5, .7): x, y = 60 + (e[0] - 60) * t, 78 + (e[1] - 78) * t; c.line([(x, y), (x + (9 if pts[1][0] > 50 else -2), y - 9)], "#2f6b34", .9, .3, .7); c.line([(x, y), (x + (1 if pts[1][0] > 50 else -11), y - (11 if pts[1][0] > 50 else 1))], "#2f6b34", .9, .3, .7)
c.save(f"{out}/mint.png")
# 气泡、水花
c = Canvas(44, 44, seed=19); c.wash(oval(22, 22, 17, 17), "#ffffff", alpha=.5, bleed=2, edge=.9); c.line(arc(22, 22, 17, 0, 356, 40), "#ffffff", 1.8, .3, .95, taper=False); full(c, oval(15.5, 15, 4, 3), "#ffffff", bleed=1, edge=0); c.save(f"{out}/bubble.png")
c = Canvas(200, 120, seed=20)
c.line([(100 + 62 * C(math.radians(t)), 84 + 20 * S_(math.radians(t))) for t in range(-160, 176, 6)], "#1c7485", 3.2, .7)
for x, y, s, k in ((44, 56, 8, "#ff8a35"), (68, 30, 11, "#46aec2"), (98, 16, 9, "#ffcb2e"), (128, 28, 12, "#46aec2"), (156, 54, 8, "#ff8a35"), (84, 54, 5, "#46aec2"), (116, 52, 5, "#ffcb2e")):
    q = curve([(x, y - s * 1.5), (x + s * .8, y + s * .2), (x, y + s), (x - s * .8, y + s * .2), (x, y - s * 1.5)]); full(c, poly(q), k, bleed=1, edge=.5); c.line(q, INK, 1.3, .3)
c.save(f"{out}/fizz.png")
paper("soda-sky", "#a9e0e4", ["#c3edef", "#8fd3d9", "#b9e8e2"], 21); paper("soda-glass", "#eefafa", ["#ffffff", "#d3f0f2", "#e3f6f4"], 22)


# ═════ 草莓蛋糕 ═════
def eclair(name, ice, deep, zig, seed):
    c = Canvas(200, 82, seed=seed); b = rr(8, 14, 184, 58, 28); rng = random.Random(seed)
    full(c, poly(b), "#c98a4a", bleed=1.5, edge=.6, grain=.25); c.wash(poly(rr(14, 50, 172, 20, 10)), "#7d4a1d", alpha=.55, bleed=4)
    q = curve([(12, 36), (22, 14), (60, 8), (140, 8), (178, 14), (188, 36), (174, 49), (158, 41), (138, 52), (116, 43), (94, 53), (72, 43), (50, 52), (30, 42), (12, 36)])
    full(c, poly(q), ice, bleed=1.5, edge=.45); c.line(b, INK, 2.4, .5, taper=False); c.line(q, INK, 1.7, .4)
    c.line(curve([(28 + i * 12, 20 if i % 2 else 34) for i in range(13)]), zig, 3.6, .4, 1); c.line([(40, 13), (74, 11)], "#ffffff", 2.4, .3, .8)
    for _ in range(8): x, y, a = rng.uniform(28, 172), rng.uniform(15, 40), rng.uniform(0, 3); c.line([(x, y), (x + 5 * C(a), y + 3 * S_(a))], rng.choice(["#ffe08a", "#ffffff", "#6fae5a", "#f28aa0"]) if ice != "#ffd66b" else rng.choice(["#e8425a", "#ffffff", "#6fae5a"]), 2.4, .1, 1, taper=False)
    c.save(f"{out}/eclair-{name}.png")


eclair("a", "#ee4f68", "#a51f38", "#ffd9df", 31); eclair("b", "#fff4e4", "#d9a878", "#e58b9d", 32); eclair("ta", "#b48ae0", "#6b479a", "#f0e2ff", 33); eclair("slide", "#ffd66b", "#c08a14", "#fff7d8", 34)


def berry(name, seed, w=100, h=118):
    c = Canvas(w, h, seed=seed); q = curve([(50, 112), (22, 88), (9, 54), (18, 32), (50, 28), (82, 32), (91, 54), (78, 88), (50, 112)]); rng = random.Random(seed)
    full(c, poly(q), "#e23b50", edge=.55, grain=.12); c.wash(poly(curve([(76, 40), (88, 56), (74, 88), (52, 108), (66, 78), (76, 40)])), "#8f1428", alpha=.45, bleed=6); full(c, oval(31, 50, 7, 11), "#ff8d98", bleed=4, edge=0)
    for x, y in ((30, 72), (46, 48), (64, 46), (78, 58), (50, 66), (66, 68), (42, 86), (58, 86), (50, 100), (22, 58)): full(c, oval(x, y, 2, 3), "#ffe39a", bleed=.8, edge=.2); c.line(arc(x, y, 3.4, 150, 330, 10), "#8f1428", 1, .2, .8)
    c.line(q, INK, 2.2, .5, taper=False)
    lf = curve([(50, 20), (34, 12), (14, 20), (10, 34), (28, 32), (34, 42), (50, 32), (66, 42), (72, 32), (90, 34), (86, 20), (66, 12), (50, 20)]); full(c, poly(lf), "#6aa84f", edge=.5); c.line(lf, INK, 1.8, .4)
    for e in ((18, 26), (34, 36), (66, 36), (82, 26)): c.line([(50, 24), e], "#2f6b34", 1.1, .3, .7)
    c.line(curve([(50, 20), (49, 10), (54, 3)]), "#4e7f38", 3.4, .4); c.save(f"{out}/{name}.png")


berry("berry", 41)
# 奶油：横着铺满，顶上滴下来
c = Canvas(390, 118, seed=42); x = 390; p = [(400, -20), (400, 34)]
for dx, dep in ((40, 58), (34, 34), (46, 78), (38, 40), (44, 32), (40, 62), (36, 36), (44, 88), (34, 40), (44, 52)): p += [(x - dx * a, 22 + (dep - 6) * k) for a, k in ((.04, 0), (.16, .5), (.24, .84), (.36, .98), (.5, 1.03), (.64, .98), (.76, .84), (.84, .5), (.96, 0))]; x -= dx
q = curve(p + [(-12, 24), (-12, -20)], 8); full(c, poly(q), "#fffaf4", bleed=2, edge=.2); c.wash(poly([(a, b - 9) for a, b in q]), "#ffffff", alpha=1, bleed=4, edge=0)
for i in range(6, len(p), 9): a, b = p[i]; c.wash(oval(a + 4, b - 9, 7, 5), "#f0c9c4", alpha=.55, bleed=4)
c.line(q, INK, 2, .5, taper=False); c.save(f"{out}/cream.png")
# 花边：一格 39 宽
c = Canvas(117, 48, seed=43)
for i in range(-1, 4): full(c, oval(19.5 + i * 39, 24, 20, 19), "#fffdf8", bleed=1.2, edge=.3)
full(c, lambda d, S: d.rectangle([-9 * S, 24 * S, 126 * S, 40 * S], fill=255), "#fffdf8", bleed=1.2, edge=.2)
for i in range(-1, 4): c.line(arc(19.5 + i * 39, 24, 19.500, 188, 352, 20), INK, 1.9, .3, taper=False); full(c, oval(19.5 + i * 39, 25, 5, 6), "#f7a3b1", bleed=1); full(c, oval(39 * i, 34, 2.4, 2.4), "#f7a3b1", bleed=.8)
c.line([(-9, 40), (126, 40)], INK, 2, .3, taper=False); c.img.crop((39 * SS, 0, 78 * SS, 48 * SS)).resize((78, 96), Image.LANCZOS).save(f"{out}/lace.png")
c = Canvas(200, 120, seed=44); rng = random.Random(44)
for i in range(15): a, r = -math.pi * (i + .5) / 15, rng.uniform(52, 84); x, y, t = 100 + r * C(a), 98 + r * S_(a), rng.uniform(0, 3); z = [(x - 7 * C(t), y - 7 * S_(t)), (x + 7 * C(t), y + 7 * S_(t))]; c.line(z, INK, 7.4, .1, 1, taper=False); c.line(z, ["#ee4f68", "#fff6ea", "#6fae5a", "#ffd66b", "#b48ae0"][i % 5], 5, .1, 1, taper=False)
c.save(f"{out}/sprinkle.png")


def stripes(c, rng):
    for x in (25, 125): c.wash(lambda d, S, x=x: d.rectangle([x * S, -20 * S, (x + 50) * S, 230 * S], fill=255), "#ffc2cd", alpha=.95, bleed=2, edge=.15, grain=.05)


paper("cake-wall", "#ffd8de", ["#ffe6ea", "#ffcad3"], 45, stripes); paper("biscuit", "#dd9e61", ["#eab57c", "#c98548", "#e4aa6e"], 46)


# ═════ 拼贴手账 ═════
def washi(name, base, pat, seed):
    c = Canvas(200, 66, seed=seed); rng = random.Random(seed)
    L = [(8 + (rng.uniform(0, 7) if i % 2 else 0), 10 + i * 46 / 10) for i in range(11)]; R = [(192 - (rng.uniform(0, 7) if i % 2 else 0), 10 + i * 46 / 10) for i in range(11)]; q = [*L, *R[::-1], L[0]]
    c.wash(poly([(x + 3, y + 4) for x, y in q]), "#54606a", alpha=.35, bleed=3, edge=0); full(c, poly(q), base, bleed=.8, edge=.3, grain=.14)
    k = c.img.copy(); pat(c, rng); m = Image.new("L", c.img.size, 0); poly(q)(__import__("PIL.ImageDraw", fromlist=["x"]).Draw(m), SS); c.img = Image.composite(c.img, k, m)
    c.line(L, INK, 1.2, .2, .75); c.line(R, INK, 1.2, .2, .75); c.line([L[0], R[0]], INK, 1.7, .4, .9); c.line([L[-1], R[-1]], INK, 1.9, .4, .9); c.save(f"{out}/washi-{name}.png")


def p_stripe(c, rng):
    for i in range(-3, 16): c.line([(i * 15, 60), (i * 15 + 26, 6)], "#fff6ea", 5, .4, .9, taper=False)


def p_dot(c, rng):
    for i in range(12):
        for j in range(3): full(c, oval(16 + i * 16 + (8 if j % 2 else 0), 18 + j * 15, 3.4, 3.4), "#fdfaf0", bleed=1, edge=.2)


def p_check(c, rng):
    for i in range(13): c.line([(6 + i * 16, 8), (6 + i * 16, 58)], "#f3e8ff", 4, .3, .75, taper=False)
    for y in (20, 34, 48): c.line([(4, y), (196, y)], "#f3e8ff", 4, .3, .75, taper=False)


def p_flower(c, rng):
    for i in range(7):
        x, y = 24 + i * 26, 25 + (16 if i % 2 else 0)
        for k in range(5): full(c, oval(x + 4.6 * C(k * math.tau / 5), y + 4.6 * S_(k * math.tau / 5), 3.4, 3.4), "#fffdf4", bleed=.8, edge=.3)
        full(c, oval(x, y, 2.4, 2.4), "#e98a2c", bleed=.6, edge=.2)


washi("a", "#e4775f", p_stripe, 51); washi("b", "#5f9f97", p_dot, 52); washi("ta", "#a184c6", p_check, 53); washi("slide", "#f7cf4a", p_flower, 54)
# 尺子：一段 156 宽
c = Canvas(236, 60, seed=55); full(c, lambda d, S: d.rectangle([-9 * S, 8 * S, 245 * S, 50 * S], fill=255), "#efc35a", bleed=1.2, edge=.3, grain=.2)
for i in range(-1, 32): c.line([(i * 7.8, 9), (i * 7.8 + .4, 9 + (17 if i % 5 == 0 else 10))], "#59380a", 1.5 if i % 5 else 2, .15, .95, taper=False)
for y, w in ((8, 2), (50, 2.4)): c.line([(-9, y), (245, y)], INK, w, .3, taper=False)
c.img.crop((39 * SS, 0, 195 * SS, 60 * SS)).resize((312, 120), Image.LANCZOS).save(f"{out}/ruler.png")
c = Canvas(200, 120, seed=56)
for a in (-2.75, -2.2, -1.570, -.95, -.4): c.line([(100 + 46 * C(a), 98 + 44 * S_(a)), (100 + 86 * C(a), 98 + 84 * S_(a))], "#cf4630", 5.4, .6)
for a in (-2.47, -1.9, -1.25, -.67): c.line([(100 + 56 * C(a), 98 + 54 * S_(a)), (100 + 70 * C(a), 98 + 68 * S_(a))], "#cf4630", 3, .5, .85)
c.save(f"{out}/burst.png")
# 贴纸：回形针、压干的叶子、小花、星星
c = Canvas(44, 96, seed=57); q = curve([(16, 26), (16, 72), (24, 82), (32, 72), (32, 18), (22, 8), (11, 18), (11, 76)]); c.line(q, INK, 5, .3, 1, taper=False); c.line(q, "#aab7c2", 3, .3, 1, taper=False); c.save(f"{out}/clip.png")
c = Canvas(110, 120, seed=58); st = curve([(20, 112), (46, 72), (74, 34), (92, 10)]); 
for i, (x, y) in enumerate(((36, 88), (48, 70), (60, 53), (72, 37), (84, 21))):
    for s in (-1, 1):
        L = 25 - i * 2.4; ax, ay = (x - L * .95, y - L * .5) if s < 0 else (x + L * .75, y + L * .7); mx, my = (x + ax) / 2, (y + ay) / 2; px, py = -(ay - y) * .24, (ax - x) * .24; q = curve([(x, y), (mx + px, my + py), (ax, ay), (mx - px, my - py), (x, y)]); full(c, poly(q), "#8fae78" if s < 0 else "#7a9d68", bleed=1.2, edge=.6); c.line(q, "#3e5a36", 1.2, .3, .85); c.line([(x, y), (ax, ay)], "#3e5a36", .8, .2, .6)
c.line(st, "#4b3f2a", 2.2, .4); c.save(f"{out}/leaf.png")
c = Canvas(80, 80, seed=59)
for k in range(6): a = k * math.tau / 6; q = [(40 + 20 * C(a) + 13 * C(t) , 40 + 20 * S_(a) + 11 * S_(t)) for t in [i / 16 * math.tau for i in range(17)]]; full(c, poly(q), "#f3a7b4", bleed=1.2, edge=.6); c.line(q, INK, 1.3, .3)
full(c, oval(40, 40, 9, 9), "#f2c14a", bleed=1); c.line(arc(40, 40, 9, 0, 355, 20), INK, 1.4, .3, taper=False); c.save(f"{out}/flower.png")


def grid(c, rng):
    for i in range(0, 200, 25): c.line([(i + 12.5, -5), (i + 12.5, 205)], "#b9cddd", 1, .25, .75, taper=False); c.line([(-5, i + 12.5), (205, i + 12.5)], "#b9cddd", 1, .25, .75, taper=False)


paper("grid", "#f4f8f8", ["#ffffff", "#e9f1f3"], 60, grid); paper("card", "#fffcf2", ["#fff7e2", "#ffffff"], 61)
print("ok", out)
