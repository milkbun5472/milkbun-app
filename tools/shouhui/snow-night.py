"""雪夜深蓝：信封、邮票、邮戳。python3 tools/shouhui/snow-night.py <输出目录>"""
import sys, os, math
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont
sys.path.insert(0, os.path.dirname(__file__))
from hand import noise, rgb

S = 4
FONT = "/usr/share/fonts/truetype/wqy/wqy-zenhei.ttc"
out = sys.argv[1] if len(sys.argv) > 1 else "."
os.makedirs(out, exist_ok=True)
NAVY, NAVY2 = "#1d2a4a", "#14203b"


def gold(mask):
    H, W = mask.shape
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    t = (np.sin((xx * .9 + yy) / W * 5.5) + 1) / 2
    lo, hi = np.array(rgb("#b08640"), np.float32), np.array(rgb("#f7e2a8"), np.float32)
    col = (lo + (hi - lo) * t[..., None]) * (0.9 + 0.2 * noise(W, H, S * 1.5, 5))[..., None]
    img = np.zeros((H, W, 4), np.uint8); img[..., :3] = np.clip(col, 0, 255); img[..., 3] = mask
    g = Image.fromarray(img, "RGBA")
    sh = Image.new("RGBA", g.size, (0, 0, 10, 0)); sh.putalpha(Image.fromarray((mask * .6).astype(np.uint8)).filter(ImageFilter.GaussianBlur(S)))
    base = Image.new("RGBA", g.size, (0, 0, 0, 0)); base.alpha_composite(sh, (S // 2, S)); base.alpha_composite(g)
    return base


def flake(d, x, y, r, w):
    for k in range(6):
        a = math.tau * k / 6
        ex, ey = x + r * math.cos(a), y + r * math.sin(a)
        d.line([x, y, ex, ey], fill=255, width=w)
        for f in (.55,):
            bx, by = x + r * f * math.cos(a), y + r * f * math.sin(a)
            for s in (-1, 1):
                b = a + s * .6
                d.line([bx, by, bx + r * .3 * math.cos(b), by + r * .3 * math.sin(b)], fill=255, width=w)


def star(d, x, y, r, w=None):
    pts = []
    for k in range(8):
        rr = r if k % 2 == 0 else r * .28
        a = math.tau * k / 8 - math.pi / 2
        pts.append((x + rr * math.cos(a), y + rr * math.sin(a)))
    d.polygon(pts, fill=255)


def moon(d, x, y, r):
    m = Image.new("L", (int(r * 2.4), int(r * 2.4)), 0); md = ImageDraw.Draw(m)
    md.ellipse([r * .2, r * .2, r * 2.2, r * 2.2], fill=255); md.ellipse([r * .75, r * .0, r * 2.75, r * 2.0], fill=0)
    return m, (int(x - r * 1.2), int(y - r * 1.2))


def paper(W, H, color, seed):
    a = np.zeros((H, W, 4), np.uint8)
    n = noise(W, H, S * 30, seed) * .5 + noise(W, H, S * 2, seed + 1) * .5
    a[..., :3] = np.clip(np.array(rgb(color), np.float32)[None, None] * (0.85 + 0.25 * n[..., None]), 0, 255)
    return a


# ── 信封 ──
W, H = 360 * S, 240 * S
p = paper(W, H, NAVY, 2)
pm = Image.new("L", (W, H), 0); ImageDraw.Draw(pm).rounded_rectangle([6 * S, 6 * S, W - 6 * S, H - 6 * S], 8 * S, fill=255)
p[..., 3] = np.asarray(pm); env = Image.fromarray(p, "RGBA")
sh = Image.new("L", (W, H), 0); ImageDraw.Draw(sh).polygon([(6 * S, 8 * S), (W / 2, 132 * S), (W - 6 * S, 8 * S)], fill=110)
dk = Image.new("RGBA", (W, H), rgb(NAVY2) + (0,)); dk.putalpha(sh.filter(ImageFilter.GaussianBlur(3 * S))); env.alpha_composite(dk)
# 散落的小白雪点（不是金的，像落在纸上）
rng = np.random.default_rng(4)
snow = Image.new("RGBA", (W, H), (0, 0, 0, 0)); sd = ImageDraw.Draw(snow)
for _ in range(70):
    x, y, r = rng.uniform(16, 344) * S, rng.uniform(16, 224) * S, rng.uniform(.5, 1.4) * S
    sd.ellipse([x - r, y - r, x + r, y + r], fill=(235, 240, 250, int(rng.uniform(60, 150))))
env.alpha_composite(snow)
m = Image.new("L", (W, H), 0); d = ImageDraw.Draw(m); lw = int(1.1 * S)
d.rounded_rectangle([14 * S, 14 * S, W - 14 * S, H - 14 * S], 5 * S, outline=255, width=lw)
d.rounded_rectangle([18 * S, 18 * S, W - 18 * S, H - 18 * S], 4 * S, outline=255, width=max(1, lw // 2))
d.line([(14 * S, 16 * S), (W / 2, 130 * S), (W - 14 * S, 16 * S)], fill=255, width=lw)
for (x, y, r) in [(48, 196, 11), (80, 212, 6), (312, 192, 9), (288, 210, 5), (40, 160, 5)]: flake(d, x * S, y * S, r * S, max(1, int(.9 * S)))
for (x, y, r) in [(70, 176, 4), (330, 160, 3.5), (262, 200, 3), (110, 204, 2.5), (300, 120, 2.5), (60, 120, 2.5)]: star(d, x * S, y * S, r * S)
mm, pos = moon(d, 0, 0, 9 * S); m.paste(255, (int(258 * S - 11 * S), int(166 * S - 11 * S)), mm)
# 封口：金圈里一颗星
cover = Image.new("L", (W, H), 0); ImageDraw.Draw(cover).ellipse([(180 - 23) * S, (130 - 23) * S, (180 + 23) * S, (130 + 23) * S], fill=255)
disc = Image.new("RGBA", (W, H), rgb(NAVY2) + (0,)); disc.putalpha(cover); env.alpha_composite(disc)
d.ellipse([(180 - 22) * S, (130 - 22) * S, (180 + 22) * S, (130 + 22) * S], outline=255, width=int(1.4 * S))
d.ellipse([(180 - 18) * S, (130 - 18) * S, (180 + 18) * S, (130 + 18) * S], outline=255, width=max(1, lw // 2))
star(d, 180 * S, 130 * S, 11 * S)
env.alpha_composite(gold(np.asarray(m)))
env.resize((360, 240), Image.LANCZOS).save(f"{out}/night-envelope.png", optimize=True)

# ── 邮票：雪夜里亮灯的小房子 ──
SW, SH = 120 * S, 150 * S
st = Image.new("L", (SW, SH), 0); s = ImageDraw.Draw(st); s.rectangle([6 * S, 6 * S, SW - 6 * S, SH - 6 * S], fill=255)
r = 4 * S
for x in range(6 * S, SW - 6 * S + 1, 11 * S):
    for y in (6 * S, SH - 6 * S): s.ellipse([x - r, y - r, x + r, y + r], fill=0)
for y in range(6 * S, SH - 6 * S + 1, 11 * S):
    for x in (6 * S, SW - 6 * S): s.ellipse([x - r, y - r, x + r, y + r], fill=0)
stamp = Image.new("RGBA", (SW, SH), rgb("#f5f1e8") + (255,)); stamp.putalpha(st)
ip = paper(SW, SH, "#24345a", 7); im = Image.new("L", (SW, SH), 0); ImageDraw.Draw(im).rectangle([15 * S, 15 * S, SW - 15 * S, SH - 15 * S], fill=255)
ip[..., 3] = np.asarray(im); stamp.alpha_composite(Image.fromarray(ip, "RGBA"))
# 雪地（白）
ground = Image.new("L", (SW, SH), 0); ImageDraw.Draw(ground).ellipse([-10 * S, 100 * S, SW + 30 * S, 170 * S], fill=255)
ground = Image.fromarray((np.asarray(ground) * (np.asarray(im) / 255)).astype(np.uint8))
gw = Image.new("RGBA", (SW, SH), (238, 242, 250, 0)); gw.putalpha(ground); stamp.alpha_composite(gw)
# 窗里的暖光
glow = Image.new("L", (SW, SH), 0); ImageDraw.Draw(glow).rectangle([54 * S, 92 * S, 66 * S, 104 * S], fill=255)
gl = Image.new("RGBA", (SW, SH), rgb("#ffd27a") + (0,)); gl.putalpha(glow.filter(ImageFilter.GaussianBlur(5 * S))); stamp.alpha_composite(gl)
gl2 = Image.new("RGBA", (SW, SH), rgb("#ffe3a3") + (0,)); gl2.putalpha(glow); stamp.alpha_composite(gl2)
g = Image.new("L", (SW, SH), 0); gd = ImageDraw.Draw(g); lw = int(1.0 * S)
gd.rectangle([19 * S, 19 * S, SW - 19 * S, SH - 19 * S], outline=255, width=max(1, lw // 2))
gd.line([(40 * S, 112 * S), (40 * S, 88 * S), (60 * S, 70 * S), (80 * S, 88 * S), (80 * S, 112 * S)], fill=255, width=lw, joint="curve")
gd.line([(36 * S, 91 * S), (60 * S, 68 * S), (84 * S, 91 * S)], fill=255, width=int(1.4 * S))
gd.rectangle([54 * S, 92 * S, 66 * S, 104 * S], outline=255, width=max(1, lw // 2))
gd.line([(72 * S, 78 * S), (72 * S, 70 * S), (76 * S, 70 * S), (76 * S, 82 * S)], fill=255, width=max(1, lw // 2))
mm, _ = moon(gd, 0, 0, 7 * S); g.paste(255, (int(84 * S), int(32 * S)), mm)
for (x, y, rr) in [(34, 46, 3), (52, 34, 2), (70, 50, 2.5), (90, 66, 2)]: star(gd, x * S, y * S, rr * S)
gd.text((26 * S, 26 * S), "2026", font=ImageFont.truetype(FONT, 10 * S), fill=255, anchor="lt")
gd.text((SW - 24 * S, 26 * S), "80", font=ImageFont.truetype(FONT, 9 * S), fill=255, anchor="rt")
stamp.alpha_composite(gold(np.asarray(g)))
fin = Image.new("RGBA", (SW, SH), (0, 0, 0, 0))
shd = Image.new("RGBA", st.size, (10, 15, 30, 0)); shd.putalpha(st.filter(ImageFilter.GaussianBlur(2 * S)).point(lambda v: v * .3))
fin.alpha_composite(shd, (2 * S, 3 * S)); fin.alpha_composite(stamp)
fin.resize((120, 150), Image.LANCZOS).save(f"{out}/night-stamp.png", optimize=True)

# ── 邮戳：淡金圆戳 ──
PW = 120 * S
pm = Image.new("L", (PW, PW), 0); q = ImageDraw.Draw(pm)
q.ellipse([6 * S, 6 * S, 96 * S, 96 * S], outline=255, width=int(1.4 * S))
q.ellipse([12 * S, 12 * S, 90 * S, 90 * S], outline=255, width=int(.7 * S))
q.text((51 * S, 40 * S), "12.31", font=ImageFont.truetype(FONT, 13 * S), fill=255, anchor="mm")
q.text((51 * S, 58 * S), "LAST LETTER", font=ImageFont.truetype(FONT, 7 * S), fill=255, anchor="mm")
q.text((51 * S, 69 * S), "OF THE YEAR", font=ImageFont.truetype(FONT, 7 * S), fill=255, anchor="mm")
for k in range(4): q.line([(94 * S, (36 + k * 9) * S), (PW, (36 + k * 9) * S)], fill=255, width=int(.9 * S))
a = np.asarray(pm, np.float32) * np.clip(.45 + noise(PW, PW, S * 3, 9) * .8, 0, 1) * .85
pmk = Image.fromarray(np.dstack([np.full((PW, PW), c, np.uint8) for c in rgb("#efdcaa")] + [a.astype(np.uint8)]), "RGBA")
pmk.resize((120, 120), Image.LANCZOS).save(f"{out}/night-postmark.png", optimize=True)
print("ok")

# ── 进 app 用的零件（信封本身用 CSS 画，好随宽高伸缩；这里出角花、雪点纹、邮票、邮戳）──
app = os.path.join(out, "app"); os.makedirs(app, exist_ok=True)


def piece(w, h, draw, name):
    m = Image.new("L", (w * S, h * S), 0); draw(ImageDraw.Draw(m), m)
    gold(np.asarray(m)).resize((w, h), Image.LANCZOS).save(f"{app}/{name}", optimize=True)


def corner_l(d, m):
    for (x, y, r) in [(22, 62, 13), (54, 76, 7), (12, 26, 6)]: flake(d, x * S, y * S, r * S, max(1, int(1.0 * S)))
    for (x, y, r) in [(44, 44, 4.5), (72, 62, 3), (30, 12, 2.5), (84, 80, 2.2)]: star(d, x * S, y * S, r * S)


def corner_r(d, m):
    mm, _ = moon(d, 0, 0, 11 * S); m.paste(255, (int(56 * S), int(40 * S)), mm)
    for (x, y, r) in [(30, 72, 8), (84, 22, 5)]: flake(d, x * S, y * S, r * S, max(1, int(1.0 * S)))
    for (x, y, r) in [(14, 40, 3.5), (50, 18, 2.5), (90, 84, 2.5)]: star(d, x * S, y * S, r * S)


piece(96, 96, corner_l, "corner-l.png")
piece(96, 96, corner_r, "corner-r.png")
# 雪点纹：平铺用
rng = np.random.default_rng(11); tile = Image.new("RGBA", (160 * S, 120 * S), (0, 0, 0, 0)); td = ImageDraw.Draw(tile)
for _ in range(26):
    x, y, r = rng.uniform(0, 160) * S, rng.uniform(0, 120) * S, rng.uniform(.5, 1.3) * S
    td.ellipse([x - r, y - r, x + r, y + r], fill=(235, 240, 250, int(rng.uniform(70, 160))))
tile.resize((160, 120), Image.LANCZOS).save(f"{app}/snow.png", optimize=True)
Image.open(f"{out}/night-stamp.png").resize((60, 75), Image.LANCZOS).save(f"{app}/stamp.png", optimize=True)
Image.open(f"{out}/night-postmark.png").resize((80, 80), Image.LANCZOS).save(f"{app}/postmark.png", optimize=True)
print("app ok")
