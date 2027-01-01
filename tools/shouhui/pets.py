"""进山·窝里搬来的 6 只。python3 tools/shouhui/pets.py <输出目录> [只画哪只]
自家设计：品种跟着它们原来的，样子不照任何现成的立绘。120×120 的格子，放在圆框里看，四角留空。"""
import sys, os, math, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from mountain import Pad, soft, PAPER, INK, GOLD
from PIL import Image
out = sys.argv[1] if len(sys.argv) > 1 else "."; only = sys.argv[2] if len(sys.argv) > 2 else ""; os.makedirs(out, exist_ok=True)
CREAM, BLUSH = "#fffaf0", "#e58f7c"


def pad(seed): return Pad(120, 120, 3, seed)
def done(c, name): c.flush(); c.img.resize((c.w, c.h), Image.LANCZOS).save(f"{out}/pet-{name}.webp", quality=88, method=6)
def ell(x, y, rx, ry, rot=0, n=30):
    k, s = math.cos(rot), math.sin(rot); p = [(rx * math.cos(i / n * math.tau), ry * math.sin(i / n * math.tau)) for i in range(n)]; return [(x + a * k - b * s, y + a * s + b * k) for a, b in p]
def shape(c, p, col, w=1.7, it=2, alpha=.95):
    p = soft(p, it); c.cover(p, col, alpha, 1.6); c.ink(p, w, .3, taper=False); return p
def curl(c, pts, w, col):      # 细尾巴：先一道墨，里头再填色
    P = [pts[0]]; n = 24
    for i in range(1, n + 1):
        t = i / n; q = pts
        while len(q) > 1: q = [(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t) for a, b in zip(q, q[1:])]
        P.append(q[0])
    c.ink(P, w, .1, 1, INK, False); c.flush(); c.ink(P, w - 3, .1, 1, col, False); c.flush()
def patch(c, p, col, alpha=.9, bleed=1.2): c.fill(p, col, alpha, bleed, .15, .15)
def mir(p, x=60): return [(2 * x - a, b) for a, b in p]
def eyes(c, y, gap=13, r=3.6, col=INK, x=60, blush=True, by=8):
    for s in (-1, 1):
        c.oval(x + s * gap, y, r, r * 1.15, col, 1, .3, 0, 0); c.oval(x + s * gap + 1.1, y - 1.5, r * .36, r * .4, "#ffffff", 1, .2, 0, 0)
        if blush: c.oval(x + s * (gap + 7), y + by, 4.6, 2.8, BLUSH, .55, 1.6)
def smile(c, y, w=4, x=60): c.ink([(x - w, y), (x - w / 2, y + 2.4), (x, y), (x + w / 2, y + 2.4), (x + w, y)], 1.3, .1)
def shadow(c, y=108, rx=30): c.oval(60, y, rx, 4, "#8a7f6c", .35, 2.5)


def penguin():      # 围巾是风里吹起来的，肚皮上几块雪地里的泥点
    c = pad(71); shadow(c)
    for s in (0, 1):
        f = [(46, 103), (36, 108), (40, 112), (54, 110), (56, 103)]; shape(c, mir(f) if s else f, "#e29a3e", 1.4)
    w = [(29, 60), (17, 76), (16, 90), (24, 92), (34, 80)]; shape(c, w, "#3c4854"); shape(c, mir(w), "#3c4854")
    shape(c, [(60, 13), (86, 24), (92, 52), (93, 82), (80, 104), (40, 104), (27, 82), (28, 52), (34, 24)], "#3c4854", 1.9)
    patch(c, soft([(60, 62), (78, 66), (84, 84), (74, 101), (46, 101), (36, 84), (42, 66)]), CREAM, 1)
    patch(c, soft([(60, 40), (68, 29), (82, 33), (84, 48), (72, 60), (48, 60), (36, 48), (38, 33), (52, 29)]), CREAM, 1)
    for x, y, r in ((48, 80, 3.6), (70, 76, 2.8), (62, 91, 4.2), (75, 90, 2.4), (45, 92, 2.2), (59, 78, 1.8)): c.oval(x, y, r, r * .9, "#3c4854", .95, .5)
    eyes(c, 45, 12); b = [(54, 50), (60, 47.5), (66, 50), (60, 56)]; shape(c, b, "#e29a3e", 1.3, 1)
    shape(c, [(35, 60), (60, 66), (85, 60), (87, 67), (60, 74), (33, 67)], "#b5432c", 1.5); shape(c, [(80, 65), (96, 60), (108, 64), (105, 72), (93, 69), (82, 73)], "#b5432c", 1.5)
    for i in range(3): c.ink([(105 + i, 64 + i * 3), (110, 64 + i * 3.4)], 1, .1)
    done(c, "penguin")


def flame(c, x, y, w, hh, lean=0):
    f = lambda k: [(x - w * k, y), (x - w * 1.05 * k, y - hh * .38 * k), (x - w * .35 * k + lean * .4, y - hh * .62 * k), (x + lean, y - hh * k), (x + w * .5 * k + lean * .3, y - hh * .55 * k), (x + w * 1.05 * k, y - hh * .42 * k), (x + w * .9 * k, y)]
    shape(c, f(1), "#d9582b", 1.5); patch(c, soft(f(.66)), "#eda33c", .95); patch(c, soft(f(.36)), "#fbe39a", .95)


def firedog():      # 尾巴是一团火，歪着头等人，舌头吐着
    c = pad(72); shadow(c, 109, 32); flame(c, 92, 100, 14, 48, 6)
    shape(c, [(43, 72), (77, 72), (86, 94), (82, 108), (38, 108), (34, 94)], "#e8b878", 1.8); patch(c, soft([(50, 76), (70, 76), (72, 96), (60, 104), (48, 96)]), CREAM, .95)
    for x in (47, 73): shape(c, ell(x, 104, 8.5, 6), CREAM, 1.5, 1); c.ink([(x - 2, 103), (x - 2, 108)], 1, .1); c.ink([(x + 3, 103), (x + 3, 108)], 1, .1)
    shape(c, [(60, 22), (84, 27), (93, 48), (84, 69), (60, 76), (36, 69), (27, 48), (36, 27)], "#e8b878", 1.9)
    e = [(35, 28), (20, 30), (11, 46), (14, 64), (24, 66), (31, 52), (38, 40)]
    for p in (e, mir(e)): shape(c, p, "#b96a34", 1.7)
    for x in (17, 103): patch(c, soft([(x - 5, 63), (x - 4, 53), (x, 47), (x + 4, 54), (x + 5, 62)]), "#d9582b", .9)
    patch(c, soft([(60, 46), (74, 52), (74, 66), (60, 73), (46, 66), (46, 52)]), CREAM, .95); flame(c, 60, 29, 8, 22, -3)
    eyes(c, 47, 15); shape(c, ell(60, 55, 4, 2.9), INK, .8, 1, 1); t = [(56, 62), (64, 62), (65, 69), (60, 72), (56, 68)]; shape(c, t, "#d9776a", 1.2); smile(c, 60, 6)
    done(c, "firedog")


def moonfox():      # 抱着自己的大尾巴，坐在月牙上打瞌睡
    c = pad(73); m = [(60 + 47 * math.cos(math.radians(a)), 60 + 47 * math.sin(math.radians(a))) for a in range(12, 172, 8)] + [(60 + 47 * math.cos(math.radians(a)), 45 + 44 * math.sin(math.radians(a)) + 3) for a in range(164, 14, -10)]
    shape(c, m, "#efc968", 1.8, 1)
    shape(c, [(72, 82), (94, 84), (106, 66), (102, 44), (92, 34), (91, 50), (80, 60), (66, 66)], "#c9bcdc", 1.8); patch(c, soft([(92, 35), (103, 46), (104, 58), (95, 54), (91, 49)]), CREAM, .95)
    shape(c, [(42, 62), (74, 62), (84, 82), (76, 95), (44, 95), (35, 82)], "#f1ecf4", 1.8)
    e = [(35, 38), (29, 10), (54, 26)]
    for p in (e, mir(e, 57)): shape(c, p, "#c9bcdc", 1.7, 1)
    for p in ([(38, 33), (34, 18), (48, 27)],): patch(c, soft(p, 1), "#8f7eae", .85); patch(c, soft(mir(p, 57), 1), "#8f7eae", .85)
    shape(c, [(57, 23), (78, 30), (90, 50), (76, 62), (57, 71), (38, 62), (24, 50), (36, 30)], "#f1ecf4", 1.9)
    for x in (44, 70): c.ink([(x - 5, 49), (x - 2, 52), (x + 2, 52), (x + 5, 49)], 1.8, .1)
    for x in (36, 78): c.oval(x, 57, 4.6, 2.7, BLUSH, .55, 1.6)
    shape(c, ell(57, 58, 2.8, 2.1), INK, .8, 1, 1); smile(c, 61.5, 3.4, 57)
    k = [(57 + 6.5 * math.cos(math.radians(a)), 35 + 6.5 * math.sin(math.radians(a))) for a in range(40, 320, 20)] + [(59.5 + 5 * math.cos(math.radians(a)), 35 + 5 * math.sin(math.radians(a))) for a in range(310, 45, -20)]; patch(c, k, "#e3aa45", 1, .4)
    for x in (48, 66): shape(c, ell(x, 91, 6.5, 4.6), CREAM, 1.4, 1)
    for x, y in ((14, 32), (102, 20), (20, 76)): c.ink([(x - 3.5, y), (x + 3.5, y)], 1.3, .1, .9, "#c98a2c"); c.ink([(x, y - 3.5), (x, y + 3.5)], 1.3, .1, .9, "#c98a2c")
    done(c, "moonfox")


def ghostcat():      # 披着波点床单飘着，床单底下漏出一截尾巴
    c = pad(74); c.oval(60, 111, 22, 3, "#8a7f6c", .3, 2.5)
    curl(c, [(80, 92), (104, 106), (116, 82), (98, 68)], 7, "#8d95a5")
    for p in ([(28, 34), (27, 6), (50, 23)], [(92, 34), (93, 6), (70, 23)]): shape(c, p, "#f4f2ee", 1.8, 1)
    b = [(31, 25), (46, 19), (60, 18), (74, 19), (89, 25), (93, 42), (92, 66), (99, 92), (91, 101), (82, 94), (72, 104), (60, 96), (48, 104), (38, 94), (29, 101), (21, 92), (28, 66), (27, 42)]
    shape(c, b, "#f4f2ee", 1.9)
    patch(c, soft([(80, 40), (92, 44), (91, 66), (97, 91), (90, 99), (82, 92), (84, 66)]), "#cfd3dc", .7, 2.5)
    for p in ([(31, 14), (42, 22), (32, 27)], [(89, 14), (78, 22), (88, 27)]): patch(c, soft(p, 1), "#e9b3ab", .85, .6)
    for x, y, r in ((40, 74, 4), (58, 82, 3.4), (77, 72, 4.2), (32, 90, 3), (72, 92, 3), (47, 92, 2.4), (62, 31, 3), (84, 86, 2.8), (50, 68, 2)): c.oval(x, y, r, r * .92, "#5b6478", .95, .6)
    eyes(c, 48, 14, 4.4); smile(c, 57, 4)
    for s in (-1, 1):
        for d in (0, 5): c.ink([(60 + s * 24, 55 + d), (60 + s * 36, 53 + d * 1.6)], 1, .2, .7)
    p = [(35, 62), (27, 66), (28, 75), (38, 75), (42, 67)]; shape(c, p, "#f4f2ee", 1.5); shape(c, mir(p), "#f4f2ee", 1.5)
    done(c, "ghostcat")


def bolt(x, y, s, a=0, w=1):
    p = [(-3, -14), (5, -14), (1, -4), (7, -4), (-5, 14), (-1, 1), (-7, 1)]; k, q = math.cos(a), math.sin(a); return [(x + (u * k - v * q) * s * w, y + (u * q + v * k) * s) for u, v in p]


def boltbird():      # 圆滚滚一只，头顶炸着毛，尾巴是两道闪电
    c = pad(75); shadow(c, 109, 24)
    for a, x, y in ((-1.05, 97, 78), (-.62, 94, 92)): p = bolt(x, y, 1.25, a); p = p + [p[0]]; c.cover(p, "#e3aa45", 1, .6); c.ink(p, 1.5, .15, taper=False)
    for x in (51, 67):
        c.ink([(x, 98), (x, 106)], 2.6, .1, 1, "#7a5633")
        for d in (-5, 0, 5): c.ink([(x, 105), (x + d, 109)], 2.2, .1, 1, "#7a5633")
    crest = [(47, 34), (45, 20), (36, 17), (50, 12), (53, 3), (60, 12), (74, 3), (69, 15), (83, 14), (73, 23), (72, 34)]; c.cover(crest, "#4b5a6b", 1, .8); c.ink(crest, 1.7, .2, taper=False)
    shape(c, [(60, 22), (84, 32), (94, 58), (88, 86), (62, 101), (34, 88), (25, 60), (35, 33)], "#f0c65a", 1.9)
    patch(c, soft([(60, 62), (76, 68), (76, 86), (60, 97), (42, 87), (42, 68)]), CREAM, .95)
    w = [(31, 54), (18, 62), (12, 78), (22, 76), (20, 86), (30, 81), (32, 89), (40, 74)]; shape(c, w, "#4b5a6b", 1.6, 1); w2 = [(89, 54), (97, 62), (101, 73), (92, 72), (92, 82), (84, 78), (81, 70)]; shape(c, w2, "#4b5a6b", 1.6, 1)
    eyes(c, 48, 15, 4); b = [(53, 53), (60, 49.5), (67, 53), (60, 61)]; shape(c, b, "#d9782f", 1.4, 1); c.ink([(54, 54), (60, 55.5), (66, 54)], 1, .1)
    p = bolt(60, 80, .62); patch(c, p, "#e3aa45", 1, .4)
    for q in ([(14, 34), (20, 40), (15, 43), (22, 50)], [(100, 30), (96, 38), (102, 40), (97, 48)]): c.ink(q, 1.7, .1, .95, "#c98a2c")
    done(c, "boltbird")


def imp():      # 叉着腰，一颗小虎牙，尾巴尖是桃心
    c = pad(76); shadow(c, 109, 28); curl(c, [(78, 100), (96, 112), (104, 100), (101, 93)], 5, "#8a3440")
    w = [(36, 70), (18, 56), (7, 60), (12, 70), (9, 80), (19, 79), (24, 88), (36, 84)]
    for p in (w, mir(w)): shape(c, p, "#8a3440", 1.6, 1)
    for q in ([(34, 73), (12, 62)], [(34, 77), (13, 77)]): c.ink(q, 1, .2, .7); c.ink(mir(q), 1, .2, .7)
    shape(c, [(44, 70), (76, 70), (84, 92), (78, 107), (42, 107), (36, 92)], "#4a4148", 1.8); patch(c, soft([(52, 80), (68, 80), (70, 96), (60, 103), (50, 96)]), "#8d7580", .85)
    shape(c, [(101, 100), (90, 91), (93, 82), (101, 86), (109, 82), (112, 91)], "#c4523a", 1.5, 2)
    for x in (48, 72): shape(c, ell(x, 105, 8, 5.4), "#4a4148", 1.5, 1); c.oval(x, 105.5, 3, 2.2, "#d9857c", .95, .4)
    e = [(33, 40), (12, 34), (18, 52), (32, 57)]
    for p in (e, mir(e)): shape(c, p, "#4a4148", 1.6, 1)
    for p in ([(30, 43), (18, 39), (22, 49), (31, 53)],): patch(c, soft(p, 1), "#b5626a", .85); patch(c, soft(mir(p), 1), "#b5626a", .85)
    shape(c, [(60, 24), (84, 29), (93, 49), (84, 70), (60, 77), (36, 70), (27, 49), (36, 29)], "#4a4148", 1.9)
    h = [(38, 31), (30, 20), (32, 7), (40, 14), (51, 25)]
    for p in (h, mir(h)): shape(c, p, "#c4523a", 1.6, 1)
    for q in ([(33, 20), (41, 18)], [(36, 26), (45, 22)]): c.ink(q, 1, .1, .7); c.ink(mir(q), 1, .1, .7)
    for s in (-1, 1):
        c.oval(60 + s * 14, 50, 6.6, 7.2, "#f3d98f", 1, .4, 0, 0); c.oval(60 + s * 13, 51, 3.6, 5, "#2b2226", 1, .3, 0, 0); c.oval(60 + s * 13 + 1.3, 48.8, 1.3, 1.5, "#ffffff", 1, .2, 0, 0); c.oval(60 + s * 22, 61, 4.6, 2.8, "#d9705f", .7, 1.4)
        c.ink([(60 + s * 21, 39), (60 + s * 9, 42.5)], 2, .1, 1, "#241d20")
    c.ink([(51, 62), (56, 66), (64, 66), (70, 61)], 1.7, .1, 1, "#f1d9cf"); t = [(62, 65.8), (67, 64), (65.5, 70)]; c.fill(t, "#fffdf6", 1, .2, 0, 0)
    done(c, "imp")


if __name__ == "__main__":
    for f in (penguin, firedog, moonfox, ghostcat, boltbird, imp):
        if not only or f.__name__ == only: f()
