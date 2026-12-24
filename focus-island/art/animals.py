"""The six animals on the cards, sculpted from formulas, given fur hair by hair, and photographed with Blender.

    python3.13 -m venv v && v/bin/pip install bpy==5.3.1 numpy scikit-image pillow
    v/bin/python art/animals.py cat out/ [samples] [scale]

Nothing here is a downloaded model or picture. x is right, y is up, z is towards the camera.
"""
import math, sys
import bpy
import numpy as np
from mathutils import Matrix, Vector
from PIL import Image
from scipy.ndimage import gaussian_filter
from scipy.spatial import cKDTree
from skimage.measure import marching_cubes

W, H = 552, 624  # three times the photo's place on the card
F = np.float32
rng = np.random.default_rng(7)
A = lambda *v: np.array(v, F)
unit = lambda v: v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)
step = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
mix = lambda a, b, t: a + (b - a) * (t[:, None] if np.ndim(a) and np.ndim(t) and np.shape(a)[-1:] == (3,) else t)
def hexed(h): c = np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)]) / 255; return np.where(c < .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4).astype(F)

# ---- shapes: how far each point is from a surface, negative inside
def egg(p, c, r):
    q = (p - A(*c)) / A(*r); k = np.linalg.norm(q, axis=1); return k * (k - 1) / np.maximum(np.linalg.norm(q / A(*r), axis=1), 1e-6)
def limb(p, a, b, ra, rb):
    a, b = A(*a), A(*b); d = b - a; t = np.clip((p - a) @ d / (d @ d), 0, 1); return np.linalg.norm(p - a - t[:, None] * d, axis=1) - (ra + (rb - ra) * t)
def join(a, b, k): h = np.clip(.5 + .5 * (b - a) / k, 0, 1); return b + (a - b) * h - k * h * (1 - h)
def cut(a, b, k): return -join(-a, b, k)
def noise(p, scale, seed=0):
    """Smooth and random, about -1 to 1."""
    r = np.random.default_rng(seed); out = 0
    for _ in range(7): out = out + np.sin(p @ (r.normal(size=3) * scale).astype(F) + r.uniform(0, 6.28))
    return out / 3.2

class Ear:
    """A curved leaf from `base` to `tip`, hollow on the side it faces."""
    def __init__(s, base, tip, face, width, shape, cup=.2, thick=.035, k=.12, flop=False):
        s.flop = flop; s.b, s.k, s.shape, s.cup, s.thick, s.wide = A(*base), k, shape, cup, thick, width
        axis = A(*tip) - s.b; s.long = float(np.linalg.norm(axis)); s.v = axis / s.long
        f = A(*face); f = f - (f @ s.v) * s.v; s.w = f / np.linalg.norm(f); s.u = np.cross(s.v, s.w)
    def at(s, m):
        q = m - s.b; u, v, w = q @ s.u, q @ s.v / s.long, q @ s.w; wide = s.wide * s.shape(np.clip(v, 0, 1)); e = u / np.maximum(wide, .02)
        return u, v, w + s.cup * (1 - np.clip(e * e, 0, 1.5)) * np.clip(1.15 - v, 0, 1), wide, e
    def far(s, m):
        u, v, w, wide, _ = s.at(m); edge = np.maximum((np.abs(u) - wide) * .8, np.maximum(v - 1, -.25 - v) * s.long); flat = np.abs(w) - s.thick
        return np.where((edge > 0) & (flat > 0), np.hypot(np.maximum(edge, 0), np.maximum(flat, 0)), np.maximum(edge, flat))

class Eye:
    def __init__(s, at, look, r, wide, upper, lower, tilt=0., iris='#c79a3a', rim='#3a2412', pupil=.5, slit=1., share=.8, line=.035, shine=.5):
        s.c, s.r, s.wide, s.upper, s.lower, s.iris, s.rim, s.pupil, s.slit, s.share, s.line, s.shine = A(*at), r, wide, upper, lower, iris, rim, pupil, slit, share, line, shine
        s.w = unit(A(*look)); u = unit(np.cross(A(0, 1, 0), s.w)); v = np.cross(s.w, u); c, n = math.cos(tilt), math.sin(tilt); s.u, s.v = u * c + v * n, v * c - u * n
    def slot(s, m):
        """How far outside the opening between the lids."""
        q = m - s.c; u, v = q @ s.u, q @ s.v; R = lambda h: (s.wide ** 2 + h ** 2) / (2 * h); a, b = R(s.upper), R(s.lower)
        return np.maximum(np.hypot(u, v + a - s.upper) - a, np.hypot(u, v - b + s.lower) - b), q @ s.w

class Animal:
    """What every animal shares. The rest is in the table below."""
    pink = False
    lids, turn, zoom, mid = .045, (0, 0, 0), 3.5, .1
    nose_tip, nose_size, mouth = (0, -.17, 1.02), (.1, .065, .06), ((0, -.22), (0, -.36), (.1, -.43), (.24, -.41))
    skin, nose_color, whisker, whiskers, lift, count, droop, clump = '#cda995', '#d98f8c', '#fffdf8', 1., .5, 260000, .25, .45
    neck, chest = ((0, -.2, -.2), (0, -1.1, -.22), .62, .7), ((0, -2., -.12), (1.05, 1.15, .82))
    def head(s, m): raise NotImplementedError
    def coat(s, m, f): raise NotImplementedError
    def body_coat(s, p): raise NotImplementedError
    def far(s, p):
        m = p * A(1, 1, 1); m[:, 0] = np.abs(m[:, 0]); d = s.head(m)
        d = join(d, np.linalg.norm(m - s.eye.c, axis=1) - s.eye.r - s.lids, .13)
        d = join(d, egg(m, s.nose_tip, s.nose_size), .045)
        slot, w = s.eye.slot(m); d = cut(d, np.maximum(slot, .02 - w), .022)
        n = m - A(*s.nose_tip); d = cut(d, egg(n, (s.nose_size[0] * .52, -s.nose_size[1] * .22, s.nose_size[2] * .85), (s.nose_size[0] * .24, s.nose_size[1] * .3, .04)), .012)
        d = d + .02 * np.exp(-(s.lip(m) / .022) ** 2) * (m[:, 2] > .3)
        e = s.ear.far(m); d = join(d, e, s.ear.k)
        return d
    # An open smile: where the upper lips are (height, how far forward), and how large it is. Seen from the front a closed
    # mouth under a long nose always looks sad.
    smile, grin = None, 1.
    def open(s, m): y, z, k = s.smile; q = m.copy(); q[:, 0] /= s.grin; q[:, 1] -= 1.25 / k * np.minimum(q[:, 0] ** 2, .16 * k * k); return egg(q, (0, y - .165 * k, z - .02), (.335 * k, .145 * k, .42 * min(1, k + .15)))
    def tongue(s, m): y, z, k = s.smile; h = m[:, 1] - y + .295 * k + .6 * np.clip(m[:, 2] - z, 0, 1) ** 2 - .02 * k * np.exp(-(m[:, 0] / (.03 * k)) ** 2) * -1; return limb(np.stack([m[:, 0], h * 2.6, m[:, 2]], 1), (0, 0, z - .30), (0, 0, z + .17), .125 * k, .115 * k) * .5
    lips = (.165, .135, .21)
    def jaw(s, m, d):
        """The lower jaw and the mouth, then the upper lips over them."""
        y, z, k = s.smile; r = s.lips; d = join(d, limb(m, (0, y - .16 * k, z - .42), (0, y - .335 * k, z + .02), .23 * k, .125 * k), .08 * k); d = cut(d, s.open(m), .025 * k)
        return join(d, egg(m, (r[0] * .7, y, z), r), .04 * k)
    def gums(s, m):
        """1 inside the mouth, 0 on the lips."""
        y, z, _ = s.smile; return step(.006, -.010, s.open(m)) * step(.004, .014, egg(m, (s.lips[0] * .7, y, z), s.lips))
    def lip(s, m):
        d = np.full(len(m), 9., F); pts = [A(*q) for q in s.mouth]
        for a, b in zip(pts, pts[1:]): q = b - a; t = np.clip((m[:, :2] - a) @ q / (q @ q), 0, 1); d = np.minimum(d, np.linalg.norm(m[:, :2] - a - t[:, None] * q, axis=1))
        return d
    def feel(s, p):
        """Everything a coat depends on."""
        m = p.copy(); m[:, 0] = np.abs(m[:, 0]); slot, w = s.eye.slot(m); u, v, dw, wide, e = s.ear.at(m)
        ear = step(.09, .03, s.ear.far(m)) * step(.02, .30, v)
        return dict(m=m, side=np.sign(p[:, 0]), eye=np.where(w > -.05, slot, 1.), nose=egg(m, s.nose_tip, s.nose_size), lip=np.where(m[:, 2] > .3, s.lip(m), 9.), ear=ear, inner=ear * (dw > 0) * (not s.ear.flop), v=v, e=e, wide=wide)
    def fur(s, p, n):
        f = s.feel(p); color, length, dense = s.coat(f['m'], f, p)
        near = step(s.eye.line, s.eye.line + .2, f['eye']); length = length * (.42 + .58 * near); dense = dense * step(s.eye.line * .75, s.eye.line * 1.2, f['eye']) * step(.0, .02, f['nose']) * step(.008, .02, f['lip'])
        if s.smile: dense = dense * (1 - s.gums(f['m']))
        length = length * (.35 + .65 * step(.0, .3, f['nose']))
        flow = unit(p - A(*s.nose_tip) - A(0, .05, .12)); flow = flow + A(0, -1, 0) * (s.droop * step(.3, -.5, p[:, 1]))[:, None]
        away = np.stack([p[:, 0] * 0, f['m'][:, 1] * 0 + 1, p[:, 0] * 0], 1); up = s.ear.v[None] * np.stack([f['side'], away[:, 1], away[:, 1]], 1)
        flow = mix(flow, up + np.stack([s.ear.u[0] * f['side'], 0 * p[:, 0] + s.ear.u[1], 0 * p[:, 0] + s.ear.u[2]], 1) * (f['e'] * .55)[:, None], f['ear'])
        return color, length, dense, flow

# ---- the six
def tones(p, a, b, seed=1, scale=9.): return mix(np.broadcast_to(hexed(a), p.shape), np.broadcast_to(hexed(b), p.shape), np.clip(.5 + .5 * noise(p, scale, seed), 0, 1))

def patch(p, *layers):
    """Paint colours over each other: (dark, light, where)."""
    out = None
    for i, (a, b, *w) in enumerate(layers): t = tones(p, a, b, i + 2); out = t if out is None else mix(out, t, np.clip(w[0], 0, 1))
    return out
def tufts(f): return f['inner'] * step(-.35, .25, -f['e']) * step(.8, .1, f['v'])

class Cat(Animal):
    pink = True
    eye = Eye((.355, .06, .625), (.28, .02, 1), .240, .200, .150, .128, tilt=.12, iris='#a3994c', rim='#4b4520', pupil=.72, slit=.94, share=.96, line=.018)
    ear = Ear((.52, .50, -.08), (.80, 1.30, -.12), (.42, .10, 1), .43, lambda v: (1 - v ** 1.5) ** .85 + .03, cup=.22)
    turn, nose_tip, nose_size = (-5, -9, 5), (0, -.19, 1.03), (.080, .052, .05)
    mouth = ((0, -.24), (0, -.335), (.07, -.395), (.155, -.385), (.225, -.335), (.26, -.28))
    def head(s, m):
        d = egg(m, (0, .08, -.05), (.92, .77, .84)); d = join(d, egg(m, (.5, -.25, .3), (.44, .38, .42)), .22); d = join(d, egg(m, (.30, .30, .58), (.24, .12, .16)), .16)
        d = join(d, limb(m, (0, .3, .60), (0, -.13, .90), .2, .105), .16); d = join(d, egg(m, (.125, -.325, .885), (.175, .13, .17)), .06)
        return join(d, egg(m, (0, -.50, .74), (.17, .11, .17)), .08)
    def coat(s, m, f, p):
        bars = step(.25, .75, .5 + .5 * np.sin(m[:, 0] * 17 + noise(p, 3, 5) * 1.2)) * step(.35, .6, m[:, 1]) * step(-.35, .2, m[:, 2]) + step(.3, .8, .5 + .5 * np.sin(m[:, 1] * 15 + m[:, 2] * 4 + noise(p, 3, 6))) * step(.55, .8, m[:, 0])
        # A white blaze up the middle, white muzzle and chin, and ginger over both ears, a little uneven like a real one.
        edge = .10 + .34 * step(.35, -.25, m[:, 1]) + .05 * noise(p, 4, 9) + np.where(p[:, 0] < 0, .06, 0.)
        g = step(-.035, .035, m[:, 0] - edge) * step(-.42, -.30, m[:, 1] + .08 * noise(p, 4, 8) + .2 * step(.4, -.3, m[:, 2])); g = np.maximum(g, step(.62, .7, m[:, 1] + .05 * noise(p, 5, 2)) * step(.03, .1, m[:, 0]))
        c = patch(p, ('#f9eedd', '#e6d4bc'), ('#dd9150', '#c4702d', g), ('#a9561f', '#94481a', g * bars * .8), ('#fdeee0', '#efcdb9', f['inner'] * .8))
        long = .17 + .16 * step(.45, .9, m[:, 0]) * step(.3, -.2, m[:, 1]) + .10 * step(0, -.6, m[:, 2]); long *= .50 + .50 * step(.95, .45, m[:, 2])
        return c, long * (1 - f['ear'] * .5) + tufts(f) * .34, 1 - .55 * f['inner'] * (1 - tufts(f))
    def body_coat(s, p): return patch(p, ('#fff7ea', '#efe0ca'), ('#d98a45', '#b8682a', step(.5, .62, np.abs(p[:, 0]) + .06 * noise(p, 4, 3)))), .32 + .06 * noise(p, 3, 2)

class Dog(Animal):
    """A golden retriever puppy."""
    lips = (.185, .15, .24)
    skin, smile = '#dcb98a', (-.335, .98, 1.)
    eye = Eye((.325, .10, .665), (.22, -.02, 1), .220, .170, .142, .108, tilt=.08, iris='#6b4020', rim='#2a160a', pupil=.70, share=.95, line=.020)
    ear = Ear((.68, .46, -.04), (1.12, -.32, .24), (.9, .4, .5), .33, lambda v: (.80 + .45 * v) * np.sqrt(1 - v ** 3) + .02, cup=-.12, thick=.05, k=.16, flop=True)
    turn, nose_tip, nose_size, nose_color = (-6, 10, -7), (0, -.10, 1.30), (.150, .105, .10), '#2a2120'
    mouth, whiskers, whisker = ((0, -.21), (0, -.40)), .4, '#4a3a2c'
    def head(s, m):
        d = egg(m, (0, .18, -.05), (.82, .80, .82)); d = join(d, egg(m, (.40, -.2, .28), (.40, .40, .44)), .25); d = join(d, egg(m, (.29, .34, .60), (.2, .12, .15)), .16)
        d = join(d, limb(m, (0, -.06, .55), (0, -.17, 1.06), .38, .25), .18); return s.jaw(m, d)
    def coat(s, m, f, p):
        pale = np.maximum(step(.35, .75, m[:, 2] - .4 * np.abs(m[:, 0])) * step(.45, .0, m[:, 1]), step(.10, .0, m[:, 0]) * .5)
        c = patch(p, ('#d69a4e', '#b87835'), ('#f3dcb4', '#e2bf88', pale * .62), ('#b9773a', '#9a5e2a', f['ear'] * .95))
        long = .24 + .10 * step(.4, .9, m[:, 0]) * step(.2, -.3, m[:, 1]) + .08 * step(0, -.6, m[:, 2]); long *= .46 + .54 * step(.95, .4, m[:, 2])
        return c, long * (1 + .15 * f['ear']), np.ones(len(m))
    def body_coat(s, p): return patch(p, ('#efd2a2', '#dab071'), ('#cb9450', '#b57a3a', step(.45, .8, np.abs(p[:, 0]) + .08 * noise(p, 3, 3)))), .42 + .08 * noise(p, 3, 2)

class Rabbit(Animal):
    pink = True
    eye = Eye((.435, .07, .555), (.58, .04, .84), .240, .184, .160, .128, tilt=.12, iris='#6b4026', rim='#2c170c', pupil=.70, share=.98, line=.018, shine=1.6)
    ear = Ear((.25, .62, -.12), (.50, 2.10, -.30), (.30, 0, 1), .27, lambda v: np.clip(.60 + 1.7 * v * (1 - v), 0, 1.05) * (1 - v ** 6) ** .6 + .01, cup=.17, thick=.035)
    turn, zoom, mid, nose_tip, nose_size = (-4, 5, -6), 4.05, .36, (0, -.14, 1.03), (.066, .040, .04)
    mouth, whiskers, count, nose_color = ((0, -.175), (0, -.285), (.05, -.345), (.13, -.335), (.20, -.27), (.23, -.21)), .8, 280000, '#e2a09b'
    def head(s, m):
        d = egg(m, (0, .08, -.02), (.74, .72, .84)); d = join(d, egg(m, (.40, -.27, .32), (.40, .37, .42)), .22); d = join(d, egg(m, (0, .0, .68), (.27, .32, .30)), .2)
        d = join(d, egg(m, (.105, -.27, .88), (.155, .13, .15)), .07); return join(d, egg(m, (0, -.43, .74), (.15, .10, .17)), .08)
    def coat(s, m, f, p):
        edge = .13 + .10 * step(.5, .9, m[:, 1]) + .30 * step(.1, -.35, m[:, 1]) + .04 * noise(p, 5, 4)
        fawn = np.maximum(step(-.03, .03, m[:, 0] - edge) * step(-.42, -.30, m[:, 1] + .06 * noise(p, 4, 6)) * step(.98, .80, m[:, 2]), f['ear'])
        c = patch(p, ('#f6ecdf', '#e0d0bd'), ('#c4925f', '#a26f42', fawn), ('#f0c4b8', '#dda294', f['inner'] * .85))
        long = .24 + .14 * step(.2, -.3, m[:, 1]) * step(.3, .6, m[:, 0]) + .06 * step(0, -.6, m[:, 2]); long *= .52 + .48 * step(.95, .45, m[:, 2])
        return c, long * (1 - f['ear'] * .62) + tufts(f) * step(.45, .1, f['v']) * .16, 1 - .5 * f['inner']
    def body_coat(s, p): return patch(p, ('#f4e9da', '#dfcdb8'), ('#c79f79', '#b28760', step(.6, 1., np.abs(p[:, 0]) + .1 * noise(p, 3, 3)) * .7)), .36 + .06 * noise(p, 3, 2)

round_ear = lambda v: np.sqrt(np.clip(1 - v ** 2.6, 0, 1)) + .01
class Bear(Animal):
    """A brown bear cub."""
    lips = (.165, .135, .21)
    skin, smile = '#a97f54', (-.33, .95, .98)
    eye = Eye((.315, .10, .725), (.18, -.02, 1), .200, .148, .128, .092, tilt=.12, iris='#5b3418', rim='#1d1008', pupil=.68, share=.92, line=.020)
    ear = Ear((.62, .56, -.10), (.90, 1.02, -.14), (.35, .08, 1), .30, round_ear, cup=.15, thick=.055, k=.16)
    turn, nose_tip, nose_size, nose_color = (-5, -8, 5), (0, -.13, 1.25), (.155, .105, .085), '#251d1c'
    mouth, whiskers, count, droop, whisker = ((0, -.23), (0, -.40)), .22, 270000, .35, '#2c1d12'
    def head(s, m):
        d = egg(m, (0, .12, -.05), (.97, .82, .84)); d = join(d, egg(m, (.5, -.2, .24), (.48, .45, .45)), .25); d = join(d, egg(m, (.30, .30, .62), (.21, .12, .14)), .16)
        d = join(d, limb(m, (0, -.12, .58), (0, -.22, 1.02), .36, .245), .16); return s.jaw(m, d)
    def coat(s, m, f, p):
        snout = step(.42, .22, np.hypot(m[:, 0], (m[:, 1] + .24) * .9) + .03 * noise(p, 5, 4)) * step(.5, .8, m[:, 2])
        c = patch(p, ('#8a5a36', '#623e24'), ('#c79f73', '#a97f54', snout), ('#5b3a22', '#472b18', step(.35, -.3, m[:, 1]) * step(.5, .9, m[:, 0]) * .6), ('#a3764f', '#7c5535', f['inner'] * .8))
        long = .30 + .08 * step(.4, .9, m[:, 0]) + .06 * step(0, -.6, m[:, 2]); long *= .42 + .58 * step(.95, .42, m[:, 2])
        return c, long * (1 - f['ear'] * .30) + tufts(f) * .10, 1 - .2 * f['inner']
    def body_coat(s, p): return patch(p, ('#855633', '#5e3b22'), ('#c9a37a', '#ad8559', step(.42, .2, np.hypot(p[:, 0], p[:, 1] + 1.55) + .06 * noise(p, 3, 3)))), .46 + .08 * noise(p, 3, 2)

class Fox(Animal):
    grin = 1.45
    lips = (.105, .085, .21)
    skin, smile = '#d9b596', (-.305, 1.10, .62)
    pink = True
    eye = Eye((.325, .06, .635), (.34, .02, 1), .215, .176, .132, .106, tilt=.12, iris='#a8702c', rim='#4a2a0c', pupil=.74, slit=.92, share=.96, line=.018)
    ear = Ear((.48, .48, -.08), (.78, 1.46, -.14), (.42, .06, 1), .40, lambda v: (1 - v ** 1.6) ** .8 + .03, cup=.22)
    turn, nose_tip, nose_size, nose_color = (-5, 6, -6), (0, -.22, 1.36), (.085, .065, .06), '#241c1b'
    mouth, whiskers, whisker, count = ((0, -.285), (0, -.35)), .6, '#2a1f1a', 280000
    def head(s, m):
        d = egg(m, (0, .08, -.05), (.85, .72, .80)); d = join(d, egg(m, (.42, -.17, .18), (.40, .32, .40)), .22); d = join(d, egg(m, (.27, .25, .58), (.2, .11, .15)), .14)
        d = join(d, limb(m, (0, .02, .52), (0, -.22, 1.24), .32, .115), .16); return s.jaw(m, d)
    def coat(s, m, f, p):
        line = -.10 + .16 * step(.2, .75, m[:, 0]) - .14 * step(.35, .05, m[:, 0]) * step(.6, 1., m[:, 2]) - .03 * step(.6, 1.1, m[:, 2]) - .3 * step(.2, -.4, m[:, 2])
        white = step(.05, -.05, m[:, 1] - line + .05 * noise(p, 5, 5)); dark = step(.62, .86, f['v'] + .05 * noise(p, 5, 7)) * f['ear']
        c = patch(p, ('#dd7a32', '#bd551c'), ('#f9efe1', '#e4d3bd', white), ('#f5e6d4', '#dcc2a6', f['inner'] * .9), ('#33221b', '#231612', np.maximum(dark, step(.10, .02, f['eye']) * .55)))
        long = .20 + .20 * step(.45, .85, m[:, 0]) * step(.2, -.2, m[:, 1]) + .10 * step(0, -.6, m[:, 2]); long *= .44 + .56 * step(.95, .42, m[:, 2])
        return c, long * (1 - f['ear'] * .45) + tufts(f) * .36, 1 - .45 * f['inner'] * (1 - tufts(f))
    def body_coat(s, p): return patch(p, ('#fff8ee', '#ecdcc7'), ('#d9732d', '#b8521b', step(.42, .56, np.abs(p[:, 0]) + .06 * noise(p, 4, 3)))), .42 + .08 * noise(p, 3, 2)

class Panda(Animal):
    lips = (.16, .13, .19)
    skin, smile = '#f1e9dc', (-.335, .925, 1.0)
    eye = Eye((.345, .04, .745), (.22, -.02, 1), .215, .158, .138, .098, tilt=.12, iris='#4a2c1a', rim='#1a0e08', pupil=.68, share=.92, line=.020)
    ear = Ear((.68, .62, -.12), (.98, 1.08, -.18), (.35, .08, 1), .31, round_ear, cup=.12, thick=.06, k=.16)
    turn, nose_tip, nose_size, nose_color = (-5, 8, -5), (0, -.17, 1.16), (.135, .085, .07), '#231c1c'
    mouth, whiskers, count, whisker = ((0, -.255), (0, -.40)), .18, 280000, '#d8d2ca'
    def head(s, m):
        d = egg(m, (0, .10, -.05), (1.02, .88, .86)); d = join(d, egg(m, (.56, -.2, .22), (.50, .48, .46)), .25); d = join(d, egg(m, (.30, .27, .66), (.22, .13, .14)), .16)
        d = join(d, limb(m, (0, -.12, .62), (0, -.24, .94), .34, .245), .16); return s.jaw(m, d)
    def coat(s, m, f, p):
        x, y = m[:, 0] - .40, m[:, 1] + .01; a, b = x * .90 + y * .43, y * .90 - x * .43; ring = step(1.12, .88, np.hypot(a / .245, b / .290) + .06 * noise(p, 6, 5)) * (m[:, 2] > .2)
        c = patch(p, ('#f6eee2', '#ddd0be'), ('#2b2424', '#171213', np.maximum(ring, f['ear'])))
        long = .26 + .08 * step(.4, .9, m[:, 0]) + .06 * step(0, -.6, m[:, 2]); long *= .46 + .54 * step(.95, .42, m[:, 2])
        return c, long * (1 - f['ear'] * .2), np.ones(len(m))
    def body_coat(s, p): return patch(p, ('#2b2424', '#171213'), ('#fffbf4', '#e6dccd', step(-1.75, -1.95, p[:, 1] + .06 * noise(p, 4, 3)))), .40 + .08 * noise(p, 3, 2)

ANIMALS = dict(cat=Cat, dog=Dog, rabbit=Rabbit, bear=Bear, fox=Fox, panda=Panda)

# ---- from formulas to meshes and hairs
B = lambda p: np.stack([p[:, 0], -p[:, 2], p[:, 1]], 1)  # Blender's z is up
def solid(far, low, high, cell):
    axes = [np.arange(a, b, cell, F) for a, b in zip(low, high)]; g = np.stack(np.meshgrid(*axes, indexing='ij'), -1).reshape(-1, 3)
    d = np.concatenate([far(q) for q in np.array_split(g, max(1, len(g) // 400000))]).reshape([len(a) for a in axes])
    v, t, _, _ = marching_cubes(d, 0, spacing=(cell,) * 3); return (v + A(*low)).astype(F), t[:, ::-1]
def slope(far, p, e=.008): return unit(np.stack([far(p + A(*(e * (i == k) for k in range(3)))) - far(p - A(*(e * (i == k) for k in range(3)))) for i in range(3)], 1))
def material(name, build):
    m = bpy.data.materials.new(name); m.use_nodes = True; t = m.node_tree; t.nodes.clear(); out = t.nodes.new('ShaderNodeOutputMaterial'); t.links.new(build(t).outputs[0], out.inputs[0]); return m
def colored(t, node, where): a = t.nodes.new('ShaderNodeAttribute'); a.attribute_name = 'tone'; t.links.new(a.outputs['Color'], node.inputs[where]); return node
def principled(**kw):
    def build(t):
        n = t.nodes.new('ShaderNodeBsdfPrincipled'); colored(t, n, 'Base Color')
        for k, v in kw.items(): n.inputs[k.replace('_', ' ')].default_value = v
        return n
    return build
def mesh(name, v, faces, tone, mat, turn=None, smooth=True):
    m = bpy.data.meshes.new(name); m.from_pydata(B(v), [], faces.tolist() if hasattr(faces, 'tolist') else faces); a = m.color_attributes.new('tone', 'FLOAT_COLOR', 'POINT')
    a.data.foreach_set('color', np.concatenate([tone, np.ones((len(tone), 1), F)], 1).astype(F).ravel()); m.materials.append(mat)
    if smooth: m.polygons.foreach_set('use_smooth', [True] * len(m.polygons))
    o = bpy.data.objects.new(name, m); bpy.context.collection.objects.link(o)
    if turn is not None: o.matrix_world = turn
    return o
def hairs(name, pts, thick, tone, mat, turn=None):
    """pts is hairs × points along each × 3."""
    n, k, _ = pts.shape; c = bpy.data.hair_curves.new(name); c.add_curves([k] * n); c.points.foreach_set('position', B(pts.reshape(-1, 3)).astype(F).ravel()); c.points.foreach_set('radius', thick.astype(F).ravel())
    a = c.attributes.new('tone', 'FLOAT_COLOR', 'CURVE'); a.data.foreach_set('color', np.concatenate([tone, np.ones((n, 1), F)], 1).astype(F).ravel()); c.materials.append(mat)
    o = bpy.data.objects.new(name, c); bpy.context.collection.objects.link(o)
    if turn is not None: o.matrix_world = turn
    return o
def scatter(v, t, n):
    a, b, c = v[t[:, 0]], v[t[:, 1]], v[t[:, 2]]; area = np.linalg.norm(np.cross(b - a, c - a), axis=1); i = rng.choice(len(t), n, p=area / area.sum()); r, q = np.sqrt(rng.random(n)), rng.random(n)
    return (a[i] * (1 - r)[:, None] + b[i] * (r * (1 - q))[:, None] + c[i] * (r * q)[:, None]).astype(F)
def grow(p, n, tone, length, flow, lift, clump, droop, thick=.0036, k=7):
    """Bend every hair along the coat, and let neighbours lean together the way real fur does."""
    m = len(p); length = length * rng.uniform(.55, 1.15, m); flow = flow - (flow * n).sum(1)[:, None] * n; flow = unit(flow)
    side = np.cross(n, flow); flow = unit(flow + side * rng.normal(0, .16, m)[:, None] + side * (noise(p, 5, 11) * .22)[:, None])
    first = unit(flow + n * (lift * rng.uniform(.8, 1.5, m))[:, None]); last = unit(flow + n * (lift * .25) + A(0, -1, 0) * (droop * np.clip(length * 2.5, 0, 1))[:, None])
    s = np.linspace(0, 1, k, dtype=F)[None, :, None]; pts = p[:, None] - n[:, None] * .006 + length[:, None, None] * (first[:, None] * (s - s * s / 2) + last[:, None] * (s * s / 2))
    lead = rng.choice(m, max(1, m // 26), replace=False); near = lead[cKDTree(p[lead]).query(p)[1]]; pts = pts + (pts[near] - p[near][:, None] + p[:, None] * .45 + p[near][:, None] * .55 - pts) * (clump * s ** 1.6)
    pts = pts + rng.normal(0, 1, (m, 1, 3)).astype(F) * (length[:, None, None] * .05 * s ** 2)
    return pts, thick * (1 - .88 * s[0, :, 0] ** 1.5)[None] * rng.uniform(.75, 1.2, (m, 1)), tone * rng.uniform(.86, 1.1, (m, 1)).astype(F)

def knit(path, wide, thick, tone, loops, rows, closed, around=300, sharp=2.6, name='scarf'):
    """A knitted band along a path: `path(t)` gives the middle, and which way is out, for t from 0 to 1."""
    n = loops * 14; t = np.linspace(0, 1, n, endpoint=not closed, dtype=F); mid, out = path(t); go = unit(np.roll(mid, -1, 0) - np.roll(mid, 1, 0)) if closed else unit(np.gradient(mid, axis=0)); out = unit(out - (out * go).sum(1)[:, None] * go); up = np.cross(go, out)
    a = np.linspace(0, 2 * np.pi, around, endpoint=False, dtype=F); c, s = np.cos(a), np.sin(a); ring = np.sign(c) * np.abs(c) ** (2 / sharp) * thick, np.sign(s) * np.abs(s) ** (2 / sharp) * wide
    col = a / (2 * np.pi) * rows; e = np.abs(col % 1 - .5) * 2; q = (t[:, None] * loops + e[None] * .55) % 1
    high = np.sqrt(np.clip(1 - (2 * q - 1) ** 2, 0, 1)) * np.sqrt(np.clip(1 - e ** 6, 0, 1))[None] * np.sqrt(np.clip(e * 3.2 + .15, 0, 1))[None]
    grow_ = 1 + (high - .6) * .02 / np.hypot(*ring)[None]; x, y = ring[0][None] * grow_, ring[1][None] * grow_
    v = (mid[:, None] + out[:, None] * x[..., None] + up[:, None] * y[..., None]).reshape(-1, 3); i = np.arange(n if closed else n - 1)[:, None]; j = np.arange(around)[None]; at = lambda i, j: ((i % n) * around + j % around)
    f = np.stack([at(i, j), at(i, j + 1), at(i + 1, j + 1), at(i + 1, j)], -1).reshape(-1, 4); shade = np.broadcast_to(hexed(tone), v.shape) * (.45 + .6 * high.reshape(-1, 1)); return v.astype(F), f, shade.astype(F)

def photo(kind, out, samples=96, scale=1.):
    s = ANIMALS[kind](); bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene
    r = [math.radians(a) for a in s.turn]; pivot = Matrix.Translation((0, .1, -.7)); turn = pivot @ Matrix.Rotation(r[1], 4, 'Z') @ Matrix.Rotation(r[0], 4, 'X') @ Matrix.Rotation(r[2], 4, 'Y') @ pivot.inverted()
    skin = material('skin', principled(Roughness=.6, Subsurface_Weight=.15)); wet = material('nose', principled(Roughness=.32, Coat_Weight=.35, Coat_Roughness=.25))
    def hair(t):
        n = t.nodes.new('ShaderNodeBsdfHairPrincipled'); colored(t, n, 'Color'); n.inputs['Roughness'].default_value = .38; n.inputs['Radial Roughness'].default_value = .55; n.inputs['Coat'].default_value = .08; n.inputs['Random Roughness'].default_value = .2; return n
    coat = material('fur', hair)
    # The head.
    v, t = solid(s.far, (-1.6, -1.15, -1.25), (1.6, 2.7, 1.75), .021); f = s.feel(v); c, length, _ = s.coat(f['m'], f, v)
    bare = np.broadcast_to(hexed(s.skin), v.shape); c = mix(bare, c * .78, step(.02, .06, length) * .92); c = mix(c, np.broadcast_to(hexed('#dba08e'), v.shape), f['inner'] * (.75 if s.pink else 0.))
    c = mix(c, np.broadcast_to(hexed('#1c1210'), v.shape), np.maximum(step(s.eye.line * 1.7, s.eye.line * .8, f['eye']), step(.03, .008, f['lip']) * .85)); nose = step(.02, .0, f['nose'])
    if s.smile: c = mix(c, np.broadcast_to(hexed('#5a2428'), v.shape), s.gums(f['m']))
    c = mix(c, np.broadcast_to(hexed(s.nose_color), v.shape) * (1 - .35 * step(.0, .03, -(v[:, 1] - s.nose_tip[1]) - s.nose_size[1] * .4))[:, None], nose); mesh('head', v, t, c, skin, turn)
    if s.smile: q, k = solid(lambda a: s.tongue(a), (-.2, -1., .5), (.2, -.3, 1.5), .012); mesh('tongue', q, k, tones(q, '#ee8e98', '#dc6f7f', 3, 30.) * (1 - .30 * np.exp(-(q[:, :1] / .014) ** 2)), wet, turn)
    keep = (nose[t].min(1) > .5); used, idx = np.unique(t[keep], return_inverse=True); nn = slope(s.far, v[used]); mesh('nose', v[used] + nn * .003, idx.reshape(-1, 3), c[used] * (1 + .10 * noise(v[used], 120, 3))[:, None], wet, turn)
    p = scatter(v, t, int(s.count * 1.25)); n = slope(s.far, p); c, length, dense, flow = s.fur(p, n); ok = rng.random(len(p)) < dense; p, n, c, length, flow = p[ok], n[ok], c[ok], length[ok], flow[ok]
    hairs('coat', *grow(p, n, c, length, flow, s.lift, s.clump, s.droop), coat, turn)
    # The body, with the fur pressed down under the scarf.
    trunk = lambda q: join(limb(q, *s.neck), egg(np.concatenate([np.abs(q[:, :1]), q[:, 1:]], 1), *s.chest), .4)
    v, t = solid(trunk, (-1.5, -2.6, -1.2), (1.5, -.15, 1.1), .04); c, length = s.body_coat(v); mesh('body', v, t, c * .5, skin)
    p = scatter(v, t, int(s.count * .6)); n = slope(trunk, p); c, length = s.body_coat(p); under = step(.34, .2, np.abs(p[:, 1] + .98)); flow = np.stack([p[:, 0] * .35, -np.ones(len(p)), p[:, 2] * .1], 1).astype(F)
    hairs('chest', *grow(p, n, c, length * (1 - .75 * under), flow, .42, s.clump, .2, thick=.004), coat)
    # Eyes: a painted ball with a wet layer on top.
    glass = material('eye', principled(Roughness=.6, Coat_Weight=1., Coat_Roughness=.0, Coat_IOR=1.24, Specular_IOR_Level=.1)); e = s.eye
    def glow(t): n = t.nodes.new('ShaderNodeEmission'); n.inputs['Strength'].default_value = 5.; return n
    spark = material('spark', glow)
    # They look at whoever holds the card, however the head is turned, though a little along their sockets so that both
    # pupils and highlights sit well inside the lids.
    c_ = turn.inverted() @ Vector((0, -s.zoom * 85 / 24, s.mid)); lens = A(c_.x, c_.z, -c_.y)
    for side in (-1, 1):
        N, M = 220, 260; th, ph = np.meshgrid(np.linspace(0, np.pi, N), np.linspace(0, 2 * np.pi, M, endpoint=False), indexing='ij'); flip = A(side, 1, 1); w = unit(unit(lens - e.c * flip) + e.w * flip * .5); u = unit(np.cross(A(0, 1, 0), w)); vv = np.cross(w, u)
        x, y, z = np.sin(th) * np.cos(ph), np.sin(th) * np.sin(ph), np.cos(th); d = (x[..., None] * u + y[..., None] * vv + z[..., None] * w).reshape(-1, 3); x, y, z, th_, ph_ = (q.ravel() for q in (x, y, z, th, ph)); edge = math.asin(min(.999, e.share))
        rad = th_ / edge; hole = np.hypot(x / e.slit, y) / math.sin(edge); fibre = .5 + .5 * np.sin(ph_ * 46 + 3 * np.sin(ph_ * 7) + rad * 5) * np.sin(ph_ * 19 + 2); iris = mix(np.broadcast_to(hexed(e.iris), d.shape), np.broadcast_to(hexed(e.rim), d.shape), np.clip(step(.62, 1.02, rad) + .35 * fibre * step(.1, .5, rad), 0, 1))
        iris = iris * (1 + .9 * step(.3, -.9, y / math.sin(edge) * 1.2) - .35 * step(0., .9, y / math.sin(edge)))[:, None]; iris = mix(iris, np.broadcast_to(hexed(e.iris) * 1.5, d.shape), np.exp(-((hole - e.pupil - .1) / .09) ** 2) * .35)
        tone = mix(iris, np.broadcast_to(hexed('#060405'), d.shape), step(e.pupil + .03, e.pupil - .03, hole)); tone = mix(tone, np.broadcast_to(hexed('#d9cfc6'), d.shape), step(1.0, 1.06, rad)); tone = mix(tone, np.broadcast_to(hexed('#140c0a'), d.shape), np.exp(-((rad - 1.02) / .06) ** 2) * .8)
        faces = [(i * M + j, i * M + (j + 1) % M, (i + 1) * M + (j + 1) % M, (i + 1) * M + j) for i in range(N - 1) for j in range(M)]; bulge = 1 + .05 * step(.95, .0, rad); mesh('eye', (e.c * flip + d * (e.r * bulge)[:, None]).astype(F), [q[::-1] for q in faces], tone.astype(F), glass, turn)
        # Two bright spots, large and small, make an eye look alive.
        up = turn.inverted().to_3x3() @ Vector((0, 0, 1)); right = turn.inverted().to_3x3() @ Vector((1, 0, 0)); up, right, front = A(up.x, up.z, -up.y), A(right.x, right.z, -right.y), unit(unit(lens - e.c * flip) + e.w * flip * e.shine)
        for x, y, size in ((-.27, .30, .17), (.24, -.27, .075)):
            d = unit(front * math.sqrt(1 - x * x - y * y) + right * x + up * y); u = unit(np.cross(up, d)); vv = np.cross(d, u); a = np.linspace(0, 2 * np.pi, 40, endpoint=False)[:, None]; spot = e.c * flip + unit(d + (np.cos(a) * u + np.sin(a) * vv) * size) * e.r * 1.056
            mesh('spark', spot.astype(F), [tuple(range(40))], np.ones((40, 3), F), spark, turn)
    if s.whiskers:
        pts = []
        for side in (-1, 1):
            for i in range(15):
                row, col = i % 4, i // 4; a = A(side * (.12 + .045 * col), s.nose_tip[1] - .08 - .045 * row, s.nose_tip[2] - .06 - .07 * col)
                for _ in range(24): a = a - slope(s.far, a[None])[0] * s.far(a[None])[0]
                L = s.whiskers * rng.uniform(.75, 1.2); d = unit(A(side * 1., .22 - .16 * row + rng.normal(0, .05), .12 - .12 * col + .1)); q = np.linspace(0, 1, 14, dtype=F)[:, None]; pts.append(a + d * L * q + A(side * -.02, -.20, -.22) * L * q ** 2)
        pts = np.array(pts); hairs('whiskers', pts, np.broadcast_to(.0062 * (1 - .9 * np.linspace(0, 1, 14)), pts.shape[:2]), np.broadcast_to(hexed(s.whisker), (len(pts), 3)), coat, turn)
    # The scarf: once round, once more a little askew, and one end hanging.
    wool = material('wool', principled(Roughness=.95, Sheen_Weight=.5, Sheen_Roughness=.5)); a0, a1, rn = s.neck[0], s.neck[1], s.neck[3]
    def round_(y, big, tip, phase): return lambda t: (lambda a: (np.stack([np.sin(a) * big, y + np.cos(a) * tip + .03 * np.sin(a * 2 + phase) + .02 * np.sin(a * 5 + phase), np.cos(a) * big * .93 - .2], 1), np.stack([np.sin(a), .12 + 0 * a, np.cos(a)], 1)))(t * 2 * np.pi)
    def hang(t): x = .30 + .10 * t; return np.stack([x + .03 * np.sin(t * 4), -.98 - 1.25 * t, .72 + .2 * np.sin(t * 2.2) - .06 * t], 1), np.stack([.12 + 0 * t, .15 - .1 * t, 1 + 0 * t], 1)
    fuzz = []
    for args in ((round_(-1.10, rn + .12, -.07, 1), .175, .10, 150, 26, True), (round_(-.90, rn + .09, -.03, 4), .165, .105, 140, 26, True), (hang, .21, .055, 42, 30, False)):
        path, wide, thick, loops, rows, closed = args; v, fc, c = knit(path, wide, thick, s.scarf if hasattr(s, 'scarf') else '#7fcdb0', loops, rows, closed); mesh('scarf', v, fc, c, wool); tri = np.concatenate([fc[:, [0, 1, 2]], fc[:, [0, 2, 3]]]); q = scatter(v, tri, 16000); fuzz.append((q, unit(q - path(np.array([.0], F))[0] * 0 - A(0, q[:, 1].mean(), -.2))))
    q, n = (np.concatenate(x) for x in zip(*fuzz)); d = unit(n + rng.normal(0, .8, q.shape)); k = np.linspace(0, 1, 5, dtype=F)[None, :, None]; pts = q[:, None] + d[:, None] * k * .06 + rng.normal(0, .02, (len(q), 1, 3)) * k ** 2; hairs('fuzz', pts.astype(F), np.full(pts.shape[:2], .0016, F), np.broadcast_to(hexed('#a5e3cb'), (len(q), 3)), coat)
    # Light like a bright morning by the sea: sun over the left shoulder, blue sky, and warm sand from below.
    world = bpy.data.worlds.new('sky'); sc.world = world; world.use_nodes = True; t = world.node_tree; bg = t.nodes['Background'] if 'Background' in t.nodes else t.nodes.new('ShaderNodeBackground'); co, sep, ramp = t.nodes.new('ShaderNodeTexCoord'), t.nodes.new('ShaderNodeSeparateXYZ'), t.nodes.new('ShaderNodeValToRGB'); t.links.new(co.outputs['Generated'], sep.inputs[0]); mp = t.nodes.new('ShaderNodeMapRange'); mp.inputs[1].default_value = -1; t.links.new(sep.outputs['Z'], mp.inputs[0]); t.links.new(mp.outputs[0], ramp.inputs[0]); t.links.new(ramp.outputs[0], bg.inputs[0]); bg.inputs[1].default_value = .52
    if not bg.outputs[0].is_linked: o = next((n for n in t.nodes if n.type == 'OUTPUT_WORLD'), None) or t.nodes.new('ShaderNodeOutputWorld'); t.links.new(bg.outputs[0], o.inputs[0])
    el = ramp.color_ramp.elements; el[0].position = .0; el[0].color = (.52, .42, .31, 1); el[1].position = 1.; el[1].color = (.42, .66, .95, 1); m = el.new(.5); m.color = (.85, .9, .95, 1)
    def lamp(at, size, power, color, seen=True):
        l = bpy.data.lights.new('lamp', 'AREA'); l.shape = 'DISK'; l.size = size; l.energy = power; l.color = color; o = bpy.data.objects.new('lamp', l); bpy.context.collection.objects.link(o); o.visible_glossy = seen; o.location = B(A(*at)[None])[0]; o.rotation_euler = (-o.location + bpy.data.objects['head'].location).to_track_quat('-Z', 'Y').to_euler()
    lamp((-3.2, 4., 4.2), 1.5, 430, (1, .89, .72)); lamp((3.6, 2.6, -3.2), 1.6, 420, (1, .88, .7)); lamp((3.4, .6, 4.), 2.6, 38, (.8, .9, 1), False)
    lamp((-1.6, 2.6, 7.), 1.25, 150, (1, .98, .95))
    cam = bpy.data.cameras.new('cam'); co = bpy.data.objects.new('cam', cam); bpy.context.collection.objects.link(co); sc.camera = co; cam.lens = 85; cam.sensor_fit = 'VERTICAL'; cam.sensor_height = 24; dist = s.zoom * 85 / 24; co.location = (0, -dist, s.mid); co.rotation_euler = (math.pi / 2, 0, 0); cam.dof.use_dof = True; cam.dof.focus_distance = dist - .8; cam.dof.aperture_fstop = .22
    sc.render.engine = 'CYCLES'; y = sc.cycles; y.samples = samples; y.use_denoising = True; y.denoiser = 'OPENIMAGEDENOISE'; y.max_bounces = 14; y.transmission_bounces = 14; y.glossy_bounces = 8; y.use_adaptive_sampling = True; y.adaptive_threshold = .02; y.caustics_reflective = False; y.caustics_refractive = False
    sc.render.film_transparent = True; sc.render.resolution_x, sc.render.resolution_y = round(W * scale), round(H * scale); sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_mode = 'RGBA'; sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'; sc.view_settings.exposure = .28; sc.render.filepath = f'{out}/{kind}.png'
    bpy.ops.render.render(write_still=True); beach(f'{out}/{kind}.png', f'{out}/{kind}-photo.png')

def beach(front, to):
    """Sky, sea and sand, as far out of focus as a portrait lens leaves them, with leaves and sunlit water as soft discs."""
    im = Image.open(front).convert('RGBA'); w, h = im.size; k = w / W; yy, xx = np.mgrid[0:h, 0:w].astype(F); g = np.random.default_rng(3); c = lambda s: np.array([int(s[i:i + 2], 16) for i in (1, 3, 5)], F)
    stops, tint = zip(*((-.1, '#7db9e4'), (.40, '#cfe8f3'), (.50, '#bfe3ea'), (.56, '#4ea4bb'), (.70, '#5fbcc4'), (.80, '#a9dcd0'), (.86, '#ecdcb9'), (1.1, '#d9c193'))); y = yy / h + .012 * np.sin(xx / w * 5)
    out = np.stack([np.interp(y, stops, [c(t)[i] for t in tint]) for i in range(3)], -1); soft = lambda a, r: gaussian_filter(a, (r * k, r * k, 0), mode='nearest'); out = soft(out.astype(F), 13)
    def disc(x, y, r, color, a, rim=.25):
        nonlocal out; d = np.hypot(xx - x * w, yy - y * h) / (r * k); m = np.clip((1 - d) * r / 5, 0, 1) * (1 - rim + rim * np.clip(d, 0, 1) ** 4) * a; out = out * (1 - m[..., None]) + c(color) * m[..., None]
    for _ in range(64): side = g.random() < .5; x = g.normal(.02, .09) if side else g.normal(1.0, .09); disc(x, g.uniform(-.05, .42), g.uniform(18, 50), g.choice(['#4f8a4c', '#74a854', '#9cc46c', '#3c7350', '#b9d487']), g.uniform(.16, .42))
    for _ in range(60): disc(g.uniform(-.05, 1.05), g.normal(.60, .035), g.uniform(8, 20), g.choice(['#fffdf0', '#f2fbff', '#ffeec2']), g.uniform(.10, .38))
    out = np.clip(soft(out, 5), 0, 255); px = np.asarray(im).astype(F); al = px[..., 3:] / 255; Image.fromarray(np.uint8(np.clip(px[..., :3] * al + out * (1 - al), 0, 255))).save(to)

if __name__ == '__main__':
    for kind in sys.argv[1].split(','): photo(kind, sys.argv[2], *(t(v) for t, v in zip((int, float), sys.argv[3:])))
