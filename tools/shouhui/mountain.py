"""进山：整座山的底图和能点的零件。python3 tools/shouhui/mountain.py <输出目录>"""
import sys, os, math, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from PIL import Image, ImageDraw
import hand
from hand import Canvas, arc, rgb, noise
out = sys.argv[1] if len(sys.argv) > 1 else "."; part = sys.argv[2] if len(sys.argv) > 2 else "all"  # part：bits 只出零件，hill 只出整座山
if __name__ == "__main__": os.makedirs(out, exist_ok=True)
INK, RED, DEEP, GOLD, PAPER = "#33302c", "#b5432c", "#7d2a20", "#e3aa45", "#f5f3ea"
rn = random.Random(12)


class Pad(Canvas):
    """坐标一律用界面上的像素，k＝出图倍数。"""
    def __init__(s, w, h, k=2, seed=7):
        super().__init__(int(w * k), int(h * k), seed); s.k = k; s.buf = None
    def fill(s, pts, col, alpha=.8, bleed=3, edge=.35, grain=.2):
        s.flush(); s.wash(lambda d, S: d.polygon([(x * s.k * S, y * s.k * S) for x, y in pts], fill=255), col, alpha, bleed, edge, grain)
    def oval(s, x, y, rx, ry, col, alpha=.8, bleed=3, edge=.35, grain=.2):
        s.fill([(x + rx * math.cos(t / 40 * math.tau), y + ry * math.sin(t / 40 * math.tau)) for t in range(40)], col, alpha, bleed, edge, grain)
    def cover(s, pts, col, alpha=.8, bleed=3, edge=.35, grain=.2):
        s.fill(pts, PAPER, 1, 1, 0, 0); s.fill(pts, col, alpha, bleed, edge, grain)
    def ink(s, pts, w=1.1, wob=.35, alpha=.9, col=INK, taper=True):
        """攒在一层里画，几百笔也只合成一次。"""
        if s.buf is None: s.buf = Image.new("RGBA", (s.W, s.H), rgb(col) + (0,))
        d = ImageDraw.Draw(s.buf); q = s.k * hand.SS; P = s._densify(pts, 1.2); n = len(P); ph = s.rng.random() * 9; c = rgb(col)
        for i in range(n):
            t = i / max(1, n - 1); a = P[max(0, i - 1)]; b = P[min(n - 1, i + 1)]; dx, dy = b[0] - a[0], b[1] - a[1]; L = math.hypot(dx, dy) or 1
            j = wob * (math.sin(i * .31 + ph) + .5 * (s.rng.random() - .5)); x, y = P[i][0] - dy / L * j, P[i][1] + dx / L * j
            r = max(.2, w * ((.35 + .65 * math.sin(math.pi * t) ** .5) if taper else 1) * (.85 + .3 * s.rng.random())) / 2
            d.ellipse([(x - r) * q, (y - r) * q, (x + r) * q, (y + r) * q], fill=c + (int(255 * alpha),))
            if i: d.line([(px * q, py * q), (x * q, y * q)], fill=c + (int(255 * alpha),), width=max(1, int(2 * r * q)))
            px, py = x, y
    def flush(s):
        if s.buf is not None: s.img = Image.alpha_composite(s.img, s.buf); s.buf = None
    def paste(s, im, x, y):
        s.flush(); q = s.k * hand.SS; lay = Image.new("RGBA", s.img.size, (0, 0, 0, 0)); lay.paste(im, (int(x * q), int(y * q))); s.img = Image.alpha_composite(s.img, lay)
    def out(s, name): s.flush(); s.save(f"{out}/{name}")


def jag(pts, amp, it=4):
    for _ in range(it):
        q = []
        for a, b in zip(pts, pts[1:]):
            L = math.hypot(b[0] - a[0], b[1] - a[1]); o = rn.uniform(-1, 1) * L * amp
            q += [a, ((a[0] + b[0]) / 2 + (a[1] - b[1]) / L * o, (a[1] + b[1]) / 2 + (b[0] - a[0]) / L * o)]
        pts = q + [pts[-1]]
    return pts


def soft(p, it=3):
    """闭合轮廓削圆：直来直去的折线变成手一笔带过的弧。"""
    p = p[:-1] if p[0] == p[-1] else p
    for _ in range(it): p = [q for a, b in zip(p, p[1:] + p[:1]) for q in ((a[0] * .75 + b[0] * .25, a[1] * .75 + b[1] * .25), (a[0] * .25 + b[0] * .75, a[1] * .25 + b[1] * .75))]
    return p + [p[0]]


# ═════ 能点的零件 ═════
def bits():
    def parcel(col, dark, name):
        c = Pad(76, 76, 3, 5)
        body = [(9, 46), (13, 34), (24, 28), (38, 26), (52, 28), (63, 34), (67, 46), (65, 60), (54, 69), (38, 71), (22, 69), (11, 60), (9, 46)]; body = soft(body)
        for ear in ([(37, 29), (28, 23), (22, 11), (12, 9), (14, 21), (24, 29), (37, 30)], [(39, 29), (48, 23), (54, 11), (64, 9), (62, 21), (52, 29), (39, 30)]):
            ear = soft(ear, 2)
            c.cover(ear, col, .9, 1); c.ink(ear, 1.5, .3)
        c.cover(body, col, .95, 2); c.fill([(10, 52), (38, 60), (66, 52), (62, 64), (38, 71), (14, 64)], dark, .5, 3); c.ink(body, 1.7, .4)
        for a in ([(38, 31), (27, 41), (22, 54)], [(39, 31), (50, 41), (55, 54)], [(33, 31), (20, 36)], [(44, 31), (57, 36)]): c.ink(a, 1, .3, .6)
        c.oval(38, 29, 6.5, 5.5, PAPER, 1, .5, 0, 0); c.oval(38, 29, 6.5, 5.5, col, 1, 1); c.ink(arc(38, 29, 6, 0, 360), 1.5, .2); c.out(name)


    parcel("#c4523a", DEEP, "parcel-red.png"); parcel("#5d8a79", "#2d5248", "parcel-green.png"); parcel("#5f86a3", "#2b4a63", "parcel-blue.png")
    for col, name in ((GOLD, "flag-gold.png"), (PAPER, "flag-white.png")):
        c = Pad(48, 48, 3, 4); f = [(15, 6), (25, 10), (33, 8), (43, 14), (32, 18), (25, 22), (15, 24), (15, 6)]
        c.cover(f, col, .95, 1); c.ink(f, 1.3, .3); c.ink([(14, 3), (14.6, 24), (14, 45)], 2.2, .3); c.ink([(9, 45), (20, 45)], 1.1, .4, .6); c.out(name)
    for col, name in ((RED, "cairn-wait.png"), (GOLD, "cairn-met.png")):
        c = Pad(48, 48, 3, 6)
        for x, y, rx, ry, k in ((24, 39, 16, 6.5, "#8d9a9c"), (23, 28.5, 11.5, 5.5, "#b3bab6"), (25, 19, 7.5, 4.6, col)):
            p = [(x + rx * (1 + rn.uniform(-.07, .07)) * math.cos(t / 14 * math.tau), y + ry * (1 + rn.uniform(-.1, .1)) * math.sin(t / 14 * math.tau)) for t in range(14)]; p = soft(p)
            c.cover(p, k, .9, 1); c.ink(p, 1.4, .2); c.ink([(x - rx * .5, y + ry * .35), (x + rx * .4, y + ry * .5)], .8, .3, .5)
        c.out(name)
    c = Pad(60, 92, 3, 8); post = [(27, 42), (34, 42), (34, 91), (27, 91), (27, 42)]; c.cover(post, "#a5764a", .9, 1); c.ink(post, 1.2)
    box = [(6, 45), (6, 22), (9, 12), (17, 7), (44, 7), (52, 12), (55, 22), (55, 45), (6, 45)]; c.cover(box, "#c4523a", .95, 2); c.fill([(42, 8), (55, 20), (55, 45), (42, 45)], DEEP, .5, 2); c.ink(box, 1.6)
    env = [(13, 21), (38, 21), (38, 37), (13, 37), (13, 21)]; c.cover(env, PAPER, 1, 1); c.ink(env, 1); c.ink([(13, 21), (25.5, 31), (38, 21)], 1)
    fl = [(50, 3), (59, 6), (50, 11), (50, 3)]; c.cover(fl, GOLD, 1, 1); c.ink(fl, 1); c.ink([(50, 2), (50, 26)], 1.4); c.out("mailbox.png")

    # 拆出来的五样
    c = Pad(100, 100, 3, 3); c.ink([(52, 95), (49, 66), (51, 38), (54, 16)], 3, .5, col="#5a4030"); c.flush()
    for i in range(9):
        y = 84 - i * 7; x = 50 + (3 if i > 5 else 0)
        for sd in (-1, 1):
            L = 34 - i * 2.4; ex, ey = x + sd * L, y - L * .55; c.ink([(x, y), (ex, ey)], 1.6, .3, col="#5a4030")
            for k in range(2, 11):
                t = k / 10; bx, by = x + (ex - x) * t, y + (ey - y) * t
                for a in (-1, 1): c.ink([(bx, by), (bx + sd * 5 + a * 2, by - 6 + a * 5)], 1.1, .1, .85, "#3f6b56" if (k + i) % 3 else "#24483b")
    c.out("item-pine.png")
    c = Pad(100, 100, 3, 9); st = jag([(12, 62), (20, 40), (42, 27), (68, 29), (87, 46), (88, 64), (72, 79), (42, 83), (18, 76), (12, 62)], .06, 1); st = soft(st, 2)
    c.cover(st, "#8b999d", .9, 3); c.fill([(16, 66), (50, 72), (86, 60), (72, 79), (42, 83), (18, 76)], "#4e5c62", .55, 5); c.ink(st, 1.8, .4)
    c.ink(jag([(27, 49), (42, 43), (58, 57), (78, 47)], .08, 2), 2.6, .3, 1, PAPER); c.flush()
    for _ in range(16): x, y = rn.uniform(25, 78), rn.uniform(40, 74); c.ink([(x, y), (x + rn.uniform(3, 8), y + 2)], .8, .2, .5)
    c.out("item-stone.png")
    c = Pad(100, 100, 3, 2); fe = [(24, 84), (18, 62), (24, 38), (44, 18), (76, 7), (82, 28), (74, 52), (56, 72), (34, 82), (24, 84)]; fe = soft(fe, 2)
    c.cover(fe, "#c9c6b8", .75, 3); c.fill([(44, 18), (76, 7), (82, 28), (60, 36)], "#5d5b58", .75, 4); c.fill([(24, 52), (34, 44), (60, 56), (50, 70)], "#77726a", .55, 4); c.ink(fe, 1.4, .5); c.ink([(16, 97), (32, 68), (50, 42), (74, 11)], 2.2, .3)
    for i in range(16):
        t = .2 + i / 21; x, y = 16 + 58 * t, 97 - 86 * t; c.ink([(x, y), (x + 14 - t * 4, y - 3)], .7, .2, .6); c.ink([(x, y), (x - 5, y - 14 + t * 5)], .7, .2, .6)
    c.out("item-feather.png")
    c = Pad(100, 100, 3, 14); tg = [(31, 21), (69, 20), (81, 35), (80, 91), (20, 92), (19, 35), (31, 21)]; c.cover(tg, "#c08a55", .9, 3); c.fill([(66, 22), (81, 35), (80, 91), (68, 91)], "#7b4d2b", .45, 4); c.ink(tg, 1.8, .4)
    for x in (30, 41, 55, 66): c.ink([(x, 40), (x + 2, 62), (x - 1, 88)], .8, .7, .4)
    c.ink(arc(50, 33, 4, 0, 360), 1.6, .1); c.ink([(50, 32), (42, 16), (53, 5), (60, 14), (51, 31)], 1.7, .4, col=RED); c.ink([(33, 56), (47, 54), (66, 57)], 2, .4); c.ink([(36, 71), (52, 70), (62, 73)], 2, .4); c.out("item-tag.png")
    c = Pad(100, 100, 3, 17); c.oval(50, 50, 40, 40, "#a9c3cf", .5, 7)
    for k in range(6):
        a = k * math.tau / 6 + .26; f = lambda r, o=0: (50 + r * math.cos(a) - o * math.sin(a), 50 + r * math.sin(a) + o * math.cos(a)); c.ink([f(0), f(43)], 2, .3, col="#33525f")
        for r, o in ((15, 8), (25, 11), (34, 7)):
            for z in (-1, 1): c.ink([f(r), f(r + 8, o * z)], 1.5, .2, col="#33525f")
    c.out("item-ice.png")

    # 柜子（底栏那一格用）
    c = Pad(60, 60, 3, 15); b = [(8, 8), (52, 8), (52, 54), (8, 54), (8, 8)]; c.cover(b, "#a5764a", .95, 1.5); c.ink(b, 1.6)
    for y in (23, 38): c.ink([(8, y), (52, y)], 1.6, .2)
    for x, y, k in ((18, 18, RED), (31, 17, GOLD), (42, 18, "#5d8a79"), (22, 33, "#8d9a9c"), (38, 33, "#5f86a3"), (30, 48, "#c08a55")): c.oval(x, y, 4.6, 4, k, 1, .8); c.ink(arc(x, y, 4.4, 0, 360), .9, .15)
    c.ink([(11, 54), (11, 59)], 2.4, .1); c.ink([(49, 54), (49, 59)], 2.4, .1); c.out("cabinet.png")

    # 布、纸、按钮底
    for col, dk, name in (("#c4523a", DEEP, "cloth-red"), ("#5d8a79", "#2d5248", "cloth-green"), ("#5f86a3", "#2b4a63", "cloth-blue"), ("#e2b98a", "#b5804c", "cloth-in")):
        c = Pad(340, 340, 1, 3); full = [(-30, -30), (370, -30), (370, 370), (-30, 370)]; c.fill(full, PAPER, 1, 1, 0, 0); c.fill(full, col, 1, 3, 0, .22)
        for i in range(9): c.oval(rn.uniform(30, 310), rn.uniform(30, 310), rn.uniform(30, 70), rn.uniform(15, 40), dk, .13, 14)
        for i in range(0, 340, 7): c.ink([(i, 0), (i + rn.uniform(-2, 2), 340)], .5, .4, .13); c.ink([(0, i), (340, i + rn.uniform(-2, 2))], .5, .4, .13)
        c.flush(); c.img.convert("RGB").resize((340, 340), Image.LANCZOS).save(f"{out}/{name}.jpg", quality=86)
    c = Pad(195, 422, 2, 31); c.fill([(-40, -40), (240, -40), (240, 460), (-40, 460)], PAPER, 1, 1, 0, 0); c.fill([(-40, -40), (240, -40), (240, 460), (-40, 460)], "#cfd5cd", .5, 20, .2, .3); c.oval(170, 60, 90, 60, "#9fb2b8", .3, 30); c.oval(20, 390, 100, 50, "#cdb58c", .3, 30); c.flush(); c.img.convert("RGB").resize((780, 1688), Image.BICUBIC).save(f"{out}/paper.jpg", quality=80)
    for col, w, name in ((GOLD, 220, "btn-gold"), (PAPER, 220, "btn-paper"), (INK, 220, "btn-ink")):
        c = Pad(w, 54, 3, 6); p = jag([(6, 8), (w - 7, 5), (w - 5, 47), (8, 49), (6, 8)], .006, 4); c.fill(p, PAPER, 1, 1, 0, 0); c.fill(p, col, .97, 2, .12, .12); c.ink(p, 1.3, .5); c.out(name + ".png")



def hill():
    # ═════ 整座山 390×2000 ═════
    hand.SS = 2
    W = [(278, 1840), (325, 1560), (120, 1470), (265, 1370), (100, 1240), (280, 1110), (130, 985), (270, 870), (125, 770), (255, 650), (165, 530), (225, 400)]
    TR = []
    for i in range(len(W) - 1):
        p = [W[max(0, i - 1)], W[i], W[i + 1], W[min(len(W) - 1, i + 2)]]
        for k in range(30):
            t = k / 30; TR.append(tuple(.5 * (2 * p[1][j] + (p[2][j] - p[0][j]) * t + (2 * p[0][j] - 5 * p[1][j] + 4 * p[2][j] - p[3][j]) * t * t + (3 * p[1][j] - p[0][j] - 3 * p[2][j] + p[3][j]) * t ** 3) for j in (0, 1)))
    clear = lambda x, y, d: all(math.hypot(a - x, b - y) > d for a, b in TR)
    b = Pad(390, 2000, 2, 11); full = [(-60, -60), (450, -60), (450, 2060), (-60, 2060)]; b.fill(full, PAPER, 1, 1, 0, 0)
    b.fill([(-60, -60), (450, -60), (450, 520), (-60, 560)], "#8fa9b8", .5, 26, .2, .3); b.oval(300, 120, 120, 34, "#6f8b9d", .22, 18); b.oval(120, 260, 130, 28, "#6f8b9d", .18, 18)
    b.oval(82, 160, 33, 33, PAPER, 1, 1, 0, 0); b.ink(arc(82, 160, 33, 0, 360), 1, .4, .6)
    band = lambda top, base=2060: [(-40, base)] + top + [(430, base)]
    far = jag([(-40, 480), (60, 400), (120, 450), (190, 370), (260, 440), (330, 380), (430, 440)], .09); b.fill(band(far, 900), "#7d95a5", .6, 5); b.ink(far, .9, .4, .5)
    # 主峰：留白当雪，墨线勾，背光一面淡扫
    L = jag([(-40, 640), (70, 500), (118, 402), (150, 350), (176, 268), (215, 215)], .07); R = jag([(215, 215), (262, 292), (290, 318), (330, 420), (430, 560)], .07); ridge = jag([(215, 215), (232, 330), (222, 440), (262, 560), (244, 690), (300, 860)], .1)
    b.fill(band(L + R, 900), PAPER, 1, 1, 0, 0); b.fill(ridge + [(430, 860)] + R[::-1], "#93a9b4", .6, 5, .3, .3)
    b.ink(L + R, 2, .5); b.ink(ridge, 1.2, .5, .7)
    for _ in range(150):
        x, y = rn.uniform(0, 390), rn.uniform(300, 800)
        ly = min(L + R, key=lambda p: abs(p[0] - x))[1]
        if y < ly + 24 or not clear(x, y, 20): continue
        s = 1 if x > 235 else -1; n = rn.uniform(14, 44)
        b.ink(jag([(x, y), (x + s * n * .55, y + n)], .12, 3), rn.uniform(.8, 1.9), .4, rn.uniform(.35, .75))
    for q in ([(150, 352), (172, 372), (160, 430), (128, 470), (118, 410)], [(300, 350), (326, 420), (318, 500), (296, 440)], [(30, 640), (70, 590), (84, 660), (50, 690)], [(196, 604), (214, 640), (190, 690)]): b.fill(jag(q + [q[0]], .1), "#5c6f79", .7, 3)
    rock = jag([(-40, 790), (46, 716), (96, 790), (150, 826), (206, 768), (262, 832), (318, 752), (430, 820)], .08); b.cover(band(rock, 1060), "#71848c", .8, 4); b.ink(rock, 1.7, .5)
    for _ in range(70):
        x, y = rn.uniform(0, 390), rn.uniform(790, 900)
        if clear(x, y, 14): b.ink(jag([(x, y), (x + rn.uniform(-14, 14), y + rn.uniform(12, 30))], .1, 2), 1, .4, .5)
    wood = jag([(-40, 910), (70, 872), (200, 892), (300, 862), (430, 918)], .03); b.cover(band(wood, 1500), "#8fae98", .8, 5, .3, .3); b.ink(wood, 1.2, .5, .7)


    def spruce(i):
        c = Pad(46, 76, 2, 40 + i); h = 0
        c.ink([(23, 60), (23, 75)], 3, .2, col="#5a4030")
        for k in range(5):
            y0 = 4 + k * 11; w = 6 + k * 3.7; p = [(23, y0), (23 + w, y0 + 21), (23 + w * .4, y0 + 18), (23, y0 + 22), (23 - w * .45, y0 + 18), (23 - w, y0 + 20), (23, y0)]; col = ("#3f6b56", "#56826a", "#2f5747")[i % 3]
            c.cover(p, col, .9, 1.4) if k else c.fill(p, col, .95, 1.4)
        for k in range(5):
            y0 = 6 + k * 11; w = 6 + k * 3.7
            for s in (-1, 1): c.ink([(23 + s * 2, y0 + 3), (23 + s * w * .7, y0 + 13), (23 + s * (w + 1), y0 + 20)], 1.1, .3, .8)
        c.ink([(23, 1), (23, 64)], 1.1, .3, .6); c.flush(); return c.img
    def maple(i):
        c = Pad(60, 74, 2, 60 + i); c.ink([(30, 74), (30, 52), (31, 34)], 3.2, .4, col="#4a3226"); c.ink([(30, 54), (20, 38)], 1.6, .3, col="#4a3226"); c.ink([(30, 50), (42, 34)], 1.6, .3, col="#4a3226")
        cols = (("#c4523a", "#dd8a3e"), ("#a83a2a", "#c4523a"), ("#dd8a3e", "#e8b458"))[i % 3]
        for _ in range(9): a = rn.uniform(0, math.tau); r = rn.uniform(0, 13); c.oval(30 + r * math.cos(a), 26 + r * .85 * math.sin(a), rn.uniform(7, 11), rn.uniform(6, 9), cols[rn.random() < .35], .8, 2, .5)
        for _ in range(34): a = rn.uniform(0, math.tau); r = 22 * rn.random() ** .5; x, y = 30 + r * math.cos(a), 26 + r * .9 * math.sin(a); c.ink([(x, y), (x + rn.uniform(1.5, 4), y + rn.uniform(-1, 2))], 1.2, .2, .6, "#5c1f18")
        c.flush(); return c.img


    def forest(kinds, spots, base):
        b.flush(); q = b.k * hand.SS; lay = Image.new("RGBA", b.img.size, (0, 0, 0, 0))
        for x, y, s in sorted(spots, key=lambda p: p[1]):
            im = rn.choice(kinds); im = im.resize((int(im.width * s), int(im.height * s)), Image.LANCZOS)
            if rn.random() < .5: im = im.transpose(Image.FLIP_LEFT_RIGHT)
            X, Y = int(x * q - im.width / 2), int(y * q - im.height)
            im = im.crop((max(0, -X), 0, im.width, im.height)); X = max(0, X)
            if X >= lay.width or not im.width: continue
            lay.alpha_composite(im.crop((0, 0, min(im.width, lay.width - X), im.height)), (X, Y))
        b.img = Image.alpha_composite(b.img, lay)


    sp = []
    for y in range(935, 1310, 30):
        for x in range(0, 400, 33):
            X, Y = x + rn.uniform(-8, 12), y + rn.uniform(-9, 14); s = .5 + (Y - 930) / 380 * .5 + rn.uniform(0, .1)
            if rn.random() < .12 or (X < 84 and 985 < Y < 1130) or not (clear(X, Y - 12, 24) and clear(X, Y - 50 * s, 20)): continue
            sp.append((X, Y, s))
    forest([spruce(i) for i in range(9)], sp, 0)
    f1 = jag([(-40, 1330), (90, 1285), (230, 1305), (320, 1282), (430, 1320)], .03); b.cover(band(f1), "#e2b567", .8, 5, .3, .3); b.ink(f1, 1.2, .5, .7)
    f2 = jag([(-40, 1510), (100, 1455), (180, 1510), (270, 1478), (430, 1500)], .03); b.fill(band(f2), "#cf8b48", .65, 6, .3, .3); b.ink(f2, 1, .5, .5)
    sp = []
    for y in range(1375, 1690, 36):
        for x in range(0, 410, 44):
            X, Y = x + rn.uniform(-22, 24), y + rn.uniform(-13, 15); s = .68 + (Y - 1370) / 330 * .36 + rn.uniform(0, .12)
            if rn.random() < .12 or (X < 92 and Y < 1475) or not (clear(X, Y - 8, 24) and clear(X, Y - 46 * s, 30)): continue
            sp.append((X, Y, s))
    forest([maple(i) for i in range(9)], sp, 0)
    gr = jag([(-40, 1775), (90, 1748), (300, 1752), (430, 1776)], .02); b.cover(band(gr), "#a08e6c", .85, 5, .3, .35); b.ink(gr, 1.1, .5, .6)
    # 路：一条留白的小径，踩着一串脚印
    snow = next(i for i, p in enumerate(TR) if p[1] < 805)
    for seg, col, a in ((TR[4:snow + 1], PAPER, .85), (TR[snow:], "#a9bcc6", .8)): b.ink(seg, 9, 1, a, col, False); b.flush()
    dist = 0
    for i in range(4, len(TR) - 1):
        d = math.hypot(TR[i + 1][0] - TR[i][0], TR[i + 1][1] - TR[i][1]); dist += d
        if dist > 11:
            dist = 0; dx, dy = (TR[i + 1][0] - TR[i][0]) / d, (TR[i + 1][1] - TR[i][1]) / d; s = 2.1 if (i // 2) % 2 else -2.1; x, y = TR[i][0] - dy * s, TR[i][1] + dx * s
            b.ink([(x, y), (x + dx * 4, y + dy * 4)], 2.3, .1, .85, "#4b4038", False)
    # 小屋
    def box(p, col, a=.9, bl=2, w=1.6): b.cover(p, col, a, bl); b.ink(p + [p[0]], w, .4)
    box([(82, 1644), (82, 1590), (108, 1590), (108, 1644)], "#8a5a44"); sm = [(95 + math.sin(t / 5) * (2 + t * .28) + t * .5, 1588 - t * 1.5) for t in range(40)]; b.ink(sm, 6, .5, .8, PAPER); b.ink([(x + 3, y) for x, y in sm], .9, .3, .5)
    box([(50, 1676), (336, 1676), (336, 1848), (50, 1848)], "#a8673f", .95, 3)
    for y in range(1704, 1846, 14): b.ink([(51, y), (190, y + 1), (335, y)], .9, .5, .55)
    roof = [(26, 1688), (90, 1600), (296, 1601), (360, 1688)]; b.fill(roof, PAPER, 1, 1, 0, 0); b.fill([(26, 1688), (60, 1650), (330, 1650), (360, 1688)], "#93a9b4", .5, 6); b.ink(roof + [roof[0]], 2, .6)
    for i in range(13): x = 70 + i * 21; b.ink([(x, 1684), (x + (193 - x) * .1, 1664)], .9, .4, .5)
    for x in range(34, 356, 9): b.ink([(x, 1690), (x, 1690 + rn.uniform(3, 11))], 1.3, .1, .7, "#6f8b9d")
    box([(70, 1712), (226, 1712), (226, 1784), (70, 1784)], "#f3cd74", .95, 3); b.ink([(148, 1712), (148, 1732)], 1.4); b.oval(148, 1737, 7, 6, "#fff3c9", 1, 1); b.ink(arc(148, 1737, 6, 0, 360), 1.1, .2)
    b.fill([(70, 1712), (92, 1712), (84, 1750), (70, 1770)], "#c4523a", .85, 2); b.fill([(226, 1712), (204, 1712), (212, 1750), (226, 1770)], "#c4523a", .85, 2); b.ink([(92, 1712), (84, 1750), (70, 1770)], 1.1); b.ink([(204, 1712), (212, 1750), (226, 1770)], 1.1)
    box([(60, 1783), (236, 1783), (236, 1794), (60, 1794)], "#d9b27c", .95, 1)
    box([(252, 1728), (308, 1728), (308, 1848), (252, 1848)], "#f3cd74", .95, 2); box([(252, 1728), (286, 1739), (286, 1857), (252, 1848)], "#7d2a20", .85, 2); b.oval(280, 1798, 2.6, 2.6, GOLD, 1, .6)
    b.fill([(254, 1862), (314, 1862), (350, 1930), (250, 1930)], "#f3cd74", .4, 8); box([(240, 1849), (322, 1849), (326, 1860), (236, 1860)], "#d9b27c", .95, 1)
    for _ in range(60):
        x, y = rn.uniform(0, 390), rn.uniform(1870, 1995); b.ink([(x, y), (x + rn.uniform(-2, 2), y - rn.uniform(4, 9))], 1, .2, .45)
    for _ in range(26): x, y = rn.uniform(0, 390), rn.uniform(1864, 1985); b.oval(x, y, 3.2, 1.8, rn.choice(["#c4523a", "#dd8a3e"]), .85, .8)
    b.flush()
    # 纸纹
    a = np.asarray(b.img.convert("RGB"), dtype=np.float32); a *= (.95 + .1 * noise(b.W, b.H, 3, 5))[..., None]
    Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)).resize((780, 4000), Image.LANCZOS).save(f"{out}/mountain.webp", quality=84)
    print("ok")


if __name__ == "__main__":
    if part != "hill": bits()
    if part != "bits": hill()
