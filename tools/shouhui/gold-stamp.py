"""烫金描线 + 邮票。python3 tools/shouhui/gold-stamp.py <输出目录>"""
import sys, os, math
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont
sys.path.insert(0, os.path.dirname(__file__))
from hand import noise, rgb

S = 4
FONT = "/usr/share/fonts/truetype/wqy/wqy-zenhei.ttc"
out = sys.argv[1] if len(sys.argv) > 1 else "."
os.makedirs(out, exist_ok=True)


def gold(mask):
    """线稿蒙版 → 烫金：斜向明暗渐变 + 细颗粒 + 一点凸起高光。"""
    H, W = mask.shape
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    t = (np.sin((xx * .9 + yy) / W * 5.5) + 1) / 2
    lo, hi = np.array(rgb("#a9772f"), np.float32), np.array(rgb("#f6dc9a"), np.float32)
    col = lo + (hi - lo) * t[..., None]
    col *= (0.9 + 0.2 * noise(W, H, S * 1.5, 5))[..., None]
    img = np.zeros((H, W, 4), np.uint8)
    img[..., :3] = np.clip(col, 0, 255); img[..., 3] = mask
    g = Image.fromarray(img, "RGBA")
    sh = Image.new("RGBA", g.size, (60, 20, 10, 0)); sh.putalpha(Image.fromarray((mask * .5).astype(np.uint8)).filter(ImageFilter.GaussianBlur(S)))
    base = Image.new("RGBA", g.size, (0, 0, 0, 0)); base.alpha_composite(sh, (S // 2, S)); base.alpha_composite(g)
    return base


def plum(d, x, y, r, w):
    for k in range(5):
        a = math.tau * k / 5 - math.pi / 2
        cx, cy = x + r * .62 * math.cos(a), y + r * .62 * math.sin(a)
        d.ellipse([cx - r * .48, cy - r * .48, cx + r * .48, cy + r * .48], outline=255, width=w)
    d.ellipse([x - r * .18, y - r * .18, x + r * .18, y + r * .18], fill=255)
    for k in range(5):
        a = math.tau * k / 5 - math.pi / 2 + .6
        d.line([x, y, x + r * .38 * math.cos(a), y + r * .38 * math.sin(a)], fill=255, width=max(1, w // 2))


def cloud(d, x, y, s, w):
    """如意云：三个回卷弧。"""
    for dx, rr in [(-s, s * .7), (0, s), (s, s * .7)]:
        d.arc([x + dx - rr, y - rr, x + dx + rr, y + rr], 180, 360, fill=255, width=w)
    d.arc([x - s * .45, y - s * .5, x + s * .45, y + s * .4], 0, 300, fill=255, width=w)
    d.line([x - s * 1.7, y, x + s * 1.7, y], fill=255, width=w)


# ── 信封 360×240：深红纸 + 金线 ──
W, H = 360 * S, 240 * S
paper = np.zeros((H, W, 4), np.uint8)
n = noise(W, H, S * 30, 2) * .5 + noise(W, H, S * 2, 3) * .5
base = np.array(rgb("#8f1c22"), np.float32)
paper[..., :3] = np.clip(base[None, None] * (0.86 + 0.22 * n[..., None]), 0, 255)
pm = Image.new("L", (W, H), 0); ImageDraw.Draw(pm).rounded_rectangle([6 * S, 6 * S, W - 6 * S, H - 6 * S], 8 * S, fill=255)
paper[..., 3] = np.asarray(pm)
env = Image.fromarray(paper, "RGBA")
# 翻盖阴影
sh = Image.new("L", (W, H), 0); ImageDraw.Draw(sh).polygon([(6 * S, 8 * S), (W / 2, 132 * S), (W - 6 * S, 8 * S)], fill=90)
dark = Image.new("RGBA", (W, H), (60, 6, 12, 0)); dark.putalpha(sh.filter(ImageFilter.GaussianBlur(3 * S)))
env.alpha_composite(dark)
m = Image.new("L", (W, H), 0); d = ImageDraw.Draw(m); lw = int(1.1 * S)
d.rounded_rectangle([14 * S, 14 * S, W - 14 * S, H - 14 * S], 5 * S, outline=255, width=lw)
d.rounded_rectangle([18 * S, 18 * S, W - 18 * S, H - 18 * S], 4 * S, outline=255, width=max(1, lw // 2))
d.line([(14 * S, 16 * S), (W / 2, 130 * S), (W - 14 * S, 16 * S)], fill=255, width=lw)
# 角上云纹
for (cx, cy) in [(52, 206), (308, 206)]: cloud(d, cx * S, cy * S, 9 * S, lw)
# 一枝梅从左下伸出
br = [(22, 226), (60, 196), (96, 186), (128, 168)]
d.line([(x * S, y * S) for x, y in br], fill=255, width=int(1.6 * S), joint="curve")
d.line([(96 * S, 186 * S), (112 * S, 204 * S)], fill=255, width=lw)
for (x, y, r) in [(62, 192, 8), (128, 166, 7), (112, 206, 6), (90, 180, 4)]: plum(d, x * S, y * S, r * S, lw)
# 封口圆章
d.ellipse([(180 - 22) * S, (130 - 22) * S, (180 + 22) * S, (130 + 22) * S], outline=255, width=int(1.4 * S))
d.ellipse([(180 - 18) * S, (130 - 18) * S, (180 + 18) * S, (130 + 18) * S], outline=255, width=max(1, lw // 2))
f = ImageFont.truetype(FONT, 22 * S); d.text((180 * S, 131 * S), "启", font=f, fill=255, anchor="mm")
# 圆章底下压一片深红，金线别和翻盖线交叉
cover = Image.new("L", (W, H), 0); ImageDraw.Draw(cover).ellipse([(180 - 23) * S, (130 - 23) * S, (180 + 23) * S, (130 + 23) * S], fill=255)
disc = Image.new("RGBA", (W, H), rgb("#8a1a20") + (0,)); disc.putalpha(cover)
env.alpha_composite(disc)
ma = np.asarray(m, np.float32)
env.alpha_composite(gold(ma.astype(np.uint8)))
env.resize((360, 240), Image.LANCZOS).save(f"{out}/gold-envelope.png", optimize=True)

# ── 邮票 120×150：锯齿边、米白底、金红画面 ──
SW, SH = 120 * S, 150 * S
st = Image.new("L", (SW, SH), 0); sd = ImageDraw.Draw(st)
sd.rectangle([6 * S, 6 * S, SW - 6 * S, SH - 6 * S], fill=255)
r = 4 * S
for x in range(6 * S, SW - 6 * S + 1, 11 * S):
    for y in (6 * S, SH - 6 * S): sd.ellipse([x - r, y - r, x + r, y + r], fill=0)
for y in range(6 * S, SH - 6 * S + 1, 11 * S):
    for x in (6 * S, SW - 6 * S): sd.ellipse([x - r, y - r, x + r, y + r], fill=0)
stamp = Image.new("RGBA", (SW, SH), rgb("#f6efe1") + (255,)); stamp.putalpha(st)
# 画面：红底 + 金梅 + 字
inner = Image.new("RGBA", (SW, SH), (0, 0, 0, 0))
im = Image.new("L", (SW, SH), 0); ImageDraw.Draw(im).rectangle([15 * S, 15 * S, SW - 15 * S, SH - 15 * S], fill=255)
red = Image.new("RGBA", (SW, SH), rgb("#a3242a") + (0,)); red.putalpha(im); stamp.alpha_composite(red)
gm = Image.new("L", (SW, SH), 0); g = ImageDraw.Draw(gm); lw = int(1.0 * S)
g.rectangle([19 * S, 19 * S, SW - 19 * S, SH - 19 * S], outline=255, width=max(1, lw // 2))
g.line([(24 * S, 112 * S), (52 * S, 86 * S), (70 * S, 80 * S), (94 * S, 56 * S)], fill=255, width=int(1.4 * S), joint="curve")
g.line([(70 * S, 80 * S), (84 * S, 96 * S)], fill=255, width=lw)
for (x, y, rr) in [(52, 84, 9), (94, 54, 8), (84, 98, 6), (36, 102, 5)]: plum(g, x * S, y * S, rr * S, lw)
g.text((30 * S, 30 * S), "2026", font=ImageFont.truetype(FONT, 11 * S), fill=255, anchor="lt")
g.text((SW - 24 * S, SH - 24 * S), "新春", font=ImageFont.truetype(FONT, 13 * S), fill=255, anchor="rb")
g.text((SW - 24 * S, 30 * S), "80分", font=ImageFont.truetype(FONT, 9 * S), fill=255, anchor="rt")
stamp.alpha_composite(gold(np.asarray(gm)))
sh = Image.new("RGBA", (SW + 8 * S, SH + 8 * S), (0, 0, 0, 0)); a = st.filter(ImageFilter.GaussianBlur(2 * S)).point(lambda v: v * .25)
shadow = Image.new("RGBA", st.size, (40, 10, 10, 0)); shadow.putalpha(a); sh.alpha_composite(shadow, (2 * S, 3 * S)); sh.alpha_composite(stamp)
sh.crop((0, 0, SW, SH)).resize((120, 150), Image.LANCZOS).save(f"{out}/stamp.png", optimize=True)

# ── 邮戳：金色圆戳，盖在邮票上 ──
PW = 110 * S
pm = Image.new("L", (PW, PW), 0); p = ImageDraw.Draw(pm)
p.ellipse([6 * S, 6 * S, PW - 6 * S, PW - 6 * S], outline=255, width=int(1.4 * S))
p.ellipse([12 * S, 12 * S, PW - 12 * S, PW - 12 * S], outline=255, width=int(.7 * S))
p.text((PW / 2, 42 * S), "2026.01.01", font=ImageFont.truetype(FONT, 10 * S), fill=255, anchor="mm")
p.text((PW / 2, 66 * S), "新年", font=ImageFont.truetype(FONT, 18 * S), fill=255, anchor="mm")
for k in range(4): p.line([(PW - 4 * S, (34 + k * 9) * S), (PW + 40 * S, (34 + k * 9) * S)], fill=255, width=int(.9 * S))
a = np.asarray(pm, np.float32) * np.clip(.45 + noise(PW, PW, S * 3, 9) * .8, 0, 1)
pmk = Image.fromarray(np.dstack([np.full((PW, PW), c, np.uint8) for c in rgb("#ecd39a")] + [a.astype(np.uint8) * 0 + (a * .8).astype(np.uint8)]), "RGBA")
pmk.resize((110, 110), Image.LANCZOS).save(f"{out}/gold-postmark.png", optimize=True)
print("ok")
