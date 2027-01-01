"""进山·摸头和一起按：一只手、两只手。python3 tools/shouhui/pat.py <输出目录>"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from mountain import Pad, soft, INK, GOLD
from PIL import Image
out = sys.argv[1] if len(sys.argv) > 1 else "."; os.makedirs(out, exist_ok=True)
def done(c, name): c.flush(); c.img.resize((c.w, c.h), Image.LANCZOS).save(f"{out}/{name}.webp", quality=88, method=6)
def hand(c, ox, oy, k, skin, cuff, flip=1, turn=0):      # 张开的手心，手指朝上
    co, si = math.cos(turn), math.sin(turn); f = lambda x, y: (ox + (x * flip * co - y * si) * k, oy + (x * flip * si + y * co) * k)
    sl = [f(-13, 30), f(14, 30), f(17, 47), f(-16, 47)]; c.cover(sl, cuff, 1, 1); c.ink(sl + [sl[0]], 1.8, .3)
    for x, y, a, L in ((-15, -8, -.22, 27), (-5, -13, -.06, 31), (5.5, -12, .08, 29), (15, -7, .24, 23), (14, 13, .95, 25)):
        ux, uy = math.sin(a), -math.cos(a); w = 5.3
        p = soft([f(x - w * math.cos(a), y - w * math.sin(a)), f(x + ux * L * .8 - w * math.cos(a), y + uy * L * .8 - w * math.sin(a)), f(x + ux * L, y + uy * L), f(x + ux * L * .8 + w * math.cos(a), y + uy * L * .8 + w * math.sin(a)), f(x + w * math.cos(a), y + w * math.sin(a))], 2)
        c.cover(p, skin, 1, 1); c.ink(p, 1.7, .25)
    palm = soft([f(-20, -6), f(-8, -14), f(8, -14), f(20, -5), f(20, 16), f(13, 32), f(-12, 32), f(-20, 16)], 2); c.cover(palm, skin, 1, 1.5); c.ink([f(20, 20), f(17, 27), f(13, 32)], 1.7, .25); c.ink([f(-20, -4), f(-21, 8), f(-19, 20), f(-12, 32)], 1.7, .25)
    c.ink([f(-13, 6), f(-2, 3), f(12, 7)], 1, .3, .55); c.ink([f(-14, 13), f(0, 12), f(8, 19)], 1, .3, .55)
c = Pad(100, 100, 2.4, 91); hand(c, 49, 50, 1.02, "#f3d3b3", "#a8483a"); done(c, "pat")
c = Pad(160, 110, 2.4, 92); c.oval(80, 50, 66, 46, "#f6d37a", .55, 12); hand(c, 52, 60, 1, "#f3d3b3", "#a8483a", 1, .2); hand(c, 108, 60, 1, "#ecc39c", "#4f7fa3", -1, -.2)
for a in (-2.2, -1.57, -.95): c.ink([(80 + 30 * math.cos(a), 34 + 20 * math.sin(a)), (80 + 42 * math.cos(a), 34 + 29 * math.sin(a))], 2.6, .1, 1, "#c98a2c")
done(c, "pat-two")
