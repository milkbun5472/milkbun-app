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

    def save(self, path):
        self.img.resize((self.w, self.h), Image.LANCZOS).save(path, optimize=True)


def arc(cx, cy, r, a0, a1, n=48, jitter=0.0, rng=None):
    rng = rng or random.Random(1)
    return [(cx + (r + jitter * (rng.random() - .5)) * math.cos(math.radians(a0 + (a1 - a0) * i / n)),
             cy + (r + jitter * (rng.random() - .5)) * math.sin(math.radians(a0 + (a1 - a0) * i / n))) for i in range(n + 1)]
