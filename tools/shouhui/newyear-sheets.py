"""年末的信·新年信纸的装饰：烟花、彩纸屑、零点钟、香槟气泡。
python3 tools/shouhui/newyear-sheets.py <输出目录>"""
import sys, os, math
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont
sys.path.insert(0, os.path.dirname(__file__))
from hand import noise, rgb

S = 4
FONT = "/usr/share/fonts/truetype/wqy/wqy-zenhei.ttc"
out = sys.argv[1] if len(sys.argv) > 1 else "."
os.makedirs(out, exist_ok=True)


def gold(mask, lo="#b08640", hi="#f7e2a8"):
    H, W = mask.shape
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    t = (np.sin((xx * .9 + yy) / W * 5.5) + 1) / 2
    lo, hi = np.array(rgb(lo), np.float32), np.array(rgb(hi), np.float32)
    col = (lo + (hi - lo) * t[..., None]) * (0.9 + 0.2 * noise(W, H, S * 1.5, 5))[..., None]
    img = np.zeros((H, W, 4), np.uint8); img[..., :3] = np.clip(col, 0, 255); img[..., 3] = mask
    return Image.fromarray(img, "RGBA")


def save(img, w, h, name):
    img.resize((w, h), Image.LANCZOS).save(f"{out}/{name}", optimize=True)


# 烟花：一朵金丝炸开的，中心空、末梢一颗亮点
def burst(d, cx, cy, r, n, w):
    for k in range(n):
        a = math.tau * k / n
        r1, r2 = r * .28, r * (.85 + .15 * (k % 2))
        d.line([cx + r1 * math.cos(a), cy + r1 * math.sin(a), cx + r2 * math.cos(a), cy + r2 * math.sin(a)], fill=255, width=w)
        x, y, rr = cx + (r2 + w * 2.2) * math.cos(a), cy + (r2 + w * 2.2) * math.sin(a), w * 1.1
        d.ellipse([x - rr, y - rr, x + rr, y + rr], fill=255)


W, H = 200, 200
m = Image.new("L", (W * S, H * S), 0); d = ImageDraw.Draw(m)
burst(d, 120 * S, 80 * S, 62 * S, 28, int(1.1 * S))
burst(d, 44 * S, 150 * S, 30 * S, 18, int(.9 * S))
burst(d, 170 * S, 168 * S, 18 * S, 14, int(.8 * S))
save(gold(np.asarray(m)), W, H, "firework.png")

# 彩纸屑：一条横带，平铺在信纸上沿
rng = np.random.default_rng(3)
W, H = 240, 70
cf = Image.new("RGBA", (W * S, H * S), (0, 0, 0, 0))
cols = ["#e2b04a", "#d8574f", "#4f78c4", "#5aa88a", "#e88fae", "#f2d27a"]
for _ in range(46):
    x, y = rng.uniform(0, W) * S, rng.uniform(4, H - 4) * S
    c = rgb(cols[rng.integers(len(cols))]) + (int(rng.uniform(170, 240)),)
    piece = Image.new("RGBA", (int(12 * S), int(12 * S)), (0, 0, 0, 0)); pd = ImageDraw.Draw(piece)
    kind = rng.integers(3)
    if kind == 0: pd.rectangle([2 * S, 4.5 * S, 10 * S, 7.5 * S], fill=c)
    elif kind == 1: pd.ellipse([3.5 * S, 3.5 * S, 8.5 * S, 8.5 * S], fill=c)
    else: pd.arc([2 * S, 2 * S, 10 * S, 10 * S], 200, 340, fill=c, width=int(1.4 * S))
    piece = piece.rotate(rng.uniform(0, 360), resample=Image.BICUBIC)
    cf.alpha_composite(piece, (int(x - 6 * S) % (W * S - 12 * S), int(y - 6 * S)))
save(cf, W, H, "confetti.png")

# 零点钟：罗马数字表盘，两根针都指着 XII
W = H = 120
m = Image.new("L", (W * S, H * S), 0); d = ImageDraw.Draw(m); c = W * S / 2
d.ellipse([8 * S, 8 * S, 112 * S, 112 * S], outline=255, width=int(1.6 * S))
d.ellipse([13 * S, 13 * S, 107 * S, 107 * S], outline=255, width=int(.6 * S))
f = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSerif.ttf", int(9 * S)) if os.path.exists("/usr/share/fonts/truetype/dejavu/DejaVuSerif.ttf") else ImageFont.truetype(FONT, int(9 * S))
for k, t in enumerate(["XII", "I", "II", "III", "IIII", "V", "VI", "VII", "VIII", "IX", "X", "XI"]):
    a = math.tau * k / 12 - math.pi / 2
    d.text((c + 40 * S * math.cos(a), c + 40 * S * math.sin(a)), t, font=f, fill=255, anchor="mm")
for k in range(60):
    a = math.tau * k / 60; r1 = 49 * S if k % 5 else 47 * S
    d.line([c + r1 * math.cos(a), c + r1 * math.sin(a), c + 51 * S * math.cos(a), c + 51 * S * math.sin(a)], fill=255, width=max(1, int(.6 * S)))
d.polygon([(c - 2.4 * S, c), (c, c - 26 * S), (c + 2.4 * S, c)], fill=255)
d.polygon([(c - 1.6 * S, c), (c, c - 36 * S), (c + 1.6 * S, c)], fill=255)
d.ellipse([c - 3.5 * S, c - 3.5 * S, c + 3.5 * S, c + 3.5 * S], fill=255)
save(gold(np.asarray(m)), W, H, "clock.png")

# 香槟气泡：往上冒的一串小圈
W, H = 90, 200
m = Image.new("L", (W * S, H * S), 0); d = ImageDraw.Draw(m)
rng = np.random.default_rng(6)
for _ in range(34):
    y = rng.uniform(4, 196); x = 45 + rng.normal(0, 14) * (1 - y / 260)
    r = (1 + (200 - y) / 200 * 4.5) * rng.uniform(.6, 1.1)
    d.ellipse([(x - r) * S, (y - r) * S, (x + r) * S, (y + r) * S], outline=255, width=max(1, int(.8 * S)))
save(gold(np.asarray(m)), W, H, "bubbles.png")
print("ok")
