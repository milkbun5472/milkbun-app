"""进山：36 样物件和山路上的他。python3 tools/shouhui/mountain-items.py <输出目录>
文件名＝段-类-成色（跟物件表的 id 一样）。界面靠这个名字认图，她想换哪张就换哪张。"""
import sys, os, math, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from mountain import Pad, jag, soft, arc, PAPER, INK, RED, GOLD, DEEP
from PIL import Image
out = sys.argv[1] if len(sys.argv) > 1 else "."; os.makedirs(out, exist_ok=True)
STEM, LEAF, DK = "#5a4030", "#5f8a63", "#3f6b56"


def pad(seed): return Pad(100, 100, 2.4, seed)
def done(c, name): c.flush(); c.img.resize((c.w, c.h), Image.LANCZOS).save(f"{out}/{name}.webp", quality=86, method=6)
def leaf(c, x, y, a, L, col=LEAF):
    ux, uy = math.cos(a), math.sin(a); f = lambda t, o: (x + ux * L * t - uy * o, y + uy * L * t + ux * o)
    p = soft([f(0, 0), f(.35, L * .24), f(1, 0), f(.35, -L * .24)], 2); c.cover(p, col, .85, 1); c.ink(p, .9, .2); c.ink([f(0, 0), f(.9, 0)], .7, .2, .6)


def mushroom(name, seed, cap, caps, shape="round", spots=None, glow=False, gill="#d9c7a6"):
    c = pad(seed); r = random.Random(seed)
    if glow: c.oval(50, 48, 44, 42, "#f3dc92", .5, 9)
    for x, y, w, h in caps:      # x,y＝菌盖底边中点
        st = soft([(x - w * .17, y - 2), (x + w * .17, y - 2), (x + w * .2, y + h * .9), (x + w * .1, y + h * 1.05), (x - w * .14, y + h * 1.05), (x - w * .22, y + h * .9)], 2)
        c.cover(st, "#efe6cf", .9, 1.5); c.ink(st, 1.3, .3); c.ink([(x - w * .05, y + 4), (x - w * .07, y + h * .8)], .7, .3, .5)
        k = {"round": .85, "flat": .42, "bell": 1.35, "needle": 1.1}[shape]; H = w * k * .62
        dome = [(x + w * .5 * math.cos(t / 14 * math.pi), y - H * math.sin(t / 14 * math.pi) ** (.75 if shape != "bell" else 1.15)) for t in range(15)]
        dome = soft(dome + [(x - w * .3, y + w * .1), (x, y + w * .14), (x + w * .3, y + w * .1)], 2)
        c.cover(dome, cap, .95, 2); c.ink(dome, 1.6, .35)
        for i in range(-3, 4): c.ink([(x + i * w * .05, y + w * .1), (x + i * w * .12, y + 1)], .7, .2, .5)
        for i in range(3): c.ink([(x - w * .3 + i * 5, y - H * .3 - i * 3), (x - w * .18 + i * 5, y - H * .55 - i * 2)], .8, .2, .35)
        if spots:
            for _ in range(int(w / 5)):
                a, q = r.uniform(.3, 2.84), r.uniform(.25, .8); c.oval(x + w * .45 * q * math.cos(a), y - H * q * math.sin(a) - 1, r.uniform(1.4, 3), r.uniform(1.2, 2.4), spots, .95, .6)
    done(c, name)


def ear(name, seed, col):      # 冰耳：贴着石头的一簇薄片
    c = pad(seed); r = random.Random(seed); st = soft([(16, 80), (30, 66), (72, 64), (88, 80), (70, 90), (28, 90)]); c.cover(st, "#8d9a9c", .9, 2); c.ink(st, 1.4)
    for x, y, s in ((32, 58, 17), (66, 56, 18), (49, 42, 19), (46, 66, 14)):
        p = soft([(x + s * (1 + r.uniform(-.25, .2)) * math.cos(i / 11 * math.tau), y + s * .72 * (1 + r.uniform(-.25, .2)) * math.sin(i / 11 * math.tau)) for i in range(11)], 2); c.cover(p, col, .85, 2); c.ink(p, 1.3); c.ink([(x - s * .5, y + 2), (x, y + s * .3), (x + s * .5, y)], .8, .4, .5)
    done(c, name)


def berries(name, seed, col, pts, rad, leaves=(), stems=True, hi=PAPER, dark=None, frost=False):
    c = pad(seed); top = (52, 10)
    if stems:
        for x, y in pts: c.ink([top, ((top[0] + x) / 2 + 3, (top[1] + y) / 2 - 4), (x, y - rad * .7)], 1.5, .4, col=STEM)
        c.flush()
    elif leaves:
        t = min(pts, key=lambda p: p[1]); c.ink([(50, leaves[0][1] - 4), (51, leaves[0][1]), (t[0], t[1] - rad * .6)], 2, .3, col=STEM); c.flush()
    for q in leaves: leaf(c, *q)
    for x, y in sorted(pts, key=lambda p: p[1]):
        p = soft([(x + rad * math.cos(i / 10 * math.tau), y + rad * 1.02 * math.sin(i / 10 * math.tau)) for i in range(10)], 2); c.cover(p, col, .95, 1.6)
        if dark: c.fill([(x - rad * .8, y + rad * .35), (x + rad * .8, y + rad * .2), (x + rad * .4, y + rad * .9), (x - rad * .4, y + rad * .95)], dark, .4, 2)
        c.ink(p, 1.3, .25); c.oval(x - rad * .35, y - rad * .35, rad * .2, rad * .16, hi, .9, .6); c.ink([(x - 1.5, y + rad * .8), (x + 1.8, y + rad * .82)], 1.2, .1, .7)
        if frost: c.oval(x, y - rad * .55, rad * .72, rad * .34, "#f7f7f2", .85, 1.2)
    done(c, name)


def stone(name, seed, shape, col, dark, extra=None):
    c = pad(seed); p = soft(shape, 2); c.cover(p, col, .92, 3)
    ys = [q[1] for q in p]; mid = min(ys) + (max(ys) - min(ys)) * .62; low = [q for q in p if q[1] > mid]; c.fill(low, dark, .45, 5); c.ink(p, 1.8, .4)
    if extra: extra(c)
    done(c, name)


def feather(name, seed, main, tip, bars=None, wide=17, bend=8, fluff=False):
    c = pad(seed); q = lambda t: (18 + 62 * t + bend * math.sin(math.pi * t), 92 - 82 * t); L, R = [], []
    for i in range(15):
        t = .14 + .86 * i / 14; x, y = q(t); w = wide * math.sin(math.pi * min(1, (i + .6) / 14.6)) ** .7; L.append((x - w * .8, y - w * .55)); R.append((x + w * .8, y + w * .62))
    edge = soft(L + R[::-1], 2); c.cover(edge, main, .9, 2.5); c.fill(L[9:] + R[9:][::-1], tip, .8, 3)
    if bars:
        for i in range(2, 13, 2): c.fill([L[i], R[i], R[i + 1], L[i + 1]], bars, .6, 1.5)
    c.ink(edge, 1.2, .5); c.ink([q(-.06), q(.3), q(.65), q(.99)], 2, .2)
    for i in range(1, 14):
        x, y = q(.14 + .86 * i / 14); c.ink([(x, y), (L[i][0] + 4, L[i][1] - 3)], .7, .2, .5); c.ink([(x, y), (R[i][0] + 2, R[i][1] - 4)], .7, .2, .5)
    r = random.Random(seed)
    for _ in range(46 if fluff else 12):
        t = r.uniform(.05, .8 if fluff else .22); x, y = q(t); a = r.uniform(0, math.tau); s = r.uniform(8, 21) if fluff else r.uniform(5, 11); c.ink([(x, y), (x + s * .6 * math.cos(a) + 2, y + s * .6 * math.sin(a)), (x + s * math.cos(a + .4), y + s * math.sin(a + .4))], .7, .5, .5, "#8b867b")
    done(c, name)


# 菌
mushroom("foot-jun-0", 1, "#c9a05c", [(50, 46, 74, 42)], "flat")
mushroom("foot-jun-1", 2, "#e8a13d", [(38, 44, 40, 42), (68, 60, 30, 28)], "bell", glow=True)
mushroom("foot-jun-2", 3, "#f4f1e6", [(50, 48, 52, 40)], "bell", glow=True)
mushroom("trees-jun-0", 4, "#8a6242", [(34, 52, 38, 36), (66, 44, 44, 44)], "round")
mushroom("trees-jun-1", 5, "#dd7a33", [(50, 48, 62, 42)], "round", spots="#f7ecd0")
mushroom("trees-jun-2", 6, "#b9764a", [(50, 30, 30, 48), (28, 42, 27, 38), (73, 42, 27, 38), (40, 54, 25, 32), (62, 54, 25, 32), (24, 66, 21, 22), (78, 66, 21, 22)], "round")
mushroom("snow-jun-0", 7, "#dfe5e4", [(42, 48, 48, 40), (73, 62, 28, 26)], "round")
ear("snow-jun-1", 8, "#b9d3da")
mushroom("snow-jun-2", 9, "#e3b13f", [(30, 36, 13, 50), (43, 26, 14, 60), (56, 32, 13, 54), (69, 42, 12, 45)], "needle")
# 果
L = lambda *a: a
berries("foot-guo-0", 11, "#c4402f", [(30, 58), (54, 68), (74, 52)], 14, [L(52, 12, .5, 26), L(50, 12, 2.6, 26)], dark=DEEP)
berries("foot-guo-1", 12, "#a5452c", [(24, 66), (42, 78), (62, 80), (78, 66), (36, 54), (56, 60), (68, 46)], 10.5, stems=False, dark="#5c2417")
c = pad(13); p = soft([(18, 56), (24, 36), (50, 31), (77, 36), (84, 57), (74, 79), (50, 86), (27, 80)], 2); c.cover(p, "#e07b32", .95, 3); c.fill([(20, 64), (50, 74), (82, 62), (72, 80), (50, 86), (28, 80)], "#a8481f", .5, 5); c.ink(p, 1.8); [leaf(c, 50, 33, a, 22, "#8b8a4e") for a in (.35, 1.4, 2.6, -2.9, -.3)]; c.ink([(50, 33), (52, 18)], 3, .2, col=STEM); c.oval(38, 47, 11, 5, "#f7f7f2", .85, 2); c.oval(62, 44, 9, 4, "#f7f7f2", .8, 2); done(c, "foot-guo-2")
c = pad(14); p = soft([(50, 10), (70, 28), (80, 56), (70, 82), (50, 91), (30, 82), (20, 56), (30, 28)], 2); c.cover(p, "#9a6a43", .95, 3)
for k in range(8):
    y = 24 + k * 8.4; w = 27 * math.sin(math.pi * (y - 4) / 96) ** .8
    for i in range(-3, 4):
        x = 50 + (i + (.5 if k % 2 else 0)) * w * .33
        if abs(x - 50) < w: s = soft([(x - 6, y), (x, y - 6), (x + 6, y), (x, y + 7)], 1); c.cover(s, ("#b98556", "#8a5a38", "#a87448")[(i + k) % 3], .9, 1); c.ink(s, .9, .2)
c.ink(p, 1.6); c.ink([(50, 10), (47, 2)], 3, .2, col=STEM); done(c, "trees-guo-0")
c = pad(15); c.ink([(12, 26), (48, 34), (90, 22)], 2.6, .5, col=STEM); c.flush()
for i in range(15):
    x = 14 + i * 5.2; y = 27 + 7 * math.sin(i / 4.6)
    for s in (-1, 1): c.ink([(x, y), (x + 5, y + s * 15)], 2.2, .1, .9, DK)
for x, y in ((30, 60), (56, 70), (76, 54)):
    c.ink([(x + 2, 32), (x, y - 9)], 1.2, .3, col=STEM); p = soft([(x - 9, y - 5), (x, y - 10), (x + 9, y - 5), (x + 8, y + 7), (x, y + 11), (x - 8, y + 7)], 2); c.cover(p, "#d5463a", .95, 1.5); c.ink(p, 1.3); c.oval(x, y + 7, 4, 2.6, "#4a2a22", .9, .6)
done(c, "trees-guo-1")
berries("trees-guo-2", 16, "#6a4a78", [(34, 44), (50, 42), (66, 45), (40, 57), (57, 57), (72, 58), (34, 69), (49, 71), (64, 71), (43, 83), (57, 84)], 8.8, [L(50, 14, .3, 34), L(50, 14, 2.8, 32)], stems=False, dark="#33213f")
berries("snow-guo-0", 17, "#a8324a", [(30, 62), (48, 54), (66, 62), (40, 77), (58, 77)], 10.5, [L(50, 34, -.6, 24), L(48, 34, -2.5, 24), L(50, 32, -1.5, 22)], stems=False, dark="#5c1628", frost=True)
berries("snow-guo-1", 18, "#d8392f", [(26, 50), (44, 62), (62, 52), (78, 64), (50, 78)], 9.5, [L(50, 14, 2.4, 24), L(54, 14, .8, 24)], dark=DEEP, frost=True)
c = pad(19); p = soft([(26, 42), (38, 32), (62, 32), (75, 42), (70, 66), (50, 87), (30, 66)], 2); c.oval(50, 58, 40, 38, "#bcd2da", .45, 8); c.cover(p, "#d23a3a", .97, 2); c.fill([(30, 62), (70, 62), (50, 87)], "#8c1f28", .45, 5); c.ink(p, 1.7)
for i in range(4):
    for j in range(5 - i): c.ink([(35 + j * 8 + i * 4, 45 + i * 10), (36 + j * 8 + i * 4, 48 + i * 10)], 1.5, .1, .9, "#f3d9a0")
[leaf(c, 50, 34, a, 19, LEAF) for a in (.1, 3.0, -.8, -2.3)]; c.ink([(50, 33), (54, 14)], 2, .3, col=DK); done(c, "snow-guo-2")
# 石
RND = [(10, 60), (18, 38), (44, 26), (72, 30), (90, 50), (86, 70), (62, 82), (28, 80)]
stone("foot-shi-0", 21, RND, "#a2a8a4", "#5c6668", lambda c: [c.ink([(28 + i * 11, 48 + i % 3 * 7), (34 + i * 11, 49 + i % 3 * 7)], .8, .2, .5) for i in range(5)])
def bands(c):
    for i, k in enumerate((PAPER, "#e9d6b4", PAPER)): c.ink([(14 + i * 3, 50 + i * 9), (38, 42 + i * 10), (62, 50 + i * 9), (88 - i * 3, 44 + i * 10)], 3.4 - i * .7, .5, .95, k, False)
stone("foot-shi-1", 22, RND, "#7d8a86", "#3d4a4c", bands)
def shine(c): c.oval(42, 46, 19, 12, "#fff7dc", .75, 6); c.ink([(30, 62), (46, 70), (68, 66)], 1, .4, .4); c.ink([(28, 46), (36, 38), (48, 35)], 1.4, .2, .9, PAPER)
stone("foot-shi-2", 23, RND, "#e9c583", "#cf8f45", shine)
def roots(c):
    for p in ([(50, 6), (42, 24), (26, 44), (20, 70), (28, 90)], [(50, 6), (54, 28), (50, 52), (58, 72), (54, 92)], [(52, 6), (66, 26), (78, 46), (80, 70), (74, 88)], [(30, 40), (46, 50), (72, 44)], [(24, 62), (40, 68), (56, 66)]): c.ink(p, 5.5, .7, 1, STEM); c.ink(p, 2.4, .5, .8, "#a37b57")
stone("trees-shi-0", 24, RND, "#99a29f", "#58635f", roots)
def flint(c):
    for p in ([(34, 26), (46, 48), (28, 66)], [(46, 48), (72, 42)], [(46, 48), (58, 78)]): c.ink(p, 1.4, .3)
    for a in range(5): x, y = 84 + 9 * math.cos(a * 1.3), 22 + 9 * math.sin(a * 1.3); c.ink([(84 + 4 * math.cos(a * 1.3), 22 + 4 * math.sin(a * 1.3)), (x, y)], 1.8, .1, 1, "#e39a35")
stone("trees-shi-1", 25, [(12, 66), (32, 24), (60, 20), (86, 44), (80, 74), (46, 84)], "#5b5753", "#2f2c2a", flint)
def bug(c):
    c.oval(38, 40, 14, 8, "#ffe9ae", .8, 4); c.oval(54, 57, 9, 5.5, "#3b2a1c", .9, .8); c.oval(43, 55, 4, 3.6, "#3b2a1c", .9, .6)
    for i in range(3):
        for s in (-1, 1): c.ink([(49 + i * 5, 57), (46 + i * 7, 57 + s * 10)], 1.1, .2, .9)
    c.ink([(40, 53), (32, 47)], .9, .2); c.ink([(40, 55), (31, 56)], .9, .2)
stone("trees-shi-2", 26, [(20, 58), (28, 34), (50, 18), (74, 32), (84, 58), (70, 82), (40, 84)], "#e5a23a", "#b0621f", bug)
def slate(c):
    for i in range(6): c.ink([(14 + i * 2, 44 + i * 6.4), (48, 41 + i * 6.8), (88 - i * 2, 45 + i * 6)], 1.2, .5, .75)
stone("snow-shi-0", 27, [(8, 56), (22, 34), (60, 30), (92, 46), (90, 64), (56, 82), (18, 78)], "#8593a0", "#465562", slate)
c = pad(28); base = soft([(16, 84), (32, 74), (70, 73), (88, 84), (70, 93), (30, 93)]); c.cover(base, "#8b979b", .9, 2); c.ink(base, 1.4)
for x, w, top, lean in ((30, 14, 40, -8), (72, 14, 36, 9), (42, 16, 22, -3), (60, 17, 12, 3)):
    p = [(x - w / 2, 82), (x - w / 2 + lean, top + 12), (x + lean, top), (x + w / 2 + lean, top + 12), (x + w / 2, 82)]; c.cover(p, "#d6e4e8", .95, 1.5); c.fill([(x, 82), (x + lean, top + 14), (x + w / 2 + lean, top + 12), (x + w / 2, 82)], "#8fb0bd", .6, 1.5); c.ink(p + [p[0]], 1.4, .25); c.ink([p[1], (x + lean, top + 15), p[3]], .9, .1, .7); c.ink([(x + lean, top + 15), (x, 80)], .9, .1, .7)
done(c, "snow-shi-1")
def summit(c):
    c.fill([(26, 44), (48, 14), (70, 34), (60, 40), (50, 34), (40, 44), (32, 40)], "#fbfbf6", 1, 1.5); c.ink([(26, 45), (33, 41), (40, 46), (50, 35), (60, 41), (71, 35)], 1.1, .3)
    c.ink([(48, 13), (48, 2)], 1.6, .1); c.cover([(48, 2), (60, 5), (48, 9)], RED, 1, .6); c.ink([(48, 2), (60, 5), (48, 9)], .9, .1); c.ink([(52, 50), (62, 66), (56, 80)], 1, .5, .6); c.ink([(34, 56), (30, 72)], 1, .5, .5)
stone("snow-shi-2", 29, [(12, 84), (24, 48), (48, 13), (72, 36), (90, 82), (50, 90)], "#7f8f99", "#43525c", summit)
# 羽
feather("foot-yu-0", 31, "#b08a5f", "#6d4c33", "#6d4c33", 13, 5)
feather("foot-yu-1", 32, "#2f3f52", "#1f5a5c", None, 14, 3)
feather("foot-yu-2", 33, "#f0efe6", "#f7f6ef", None, 5.5, 20)
feather("trees-yu-0", 34, "#5d9ccb", "#2f3a48", "#22364d", 15, 7)
feather("trees-yu-1", 35, "#c9c4b6", "#cf3b2e", None, 16, 4)
feather("trees-yu-2", 36, "#cbb594", "#8e7350", "#7d6243", 21, 8, True)
feather("snow-yu-0", 37, "#ece8dc", "#d8d2c2", None, 13, 9, True)
feather("snow-yu-1", 38, "#fbfaf5", "#e6ecec", None, 16, 5)
feather("snow-yu-2", 39, "#6f5a48", "#33291f", "#4a3b2e", 18, 2)
# 山路上的他：斗篷、提灯、背上一个包
c = Pad(48, 60, 3, 41); c.oval(39, 34, 11, 11, "#f3cf6e", .6, 5); pk = soft([(8, 24), (17, 19), (21, 30), (17, 40), (8, 38)]); c.cover(pk, "#c4523a", .95, 1.2); c.ink(pk, 1.2)
ck = soft([(22, 12), (30, 20), (34, 44), (30, 52), (16, 52), (13, 42), (16, 20)], 2); c.cover(ck, "#3f5f73", .95, 1.5); c.fill([(24, 22), (33, 44), (30, 52), (22, 52)], "#22394a", .5, 2); c.ink(ck, 1.5)
hd = soft([(23, 7), (30, 11), (31, 19), (25, 24), (17, 21), (16, 12)], 2); c.cover(hd, "#3f5f73", 1, 1); c.ink(hd, 1.4); c.oval(26.5, 16, 4.2, 4.6, PAPER, 1, .4, 0, 0); c.oval(26.5, 16, 4.2, 4.6, "#ecc9a4", 1, .5)
c.ink([(19, 52), (18, 58)], 2.6, .1); c.ink([(27, 52), (29, 58)], 2.6, .1); c.ink([(28, 30), (38, 27)], 2, .2); c.ink([(38, 27), (38, 31)], 1, .1); lt = [(35, 31), (41, 31), (42, 39), (34, 39), (35, 31)]; c.cover(lt, "#ffe08a", 1, .8); c.ink(lt, 1.1, .1); done(c, "walker")
print("ok")
