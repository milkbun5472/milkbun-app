"""钢笔淡彩画的按键（罗马淡彩版用）：月桂环、第纳尔、双耳陶罐、拱门、三根石柱、油灯。
画在平的纸色上，再把纸色抠成透明，存成 PNG。
pencil-case — hand-built drawing skills by 盏 & North. https://github.com/Qizhan7/pencil-case （PolyForm Noncommercial）
用法：python3 themes/roman-stone/penwash-icons.py （要先拉 pencil-case 到 /home/user/qizhan7/pencil-case）
"""
import math, os, random, sys
sys.path.insert(0, os.environ.get("PENWASH", "/home/user/qizhan7/pencil-case/penwash"))
import penwash_lib as P
import numpy as np
from PIL import Image

S = 136
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "penwash-icons"); os.makedirs(OUT, exist_ok=True)
PAPER = (243, 236, 221)
INK = P.INK; SOFT = P.INK_SOFT
RED = (150, 52, 46); GOLD = (196, 160, 82); GOLD_LT = (226, 200, 132); LEAF = (150, 150, 92); CLAY = (196, 124, 84); STONE = (214, 202, 180)
L = dict(ink=INK, width=(2.2, 3.6), alpha=(200, 250), wobble=1.6, gaps=0.03, jitter=0.5, nib=True)
LS = dict(ink=SOFT, width=(1.5, 2.4), alpha=(140, 200), wobble=1.4, gaps=0.06)
W = dict(offset=(5, 3), feather=3, layers=2, edge=0.45, texture=0.5)
ru = lambda r: random.uniform(-r, r)

def canvas(seed):
    random.seed(seed); np.random.seed(seed)
    P.set_size(S, S)
    return P.paper(S, S, color=PAPER, grain=0, fibers=0)

def save(img, name):
    a = np.asarray(img.convert("RGB")).astype(np.int16)
    d = np.abs(a - np.array(PAPER)).max(axis=2)
    alpha = np.clip(d * 4.2, 0, 255).astype(np.uint8)
    rgba = np.dstack([a.astype(np.uint8), alpha])
    Image.fromarray(rgba, "RGBA").save(os.path.join(OUT, name + ".png"), optimize=True)

c = S / 2

# 月桂环（加号）：两枝叶子在底下相交，中间一个红十字
img = canvas(1)
for side in (-1, 1):
    for k in range(7):
        a = math.radians(100 + k * 23) if side < 0 else math.radians(80 - k * 23)
        x, y = c + 44 * math.cos(a), c + 44 * math.sin(a) * 0.98
        rot = math.degrees(a) + 90
        leaf = P.ellipse_pts(x, y, 11, 5, n=18, rough=0.08, rot=math.radians(rot + side * 25))
        img = P.wash(img, leaf, LEAF, alpha=(110, 150), **W)
        img = P.pen_path(img, leaf + [leaf[0]], **LS)
img = P.pen_arc(img, c, c, 44, 43, 95, 255, rough=0.05, **L)
img = P.pen_arc(img, c, c, 44, 43, -75, 85, rough=0.05, **L)
img = P.pen_path(img, [(c, c - 20), (c + 1, c + 20)], smooth=False, overshoot=3, ink=RED, width=(3.0, 4.2), alpha=(210, 250), wobble=1.0, gaps=0)
img = P.pen_path(img, [(c - 20, c + 1), (c + 20, c - 1)], smooth=False, overshoot=3, ink=RED, width=(3.0, 4.2), alpha=(210, 250), wobble=1.0, gaps=0)
save(img, "plus")

# 第纳尔（发送）：金色硬币，一圈磨平的字，中间朝上的箭头
img = canvas(2)
coin = P.ellipse_pts(c, c, 56, 55, n=48, rough=0.04)
img = P.wash(img, coin, GOLD_LT, alpha=(150, 190), **W)
img = P.wash(img, [(c + 10, c + 50), (c + 52, c + 18), (c + 54, c - 14), (c + 24, c + 16)], GOLD, alpha=(110, 150), offset=(3, 2), feather=6, layers=1, edge=0.3, texture=0.5)
img = P.pen_path(img, coin + [coin[0]], overdraw=1, **L)
img = P.pen_ellipse(img, c, c, 44, 43, rough=0.06, ink=SOFT, width=(1.2, 2.0), alpha=(130, 190), wobble=1.0, gaps=0.35)
img = P.pen_path(img, [(c, c + 26), (c + 1, c - 24)], smooth=False, overshoot=2, ink=RED, width=(3.4, 4.6), alpha=(215, 250), wobble=1.0, gaps=0)
img = P.pen_path(img, [(c - 18, c - 6), (c, c - 26), (c + 18, c - 5)], smooth=False, overshoot=3, ink=RED, width=(3.4, 4.6), alpha=(215, 250), wobble=1.0, gaps=0)
save(img, "send")

# 双耳陶罐（回复）
img = canvas(3)
jar = [(c - 12, 22), (c - 11, 36), (c - 34, 64), (c - 30, 100), (c, 118), (c + 30, 100), (c + 35, 64), (c + 12, 36), (c + 13, 22)]
img = P.wash(img, jar, CLAY, alpha=(110, 150), **W)
img = P.wash(img, [(c + 6, 50), (c + 34, 66), (c + 28, 100), (c + 6, 112)], (160, 96, 64), alpha=(80, 120), offset=(3, 2), feather=5, layers=1, edge=0.3, texture=0.5)
img = P.pen_path(img, jar, overdraw=1, **L)
img = P.pen_path(img, [(c - 14, 22), (c + 15, 21)], smooth=False, **L)
img = P.pen_path(img, [(c - 12, 32), (c - 34, 30), (c - 33, 52), (c - 26, 60)], **L)
img = P.pen_path(img, [(c + 12, 32), (c + 34, 30), (c + 34, 52), (c + 27, 60)], **L)
img = P.pen_path(img, [(c - 31, 78), (c + 32, 77)], ink=INK, width=(1.6, 2.4), alpha=(170, 220), wobble=1.2, gaps=0.15)
save(img, "reply")

# 拱门（同屋）
img = canvas(4)
img = P.wash(img, [(c - 44, 118), (c - 44, 60), (c - 30, 28), (c, 18), (c + 30, 28), (c + 44, 60), (c + 44, 118)], STONE, alpha=(80, 120), **W)
img = P.wash(img, [(c - 22, 118), (c - 22, 70), (c, 50), (c + 22, 70), (c + 22, 118)], PAPER, alpha=(225, 245), offset=(0, 0), feather=1.5, layers=1, edge=0, texture=0)
img = P.pen_path(img, [(c - 44, 118)] + P.ellipse_pts(c, 62, 44, 44, n=24, rough=0.04, start=math.pi, end=2 * math.pi) + [(c + 44, 118)], overdraw=1, **L)
img = P.pen_path(img, [(c - 22, 118)] + P.ellipse_pts(c, 72, 22, 22, n=18, rough=0.05, start=math.pi, end=2 * math.pi) + [(c + 22, 118)], **L)
img = P.pen_path(img, [(c - 54, 119), (c + 54, 118)], smooth=False, overshoot=3, **L)
img = P.pen_path(img, [(c - 3, 16), (c + 3, 16), (c + 2, 26), (c - 2, 26)], smooth=False, ink=RED, width=(2, 3), alpha=(200, 245), wobble=0.6)
save(img, "arch")

# 三根石柱（更多）
img = canvas(5)
img = P.pen_path(img, [(c - 50, 26), (c + 50, 24)], smooth=False, overshoot=3, overdraw=1, **L)
img = P.pen_path(img, [(c - 46, 36), (c + 46, 35)], smooth=False, overshoot=2, **L)
img = P.pen_path(img, [(c - 52, 116), (c + 52, 115)], smooth=False, overshoot=3, overdraw=1, **L)
for dx in (-30, 0, 30):
    col = [(c + dx - 9, 38), (c + dx + 9, 38), (c + dx + 9, 112), (c + dx - 9, 112)]
    img = P.wash(img, col, STONE, alpha=(90, 130), **W)
    img = P.pen_path(img, [(c + dx - 9, 38), (c + dx - 8 + ru(1), 112)], smooth=False, **L)
    img = P.pen_path(img, [(c + dx + 9, 38), (c + dx + 8 + ru(1), 112)], smooth=False, **L)
    img = P.pen_path(img, [(c + dx, 44), (c + dx + ru(1), 106)], smooth=False, **LS)
save(img, "cols")

# 油灯（线下提示）
img = canvas(6)
lamp = [(16, 86), (34, 70), (70, 66), (100, 74), (122, 66), (118, 84), (96, 98), (50, 102), (24, 96)]
img = P.wash(img, lamp, CLAY, alpha=(110, 150), **W)
img = P.pen_path(img, lamp + [lamp[0]], overdraw=1, **L)
img = P.pen_ellipse(img, 64, 72, 12, 4, rough=0.08, **LS)
flame = [(120, 62), (112, 44), (120, 24), (128, 42), (126, 60)]
img = P.wash(img, flame, (220, 120, 70), alpha=(150, 200), offset=(2, 1), feather=2, layers=2, edge=0.4, texture=0.3)
img = P.pen_path(img, flame + [flame[0]], ink=RED, width=(1.8, 2.8), alpha=(200, 245), wobble=1.0)
save(img, "hint")
print("ok", sorted(os.listdir(OUT)))

# 头像框：拱门形双金线，两侧各一枝月桂往上爬，底下一个红结；中间透明（盖在头像外面）
FW, FH = 200, 232
random.seed(7); np.random.seed(7)
P.set_size(FW, FH)
img = P.paper(FW, FH, color=PAPER, grain=0, fibers=0)
cx, top, bot, rw = FW / 2, 20, 214, 78
def arch(r, dy=0):
    return [(cx - r, bot + dy)] + P.ellipse_pts(cx, top + r + dy, r, r, n=40, rough=0.0, start=math.pi, end=2 * math.pi) + [(cx + r, bot + dy)]
GL = dict(ink=(150, 116, 52), width=(2.6, 3.8), alpha=(200, 250), wobble=1.2, gaps=0.03, jitter=0.4, nib=True)
img = P.pen_path(img, arch(rw + 6), overdraw=1, **GL)
img = P.pen_path(img, arch(rw - 1), ink=(170, 136, 66), width=(1.2, 2.0), alpha=(160, 220), wobble=1.0, gaps=0.08)
R2 = rw + 13
for side in (-1, 1):
    path = [(cx + side * R2, bot - 18 - i * 4) for i in range(int((bot - 18 - (top + R2)) / 4))]
    for i in range(0, 61, 3):
        ang = math.radians(i)
        path.append((cx + side * R2 * math.cos(ang), top + R2 - R2 * math.sin(ang)))
    seg = [0.0]
    for i in range(1, len(path)):
        seg.append(seg[-1] + math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]))
    n = 11
    for k in range(n):
        want = seg[-1] * k / (n - 1)
        j = min(range(len(seg)), key=lambda q: abs(seg[q] - want))
        x, y = path[j]
        j2 = min(j + 1, len(path) - 1); j1 = max(j - 1, 0)
        tang = math.atan2(path[j2][1] - path[j1][1], path[j2][0] - path[j1][0])
        for off in (-1, 1):
            rot = tang + off * math.radians(38)
            lx, ly = x + math.cos(rot) * 8, y + math.sin(rot) * 8
            lf = P.ellipse_pts(lx, ly, 10, 4.2, n=16, rough=0.08, rot=rot)
            img = P.wash(img, lf, LEAF, alpha=(120, 160), offset=(3, 2), feather=2, layers=2, edge=0.45, texture=0.4)
            img = P.pen_path(img, lf + [lf[0]], ink=(90, 92, 56), width=(1.1, 1.7), alpha=(150, 210), wobble=0.9, gaps=0.05)
    img = P.pen_path(img, path, ink=(110, 104, 60), width=(1.2, 1.8), alpha=(150, 210), wobble=1.0, gaps=0.1)
knot = P.blob(cx, bot + 6, 11, 7, k=12, rough=0.15)
img = P.wash(img, knot, RED, alpha=(160, 210), offset=(2, 1), feather=1.5, layers=2, edge=0.4, texture=0.3)
img = P.pen_path(img, [(cx - 4, bot + 10), (cx - 14, bot + 24)], ink=RED, width=(2, 3), alpha=(200, 245), wobble=0.8, smooth=False)
img = P.pen_path(img, [(cx + 4, bot + 10), (cx + 13, bot + 25)], ink=RED, width=(2, 3), alpha=(200, 245), wobble=0.8, smooth=False)
a = np.asarray(img.convert("RGB")).astype(np.int16)
d = np.abs(a - np.array(PAPER)).max(axis=2)
alpha = np.clip(d * 4.2, 0, 255).astype(np.uint8)
Image.fromarray(np.dstack([a.astype(np.uint8), alpha]), "RGBA").save(os.path.join(OUT, "frame.png"), optimize=True)
print("frame ok")
