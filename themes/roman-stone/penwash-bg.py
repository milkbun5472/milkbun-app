"""钢笔淡彩：罗马石刻（林霁泉）的聊天背景。
三样东西各是哪件真事：
1. 拇指大的玻璃瓶，半瓶水——1583 年修士在卡佩纳门出水口装的那瓶，她从来不离身。
2. 一枚长了绿锈的罗马铜板——泉边两千年的许愿钱，如今还埋在那边路面底下。
3. 一枚一块钱硬币——上海有人往她杯子里扔的，她嫌少（「这点钱只够管到周末」）。
画面只占右下一小块，其余全是纸，聊天气泡压在上面也不吵。
"""
import math, os, random, sys
sys.path.insert(0, "/home/user/qizhan7/pencil-case/penwash")
import penwash_lib as P
import numpy as np

SEED = 13
random.seed(SEED); np.random.seed(SEED)
W, H = 780, 1688
P.set_size(W, H)
img = P.paper(W, H, color=(240, 232, 216))

INK, SOFT = P.INK, P.INK_SOFT
GLASS = (172, 198, 214); WATER = (140, 178, 190); WATER_LT = (190, 212, 216)
CORK = (182, 146, 104); BRONZE = (150, 118, 76); PATINA = (128, 160, 136)
SILVER = (206, 208, 206); SILVER_DK = (160, 162, 160); SHADOW = (186, 190, 194)
LINE = dict(ink=INK, width=(1.0, 2.0), alpha=(185, 245), wobble=1.0, gaps=0.04, jitter=0.35, nib=True)
LINE_SOFT = dict(ink=SOFT, width=(0.7, 1.3), alpha=(110, 180), wobble=1.1, gaps=0.08)
ru = lambda r: random.uniform(-r, r)

table_y = 1430
vx, vy = 560, table_y            # 瓶底中心
vw, vh = 34, 120                 # 瓶身半宽、瓶身高（到肩）
c1x, c1y = 640, table_y - 4      # 罗马铜板
c2x, c2y = 455, table_y + 6      # 一块钱

# 投影
img = P.wash(img, P.blob(vx + 26, vy + 6, vw + 40, 10, k=16, rough=0.1), SHADOW, alpha=(36, 56), offset=(10, 2), feather=6, layers=1, edge=0.0, texture=0.4)
img = P.wash(img, P.blob(c1x + 6, c1y + 8, 40, 7, k=14, rough=0.1), SHADOW, alpha=(34, 52), offset=(6, 2), feather=5, layers=1, edge=0.0, texture=0.4)
img = P.wash(img, P.blob(c2x + 5, c2y + 7, 32, 6, k=14, rough=0.1), SHADOW, alpha=(34, 52), offset=(6, 2), feather=5, layers=1, edge=0.0, texture=0.4)

# ---------- 玻璃瓶：只描框 + 半瓶水 + 一条高光，少上色 ----------
top = vy - vh
neck_w, neck_h = 13, 34
body = [(vx - vw + 2, top + 18), (vx - vw - 1, top + vh * 0.45), (vx - vw + 3, vy), (vx + vw - 2, vy), (vx + vw + 1, top + vh * 0.5), (vx + vw - 3, top + 16)]
shoulder_l = [(vx - vw + 2, top + 18), (vx - neck_w - 4, top + 2), (vx - neck_w, top - 6)]
shoulder_r = [(vx + vw - 3, top + 16), (vx + neck_w + 3, top + 1), (vx + neck_w, top - 6)]
water_y = top + vh * 0.5
water = [(vx - vw, water_y + ru(1)), (vx - vw + 3, vy - 2), (vx + vw - 3, vy - 2), (vx + vw, water_y + 2)]
img = P.wash(img, water, WATER_LT, alpha=(90, 120), offset=(4, 2), feather=2.5, layers=2, edge=0.45, texture=0.5)
img = P.wash(img, [(vx + 6, water_y + 6), (vx + vw - 2, water_y + 8), (vx + vw - 4, vy - 4), (vx + 10, vy - 4)], WATER, alpha=(70, 100), offset=(3, 2), feather=4, layers=1, edge=0.35, texture=0.5)
img = P.wash(img, [(vx - vw + 6, top + 26), (vx - vw + 16, top + 24), (vx - vw + 14, top + 70), (vx - vw + 7, top + 72)], GLASS, alpha=(60, 90), offset=(2, 1), feather=2, layers=1, edge=0.2, texture=0.3)
# 水面：一条略歪的椭圆
img = P.pen_ellipse(img, vx, water_y + 1, vw - 1, 5, rough=0.06, ink=SOFT, width=(0.7, 1.2), alpha=(120, 180), wobble=0.6)
# 瓶身、肩、颈
img = P.pen_path(img, body, smooth=False, overshoot=3, overdraw=1, **LINE)
img = P.pen_path(img, shoulder_l, overdraw=1, **LINE)
img = P.pen_path(img, shoulder_r, overdraw=1, **LINE)
img = P.pen_path(img, [(vx - neck_w, top - 6), (vx - neck_w + 1, top - neck_h)], smooth=False, **LINE)
img = P.pen_path(img, [(vx + neck_w, top - 6), (vx + neck_w - 1, top - neck_h)], smooth=False, **LINE)
img = P.pen_ellipse(img, vx, top - neck_h, neck_w + 2, 4, rough=0.06, **LINE)
# 软木塞
cork = [(vx - neck_w + 1, top - neck_h), (vx - neck_w - 1, top - neck_h - 26), (vx + neck_w + 1, top - neck_h - 27), (vx + neck_w - 1, top - neck_h)]
img = P.wash(img, cork, CORK, alpha=(100, 140), offset=(3, 2), feather=2, layers=2, edge=0.45, texture=0.55)
img = P.speckle(img, cork, (120, 92, 60), n=26, r=(0.6, 1.4), alpha=(90, 150))
img = P.pen_path(img, cork, smooth=False, overshoot=2, **LINE)
img = P.pen_ellipse(img, vx, top - neck_h - 26, neck_w + 1, 3.5, rough=0.06, **LINE_SOFT)
# 高光：一条竖的短折线
img = P.pen_path(img, [(vx - vw + 10, top + 30), (vx - vw + 9, top + 58)], smooth=False, ink=SOFT, width=(0.6, 1.0), alpha=(100, 150), wobble=0.4)
# 瓶底弧
img = P.pen_arc(img, vx, vy - 2, vw - 4, 5, 10, 170, rough=0.05, **LINE_SOFT)
# 系在颈上的一圈细绳，一头垂下来
img = P.pen_ellipse(img, vx, top - 14, neck_w + 2, 3.5, rough=0.06, ink=(140, 60, 52), width=(0.8, 1.4), alpha=(160, 220), wobble=0.5)
img = P.pen_path(img, [(vx + neck_w, top - 13), (vx + neck_w + 10, top + 6), (vx + neck_w + 6, top + 26), (vx + neck_w + 12, top + 40)], ink=(140, 60, 52), width=(0.8, 1.3), alpha=(150, 210), wobble=0.8)

# ---------- 罗马铜板：平躺，透视椭圆，绿锈一块块 ----------
img = P.wash(img, P.ellipse_pts(c1x, c1y, 30, 9, n=36, rough=0.05), BRONZE, alpha=(100, 140), offset=(4, 2), feather=2, layers=2, edge=0.5, texture=0.55)
img = P.wash(img, P.blob(c1x - 8, c1y - 1, 12, 4, k=12, rough=0.25), PATINA, alpha=(80, 120), offset=(2, 1), feather=2, layers=1, edge=0.3, texture=0.6)
img = P.wash(img, P.blob(c1x + 14, c1y + 2, 7, 3, k=10, rough=0.25), PATINA, alpha=(70, 110), offset=(2, 1), feather=2, layers=1, edge=0.3, texture=0.6)
img = P.pen_ellipse(img, c1x, c1y, 30, 9, rough=0.06, overdraw=1, **LINE)
img = P.pen_arc(img, c1x, c1y + 3, 30, 9, 10, 170, rough=0.06, **LINE)        # 厚度
img = P.pen_ellipse(img, c1x + 1, c1y - 1, 21, 5.5, rough=0.08, ink=SOFT, width=(0.6, 1.0), alpha=(100, 150), wobble=0.6, gaps=0.2)  # 一圈磨平的字

# ---------- 一块钱：银、留白 + 一条深边 ----------
img = P.wash(img, P.ellipse_pts(c2x, c2y, 24, 7, n=32, rough=0.04), SILVER, alpha=(36, 56), offset=(3, 2), feather=2, layers=2, edge=0.3, texture=0.5)
img = P.wash(img, [(c2x + 4, c2y + 2), (c2x + 24, c2y), (c2x + 18, c2y + 6), (c2x + 2, c2y + 7)], SILVER_DK, alpha=(60, 90), offset=(2, 1), feather=3, layers=1, edge=0.3, texture=0.4)
img = P.pen_ellipse(img, c2x, c2y, 24, 7, rough=0.05, overdraw=1, **LINE)
img = P.pen_arc(img, c2x, c2y + 3, 24, 7, 15, 165, rough=0.05, **LINE)
img = P.pen_text(img, "1", (c2x - 4, c2y - 9), size=12, ink=SOFT, alpha=150)

# 桌面线
img = P.pen_path(img, [(300, table_y + 3), (420, table_y), (600, table_y + 4), (740, table_y - 1)], ink=SOFT, width=(0.8, 1.4), alpha=(100, 160), wobble=1.2, gaps=0.16, smooth=False)

# 署名：拉丁文，竖着靠右
img = P.vertical_text(img, "LYMPHA", (742, 1180), size=20, alpha=180, gap=3)
img = P.pen_text(img, "L.", (712, 1520), size=24, alpha=180)

out = os.path.join(os.path.dirname(os.path.abspath(__file__)), "penwash-lympha.png")
img.convert("RGB").save(out, quality=95)
print(out)
