"""进山·窝和蛋：窝、三段山上捡的蛋、裂开的蛋。python3 tools/shouhui/nest.py <输出目录>"""
import sys, os, math, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from mountain import Pad, soft, PAPER, INK, GOLD
from PIL import Image
out = sys.argv[1] if len(sys.argv) > 1 else "."; os.makedirs(out, exist_ok=True)
def done(c, name): c.flush(); c.img.resize((c.w, c.h), Image.LANCZOS).save(f"{out}/{name}.webp", quality=86, method=6)
def shell(x=50, y=54, w=31, h=41): return soft([(x + w * math.cos(t / 24 * math.tau) * (1 + .16 * math.sin(t / 24 * math.tau)), y + h * math.sin(t / 24 * math.tau)) for t in range(24)], 1)


def egg(name, seed, col, dark, mark, crack=False):
    c = Pad(100, 100, 2.4, seed); r = random.Random(seed); p = shell()
    if crack: c.oval(50, 52, 46, 46, "#f3cf6e", .55, 9)
    c.cover(p, col, .92, 2.5); c.fill(p[:len(p) // 2 + 2] + [(50 + 24 * math.cos(t / 12 * math.pi), 48 + 30 * math.sin(t / 12 * math.pi)) for t in range(12, -4, -1)], dark, .4, 4)
    mark(c, r); c.oval(39, 34, 6, 10, "#fffdf4", .75, 2.5); c.ink(p, 1.8, .35)
    if crack:
        z = [(20, 50), (30, 56), (37, 46), (46, 57), (54, 45), (62, 56), (70, 46), (80, 51)]; c.ink(z, 4.2, .2, 1, "#ffe9a6", False); c.ink(z, 1.8, .3)
        for a, b in (((37, 46), (34, 36)), ((54, 45), (58, 34)), ((46, 57), (44, 68))): c.ink([a, b], 1.2, .3)
        for a in (-2.4, -1.57, -.75): c.ink([(50 + 47 * math.cos(a), 50 + 45 * math.sin(a)), (50 + 53 * math.cos(a), 50 + 51 * math.sin(a))], 2, .1, .9, "#c98a2c")
    done(c, name)


def leaves(c, r):      # 山脚：落叶的斑
    for x, y, a in ((36, 60, .6), (62, 44, -.5), (52, 78, .1), (66, 68, 1.2), (47, 27, 2.6)):
        f = lambda t, o: (x + math.cos(a) * 13 * t - math.sin(a) * o, y + math.sin(a) * 13 * t + math.cos(a) * o); q = soft([f(-.5, 0), f(0, 5), f(.6, 0), f(0, -5)], 2); c.fill(q, "#a8552c", .85, 1); c.ink([f(-.5, 0), f(.7, 0)], .8, .2, .7)
def needles(c, r):     # 林线：松针
    for x, y in ((35, 48), (60, 36), (50, 62), (66, 64), (42, 80), (47, 22)):
        for a in (-2.2, -1.75, -1.3, -.85): c.ink([(x, y), (x + 10 * math.cos(a), y + 10 * math.sin(a))], 1.5, .2, .9, "#2f5548")
def flakes(c, r):      # 雪线：雪点
    for _ in range(34):
        t, q = r.uniform(0, math.tau), r.uniform(0, .86) ** .6; c.oval(50 + 29 * q * math.cos(t), 54 + 38 * q * math.sin(t), r.uniform(1, 2.8), r.uniform(1, 2.6), "#fdfdfa", 1, .6)


for z, sd, col, dark, m in (("foot", 51, "#e0b77c", "#a8713f", leaves), ("trees", 52, "#9dbb9c", "#4f7a64", needles), ("snow", 53, "#93b1c4", "#4b6d86", flakes)):
    egg("egg-" + z, sd, col, dark, m); egg("egg-" + z + "-crack", sd, col, dark, m, True)

# 窝：草编的一圈，里头垫着软的
def nest(name, w, h, seed, front=False):
    c = Pad(w, h, 2.4 if w < 200 else 2, seed); r = random.Random(seed); cx, cy, rx, ry = w / 2, h * .5, w * .46, h * .36
    ring = lambda a, k: (cx + rx * k * math.cos(a), cy + ry * k * math.sin(a))
    c.cover(soft([ring(t / 30 * math.tau, 1) for t in range(30)], 1), "#a97b48", .95, 3)
    c.fill([(cx + rx * math.cos(t / 20 * math.pi), cy + ry * 1.22 * math.sin(t / 20 * math.pi)) for t in range(21)], "#7d5530", .85, 2.5)
    c.cover(soft([(cx + rx * .74 * math.cos(t / 30 * math.tau), cy - ry * .1 + ry * .6 * math.sin(t / 30 * math.tau)) for t in range(30)], 1), "#efe0bd", .95, 3)
    for i in range(int(w * .9)):
        a = r.uniform(0, math.tau); k = r.uniform(.8, 1.04); d = r.uniform(.12, .32) * r.choice((-1, 1)); drop = max(0, math.sin(a)) * r.uniform(0, ry * .24); o = r.uniform(-.07, .07)
        c.ink([(ring(a + d * j / 3, k + o * j / 3)[0], ring(a + d * j / 3, k + o * j / 3)[1] + drop) for j in range(4)], r.uniform(1, 2.1), .3, .9, r.choice(("#5a4030", "#c9a063", "#dfc188", "#7a5633", "#e8d2a0")))
    for i in range(int(w * .1)):
        a = r.uniform(0, math.tau); x, y = ring(a, 1.0); c.ink([(x, y), (x + 9 * math.cos(a + r.uniform(-.6, .6)), y + 6 * math.sin(a + r.uniform(-.6, .6)))], 1.1, .3, .9, "#7a5633")
    for i in range(9): x = cx + rx * r.uniform(-.55, .55); y = cy - ry * .1 + ry * r.uniform(-.4, .35); c.ink([(x, y), (x + r.uniform(5, 12), y + r.uniform(-3, 3))], .9, .4, .5, "#a98a55")
    done(c, name)
nest("nest-bed", 360, 120, 61)
c = None
# 底栏那一格：小窝里坐着一颗蛋
nest("nest-tmp", 100, 74, 62); im = Image.new("RGBA", (240, 240), (0, 0, 0, 0)); e = Image.open(f"{out}/egg-foot.webp").convert("RGBA").resize((150, 150), Image.LANCZOS); b = Image.open(f"{out}/nest-tmp.webp").convert("RGBA")
im.alpha_composite(b, (0, 72)); im.alpha_composite(e, (45, 14)); fr = b.crop((0, 82, 240, b.height)); im.alpha_composite(fr, (0, 154)); im.save(f"{out}/nest.webp", quality=88, method=6); os.remove(f"{out}/nest-tmp.webp")
