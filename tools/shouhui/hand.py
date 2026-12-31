"""手绘笔触小工具（秋秋机自己写的）。

思路：在 4 倍大的画布上画，最后缩小——
  墨线：沿路径逐段抖动、粗细随笔速起落；
  淡彩：形状蒙版 + 低频噪声侵蚀边缘 + 边缘积色（水彩干了边会深一圈）；
  纸纹：高频噪声叠一层很淡的明暗。
输出一律 RGBA 透明底，直接给 app 用。
"""
import math, random
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

SS = 4  # 超采样倍数


def rgb(h):
    h = h.lstrip("#")
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))


def noise(w, h, scale, seed=0):
    """低频值噪声：小图随机后放大模糊。"""
    rng = np.random.default_rng(seed)
    sw, sh = max(2, int(w / scale)), max(2, int(h / scale))
    small = Image.fromarray((rng.random((sh, sw)) * 255).astype("uint8"))
    big = small.resize((w, h), Image.BICUBIC).filter(ImageFilter.GaussianBlur(scale / 3))
    return np.asarray(big, dtype=np.float32) / 255.0


class Canvas:
    def __init__(self, w, h, seed=7):
        self.w, self.h = w, h
        self.W, self.H = w * SS, h * SS
        self.img = Image.new("RGBA", (self.W, self.H), (0, 0, 0, 0))
        self.rng = random.Random(seed)
        self.seed = seed

    # ── 淡彩 ──
    def wash(self, shape_fn, color, alpha=0.85, bleed=10, edge=0.35, grain=0.18):
        """shape_fn(draw, S) 在 L 蒙版上画白色形状；S=超采样倍数。"""
        m = Image.new("L", (self.W, self.H), 0)
        shape_fn(ImageDraw.Draw(m), SS)
        b = bleed * SS
        soft = np.asarray(m.filter(ImageFilter.GaussianBlur(b)), dtype=np.float32) / 255
        n = noise(self.W, self.H, b * 2.2, self.seed + self.rng.randint(0, 999))
        # 边缘被噪声啃得不齐
        a = np.clip((soft - 0.5 + (n - 0.5) * 0.55) * 6 + 0.5, 0, 1)
        # 边缘积色：靠近边的地方更浓
        ring = np.clip(1 - np.abs(soft - 0.55) * 5, 0, 1)
        g = noise(self.W, self.H, SS * 2.5, self.seed + 3)
        dens = a * (1 - edge + edge * ring * 1.6) * (1 - grain + grain * g * 2)
        dens = np.clip(dens, 0, 1) * alpha
        r, gg, bb = rgb(color)
        layer = np.zeros((self.H, self.W, 4), dtype=np.uint8)
        # 浓处颜色微微压暗，像颜料沉下去
        k = 1 - 0.18 * ring * a
        layer[..., 0] = np.clip(r * k, 0, 255); layer[..., 1] = np.clip(gg * k, 0, 255); layer[..., 2] = np.clip(bb * k, 0, 255)
        layer[..., 3] = (dens * 255).astype(np.uint8)
        self.img = Image.alpha_composite(self.img, Image.fromarray(layer, "RGBA"))

    # ── 墨线 ──
    def line(self, pts, color="#3a2a22", width=1.4, wobble=0.6, alpha=0.92, taper=True):
        """pts 用最终像素坐标；自动加密、抖动、起落笔变细。"""
        P = self._densify(pts, 2.0)
        d = ImageDraw.Draw(lay := Image.new("RGBA", (self.W, self.H), (0, 0, 0, 0)))
        r, g, b = rgb(color)
        ph = self.rng.random() * 9
        n = len(P)
        for i in range(n - 1):
            t = i / max(1, n - 2)
            j = wobble * math.sin(i * 0.37 + ph) + wobble * 0.5 * (self.rng.random() - 0.5)
            x0, y0 = P[i]; x1, y1 = P[i + 1]
            dx, dy = x1 - x0, y1 - y0; L = math.hypot(dx, dy) or 1
            nx, ny = -dy / L, dx / L
            press = math.sin(math.pi * t) ** 0.5 if taper else 1
            wd = max(0.35, width * (0.45 + 0.55 * press) * (0.9 + 0.2 * self.rng.random()))
            a = int(255 * alpha * (0.8 + 0.2 * press))
            d.line([((x0 + nx * j) * SS, (y0 + ny * j) * SS), ((x1 + nx * j) * SS, (y1 + ny * j) * SS)],
                   fill=(r, g, b, a), width=max(1, int(wd * SS)))
            d.ellipse([(x1 + nx * j - wd / 2) * SS, (y1 + ny * j - wd / 2) * SS, (x1 + nx * j + wd / 2) * SS, (y1 + ny * j + wd / 2) * SS], fill=(r, g, b, a))
        self.img = Image.alpha_composite(self.img, lay)

    def _densify(self, pts, step):
        out = []
        for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
            k = max(1, int(math.hypot(x1 - x0, y1 - y0) / step))
            out += [(x0 + (x1 - x0) * i / k, y0 + (y1 - y0) * i / k) for i in range(k)]
        return out + [pts[-1]]

    def text(self, xy, s, size, color, font="/usr/share/fonts/truetype/wqy/wqy-zenhei.ttc", anchor="mm", alpha=0.9, rot=0):
        f = ImageFont.truetype(font, int(size * SS))
        lay = Image.new("RGBA", (self.W, self.H), (0, 0, 0, 0))
        ImageDraw.Draw(lay).text((xy[0] * SS, xy[1] * SS), s, font=f, fill=rgb(color) + (int(255 * alpha),), anchor=anchor)
        if rot: lay = lay.rotate(rot, center=(xy[0] * SS, xy[1] * SS), resample=Image.BICUBIC)
        # 印出来的字边缘不齐
        a = np.asarray(lay, dtype=np.float32)
        a[..., 3] *= np.clip(0.55 + noise(self.W, self.H, SS * 3, self.seed + 11) * 0.9, 0, 1)
        self.img = Image.alpha_composite(self.img, Image.fromarray(a.astype(np.uint8), "RGBA"))

    # ── 更多笔刷（她 2026-12-31「我们的笔刷能不能多做几种」）──
    # 共同的底子：沿路径一步一步压「笔头」，笔头形状、压力、纹理不一样就是不同的笔
    def _stamp_path(self, pts, step):
        P = self._densify(pts, step); n = len(P)
        for i, (x, y) in enumerate(P):
            x2, y2 = P[min(n - 1, i + 1)]
            yield i / max(1, n - 1), x, y, math.atan2(y2 - y, x2 - x)

    def _put(self, lay, tex_scale=None, tex_much=0.0, seed=0):
        """lay 叠上去；tex_much>0 时用纸纹啃掉一部分（铅笔、蜡笔那种颗粒）。"""
        if tex_much:
            a = np.asarray(lay, dtype=np.float32)
            g = noise(self.W, self.H, tex_scale or SS * 1.2, self.seed + seed)
            a[..., 3] *= np.clip((g - tex_much) / (1 - tex_much) * 1.6, 0, 1)
            lay = Image.fromarray(a.astype(np.uint8), "RGBA")
        self.img = Image.alpha_composite(self.img, lay)

    def pencil(self, pts, color="#4a4a4a", width=1.1, alpha=0.75, passes=2):
        """铅笔：细、浅，压几遍；石墨颗粒，顺着纸纹断断续续。"""
        lay = Image.new("RGBA", (self.W, self.H), (0, 0, 0, 0)); d = ImageDraw.Draw(lay); r, g, b = rgb(color)
        for k in range(passes):
            off = (self.rng.random() - .5) * width * .8
            for t, x, y, ang in self._stamp_path(pts, .5):
                p = .55 + .45 * math.sin(math.pi * t) ** .6
                w = width * p * (.8 + .4 * self.rng.random()); nx, ny = -math.sin(ang), math.cos(ang)
                cx, cy = (x + nx * off) * SS, (y + ny * off) * SS
                d.ellipse([cx - w * SS / 2, cy - w * SS / 2, cx + w * SS / 2, cy + w * SS / 2], fill=(r, g, b, int(255 * alpha * p * .8)))
        self._put(lay, SS * .8, .22, 21)

    def brush(self, pts, color="#1f1a17", width=7, alpha=0.95, dry=0.35):
        """毛笔：按下去粗、提起来细，笔锋尖；dry>0 时笔肚里墨少，拖出飞白的丝。"""
        lay = Image.new("RGBA", (self.W, self.H), (0, 0, 0, 0)); d = ImageDraw.Draw(lay); r, g, b = rgb(color)
        hairs = [(self.rng.random() - .5, .6 + .4 * self.rng.random()) for _ in range(14)]
        for t, x, y, ang in self._stamp_path(pts, .6):
            press = (min(1, t / .12) ** .7) * max(0.0, 1 - max(0, (t - .7) / .3)) ** 1.6
            w = max(.4, width * press); nx, ny = -math.sin(ang), math.cos(ang)
            for o, ink in hairs:
                if dry and t > .35 and self.rng.random() < dry * t * (1.2 - ink): continue
                cx, cy = (x + nx * o * w) * SS, (y + ny * o * w) * SS; rr = max(.35, w * .16) * SS
                d.ellipse([cx - rr, cy - rr, cx + rr, cy + rr], fill=(r, g, b, int(255 * alpha * ink)))
        self._put(lay)

    def crayon(self, pts, color="#d4573b", width=5, alpha=0.9):
        """蜡笔：厚、边缘毛，纸面凸起的地方才沾上颜色，凹下去的留白。"""
        lay = Image.new("RGBA", (self.W, self.H), (0, 0, 0, 0)); d = ImageDraw.Draw(lay); r, g, b = rgb(color)
        for t, x, y, ang in self._stamp_path(pts, 1.0):
            w = width * (.85 + .3 * self.rng.random()); jx, jy = (self.rng.random() - .5) * w * .4, (self.rng.random() - .5) * w * .4
            cx, cy = (x + jx) * SS, (y + jy) * SS
            d.ellipse([cx - w * SS / 2, cy - w * SS / 2, cx + w * SS / 2, cy + w * SS / 2], fill=(r, g, b, int(255 * alpha)))
        self._put(lay, SS * 1.1, .28, 33)

    def marker(self, pts, color="#3d7bd9", width=6, alpha=0.55):
        """马克笔：圆头、颜色透，一笔里匀（自己压自己不变深），跟别的笔画叠到的地方才更深，两头积一点墨。"""
        m = Image.new("L", (self.W, self.H), 0); d = ImageDraw.Draw(m); r, g, b = rgb(color)
        P = self._densify(pts, .8); rr = width / 2 * SS
        for x, y in P: d.ellipse([x * SS - rr, y * SS - rr, x * SS + rr, y * SS + rr], fill=255)
        a = np.asarray(m.filter(ImageFilter.GaussianBlur(.4 * SS)), dtype=np.float32) / 255 * alpha
        for (x, y) in (P[0], P[-1]):   # 两头笔尖停了一下，墨多一点
            yy, xx = np.ogrid[0:self.H, 0:self.W]; dd = np.sqrt((xx - x * SS) ** 2 + (yy - y * SS) ** 2) / rr
            a = np.maximum(a, np.clip(1 - dd, 0, 1) ** .5 * min(1, alpha * 1.3) * (dd < 1))
        a *= 0.94 + 0.06 * noise(self.W, self.H, SS * 8, self.seed + 5)
        layer = np.zeros((self.H, self.W, 4), dtype=np.uint8); layer[..., 0], layer[..., 1], layer[..., 2] = r, g, b; layer[..., 3] = (a * 255).astype(np.uint8)
        self.img = Image.alpha_composite(self.img, Image.fromarray(layer, "RGBA"))

    def stipple(self, shape_fn, color="#2b2b2b", density=0.18, size=0.7, alpha=0.9):
        """点画：在形状里撒点，越往形状中间越密。"""
        m = Image.new("L", (self.W, self.H), 0); shape_fn(ImageDraw.Draw(m), SS)
        soft = np.asarray(m.filter(ImageFilter.GaussianBlur(4 * SS)), dtype=np.float32) / 255
        lay = Image.new("RGBA", (self.W, self.H), (0, 0, 0, 0)); d = ImageDraw.Draw(lay); r, g, b = rgb(color)
        n = int(self.w * self.h * density)
        for _ in range(n):
            x, y = self.rng.random() * self.W, self.rng.random() * self.H
            if self.rng.random() > soft[int(y), int(x)] ** 1.5: continue
            rr = size * SS * (.6 + .8 * self.rng.random()); d.ellipse([x - rr, y - rr, x + rr, y + rr], fill=(r, g, b, int(255 * alpha)))
        self._put(lay)

    def splatter(self, cx, cy, spread, color="#b33a3a", n=40, alpha=0.85):
        """甩墨点：中间几颗大的，往外越来越小、越来越散，有的拖一条小尾巴。"""
        lay = Image.new("RGBA", (self.W, self.H), (0, 0, 0, 0)); d = ImageDraw.Draw(lay); r, g, b = rgb(color)
        for _ in range(n):
            ang, dist = self.rng.random() * math.tau, abs(self.rng.gauss(0, spread * .5))
            x, y = cx + math.cos(ang) * dist, cy + math.sin(ang) * dist
            rr = max(.4, spread * .09 * (1 - min(1, dist / spread)) * (.4 + self.rng.random()))
            d.ellipse([(x - rr) * SS, (y - rr) * SS, (x + rr) * SS, (y + rr) * SS], fill=(r, g, b, int(255 * alpha)))
            if self.rng.random() < .3:
                tx, ty = x + math.cos(ang) * rr * 2.5, y + math.sin(ang) * rr * 2.5
                d.line([(x * SS, y * SS), (tx * SS, ty * SS)], fill=(r, g, b, int(255 * alpha * .8)), width=max(1, int(rr * .7 * SS)))
        self._put(lay)

    def gouache(self, shape_fn, color, alpha=0.97, streak=0.1, angle=20):
        """水粉：颜色厚、不透，边缘干净，里面留几道顺着一个方向的刷痕。"""
        m = Image.new("L", (self.W, self.H), 0); shape_fn(ImageDraw.Draw(m), SS)
        a = np.asarray(m.filter(ImageFilter.GaussianBlur(.6 * SS)), dtype=np.float32) / 255
        yy, xx = np.mgrid[0:self.H, 0:self.W].astype(np.float32)
        th = math.radians(angle); u = xx * math.cos(th) + yy * math.sin(th)
        st = noise(self.W, self.H, SS * 14, self.seed + 9)
        band = ((np.sin(u / (SS * 2.2) + st * 3) + 1) / 2) ** 3
        r, g, b = rgb(color); k = 1 - streak * band
        layer = np.zeros((self.H, self.W, 4), dtype=np.uint8)
        layer[..., 0] = np.clip(r * k, 0, 255); layer[..., 1] = np.clip(g * k, 0, 255); layer[..., 2] = np.clip(b * k, 0, 255)
        layer[..., 3] = (a * alpha * 255).astype(np.uint8)
        self.img = Image.alpha_composite(self.img, Image.fromarray(layer, "RGBA"))

    def save(self, path):
        self.img.resize((self.w, self.h), Image.LANCZOS).save(path, optimize=True)


def arc(cx, cy, r, a0, a1, n=48, jitter=0.0, rng=None):
    rng = rng or random.Random(1)
    return [(cx + (r + jitter * (rng.random() - .5)) * math.cos(math.radians(a0 + (a1 - a0) * i / n)),
             cy + (r + jitter * (rng.random() - .5)) * math.sin(math.radians(a0 + (a1 - a0) * i / n))) for i in range(n + 1)]
