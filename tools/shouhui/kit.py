"""几套素材共用的：顺线、多边形、垫实底。"""
import math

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


def tile(img):
    """翻成 2×2，上下左右都接得上。"""
    from PIL import Image
    a = img; b = a.transpose(Image.FLIP_LEFT_RIGHT); o = Image.new(a.mode, (a.width * 2, a.height * 2))
    for x, y, p in ((0, 0, a), (1, 0, b), (0, 1, a.transpose(Image.FLIP_TOP_BOTTOM)), (1, 1, b.transpose(Image.FLIP_TOP_BOTTOM))): o.paste(p, (x * a.width, y * a.height))
    return o


def mottle(c, base, spots, scale=60, much=.55, grain=.05, seed=1):
    """整张铺匀的底：颜色慢慢深浅，带一点纸的颗粒，没有水渍圈。"""
    import numpy as np
    from PIL import Image
    from hand import noise, rgb, SS
    a = np.ones((c.H, c.W, 3), dtype=np.float32) * np.array(rgb(base), dtype=np.float32)
    for i, s in enumerate(spots):
        n = np.clip((noise(c.W, c.H, scale * SS, seed + i * 7) - .45) * 3, 0, 1)[..., None] * much
        a = a * (1 - n) + np.array(rgb(s), dtype=np.float32) * n
    a *= (1 - grain + grain * 2 * noise(c.W, c.H, SS * 2, seed + 99))[..., None]
    c.img = Image.fromarray(np.clip(a, 0, 255).astype("uint8")).convert("RGBA")
