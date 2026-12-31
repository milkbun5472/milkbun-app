"""怦然失序·捞金鱼那套皮肤：金鱼、灯笼、纸网、水。python3 tools/shouhui/goldfish-pool.py <输出目录>

金鱼照捞鱼摊的样子从上往下看：身子圆、两只眼鼓在两边、尾巴散成三片薄纱。
身子和尾巴分开存，游戏里尾巴自己摆。
"""
import sys, os, math, random
sys.path.insert(0, os.path.dirname(__file__))
from hand import Canvas, arc

out = sys.argv[1] if len(sys.argv) > 1 else "."
os.makedirs(out, exist_ok=True)
INK = "#2c2226"


def curve(p, n=22):
    """过这几个点的一条顺线（Catmull-Rom）。"""
    q = [p[0]] + list(p) + [p[-1]]; o = []
    for i in range(1, len(q) - 2):
        a, b, c, d = q[i - 1], q[i], q[i + 1], q[i + 2]
        for k in range(n):
            t = k / n
            o.append(tuple(.5 * ((2 * b[j]) + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t ** 3) for j in (0, 1)))
    return o + [p[-1]]


def poly(pts):
    return lambda d, S: d.polygon([(x * S, y * S) for x, y in pts], fill=255)


def oval(x, y, a, b):
    return lambda d, S: d.ellipse([(x - a) * S, (y - b) * S, (x + a) * S, (y + b) * S], fill=255)


def flip(p, cy):
    return [(x, 2 * cy - y) for x, y in p]


def full(c, f, color, alpha=1, bleed=2, edge=.35, grain=.1, under=None):
    """压在水上要实：先垫一层不透的底，再上淡彩，才不发灰。"""
    c.wash(f, under or color, alpha=1, bleed=bleed, edge=0, grain=0)
    c.wash(f, color, alpha=alpha, bleed=bleed, edge=edge, grain=grain)


# ── 金鱼：身子 150×108、尾巴 120×112，头朝右 ──
def fish(name, base, deep, patch, veil, seed):
    cy = 54
    c = Canvas(150, 108, seed=seed)
    cv = lambda p: curve([(x, y + 8) for x, y in p])
    top = cv([(8, 42), (22, 31), (44, 17), (74, 11), (104, 14), (126, 25), (138, 38), (140, 46)])
    body = top + flip(top, cy)[::-1]
    # 胸鳍、腹鳍：先铺，压在身子底下
    for s in (0, 1):
        fin = cv([(94, 18), (97, 4), (84, -1), (68, 1), (68, 16)]); fin2 = cv([(46, 21), (38, 5), (24, 7), (28, 28)])
        for f in (fin, fin2):
            f = f if not s else flip(f, cy)
            c.wash(poly(f), veil, alpha=.85, bleed=2, edge=0, grain=.1); c.wash(poly(f), base, alpha=.3, bleed=2, edge=.8)
            c.line(f, INK, .8, .3, .6)
        for k in (0, 1, 2):
            r = [(86 - k * 5, 23), (90 - k * 8, 11 + k)]; c.line(r if not s else flip(r, cy), deep, .7, .3, .5)
    full(c, poly(body), base, grain=.12)
    c.wash(poly(cv([(14, 50), (44, 70), (84, 76), (122, 64), (138, 48), (112, 60), (80, 65), (44, 60), (14, 50)])), deep, alpha=.42, bleed=4, edge=.2)
    # 身上的斑
    rng = random.Random(seed)
    for (x, y, a, b) in patch["at"]:
        blob = [(x + a * (1 + rng.uniform(-.2, .2)) * math.cos(t), y + 8 + b * (1 + rng.uniform(-.2, .2)) * math.sin(t)) for t in [i / 14 * math.tau for i in range(14)]]
        full(c, poly(blob), patch["c"], bleed=2.5, edge=.5)
    # 鳞：背上几排小弧
    for i in range(5):
        for j in (-1, 0, 1):
            x, y = 36 + i * 11, cy + j * 11 + (5 if i % 2 else 0) - 2
            if abs(y - cy) < 21 - abs(i - 2.5) * 2: c.line(arc(x, y, 5.4, 105, 255, 12), deep, .9, .2, .6)
    # 脊背一笔、腮
    c.line(cv([(24, 46), (56, 43), (84, 45)]), deep, 1.5, .5, .55)
    c.line(cv([(102, 19), (95, 32), (96, 46), (95, 60), (102, 73)]), INK, 1, .3, .6)
    c.line(top, INK, 1.7, .4); c.line(flip(top, cy), INK, 1.9, .4)
    # 鼓在两边的眼
    for y in (27.5, 80.5):
        full(c, oval(121, y, 8, 7.4), "#fff8ea", bleed=1, edge=.2, grain=.02)
        c.line(arc(121, y, 7.6, 0, 360, 30), INK, 1.1, .2, .9, taper=False)
        c.wash(oval(123, y, 4.4, 4.4), INK, alpha=1, bleed=.6, edge=.1, grain=0)
        c.wash(oval(124.600, y - 1.700, 1.400, 1.400), "#fffdf6", alpha=1, bleed=.5, edge=0, grain=0)
    c.line(cv([(135, 42), (137.5, 46), (135, 50)]), INK, 1.2, .2, .8)
    c.save(f"{out}/fish-{name}.png")
    # 尾巴：三片纱，越往外越淡
    c = Canvas(120, 112, seed=seed + 40); cy = 56
    mid = curve([(114, 52), (82, 46), (44, 42), (14, 50), (20, 57), (12, 64), (44, 69), (82, 66), (114, 60)])
    up = curve([(116, 54), (94, 36), (64, 16), (28, 5), (10, 10), (24, 20), (18, 28), (42, 35), (78, 47), (112, 57)])
    for f, a in ((up, .86), (flip(up, cy), .86), (mid, .92)):
        c.wash(poly(f), veil, alpha=a, bleed=3, edge=0, grain=.12); c.wash(poly(f), base, alpha=.38, bleed=4, edge=.9, grain=.2)
    for f in (up, flip(up, cy), mid): c.line(f, INK, 1.05, .5, .62)
    for (x, y) in ((24, 12), (34, 22), (44, 30)):
        for s in (0, 1):
            r = curve([(108, 54), (76, 38 - (22 - y) * .25), (x, y)]); c.line(r if not s else flip(r, cy), deep, .9, .4, .55)
    for y in (51, 57, 63): c.line(curve([(108, 56), (66, 55 + (y - 57) * .8), (24, y)]), deep, .9, .4, .5)
    full(c, poly(curve([(119, 45), (100, 45), (90, 56), (100, 67), (119, 67)])), base, bleed=4, edge=.1)
    c.save(f"{out}/tail-{name}.png")


fish("red", "#dd452c", "#8f1d16", {"c": "#fff3e2", "at": [(106, 46, 7, 6)]}, "#ef7d5c", 11)
fish("white", "#fff4e4", "#c98f74", {"c": "#de452c", "at": [(106, 46, 12, 11), (52, 40, 13, 8)]}, "#ffe6d6", 23)
fish("ta", "#b48bd8", "#5d3a86", {"c": "#fbeeff", "at": [(104, 46, 8, 7), (54, 52, 9, 6)]}, "#d3b4ec", 37)
fish("gold", "#f3bb3c", "#a5650f", {"c": "#fff3cf", "at": [(105, 46, 8, 7)]}, "#f9d98a", 51)


# ── 灯笼 76×128 ──
def lantern(name, col, deep, glow, seed):
    c = Canvas(76, 128, seed=seed)
    c.line([(38, 0), (38.500, 16)], INK, 1.6, .3, taper=False)
    side = curve([(24, 24), (9, 40), (6, 58), (9, 76), (24, 92)])
    full(c, poly(side + [(76 - x, y) for x, y in side[::-1]]), col, edge=.5, grain=.14)
    c.wash(oval(38, 60, 15, 25), glow, alpha=.85, bleed=9, edge=0, grain=.04)
    for i in range(7):
        y = 31 + i * 9.200; w = 32 * math.sqrt(max(0, 1 - ((y - 58) / 38) ** 2)); c.line(curve([(38 - w, y - 1.500), (38, y + 2.500), (38 + w, y - 1.500)]), deep, 1.05, .4, .75)
    c.line(side, INK, 1.5, .5); c.line([(76 - x, y) for x, y in side], INK, 1.7, .5)
    for y in (18, 91): full(c, lambda d, S, y=y: d.rectangle([23 * S, y * S, 53 * S, (y + 7) * S], fill=255), "#3d2a22", bleed=1, edge=.4)
    for k in range(-2, 3): c.line(curve([(38 + k * .8, 98), (38 + k * 2, 110), (38 + k * 2.600, 124 - abs(k) * 2)]), "#d9a03a", 1.2, .4, .85)
    c.save(f"{out}/lantern-{name}.png")


lantern("red", "#d23a2a", "#7d1713", "#ff9a5a", 5)
lantern("yellow", "#e8a23a", "#92520f", "#fff0b0", 8)


# ── 纸网 200×92（圈）、柄 40×150 ──
def net(name, rim, seed):
    c = Canvas(200, 92, seed=seed)
    c.wash(oval(100, 46, 86, 33), "#fffaf0", alpha=.72, bleed=3, edge=.35, grain=.3)
    rng = random.Random(seed)
    for _ in range(9):
        x, y = rng.uniform(45, 155), rng.uniform(28, 64); c.line(curve([(x, y), (x + rng.uniform(6, 14), y + rng.uniform(-4, 4)), (x + rng.uniform(16, 26), y + rng.uniform(-3, 3))]), "#cfc4b0", .7, .5, .6)
    e = lambda a, b, s=0: [(100 + a * math.cos(math.radians(t + s)), 46 + b * math.sin(math.radians(t + s))) for t in range(0, 364, 4)]
    c.line(e(88, 35), rim, 6.5, .5, 1, taper=False)
    c.line(e(91.500, 38.500, 20), INK, 1.2, .5, .85, taper=False); c.line(e(84, 31.500, 70), INK, .9, .5, .65, taper=False)
    c.save(f"{out}/net-{name}.png")


net("red", "#d8432f", 3); net("white", "#f2e7d0", 4)
c = Canvas(40, 150, seed=6)
full(c, lambda d, S: d.rounded_rectangle([14 * S, 2 * S, 26 * S, 146 * S], 6 * S, fill=255), "#dfb054", bleed=1.5, edge=.5)
c.line([(14, 4), (13.500, 144)], INK, 1.3, .5); c.line([(26, 4), (26.500, 144)], INK, 1.6, .5)
for y in (36, 72, 108): c.line(curve([(15, y), (20, y + 2), (25, y)]), "#8a5a1a", 1.3, .3, .8)
c.save(f"{out}/net-handle.png")

# ── 水 260×260：上下、左右接得上（游戏里翻着铺）──
c = Canvas(260, 260, seed=17); rng = random.Random(17)
c.wash(lambda d, S: d.rectangle([-40 * S, -40 * S, 300 * S, 300 * S], fill=255), "#2f8a84", alpha=1, bleed=8, edge=0, grain=.1)
for _ in range(9):
    x, y = rng.uniform(0, 260), rng.uniform(0, 260); c.wash(oval(x, y, rng.uniform(26, 60), rng.uniform(8, 17)), rng.choice(["#4fb0a4", "#1f6e6c", "#5fbfae"]), alpha=.42, bleed=12, edge=.5)
for _ in range(17):
    x, y, w = rng.uniform(16, 200), rng.uniform(14, 246), rng.uniform(26, 58); c.line(curve([(x, y), (x + w * .25, y - 4), (x + w * .5, y), (x + w * .75, y + 4), (x + w, y - 1)]), "#d9f6ec", 1.7, .5, .62)
c.save(f"{out}/water.png")

# ── 按中的水花 200×120 ──
c = Canvas(200, 120, seed=29)
for a, b, w, al in ((60, 21, 3.2, .95), (90, 32, 1.8, .65)):
    c.line([(100 + a * math.cos(math.radians(t)), 78 + b * math.sin(math.radians(t))) for t in range(-150, 170, 5)], "#f0fff9", w, .8, al)
for x, y, s in ((52, 44, 7), (78, 22, 9), (104, 12, 7), (130, 26, 10), (154, 48, 6)):
    dr = curve([(x, y - s * 1.6), (x + s * .75, y + s * .1), (x, y + s * .9), (x - s * .75, y + s * .1), (x, y - s * 1.6)]); full(c, poly(dr), "#eafff8", bleed=1, edge=.5); c.line(dr, "#2c5f60", .9, .3, .7)
c.save(f"{out}/splash.png")
print("ok", out)
