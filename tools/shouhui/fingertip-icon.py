"""近在指尖的主屏图标（她 2026-12-28「看看 tools/shouhui 用那个画好看点行不」）。
python3 tools/shouhui/fingertip-icon.py <输出目录>：a 指尖点着心，b 指纹心"""
import sys, os, math
sys.path.insert(0, os.path.dirname(__file__))
from hand import Canvas
out = sys.argv[1] if len(sys.argv) > 1 else "."
os.makedirs(out, exist_ok=True)
INK, SKIN, BLUSH, ROSE, DEEP, CUFF = "#4a2f35", "#ffdcc6", "#f59a8c", "#f0637a", "#c93a58", "#8fa9cf"
N = 256

def spline(P, closed=False, k=14):
    """过点的圆滑线（Catmull-Rom）。"""
    Q = [P[-1]] + P + P[:2] if closed else [P[0]] + P + [P[-1]]
    o = []
    for i in range(1, len(Q) - 2):
        a, b, c, d = Q[i - 1:i + 3]
        for j in range(k):
            t = j / k
            o.append(tuple(.5 * (2 * b[m] + (c[m] - a[m]) * t + (2 * a[m] - 5 * b[m] + 4 * c[m] - d[m]) * t * t + (3 * b[m] - a[m] - 3 * c[m] + d[m]) * t ** 3) for m in (0, 1)))
    return o + ([] if closed else [P[-1]])

def rot(P, deg, cx, cy, dx=0, dy=0, s=1):
    a = math.radians(deg); c, n = math.cos(a), math.sin(a)
    return [(cx + ((x - cx) * c - (y - cy) * n) * s + dx, cy + ((x - cx) * n + (y - cy) * c) * s + dy) for x, y in P]

def heart(cx, cy, r, tilt=0, n=90):
    P = []
    for i in range(n):
        t = i / n * math.tau
        P.append((cx + r * 16 * math.sin(t) ** 3 / 17, cy - r * (13 * math.cos(t) - 5 * math.cos(2 * t) - 2 * math.cos(3 * t) - math.cos(4 * t)) / 17))
    return rot(P, tilt, cx, cy)

poly = lambda P: (lambda d, S: d.polygon([(x * S, y * S) for x, y in P], fill=255))

# ── a 指尖点着心 ──
c = Canvas(N, N, seed=12)
T = lambda P: rot(P, -24, 128, 160, 16, 14, 1.24)
body = T(spline([(104, 176), (102, 140), (103, 112), (108, 96), (118, 91), (128, 96), (133, 112), (134, 146), (142, 137), (154, 138), (160, 151), (167, 144), (178, 147), (183, 160), (190, 156), (200, 162), (202, 178), (200, 202), (188, 224), (184, 246), (124, 246), (118, 228), (100, 208), (82, 188), (68, 172), (66, 160), (76, 155), (90, 163)], True))
cuff = T([(114, 232), (194, 232), (200, 268), (108, 268)])
c.wash(poly(cuff), CUFF, alpha=.95, bleed=3, edge=.35)
c.wash(poly(body), SKIN, alpha=1, bleed=2, edge=.16, grain=.07)
# 指尖、指节上一点血色
for x, y, r, a in [(118, 103, 15, .6), (151, 150, 11, .34), (174, 158, 10, .32), (194, 170, 9, .3), (77, 167, 11, .36)]:
    (X, Y), = T([(x, y)]); c.wash(lambda d, S, X=X, Y=Y, r=r: d.ellipse([(X - r) * S, (Y - r) * S, (X + r) * S, (Y + r) * S], fill=255), BLUSH, alpha=a, bleed=6, edge=.05, grain=.05)
W = 6
c.line(T(spline([(134, 178), (134, 146), (133, 112), (128, 96), (118, 91), (108, 96), (103, 112), (102, 140), (104, 178)])), INK, W, .5)
c.line(T(spline([(134, 148), (142, 137), (154, 138), (160, 151), (160, 170)])), INK, W, .5)
c.line(T(spline([(160, 152), (167, 144), (178, 147), (183, 160), (182, 176)])), INK, W, .5)
c.line(T(spline([(183, 161), (190, 156), (200, 162), (202, 178), (200, 202), (190, 222), (187, 232)])), INK, W, .5)
c.line(T(spline([(104, 177), (90, 163), (76, 155), (66, 160), (68, 172), (82, 188), (100, 208), (116, 226), (119, 232)])), INK, W, .5)
c.line(T(spline([(111, 100), (117, 96), (124, 99)])), INK, 2.2, .3, .55)
c.line(T([(112, 232), (194, 232)]), INK, W, .5)
H = heart(78, 60, 56, -12)
c.wash(poly(H), ROSE, alpha=1, bleed=3, edge=.32, grain=.14)
c.wash(poly(heart(86, 68, 32, -12)), DEEP, alpha=.3, bleed=8, edge=.1)
c.line(H + H[:3], INK, W, .6, taper=False)
c.line(spline([(42, 52), (45, 37), (58, 29)]), "#ffffff", 7, .3, .92)
# 碰到的那一下
for P in ([(142, 62), (164, 48)], [(148, 86), (172, 84)], [(34, 118), (20, 134)]): c.line(P, DEEP, 6, .5, .9)
c.save(f"{out}/fingertip-a.png")

# ── b 指纹心：一圈圈指纹长成一颗心 ──
c = Canvas(N, N, seed=31)
H = heart(128, 122, 108, -8)
c.wash(poly(H), "#ffd3cf", alpha=1, bleed=5, edge=.3, grain=.14)
c.wash(poly(heart(140, 134, 70, -8)), ROSE, alpha=.4, bleed=20, edge=.1)
for k, r in enumerate([102, 82, 62, 43, 25]):
    R = heart(128 + k * .6, 122 + k * 2.2, r, -8); n = len(R); gap = [2, 50, 20, 64, 38][k]; L = R[gap:] + R[:gap]
    cut = [0, 7, 9, 8, 10][k]; c.line(L[:n - cut] if cut else L + L[:2], DEEP if k else INK, 5.6 if k else 5, .9, .92, taper=bool(k))
c.line(spline([(127, 128), (130, 138), (131, 146)]), DEEP, 5.4, .3)
c.save(f"{out}/fingertip-b.png")
