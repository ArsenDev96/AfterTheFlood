# Procedural miniature carpenter sprite sheet. Rendered locally with Pillow + numpy, no outside art.
# Atlas: 12 frames per row. Row 0: walking east (3/4 view from above). Row 1: walking away (north).
import math, os, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

CW, CH = 72, 96          # cell size in design units (the figure is drawn in these)
R = 2                    # output pixels per design unit (the atlas is CW*R x CH*R per frame)
S = 8                    # supersample of the design units, before the downscale to R
N = 12
G = 88                   # ground line in cell
rng = np.random.default_rng(7)

def noise(h, w, scale, amp):
    small = rng.standard_normal((max(2, h // scale), max(2, w // scale)))
    img = Image.fromarray(((small - small.min()) / (np.ptp(small) + 1e-9) * 255).astype(np.uint8)).resize((w, h), Image.BICUBIC)
    return (np.asarray(img, dtype=np.float32) / 255 - .5) * 2 * amp

class Canvas:
    def __init__(self):
        self.w, self.h = CW * S, CH * S
        self.rgb = np.zeros((self.h, self.w, 3), np.float32)
        self.a = np.zeros((self.h, self.w), np.float32)
        self.grain = 1 + noise(self.h, self.w, S * 2, .10) + noise(self.h, self.w, S // 2 or 1, .05)
    def mask(self):
        return Image.new('L', (self.w, self.h), 0)
    def part(self, m, color, top=.20, rim=.30, shadow=.38, dim=1.0, tint=None, grain=1.0, bottom=None):
        """Composite a shaded part given an L mask drawn in supersampled coords."""
        mk = np.asarray(m, dtype=np.float32) / 255
        if mk.max() <= 0: return
        ys, xs = np.nonzero(mk > .5)
        y0, y1, x0, x1 = ys.min(), ys.max(), xs.min(), xs.max()
        # soft contact shadow onto what is already drawn
        sh = np.asarray(m.filter(ImageFilter.GaussianBlur(S * .9)), dtype=np.float32) / 255
        sh = np.roll(np.roll(sh, int(S * .8), 0), int(S * .5), 1)
        self.rgb *= (1 - shadow * sh * self.a)[..., None] * .98 + .02
        t = np.clip((np.arange(self.h)[:, None] - y0) / max(1, y1 - y0), 0, 1)
        shade = 1 + top * (1 - 2 * t)
        if bottom is not None: shade = shade * 1
        inner = np.asarray(m.filter(ImageFilter.GaussianBlur(S * 1.1)), dtype=np.float32) / 255
        rimf = 1 - rim * np.clip(1 - inner / .85, 0, 1) ** 1.2
        # soft sideways modelling: darker toward the far (right) edge of the part
        u = np.clip((np.arange(self.w)[None, :] - x0) / max(1, x1 - x0), 0, 1)
        side = 1 - .10 * u + .05 * (1 - u)
        col = np.array(color, np.float32)[None, None, :] * (shade * rimf * side * (1 + (self.grain - 1) * grain))[..., None] * dim
        if tint is not None: col = col * np.array(tint, np.float32)[None, None, :]
        # anti-aliased alpha from the mask itself
        al = mk
        self.rgb = self.rgb * (1 - al)[..., None] + col * al[..., None]
        self.a = self.a + al * (1 - self.a)
    def line(self, pts, w, color, alpha=1.0):
        m = self.mask(); d = ImageDraw.Draw(m)
        d.line([(x * S, y * S) for x, y in pts], fill=int(255 * alpha), width=max(1, int(w * S)), joint='curve')
        mk = np.asarray(m, dtype=np.float32) / 255 * self.a   # only on existing cloth
        mk = np.asarray(Image.fromarray((mk * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(S * .25)), dtype=np.float32) / 255
        self.rgb = self.rgb * (1 - mk)[..., None] + np.array(color, np.float32)[None, None, :] * mk[..., None]
    def finish(self):
        rgb = np.clip(self.rgb, 0, 255)
        a = np.clip(self.a, 0, 1)
        out = np.dstack([rgb, a * 255]).astype(np.uint8)
        im = Image.fromarray(out, 'RGBA')
        # premultiplied-safe downscale
        pm = np.dstack([rgb * a[..., None], a * 255]).astype(np.float32)
        pm_im = [Image.fromarray(np.clip(pm[..., i], 0, 255).astype(np.uint8)) for i in range(4)]
        small = [np.asarray(p.resize((CW * R, CH * R), Image.LANCZOS), dtype=np.float32) for p in pm_im]
        al = small[3] / 255
        res = np.zeros((CH * R, CW * R, 4), np.float32)
        for i in range(3):
            res[..., i] = np.where(al > 1e-3, small[i] / np.maximum(al, 1e-3), 0)
        res[..., 3] = small[3]
        return Image.fromarray(np.clip(res, 0, 255).astype(np.uint8), 'RGBA')

def poly(c, pts):
    m = c.mask(); ImageDraw.Draw(m).polygon([(x * S, y * S) for x, y in pts], fill=255); return m
def ell(c, cx, cy, rx, ry, rot=0):
    m = c.mask(); d = ImageDraw.Draw(m)
    n = 40; pts = []
    for i in range(n):
        a = 2 * math.pi * i / n
        x, y = rx * math.cos(a), ry * math.sin(a)
        pts.append(((cx + x * math.cos(rot) - y * math.sin(rot)) * S, (cy + x * math.sin(rot) + y * math.cos(rot)) * S))
    d.polygon(pts, fill=255); return m
def cap(c, p0, p1, r0, r1):
    m = c.mask(); d = ImageDraw.Draw(m)
    dx, dy = p1[0] - p0[0], p1[1] - p0[1]; L = math.hypot(dx, dy) or 1
    nx, ny = -dy / L, dx / L
    d.polygon([((p0[0] + nx * r0) * S, (p0[1] + ny * r0) * S), ((p1[0] + nx * r1) * S, (p1[1] + ny * r1) * S),
               ((p1[0] - nx * r1) * S, (p1[1] - ny * r1) * S), ((p0[0] - nx * r0) * S, (p0[1] - ny * r0) * S)], fill=255)
    for (x, y, r) in ((p0[0], p0[1], r0), (p1[0], p1[1], r1)):
        d.ellipse([(x - r) * S, (y - r) * S, (x + r) * S, (y + r) * S], fill=255)
    return m
def union(*ms):
    out = ms[0]
    for m in ms[1:]:
        out = Image.fromarray(np.maximum(np.asarray(out), np.asarray(m)))
    return out

# dusk-baked palette (muted earth tones, slightly cool shadows so lamp light reads as warm)
DUSK = (.96, .94, .95)
SKIN = (190, 142, 108); SKIN_D = (160, 108, 80); HAIR = (70, 50, 36)
CAP = (128, 108, 74); CAP_D = (72, 60, 44)
LINEN = (218, 202, 168); WOOL = (108, 94, 70); BOOT = (54, 38, 30)
LEATH = (118, 76, 44); LEATH_L = (142, 96, 56); BELT = (60, 42, 30); BRASS = (176, 138, 66)
WOODH = (128, 88, 54); IRON = (96, 100, 106); POUCH = (104, 74, 46)
MILLER = os.environ.get('VARIANT') == 'miller'   # VARIANT=miller: muted linen, weathered beige apron, brown trousers, cloth cap
KEEPER = os.environ.get('VARIANT') == 'keeper'   # VARIANT=keeper: dark muted vest over a linen shirt, brown trousers and boots, a cloth cap
BAKER = os.environ.get('VARIANT') == 'baker' or MILLER or KEEPER   # no tools, soft cap: shared by both variants
if BAKER:   # cream linen, light beige apron, soft white cap, brown trousers and boots; no hammer
    LINEN = (240, 231, 208); LEATH = (206, 188, 152); LEATH_L = (224, 208, 174); BELT = (178, 156, 118)
    WOOL = (112, 78, 52); BOOT = (66, 42, 30); CAP = (238, 232, 216); CAP_D = (206, 198, 178)
    HAIR = (104, 84, 64); POUCH = (230, 222, 200); BRASS = (206, 188, 152); SKIN = (204, 156, 122); SKIN_D = (172, 122, 94)
if MILLER:  # greyer, dustier than the baker: flour-dulled linen, a weathered apron, a cloth cap
    LINEN = (196, 188, 164); LEATH = (176, 156, 120); LEATH_L = (194, 174, 138); BELT = (110, 86, 60)
    WOOL = (104, 74, 50); BOOT = (58, 40, 30); CAP = (168, 154, 124); CAP_D = (128, 114, 88)
    HAIR = (96, 80, 62); POUCH = (150, 126, 92); BRASS = (160, 136, 86); SKIN = (196, 150, 116); SKIN_D = (166, 116, 88)
if KEEPER:  # the sluice keeper: a dark vest (worn where the apron sits), plain linen sleeves, a darker wool cap
    LINEN = (214, 204, 176); LEATH = (62, 58, 62); LEATH_L = (80, 75, 78); BELT = (44, 36, 32)
    WOOL = (98, 68, 46); BOOT = (56, 38, 28); CAP = (92, 86, 78); CAP_D = (64, 60, 54)
    HAIR = (84, 68, 54); POUCH = (74, 62, 50); BRASS = (150, 124, 74); SKIN = (194, 148, 114); SKIN_D = (164, 114, 86)
def d(col, k): return tuple(min(255, v * k) for v in col)

def leg_angles(ph):
    t = .45 * math.sin(ph)
    kb = .08 + .72 * max(0, math.cos(ph)) ** 1.5
    return t, t - kb

def draw_side(k):
    c = Canvas(); ph = 2 * math.pi * k / N
    L1, L2 = 19.5, 19.0
    legs = []
    for p in (ph, ph + math.pi):
        t, s = leg_angles(p)
        ext = L1 * math.cos(t) + L2 * math.cos(s) + 3.6
        legs.append((p, t, s, ext))
    hy = G - max(l[3] for l in legs)
    hx = 33 + .5 * math.sin(2 * ph)
    lean = .09
    sx = hx + 26 * math.sin(lean) + .4 * math.sin(ph); sy = hy - 26 * math.cos(lean)
    def leg(p, t, s, dim):
        kx, ky = hx + L1 * math.sin(t), hy + L1 * math.cos(t)
        ax, ay = kx + L2 * math.sin(s), ky + L2 * math.cos(s)
        stance = math.cos(p) < 0
        f = 0 if stance else s * .55
        # trouser leg
        c.part(cap(c, (hx, hy), (kx, ky), 5.2, 4.2), WOOL, top=.15, dim=dim * 1.0, tint=DUSK)
        c.part(cap(c, (kx, ky), (ax, ay - 1.5), 4.1, 3.2), d(WOOL, 1.04), top=.15, dim=dim, tint=DUSK)
        # wrapped lower leg (puttee band)
        c.part(cap(c, (kx + (ax - kx) * .45, ky + (ay - ky) * .45), (ax, ay - 2), 3.5, 3.1), d(WOOL, .82), top=.1, rim=.2, dim=dim, tint=DUSK, shadow=.2)
        # boot
        ca, sa = math.cos(f), math.sin(f)
        toe = (ax + 6.2 * ca, ay + 1.6 + 6.2 * sa); heel = (ax - 2.6 * ca, ay + 1.6 - 2.6 * sa)
        c.part(poly(c, [(ax - 3.0, ay - 3.6), (ax + 3.0, ay - 3.6), (ax + 3.4, ay + .8), (toe[0], toe[1] - 2.4), (toe[0] + .8, toe[1] + .8), (heel[0], heel[1] + 1.0), (ax - 3.6, ay + .5)]), BOOT, top=.3, dim=dim, tint=DUSK, rim=.25)
        c.part(poly(c, [(heel[0] - .2, heel[1] + .2), (toe[0] + .9, toe[1] + .2), (toe[0] + .9, toe[1] + 1.3), (heel[0] - .2, heel[1] + 1.3)]), d(BOOT, .55), top=0, rim=0, shadow=0, dim=dim)
    def arm(a, e, dim, sleeve=True):
        ex, ey = sx + 13 * math.sin(a), sy + 3 + 13 * math.cos(a)
        hnx, hny = ex + 12 * math.sin(a + e), ey + 12 * math.cos(a + e)
        c.part(cap(c, (sx, sy + 3), (ex, ey), 3.9, 3.3), LINEN, top=.15, dim=dim, tint=DUSK)
        c.part(cap(c, (ex, ey), (hnx, hny - 1.5), 3.2, 2.6), SKIN_D if dim < 1 else SKIN, top=.2, dim=1.0 if dim == 1 else .8, tint=DUSK, rim=.22)
        c.part(cap(c, (ex, ey), (ex + (hnx - ex) * .22, ey + (hny - ey) * .22), 3.8, 3.5), d(LINEN, .93), top=.1, dim=dim, tint=DUSK, shadow=.2)   # rolled cuff
        c.part(ell(c, hnx, hny, 2.5, 2.9), SKIN, top=.2, dim=dim, tint=DUSK, rim=.25)
    pn, pf = legs
    nearA = -.62 * math.sin(ph) ; farA = .62 * math.sin(ph)
    # --- far side
    arm(farA, .25 + .35 * max(0, math.sin(ph + math.pi)), .70)
    leg(*pf[:3], .74)
    # hammer behind hip
    if not BAKER:
        c.part(cap(c, (hx - 2, hy - 2), (hx - 5.5, hy + 9), .9, .9), WOODH, top=.1, rim=.2, tint=DUSK, dim=.8)
        c.part(poly(c, [(hx - 8.4, hy + 7), (hx - 3.0, hy + 8.2), (hx - 3.2, hy + 11), (hx - 8.8, hy + 9.8)]), IRON, top=.3, tint=DUSK, dim=.85)
    # --- torso: linen shirt + wool trousers at the hips
    c.part(cap(c, (hx, hy), (sx - .3, sy + 4), 6.2, 6.6), LINEN, top=.14, tint=DUSK)
    c.part(ell(c, hx + .5, hy + 1.2, 6.2, 4.2), WOOL, top=.15, tint=DUSK)
    # shoulders / back of neck
    c.part(ell(c, sx + .2, sy + 2.2, 6.0, 4.4), d(LINEN, 1.02), top=.12, tint=DUSK)
    leg(*pn[:3], 1.0)
    # --- apron (leather) hanging from the chest, turned a little to the camera
    sway = .9 * math.sin(ph + .6)
    ax0, ay0 = sx + 2.6, sy + 3.2
    c.part(poly(c, [(ax0 - 3.8, ay0), (ax0 + 4.8, ay0 + .4), (ax0 + 5.6, ay0 + 8), (hx + 8.0 + sway, hy + 20.5), (hx - 3.2 + sway * .4, hy + 20), (hx - 2.8, ay0 + 8)]), LEATH, top=.22, tint=DUSK, rim=.30)
    c.part(poly(c, [(ax0 - 2.8, ay0 + 1), (ax0 + 3.2, ay0 + 1.4), (ax0 + 4.2, ay0 + 7.6), (hx + 6.4 + sway, hy + 19), (hx - 1.2 + sway * .4, hy + 18.6), (hx - 1.6, ay0 + 8)]), LEATH_L, top=.18, tint=DUSK, rim=.1, shadow=0, grain=1.4)
    c.part(poly(c, [(hx - 3.0 + sway * .4, hy + 17.8), (hx + 8.1 + sway, hy + 18.4), (hx + 8.0 + sway, hy + 20.6), (hx - 3.2 + sway * .4, hy + 20.1)]), d(LEATH, .66), top=0, rim=0, shadow=0, tint=DUSK)
    # chest pocket + stitching
    c.line([(ax0 - .4, ay0 + 5.6), (ax0 + 3.4, ay0 + 6.0)], .5, d(LEATH, .55), .9)
    # neck strap
    c.part(cap(c, (sx + 1.2, sy - 1.5), (ax0 + .4, ay0 + .6), .85, .85), d(LEATH, .75), top=0, rim=.1, tint=DUSK, shadow=.2)
    c.part(cap(c, (sx - 2.2, sy), (ax0 - 3.2, ay0 + .4), .8, .8), d(LEATH, .7), top=0, rim=.1, tint=DUSK, shadow=.2)
    # belt + brass buckle + pouch
    c.part(poly(c, [(hx - 5.6, hy - 3.2), (hx + 6.4, hy - 2.4), (hx + 6.4, hy - .6), (hx - 5.6, hy - 1.4)]), BELT, top=.1, tint=DUSK, rim=.15, shadow=.3)
    c.part(ell(c, hx + 5.2, hy - 1.5, 1.2, 1.1), BRASS, top=.2, tint=DUSK, rim=.1, shadow=0)
    c.part(poly(c, [(hx - 5.6, hy - 1.4), (hx - 1.8, hy - 1.0), (hx - 1.4, hy + 5.4), (hx - 5.4, hy + 5.6)]), POUCH, top=.2, tint=DUSK, rim=.3)
    # near arm in front of the apron
    arm(nearA, .30 + .35 * max(0, math.sin(ph)), 1.0)
    # --- head (3/4, looking ahead)
    hdx, hdy = sx + 2.2 + .2 * math.sin(ph), sy - 8.0 + .35 * math.cos(2 * ph)
    c.part(cap(c, (sx + .6, sy + 1), (hdx - .2, hdy + 4), 2.6, 2.4), SKIN_D, top=.1, tint=DUSK, rim=.2)  # neck
    c.part(ell(c, hdx - 2.2, hdy + .6, 3.3, 4.8), HAIR, top=.12, tint=DUSK)   # hair at the nape
    head = union(ell(c, hdx + .2, hdy, 4.6, 5.4), poly(c, [(hdx + 2.2, hdy + 3.4), (hdx + 5.2, hdy + 1.4), (hdx + 5.0, hdy + 3.0), (hdx + 2.6, hdy + 5.0)]))
    c.part(head, SKIN, top=.22, rim=.35, tint=DUSK, shadow=.3)
    c.part(ell(c, hdx + 5.0, hdy + .9, 1.3, 1.4), d(SKIN, 1.04), top=.1, rim=.2, tint=DUSK, shadow=0)  # nose
    if not BAKER:
        c.part(poly(c, [(hdx + 1.0, hdy + 3.6), (hdx + 4.6, hdy + 2.9), (hdx + 4.4, hdy + 5.2), (hdx + 1.2, hdy + 5.6)]), d(HAIR, 1.15), top=0, rim=.4, tint=DUSK, shadow=0)  # short beard
    c.line([(hdx + 2.6, hdy - .4), (hdx + 4.0, hdy - .5)], .6, (58, 40, 30), .8)   # brow shadow
    c.part(ell(c, hdx + 3.0, hdy + .5, .55, .6), (40, 28, 24), top=0, rim=0, shadow=0)
    c.part(ell(c, hdx - .6, hdy + .8, 1.1, 1.8), d(SKIN, .82), top=0, rim=.3, tint=DUSK, shadow=0)  # ear
    if BAKER:   # a soft, slightly puffed white baker's cap with a folded band
        c.part(ell(c, hdx + .2, hdy - 4.6, 6.0, 4.0), CAP, top=.2, rim=.3, tint=DUSK, shadow=.3)
        c.part(poly(c, [(hdx - 5.2, hdy - 2.2), (hdx + 5.2, hdy - 2.8), (hdx + 5.2, hdy - 1.0), (hdx - 5.2, hdy - .6)]), CAP_D, top=.08, rim=.15, tint=DUSK, shadow=.25)
    else:
        # --- flat felt cap with short brim
        c.part(poly(c, [(hdx - 5.2, hdy - 1.2), (hdx - 4.2, hdy - 5.6), (hdx - 1, hdy - 7.4), (hdx + 3.4, hdy - 6.8), (hdx + 5.0, hdy - 4.0), (hdx + 5.0, hdy - 2.0), (hdx - 1, hdy - 2.4)]), CAP, top=.25, rim=.35, tint=DUSK, shadow=.35)
        c.part(poly(c, [(hdx + 1.8, hdy - 2.6), (hdx + 7.4, hdy - 2.1), (hdx + 7.0, hdy - .9), (hdx + 1.8, hdy - 1.3)]), CAP_D, top=.1, rim=.15, tint=DUSK, shadow=.3)  # brim
        c.part(poly(c, [(hdx - 5.0, hdy - 2.8), (hdx + 5.0, hdy - 3.4), (hdx + 5.0, hdy - 2.0), (hdx - 5.2, hdy - 1.4)]), d(CAP, .66), top=0, rim=0, shadow=0, tint=DUSK)
    return c.finish()

def draw_back(k):
    c = Canvas(); ph = 2 * math.pi * k / N
    cx = 36 + 1.0 * math.sin(ph)           # weight shift
    step = [math.sin(ph), math.sin(ph + math.pi)]
    lift = [max(0, math.cos(ph)) * 3.6, max(0, math.cos(ph + math.pi)) * 3.6]
    adv = [-1.0 * math.sin(ph) * 3.2, -1.0 * math.sin(ph + math.pi) * 3.2]   # forward foot appears higher
    hy = G - 38.5 + 1.1 * (1 - abs(math.sin(ph)))*-1 - 1.0 * abs(math.cos(ph)) * .0
    hy = G - 39.5 + 1.2 * abs(math.sin(ph))
    # legs: far (higher on screen = ahead) first
    order = sorted([0, 1], key=lambda i: adv[i])
    for i in order:
        side = -1 if i == 0 else 1
        hipx = cx + side * 3.4
        fx = hipx + side * 1.0 + 0.6 * math.sin(ph + i * math.pi) * side
        fy = G + adv[i] - lift[i] * .6
        kx, ky = (hipx + fx) / 2, (hy + 2 + fy - 3) / 2 - .5 * lift[i] * .2
        dim = .88 if adv[i] < 0 else 1.0
        c.part(cap(c, (hipx, hy + 1), (kx, ky), 4.6, 4.0), WOOL, top=.15, dim=dim, tint=DUSK)
        c.part(cap(c, (kx, ky), (fx, fy - 4.0), 4.0, 3.3), d(WOOL, 1.04), top=.1, dim=dim, tint=DUSK)
        c.part(cap(c, ((kx + fx) / 2, (ky + fy) / 2 - 1), (fx, fy - 3.6), 3.5, 3.1), d(WOOL, .82), top=.08, rim=.2, dim=dim, tint=DUSK, shadow=.2)
        c.part(poly(c, [(fx - 3.2, fy - 4.4), (fx + 3.2, fy - 4.4), (fx + 3.6, fy - .8), (fx + 2.6, fy + 1.0), (fx - 2.6, fy + 1.0), (fx - 3.6, fy - .8)]), BOOT, top=.3, dim=dim, tint=DUSK, rim=.25)
        c.part(poly(c, [(fx - 3.0, fy + .2), (fx + 3.0, fy + .2), (fx + 2.6, fy + 1.3), (fx - 2.6, fy + 1.3)]), d(BOOT, .55), top=0, rim=0, shadow=0, dim=dim)
    sy = hy - 25.5; shw = 8.0
    # arms swing fore/aft, seen as length changes
    def arm(side, a):
        sxx = cx + side * (shw - .4)
        ex = sxx + side * 1.6; ey = sy + 12.5 + a * 1.6
        hx2 = ex + side * .8; hy2 = ey + 11.0 + a * 1.9
        c.part(cap(c, (sxx, sy + 3.5), (ex, ey), 3.6, 3.2), LINEN, top=.15, tint=DUSK)
        c.part(cap(c, (ex, ey), (hx2, hy2 - 1.3), 3.1, 2.6), SKIN, top=.2, tint=DUSK, rim=.25)
        c.part(cap(c, (ex, ey), (ex + (hx2 - ex) * .2, ey + (hy2 - ey) * .2), 3.7, 3.4), d(LINEN, .93), top=.1, tint=DUSK, shadow=.2)
        c.part(ell(c, hx2, hy2, 2.4, 2.7), SKIN, top=.2, tint=DUSK, rim=.25)
    # torso (back of linen shirt)
    c.part(poly(c, [(cx - shw, sy + 3.0), (cx - shw + 1.2, sy - .8), (cx + shw - 1.2, sy - .8), (cx + shw, sy + 3.0), (cx + 6.6, hy + 1), (cx - 6.6, hy + 1)]), LINEN, top=.16, tint=DUSK)
    c.part(ell(c, cx, hy + 2.2, 6.8, 4.0), WOOL, top=.12, tint=DUSK)
    arm(-1, math.sin(ph)); arm(1, -math.sin(ph))
    # apron straps crossing the back + waist tie with tails
    c.part(cap(c, (cx - 3.0, sy + .6), (cx + 3.6, hy - 3.5), .95, .95), LEATH, top=.1, rim=.1, tint=DUSK, shadow=.25)
    c.part(cap(c, (cx + 3.0, sy + .6), (cx - 3.6, hy - 3.5), .95, .95), d(LEATH, .9), top=.1, rim=.1, tint=DUSK, shadow=.25)
    c.part(poly(c, [(cx - 6.8, hy - 3.0), (cx + 6.8, hy - 3.0), (cx + 6.8, hy - .8), (cx - 6.8, hy - .8)]), BELT, top=.1, tint=DUSK, rim=.15, shadow=.3)
    sway = 1.0 * math.sin(ph)
    c.part(poly(c, [(cx - 1.2, hy - 1.0), (cx - 3.2 + sway, hy + 6.0), (cx - 1.2 + sway, hy + 6.4), (cx, hy - .6)]), LEATH_L, top=.1, rim=.2, tint=DUSK, shadow=.25)
    c.part(poly(c, [(cx + 1.2, hy - 1.0), (cx + 3.4 + sway, hy + 5.4), (cx + 1.4 + sway, hy + 6.0), (cx, hy - .6)]), LEATH, top=.1, rim=.2, tint=DUSK, shadow=.25)
    c.part(ell(c, cx, hy - 1.9, 1.5, 1.2), LEATH_L, top=.1, rim=.2, tint=DUSK, shadow=.2)
    # hammer handle & pouch at the hips
    if not BAKER:
        c.part(cap(c, (cx + 5.8, hy - 1.5), (cx + 8.8, hy + 8.6), 1.0, 1.0), WOODH, top=.1, rim=.2, tint=DUSK)
        c.part(poly(c, [(cx + 6.6, hy + 8.0), (cx + 11.8, hy + 8.4), (cx + 11.8, hy + 10.2), (cx + 6.8, hy + 10.0)]), IRON, top=.3, tint=DUSK, dim=.9)
    c.part(poly(c, [(cx - 8.2, hy - .6), (cx - 4.4, hy - .6), (cx - 4.0, hy + 6.4), (cx - 8.2, hy + 6.4)]), POUCH, top=.2, tint=DUSK, rim=.3)
    # head from behind: hair, ears, cap
    hdy = sy - 7.2 + .4 * math.cos(2 * ph); hdx = cx + .3 * math.sin(ph)
    c.part(cap(c, (cx, sy + 1), (hdx, hdy + 4), 2.7, 2.5), SKIN_D, top=.1, tint=DUSK, rim=.2)
    c.part(ell(c, hdx, hdy + 1.6, 4.7, 4.2), HAIR, top=.14, tint=DUSK, rim=.3)
    c.part(ell(c, hdx - 5.0, hdy + .8, 1.0, 1.7), d(SKIN, .8), top=0, rim=.3, tint=DUSK, shadow=0)
    c.part(ell(c, hdx + 5.0, hdy + .8, 1.0, 1.7), d(SKIN, .8), top=0, rim=.3, tint=DUSK, shadow=0)
    if BAKER:
        c.part(ell(c, hdx, hdy - 3.0, 6.0, 4.2), CAP, top=.2, rim=.3, tint=DUSK, shadow=.3)
        c.part(poly(c, [(hdx - 5.4, hdy - 1.6), (hdx + 5.4, hdy - 1.6), (hdx + 5.4, hdy - .2), (hdx - 5.4, hdy - .2)]), CAP_D, top=.05, rim=.1, tint=DUSK, shadow=.2)
    else:
        c.part(poly(c, [(hdx - 5.4, hdy - .6), (hdx - 4.6, hdy - 5.4), (hdx - 1.6, hdy - 7.6), (hdx + 1.6, hdy - 7.6), (hdx + 4.6, hdy - 5.4), (hdx + 5.4, hdy - .6), (hdx + 4.4, hdy - 2.2), (hdx - 4.4, hdy - 2.2)]), CAP, top=.25, rim=.35, tint=DUSK, shadow=.35)
        c.part(poly(c, [(hdx - 5.0, hdy - 3.4), (hdx + 5.0, hdy - 3.4), (hdx + 5.4, hdy - 2.0), (hdx - 5.4, hdy - 2.0)]), d(CAP, .66), top=0, rim=0, shadow=0, tint=DUSK)
    return c.finish()

def build(out):
    atlas = Image.new('RGBA', (CW * R * N, CH * R * 2), (0, 0, 0, 0))
    for k in range(N):
        atlas.paste(draw_side(k), (k * CW * R, 0))
        atlas.paste(draw_back(k), (k * CW * R, CH * R))
    atlas.save(out, 'WEBP', lossless=True, quality=100, method=6)
    return atlas

if __name__ == '__main__':
    a = build(sys.argv[1])
    # preview: 4x nearest on dark teal
    bg = Image.new('RGBA', a.size, (20, 60, 70, 255)); bg.alpha_composite(a)
    bg.resize((a.width * 2, a.height * 2), Image.LANCZOS).save(sys.argv[2])
