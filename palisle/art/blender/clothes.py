"""What the boutique sells. Every piece is cut to the body of the animal that wears it, and follows its bones.

A piece is a list of `Piece`s. Points marked `own` take the colour someone picks (u of the UV is .502 and up).
"""
import math
import bpy
import numpy as np
from pals import PALS, Piece
from rig import TAU, bones, merge, slab, turned
from toy import A, F, add, ball, cut, egg, join, limb, mix, rgb, sculpt, step, tube, unit

CREAM, GOLD, GREEN, RED, NIGHT = '#fff6e6', '#f6c65b', '#8ecb7c', '#ee7480', '#6f79c9'
WHITE = '#ffffff'
flat = lambda h: (lambda p: np.broadcast_to(rgb(h), p.shape))
both = lambda p: np.stack([np.abs(p[:, 0]), p[:, 1], p[:, 2]], 1)


class Cut(Piece):
    """A piece that knows which of its points take the colour of the wearer's choice."""
    def __init__(s, v, f, n, c, own=0., gloss=.0, glow=0., **b):
        super().__init__(v, f, n, c, np.broadcast_to(gloss, len(v)) * .5 + np.where(np.broadcast_to(own, len(v)) > .5, .502, 0), glow, **b)


def cloth(far, lo, hi, tris, paint, own=None, cell=.0085, gloss=0., follow=None, **b):
    """Cloth from a formula. `own` says where the chosen colour goes, `follow` which bones each point follows."""
    paint = flat(paint) if isinstance(paint, str) else paint
    mark = own if callable(own) else (lambda p: np.full(len(p), 1. if own else 0.))
    # Points stay close together where the colours meet.
    v, f, n, c, _ = sculpt('x', far, lo, hi, cell, tris, lambda p: paint(p) * .999 - mark(p)[:, None] * .25)
    return Cut(v, f, n, paint(v), mark(v), gloss, **(follow(v) if follow else b))


def lump(at, r, c, own=0., axes=None, seg=14, rings=9, gloss=0., glow=0., **b):
    v, f, n = ball(at, r, axes, seg, rings)
    return Cut(v, f, n, rgb(c), own, gloss, glow, **b)


def cord(points, radius, c, own=0., sides=7, ends=1, gloss=0., **b):
    v, f, n = tube(points, radius, sides, ends)
    return Cut(v, f, n, rgb(c), own, gloss, **b)


class Tailor:
    """The measures of one animal."""
    def __init__(s, name):
        s.name, s.p = name, PALS[name]()
        s.bunny = name == 'rabbit'
        s.skull = lambda q: s.p.skull(both(q))
        s.trunk = s.p.body

    # ---- how cloth follows the body
    def on_body(s, v):
        up = step(.12, .3, v[:, 2])
        return dict(hips=1 - up, belly=up)

    @staticmethod
    def on_arm(v):
        bend = step(.055, .125, (v - A(.15, -.005, .385)) @ unit(A(.095, -.03, -.15)[None])[0])
        return dict(arm_L=1 - bend, hand_L=bend)

    def reach(s, far, at, way, out=0., most=.9):
        """Go from `at` along `way` until just outside of a shape."""
        q, way = np.array(at, F), unit(A(*way)[None])[0]
        q = q + way * most
        for _ in range(90):
            q = q - way * max(float(far(q[None])[0]) - out, 0) * .8
        return q

    # ---- a place to put a small hat: between the ears, or in front of long ones
    def seat(s, more=0.):
        y, size = (-.125, .76) if s.bunny else (-.02, 1.)
        at = s.reach(s.skull, (0, y, .75), (0, 0, 1))
        tip = -.42 if s.bunny else -.1
        return at, size, tip - more, 0. if s.bunny else .16

    def hatted(s, tilt=1., lift=0.):
        """Where a point is for a small hat that stands upright on its own zero."""
        at, size, tip, lean = s.seat()
        lean *= tilt
        ct, st, cl, sl = math.cos(tip), math.sin(tip), math.cos(lean), math.sin(lean)
        m = np.array([[cl, 0, sl], [0, 1, 0], [-sl, 0, cl]]) @ np.array([[1, 0, 0], [0, ct, st], [0, -st, ct]])
        at = at + m @ A(0, 0, lift * size)
        there = lambda q: (q - at) @ m / size
        back = lambda v: v * size @ m.T + at
        return there, back, size, m

    def hat(s, far, tris, paint, own=None, wide=.24, high=.42, tilt=1., gloss=0.):
        there, back, size, m = s.hatted(tilt)
        corners = back(np.array([(x, y, z) for x in (-wide, wide) for y in (-wide, wide) for z in (-.09, high)], F))
        return cloth(lambda q: far(there(q)) * size, corners.min(0) - .02, corners.max(0) + .02, tris, lambda q: paint(there(q)), (lambda q: own(there(q))) if callable(own) else own, .0078, gloss, head=1)

    def pinned(s, piece, tilt=1.):
        """A piece made around zero, put where the hat is."""
        _, back, size, m = s.hatted(tilt)
        piece.v, piece.n = back(piece.v), piece.n @ m.T
        return piece

    def cap(s, thick, front, rear):
        """Cloth over the top of the head: how low it comes at the front and at the back."""
        edge = lambda q: front + (rear - front) * np.clip((q[:, 1] + .25) / .5, 0, 1)
        return lambda q: soft_and([s.skull(q) - thick, edge(q) - q[:, 2]], .014)


# ---- on the head
def bow(t, at, way, wide, c=WHITE, own=1., tails=1., roll=0., **b):
    """A ribbon tied in a bow, lying on whatever is behind it: two full loops gathered into a knot, and two ends `tails` long."""
    n = unit(A(*way)[None])[0]
    u = unit(np.cross(A(0, 0, 1), n)[None])[0]
    w = np.cross(n, u)
    u, w = u * math.cos(roll) + w * math.sin(roll), w * math.cos(roll) - u * math.sin(roll)
    axes = np.stack([u, w, n], 0)
    to = lambda q: (q - A(*at)) @ axes.T / wide

    def far(q):
        m = to(q)
        x = np.abs(m[:, 0])
        k = np.stack([x, m[:, 1], m[:, 2]], 1)
        d = join(loop(k), slab(m, (0, .01, .085), (.045, .07, .04), .06), .012)
        if tails:
            low = .24 * tails
            p = turned(k, (.05, -.04, 0), 0, 0, .5)  # straight down from here on
            out = .5 * np.clip(-.04 - p[:, 1], 0, 2 * low)  # wider towards the end, which is cut like a swallow's tail
            leg = slab(p, (.05, -.04 - low, .012), (.055, low, .02), .018) - out * .16
            d = join(d, np.maximum(leg, -(p[:, 1] + .04 + 2 * low - .7 * np.abs(p[:, 0] - .05))), .012)
        return d * wide

    def loop(k):
        # Narrow at the knot, round and full at the end, with folds that run out of the knot and fade.
        p = k * A(1, .92, 1.75) - A(0, .03, .06)
        long, ra, rb = .21, .1, .218
        q = np.stack([p[:, 0] - .07, np.hypot(p[:, 1], p[:, 2])], 1)
        s = (ra - rb) / long
        h = np.clip((q[:, 0] - q[:, 1] * s / math.sqrt(1 - s * s)) / long, 0, 1)
        d = np.hypot(q[:, 0] - long * h, q[:, 1]) - (ra + (rb - ra) * h)
        return d * .75 + fold(k) * .02

    def fold(k):
        return step(.34, .12, k[:, 0]) * (.5 + .5 * np.cos(np.arctan2(k[:, 1] - .025, k[:, 0] + .02) * 11 + math.pi)) * step(-.02, .04, k[:, 2])

    def paint(q):
        m = to(q)
        k = np.stack([np.abs(m[:, 0]), m[:, 1], m[:, 2]], 1)
        knot = step(.13, .1, k[:, 0]) * step(.15, .12, np.abs(k[:, 1])) * step(.05, .08, k[:, 2])
        return flat(c)(q) * (1 - (1 - knot) * (.2 * fold(k) + .16 * step(.22, .1, k[:, 0])))[:, None]
    r = wide * .8
    return cloth(far, A(*at) - r, A(*at) + r, 1900, paint, own, wide * .033, **b)


def ribbon(t):
    x = .1 if t.bunny else .135
    at = t.reach(t.skull, (x, -.06, .8), (.3, -.62, .72))
    return [bow(t, at + A(0, -.012, .012), (.22, -.93, .3), .34 if t.bunny else .42, tails=.55, roll=-.24, head=1)]


def headphones(t):
    y = -.075 if not t.bunny else -.1
    a = np.linspace(-.1, math.pi + .1, 41)
    way = np.stack([np.cos(a), np.zeros_like(a), np.sin(a)], 1)
    far = lambda q: np.minimum(t.skull(q), 9)
    band = np.array([t.reach(far, (0, y, .7), w, .02) for w in way])
    out = [cord(band, .0185, CREAM, 0, 9, 1, .1, head=1)]
    top = band[8:33]
    out.append(cord(top + unit(top - A(0, y, .7)) * .012, .024, WHITE, 1, 10, 3, .05, head=1))
    # The cushions sit over ears that hang down.
    side = t.reach(t.p.head, (0, y + .01, .69), (1, 0, 0), .012)
    x = side[0]
    for s in (1, -1):
        axes = np.stack([A(0, 1, 0), A(0, 0, 1), A(s, 0, 0)])
        c = A(s * x, y + .01, .69)
        out.append(lump(c, (.082, .092, .034), CREAM, 0, axes, 22, 12, head=1))
        out.append(lump(c + A(s * .026, 0, 0), (.07, .08, .038), WHITE, 1, axes, 22, 12, .1, head=1))
        out.append(lump(c + A(s * .058, 0, 0), (.034, .038, .012), CREAM, 0, axes, 16, 8, .15, head=1))
    return out


def crown(t):
    def far(q):
        r, a = np.hypot(q[:, 0], q[:, 1]), np.arctan2(q[:, 0], -q[:, 1])
        k = np.abs(((a / TAU * 6 + .5) % 1) - .5) * 2
        high = .062 + .07 * (1 - k) ** 1.3
        flare = .122 + .16 * np.clip(q[:, 2], 0, .2)
        return np.maximum(np.hypot(np.maximum(np.abs(r - flare) - .004, 0), np.maximum(np.maximum(q[:, 2] - high, -.035 - q[:, 2]), 0)) - .0095, -1)
    out = [t.hat(far, 2100, lambda q: mix(flat(GOLD)(q), rgb('#fff0b8'), step(.012, .004, np.abs(q[:, 2] - .012)) * .7), wide=.18, high=.19, gloss=.55)]
    for i in range(6):
        a = TAU * i / 6
        out.append(t.pinned(lump((math.sin(a) * .148, -math.cos(a) * .148, .142), (.016,) * 3, CREAM, 0, None, 10, 7, .4, head=1)))
        b = a + TAU / 12
        out.append(t.pinned(lump((math.sin(b) * .134, -math.cos(b) * .134, .018), (.0155, .0155, .018), WHITE, 1, None, 10, 7, .5, head=1)))
    return out


def chef(t):
    def far(q):
        r, a = np.hypot(q[:, 0], q[:, 1]), np.arctan2(q[:, 1], q[:, 0])
        band = np.hypot(np.maximum(r - .128, 0), np.maximum(np.abs(q[:, 2] - .035) - .058, 0)) - .012
        puff = egg(q, (0, 0, .16), (.198, .19, .098)) - .011 * np.cos(a * 9) * step(.05, .14, r)
        return join(band, puff, .02)
    fold = lambda q: np.cos(np.arctan2(q[:, 1], q[:, 0]) * 9)
    return [t.hat(far, 2300, lambda q: mix(mix(flat('#fffaf2')(q), rgb('#e7d8d0'), step(.1, -1, fold(q)) * step(.075, .11, q[:, 2]) * .55), rgb(WHITE), step(.03, .024, np.abs(q[:, 2] - .03))), lambda q: step(.031, .03, np.abs(q[:, 2] - .03)) * step(.12, .08, q[:, 2]), wide=.24, high=.29)]


def wizard(t):
    def far(q):
        r = np.hypot(q[:, 0], q[:, 1])
        brim = np.hypot(np.maximum(r - .2, 0), q[:, 2] + .012 - .35 * np.maximum(r - .1, 0) ** 2 * 4) - .0135
        bend = lambda z: .1 * np.clip((z - .15) / .25, 0, 1) ** 1.6
        m = q - np.stack([bend(q[:, 2]), 0 * r, 0 * r], 1)
        cone = np.maximum(np.hypot(m[:, 0], m[:, 1]) - (.135 - .30 * q[:, 2]), -q[:, 2] - .02) * .94
        cone = np.maximum(cone, q[:, 2] - .41) - .006
        return join(brim, cone, .035)
    band = lambda q: step(.058, .052, q[:, 2]) * step(.014, .02, q[:, 2]) * step(.19, .15, np.hypot(q[:, 0], q[:, 1]))
    out = [t.hat(far, 2300, lambda q: mix(flat(WHITE)(q), rgb(GOLD), band(q)), lambda q: 1 - band(q), wide=.25, high=.44)]
    for x, z, s in ((.02, .125, .034), (-.05, .18, .02), (.075, .21, .022), (-.075, .085, .018)):
        r = .135 - .3 * z
        a = x / max(r, .03)
        at = A(math.sin(a) * r + .1 * max(z - .15, 0) ** 1.6 / .25 ** 1.6, -math.cos(a) * r - .004, z)
        out.append(t.pinned(star(at, (math.sin(a), -math.cos(a), .28), s, head=1)))
    return out


def star(at, way, size, c='#ffe28a', own=0., glow=1., **b):
    n = unit(A(*way)[None])[0]
    u = unit(np.cross(A(0, 0, 1), n)[None])[0]
    w = np.cross(n, u)
    ring = [A(*at) + n * size * .1 + (u * math.sin(TAU * i / 10) + w * math.cos(TAU * i / 10)) * size * (1 if i % 2 == 0 else .5) for i in range(10)]
    v = np.array([A(*at) + n * size * .42, *ring])
    f = [(0, 1 + (i + 1) % 10, 1 + i) for i in range(10)]
    return Cut(v, f, np.tile(n, (11, 1)), rgb(c), own, .3, glow, **b)


def sprout(t):
    stem = np.array([(0, 0, -.03), (.004, 0, .05), (.0, 0, .115), (-.008, 0, .15)])
    out = [t.pinned(cord(stem, .0125, '#7fbf6d', head=1), 0)]

    def leaf(q, side):
        m = (q - A(side * .012, 0, .142)) * A(side, 1, 1)
        x = np.clip(m[:, 0], 0, .16)
        lift = .55 * x - 2.4 * x * x
        width = .062 * np.sin(np.clip(m[:, 0] / .165, 0, 1) * math.pi) ** .7 + .002
        return np.maximum(np.sqrt((m[:, 1] / np.maximum(width, .004) * .02) ** 2 + (m[:, 2] - lift + .25 * np.abs(m[:, 1])) ** 2 + np.maximum(np.maximum(m[:, 0] - .16, -m[:, 0]), 0) ** 2) - .012, np.abs(m[:, 1]) - width - .006)
    vein = lambda q: mix(flat('#9ad884')(q), rgb('#d5f3b4'), step(.006, .002, np.abs(q[:, 1])) * .9)
    return out + [t.hat(lambda q: np.minimum(leaf(q, 1), leaf(q, -1)), 1100, vein, wide=.2, high=.26, tilt=0)]


def sailor(t):
    def far(q):
        r = np.hypot(q[:, 0], q[:, 1])
        crown_ = egg(q, (0, 0, .055), (.152, .15, .058))
        brim = np.hypot(np.hypot(q[:, 0] / 1.02, q[:, 1]) - .148, (q[:, 2] - .022) * .55) - .022
        return join(crown_, brim, .012)
    line_ = lambda q: step(.0085, .0065, np.abs(q[:, 2] - .03)) * step(.15, .158, np.hypot(q[:, 0], q[:, 1]))
    out = [t.hat(far, 1700, lambda q: mix(flat('#fffaf2')(q), rgb(WHITE), line_(q)), line_, wide=.2, high=.14)]
    out.append(t.pinned(lump((0, 0, .117), (.022, .022, .018), WHITE, 1, None, 12, 8, head=1)))
    for s in (1, -1):
        a = np.linspace(0, 1, 7)
        pts = np.stack([s * (.02 + .035 * a), .165 + .05 * a, .02 - .12 * a], 1)
        out.append(t.pinned(cord(pts, .0125, WHITE, 1, 6, 1, head=1)))
    return out


def berry(t):
    top = t.reach(t.skull, (0, .0, .75), (0, 0, 1))
    cap = t.cap(.026, .872, .75)

    def seeds(q):
        a, z = np.arctan2(q[:, 0], -q[:, 1]), q[:, 2]
        rows = [(.888, 14), (.92, 12), (.95, 10), (.978, 7), (.998, 4)]
        k = np.full(len(q), 9.)
        for i, (h, n) in enumerate(rows):
            b = ((a / TAU * n + i * .5) % 1 - .5) * TAU / n
            k = np.minimum(k, np.hypot(b * np.hypot(q[:, 0], q[:, 1]) / .0068, (z - h) / .0115))
        return k
    tip = A(0, 0, 1)
    out = [cloth(cap, (-.42, -.4, .7), (.42, .4, 1.1), 2600, lambda q: mix(flat('#f0697a')(q), rgb('#ffe3a1'), step(1.2, .7, seeds(q))), head=1, cell=.0088, gloss=.08)]

    def leaves(q):
        a, r = np.arctan2(q[:, 1], q[:, 0]), np.hypot(q[:, 0], q[:, 1] - 0)
        reach = .062 + .085 * np.abs(np.cos(a * 3)) ** 1.6
        return np.maximum(np.abs(t.skull(q) - .036) - .009, r - reach) * .8
    out.append(cloth(leaves, (-.2, -.2, .9), (.2, .2, 1.1), 1100, lambda q: mix(flat('#86c871')(q), rgb('#b7e39b'), step(.05, .14, np.hypot(q[:, 0], q[:, 1]))), head=1, cell=.0072))
    out.append(cord(np.array([top + A(0, 0, .02), top + A(.004, 0, .07), top + A(.02, 0, .105)]), .0125, '#7ab765', head=1))
    return out


def frog(t):
    cap = t.cap(.024, .868, .74)
    eyes = [t.reach(t.skull, (s * .088, -.1, .8), (0, 0, 1), .02) for s in (1, -1)]
    front = lambda q: step(-.12, -.16, q[:, 1])
    smile = lambda q: step(.0065, .0035, np.abs(q[:, 2] - .902 - 1.6 * q[:, 0] ** 2)) * step(.075, .068, np.abs(q[:, 0])) * front(q)
    cheek = lambda q: step(1.1, .7, np.hypot((np.abs(q[:, 0]) - .118) / .026, (q[:, 2] - .908) / .016)) * front(q)
    far = lambda q: np.min([cap(q)] + [join(cap(q), egg(q, tuple(e + A(0, 0, .008)), (.058, .05, .056)), .02) for e in eyes], 0)
    out = [cloth(far, (-.42, -.4, .69), (.42, .4, 1.14), 2700, lambda q: mix(mix(flat('#9ad67f')(q), rgb('#4f7d4a'), smile(q)), rgb('#f7a9a0'), cheek(q) * .85), head=1, cell=.0088)]
    for e in eyes:
        n = unit(A(e[0] * .5, -.94, .28)[None])[0]
        u = unit(np.cross(A(0, 0, 1), n)[None])[0]
        axes = np.stack([u, np.cross(n, u), n])
        at = e + A(0, 0, .01)
        out.append(lump(at + n * .037, (.036, .038, .02), '#ffffff', 0, axes, 16, 10, .2, head=1))
        out.append(lump(at + n * .048, (.021, .024, .0145), '#3a2c35', 0, axes, 14, 9, .5, head=1))
        out.append(lump(at + n * .061 + A(.006, 0, .009), (.006, .007, .004), '#ffffff', 0, axes, 8, 6, 0, .6, head=1))
    return out


# ---- round the neck
def necks(t, drop=0.):
    """A ring that lies on the shoulders."""
    a = np.linspace(0, TAU, 49)[:-1]
    way = np.stack([np.sin(a), -np.cos(a), 0 * a], 1)
    z = .452 - .02 * step(-.2, 1, -way[:, 1] * -1) - (.045 + drop) * step(-.1, 1, np.cos(a))
    out = []
    for w, h in zip(way, z):
        out.append(t.reach(t.trunk, (0, .005, h), w, .013, .5))
    return a, np.array(out)


ring_of = lambda pts: pts[np.r_[0:len(pts), 0, 1]]


def bowtie(t):
    a, pts = necks(t)
    at = t.reach(t.trunk, (0, 0, .395), (0, -1, 0), .012)
    return [cord(ring_of(pts), .0125, WHITE, 1, 7, 1, belly=1), bow(t, at, (0, -1, .12), .225, tails=0., belly=1)]


def bell(t):
    a, pts = necks(t)
    at = t.reach(t.trunk, (0, 0, .388), (0, -1, 0), .034)
    dent = lambda q: step(.006, .003, np.abs(q[:, 2] - at[2] + .006)) + step(.012, .009, np.hypot(q[:, 0], (q[:, 2] - at[2] + .024))) + step(.005, .003, np.abs(q[:, 0])) * step(at[2] - .02, at[2] - .024, q[:, 2])
    out = [cord(ring_of(pts), .0175, WHITE, 1, 9, 1, .05, belly=1)]
    out.append(cloth(lambda q: join(egg(q, tuple(at), (.042, .04, .042)), np.hypot(np.hypot(q[:, 0], q[:, 2] - at[2] - .046) - .012, q[:, 1] - at[1]) - .0045, .006), at - .07, at + .08, 700, lambda q: mix(flat(GOLD)(q), rgb('#8a5f35'), np.clip(dent(q), 0, 1) * step(at[1] + .01, at[1], q[:, 1])), gloss=.6, cell=.005, belly=1))
    return out


def blossom(at, away, size, c, eye='#f6b84b', own=0., **b):
    away = unit(A(*away)[None])[0]
    u = unit(np.cross(A(0, 0, 1) if abs(away[2]) < .9 else A(0, 1, 0), away)[None])[0]
    w = np.cross(away, u)
    out = [lump(at + away * size * .3 + (u * math.cos(TAU * k / 5) + w * math.sin(TAU * k / 5)) * size, (size * .8, size * .8, size * .42), c, own, np.stack([u, w, away]), 6, 4, **b) for k in range(5)]
    return out + [lump(at + away * size * .62, (size * .52, size * .52, size * .42), eye, 0, np.stack([u, w, away]), 8, 6, **b)]


def lei(t):
    a, pts = necks(t, .035)
    out = [cord(ring_of(pts), .009, GREEN, 0, 6, 1, belly=1)]
    n = 17
    for i in range(n):
        k = int(round(i / n * 48)) % 48
        away = unit((A(math.sin(a[k]), -math.cos(a[k]), .55))[None])[0]
        out += blossom(pts[k], away, .0215, WHITE if i % 2 == 0 else ('#ffffff', '#fff0b8')[i % 4 // 2], own=1. if i % 2 == 0 else 0., belly=1)
    return out


def collar(t):
    """A sailor's collar: square at the back, crossing at the front."""
    def edge(q):  # how low it comes: a V in front, a square flap behind
        x = np.abs(q[:, 0])
        front = .385 - .25 * np.minimum(x, .11) + 1.6 * np.maximum(x - .125, 0)
        return front + (.335 - front) * step(-.03, .05, q[:, 1])
    side = lambda q: np.abs(q[:, 0]) - .155 - .2 * step(-.02, -.1, q[:, 1])
    far = lambda q: -join(-(t.trunk(q) - .021), np.minimum(q[:, 2] - edge(q), -side(q)), .009)
    stripe = lambda q: step(.0052, .0035, np.abs(np.minimum(q[:, 2] - edge(q), -side(q)) - .019))
    a = t.reach(t.trunk, (0, 0, .378), (0, -1, 0), .022)
    return [cloth(far, (-.24, -.24, .27), (.24, .26, .5), 2300, lambda q: mix(flat(WHITE)(q), rgb(CREAM), stripe(q)), lambda q: 1 - step(.3, .5, stripe(q)), cell=.0072, belly=1),
            bow(t, a, (0, -1, .15), .17, RED, 0., belly=1)]


# ---- on the body
SHADE = lambda q: step(.462, .474, q[:, 2])  # looking into the neck of it


def shell(t, thick, low, high=.478, flare=0.):
    """The trunk, a little bigger, between two heights."""
    f = lambda q: thick + flare * np.clip((.36 - q[:, 2]) / .25, 0, 1.3)
    return lambda q: soft_and([t.trunk(q) - f(q), low - q[:, 2], q[:, 2] - high], .012)


def soft_and(ds, k):
    """Inside all of these at once, with a soft edge."""
    out = ds[0]
    for d in ds[1:]:
        out = -join(-out, -d, k)
    return out


def sleeves(t, thick, until, paint, own=1., cuff=None, tris=900):
    way = unit(A(.095, -.03, -.15)[None])[0]
    along = lambda q: (q - A(.15, -.005, .385)) @ way
    far = lambda q: soft_and([t.p.arm(q) - thick * (1 + .55 * step(.02, until, along(q))), along(q) - until], .01)
    c = lambda q: mix(paint(q), rgb(cuff), step(until - .028, until - .024, along(q))) if cuff else paint(q)
    mine = (lambda q: 1. - step(until - .028, until - .024, along(q))) if cuff else own
    a = cloth(far, (.05, -.17, .14), (.38, .13, .49), tris, c, mine, .008, follow=t.on_arm)
    b = a.mirror()
    b.gloss = a.gloss
    return [a, b]


def belt(t, z, lift, radius, c, own=0.):
    """A band all the way round, half sunk into the cloth."""
    a = np.linspace(0, TAU, 45)[:-1]
    pts = np.array([t.reach(t.trunk, (0, .005, z), (math.sin(b), -math.cos(b), 0), lift, .5) for b in a])
    v, f, n = tube(ring_of(pts), radius, 7, 1)
    return Cut(v, f, n, rgb(c), own, 0., **t.on_body(v))


def patch(t, outline, z, lift, c, own=0., **b):
    """A flat shape sewn on at the front. `outline` gives x and z for a circle of angles."""
    a, rings = np.linspace(0, TAU, 33)[:-1], 4
    ox, oz = outline(a)
    q = [t.reach(t.trunk, (0, 0, z), (0, -1, 0), lift)]
    for k in range(1, rings + 1):
        q += [t.reach(t.trunk, (x * k / rings, 0, z + h * k / rings), (0, -1, 0), lift if k < rings else lift - .006) for x, h in zip(ox, oz)]
    q, n = np.array(q), len(a)
    f = [(0, 1 + (j + 1) % n, 1 + j) for j in range(n)]
    for i in range(rings - 1):
        for j in range(n):
            u, w = 1 + i * n + j, 1 + i * n + (j + 1) % n
            f += [(u, w, w + n), (u, w + n, u + n)]
    e = 1e-3
    nor = unit(np.stack([t.trunk(q + A(e, 0, 0)) - t.trunk(q - A(e, 0, 0)), t.trunk(q + A(0, e, 0)) - t.trunk(q - A(0, e, 0)), t.trunk(q + A(0, 0, e)) - t.trunk(q - A(0, 0, e))], 1))
    return Cut(q, f, nor, rgb(c), own, 0., **b)


def love(size):
    return lambda a: (size * 16 * np.sin(a) ** 3, size * (13 * np.cos(a) - 5 * np.cos(2 * a) - 2 * np.cos(3 * a) - np.cos(4 * a)))


def sweater(t):
    far = shell(t, .017, .128)
    body = cloth(far, (-.3, -.28, .1), (.3, .28, .5), 1500, lambda q: mix(flat(WHITE)(q), rgb('#c9a9a4'), SHADE(q) * .7), lambda q: 1 - SHADE(q), .0085, follow=t.on_body)
    return [body, belt(t, .24, .0125, .0125, CREAM), belt(t, .208, .0135, .008, CREAM), belt(t, .137, .012, .0135, CREAM), patch(t, love(.0026), .333, .0215, CREAM, belly=1), *sleeves(t, .013, .172, flat(WHITE), cuff=CREAM, tris=700)]


def overalls(t):
    bib = lambda q: np.minimum(.405 - q[:, 2], .1 + .1 * step(.36, .27, q[:, 2]) - np.abs(q[:, 0])) * step(.02, -.02, q[:, 1]) - 1. * step(-.02, .02, q[:, 1])
    far = lambda q: soft_and([t.trunk(q) - .016, np.minimum(q[:, 2] - .262, -bib(q)), .02 - q[:, 2]], .01)
    pocket = lambda q: slab(np.stack([q[:, 0], 0 * q[:, 0], q[:, 2]], 1), (0, 0, .322), (.05, 1, .034), .016) + step(-.08, -.02, q[:, 1])
    stitch = lambda q: step(.0042, .0025, np.abs(pocket(q))) + step(.004, .0025, np.abs(q[:, 2] - .248)) * step(.0, .02, q[:, 1] + .3)
    out = [cloth(far, (-.3, -.28, -.0), (.3, .28, .44), 2600, lambda q: mix(flat(WHITE)(q) * (1 - .1 * step(.004, -.004, pocket(q)))[:, None], rgb(CREAM), np.clip(stitch(q), 0, 1) * .9), lambda q: 1 - np.clip(stitch(q), 0, 1), .0085, follow=t.on_body)]
    leg = lambda q: soft_and([t.p.leg(q) - .014, .052 - q[:, 2]], .01)
    hem = lambda q: step(.079, .076, q[:, 2])
    a = cloth(leg, (0, -.22, .02), (.26, .16, .27), 800, lambda q: mix(flat(WHITE)(q), rgb(CREAM), hem(q) * .9), lambda q: 1 - hem(q), .0085, leg_L=1)
    out += [a, a.mirror()]
    for s in (1, -1):
        at = [t.reach(t.trunk, (s * .074, 0, .392), (0, -1, 0), .02)]
        for z in (.43, .46, .478):
            at.append(t.reach(t.trunk, (s * .085, 0, z), (0, -1, 0), .016))
        over = [t.reach(t.trunk, (s * .088, y, .38), (0, 0, 1), .014) for y in (-.03, .02, .06)]
        rear = [t.reach(t.trunk, (s * (.085 - .05 * i), 0, z), (0, 1, 0), .015) for i, z in enumerate((.43, .38, .32, .262))]
        out.append(cord(np.array(at + over + rear), .0165, WHITE, 1, 7, 1, belly=1))
        n = A(0, -1, .1)
        out.append(lump(at[0] + A(0, -.014, .002), (.0205, .0205, .009), GOLD, 0, np.stack([A(1, 0, 0), A(0, .1, 1), n]), 14, 8, .5, belly=1))
    return out


def raincoat(t):
    far = shell(t, .02, .1, flare=.045)
    x = lambda q: q[:, 0]
    front = lambda q: step(-.05, -.09, q[:, 1])
    seam = lambda q: step(.0052, .0035, np.abs(x(q) - .028)) * front(q)
    hem = lambda q: step(.121, .117, q[:, 2])
    out = [cloth(far, (-.36, -.34, .07), (.36, .34, .5), 2000, lambda q: mix(mix(flat(WHITE)(q) * (1 - .14 * seam(q))[:, None], rgb(CREAM), hem(q) * .85), rgb('#c9a86a'), SHADE(q) * .6), lambda q: 1 - np.clip(hem(q) + SHADE(q), 0, 1), .009, .35, follow=t.on_body), *sleeves(t, .018, .175, flat(WHITE), cuff=CREAM, tris=600)]
    for z in (.36, .29, .22):
        at = t.reach(far, (-.005, 0, z), (0, -1, 0))
        n = unit(A(0, -1, .1 if z > .3 else -.2)[None])[0]
        out.append(lump(at, (.0165, .0165, .009), RED, 0, np.stack([A(1, 0, 0), np.cross(n, A(1, 0, 0)), n]), 14, 8, .4, belly=1))
    # The hood, folded down behind the neck.
    a = np.linspace(.75, TAU - .75, 31)
    pts = np.array([t.reach(t.trunk, (0, .005, .452 - .03 * abs(math.cos(b))), (math.sin(b), -math.cos(b), 0), .02) for b in a])
    out.append(cord(pts, .032 * (.45 + .75 * np.sin((a - .75) / (TAU - 1.5) * math.pi) ** .8), WHITE, 1, 10, 4, .3, belly=1))
    return out


def apron(t):
    def edge(q):
        x, z = np.abs(q[:, 0]), q[:, 2]
        box = lambda mid, w, h, r: (lambda a, b: np.hypot(np.maximum(a, 0), np.maximum(b, 0)) + np.minimum(np.maximum(a, b), 0) - r)(x - w + r, np.abs(z - mid) - h + r)
        return np.maximum(join(box(.315, .092, .085, .022), box(.2, .185, .075, .055), .03), q[:, 1] + .015)
    far = lambda q: soft_and([t.trunk(q) - .018, edge(q)], .008)
    light = lambda q: step(-.021, -.0165, edge(q))
    out = [patch(t, love(.0026), .208, .0225, CREAM, belly=1), cloth(far, (-.26, -.29, .09), (.26, .04, .44), 2600, lambda q: mix(flat(WHITE)(q), rgb(CREAM), light(q)), lambda q: 1 - light(q), .007, follow=t.on_body)]
    a, pts = necks(t)
    b = np.array([t.reach(t.trunk, (0, .005, .262), (math.sin(w), -math.cos(w), 0), .008) for w in np.linspace(.75, TAU - .75, 33)])
    at = t.reach(t.trunk, (0, 0, .262), (0, 1, 0), .01)
    out += [cord(b, .0115, CREAM, 0, 6, 1, belly=1), bow(t, at, (0, 1, 0), .24, CREAM, 0., belly=1)]
    for s in (1, -1):
        line_ = [t.reach(t.trunk, (s * .072, 0, z), (0, -1, 0), .013) for z in (.385, .43, .465)] + [t.reach(t.trunk, (s * .08, y, .38), (0, 0, 1), .01) for y in (-.03, .03)] + [t.reach(t.trunk, (s * (.075 - .03 * i), 0, z), (0, 1, 0), .01) for i, z in enumerate((.42, .34, .27))]
        out.append(cord(np.array(line_), .0115, CREAM, 0, 6, 1, belly=1))
    return out


def dress(t):
    wave = lambda q: np.cos(np.arctan2(q[:, 0], -q[:, 1]) * 12)

    def far(q):
        top = soft_and([t.trunk(q) - .015, .235 - q[:, 2], q[:, 2] - .478], .01)
        z = np.clip((.275 - q[:, 2]) / .15, 0, 1)
        out_ = .02 + .072 * z + .011 * z * wave(q)
        skirt = soft_and([(t.trunk(q) - out_) * .9, .118 - q[:, 2], q[:, 2] - .275], .012)
        return join(top, skirt, .012)
    hem = lambda q: step(.143, .139, q[:, 2])
    waist = lambda q: step(.0145, .0115, np.abs(q[:, 2] - .268))
    light = lambda q: np.clip(hem(q) + waist(q), 0, 1)
    out = [cloth(far, (-.38, -.36, .08), (.38, .36, .5), 3200, lambda q: mix(mix(flat(WHITE)(q) * (1 - .07 * step(.2, -1, wave(q)) * step(.27, .2, q[:, 2]))[:, None], rgb(CREAM), light(q)), rgb('#c9a9a4'), SHADE(q) * .7), lambda q: 1 - np.clip(light(q) + SHADE(q), 0, 1), .0085, follow=t.on_body)]
    out += sleeves(t, .026, .066, flat(WHITE), tris=360)
    out.append(cord(ring_of(necks(t)[1]), .0165, CREAM, 0, 7, 1, belly=1))
    at = t.reach(t.trunk, (.0, 0, .268), (0, -1, 0), .024)
    return out + [bow(t, at, (0, -1, -.05), .15, CREAM, 0., tails=0., belly=1)]


# ---- on the back
def wings(t):
    out = []
    y = float(t.reach(t.trunk, (0, 0, .34), (0, 1, 0))[1])

    def wing(q):
        m = (q - A(.045, y + .015, .375)) / 1.16
        m[:, 1] -= .55 * np.maximum(m[:, 0], 0) ** 1.3 * .55
        d = None
        # Three rows of round feathers, longest at the top.
        for (x, z, turn, long, wide) in ((.2, .17, .62, .205, .062), (.215, .085, .28, .185, .058), (.2, .008, -.05, .16, .054), (.165, -.058, -.42, .125, .048), (.115, .07, .45, .13, .075)):
            c, s = math.cos(turn), math.sin(turn)
            k = np.stack([(m[:, 0] - x) * c + (m[:, 2] - z) * s, m[:, 1], -(m[:, 0] - x) * s + (m[:, 2] - z) * c], 1)
            e = egg(k, (0, 0, 0), (long * .92, .027, wide))
            d = e if d is None else join(d, e, .008)
        return d
    tint = lambda q: mix(flat('#fffdf8')(q), rgb(WHITE), step(.2, .3, q[:, 0]))
    a = cloth(wing, (.0, y - .07, .1), (.6, y + .3, .82), 1900, tint, lambda q: step(.335, .345, np.hypot(q[:, 0], q[:, 2] - .4)), .0082, belly=1)
    b = a.mirror()
    b.gloss = a.gloss
    return [a, b, lump((0, y + .012, .34), (.035, .02, .045), GOLD, 0, None, 14, 9, .5, belly=1)]


def cape(t):
    def far(q):
        z = np.clip((.47 - q[:, 2]) / .33, 0, 1.1)
        fold = np.cos(np.arctan2(q[:, 0], q[:, 1]) * 13)
        d = t.trunk(q) - (.022 + .125 * z ** 1.25 + .012 * z * fold)
        open_ = -.06 - q[:, 1] + .14 * z  # it leaves the front free
        inner = -(t.trunk(q) - (.004 + .108 * z ** 1.25 + .012 * z * fold))
        return soft_and([d * .85, inner * .85, .145 - q[:, 2], q[:, 2] - .468, open_], .007)
    inside = lambda q: step(0, -.0055, t.trunk(q) - (.013 + .1165 * np.clip((.47 - q[:, 2]) / .33, 0, 1.1) ** 1.25 + .012 * np.clip((.47 - q[:, 2]) / .33, 0, 1.1) * np.cos(np.arctan2(q[:, 0], q[:, 1]) * 13)))
    a, pts = necks(t)
    at = t.reach(t.trunk, (0, 0, .4), (0, -1, 0), .02)
    return [cloth(far, (-.46, -.26, .11), (.46, .46, .5), 2900, lambda q: mix(flat(WHITE)(q), rgb(CREAM), inside(q)), lambda q: 1 - inside(q), .0078, belly=1),
            cord(ring_of(pts), .0205, WHITE, 1, 9, 1, belly=1), star(at + A(0, -.006, 0), (0, -1, .1), .046, GOLD, belly=1), star(at + A(0, .006, 0), (0, 1, 0), .046, GOLD, belly=1)]


def straps(t, c, own, wide=.013):
    out = []
    for s in (1, -1):
        line_ = [t.reach(t.trunk, (s * .1, 0, z), (0, 1, .1), .012) for z in (.4, .44)] + [t.reach(t.trunk, (s * .105, y, .38), (0, 0, 1), .012) for y in (.05, 0., -.04)] + [t.reach(t.trunk, (s * x, 0, z), (0, -1, 0), .012) for x, z in ((.108, .42), (.118, .37), (.13, .31))]
        line_ += [t.reach(t.trunk, (0, .005, z), (s * math.sin(a), -math.cos(a), 0), .012) for a, z in ((1.2, .262), (1.7, .24), (2.2, .235), (2.6, .24))]
        out.append(cord(np.array(line_), wide, c, own, 7, 1, belly=1))
    return out


def backpack(t):
    y = float(t.reach(t.trunk, (0, 0, .3), (0, 1, 0))[1])
    c = A(0, y + .068, .315)
    bag = lambda q: slab(q, c, (.128, .068, .13), .055)
    pocket = lambda q: slab(q, c + A(0, .066, -.045), (.082, .032, .055), .03)
    flap = lambda q: soft_and([bag(q) - .008, (c[2] + .025) - q[:, 2]], .008)
    light = lambda q: step(.004, -.004, pocket(q))
    far = lambda q: np.minimum(join(bag(q), pocket(q), .006), flap(q))
    out = [cloth(far, c - A(.17, .12, .17), c + A(.17, .14, .17), 1700, lambda q: mix(flat(WHITE)(q) * (1 - .12 * step(.004, 0, np.abs(q[:, 2] - c[2] - .022)))[:, None], rgb(CREAM), light(q)), lambda q: 1 - light(q), .0078, .05, belly=1)]
    out += straps(t, WHITE, 1, .0155)
    a = np.linspace(0, math.pi, 9)
    out.append(cord(np.stack([np.cos(a) * .036, 0 * a + c[1] - .01, c[2] + .128 + np.sin(a) * .034], 1), .009, CREAM, 0, 7, 1, belly=1))
    return out + [star(c + A(.0, .102, -.045), (0, 1, .02), .032, GOLD, belly=1)]


def turtle(t):
    y = float(t.reach(t.trunk, (0, 0, .3), (0, 1, 0))[1])
    c = A(0, y - .012, .305)
    dome = lambda q: soft_and([egg(q, tuple(c), (.182, .118, .2)), c[1] - q[:, 1]], .012)
    rim = lambda q: np.hypot(np.hypot((q[:, 0]) / .182, (q[:, 2] - c[2]) / .2) * .19 - .19, q[:, 1] - c[1] - .006) - .0235
    far = lambda q: join(dome(q), rim(q), .008)

    def plates(q):
        """The nearest two of the plates on the shell: small where they meet."""
        x, z = q[:, 0] / .182, (q[:, 2] - c[2]) / .2
        seeds = [(0, 0)] + [(.62 * math.sin(TAU * i / 6), .62 * math.cos(TAU * i / 6)) for i in range(6)]
        d = np.sort(np.stack([np.hypot(x - a, z - b) for a, b in seeds], 1), 1)
        return d[:, 1] - d[:, 0]
    edge = lambda q: step(.86, .9, np.hypot(q[:, 0] / .182, (q[:, 2] - c[2]) / .2))
    paint = lambda q: mix(mix(flat(WHITE)(q), rgb(WHITE) * .72, step(.1, .055, plates(q))), rgb('#f3dfae'), edge(q))
    return [cloth(far, c - A(.25, .06, .26), c + A(.25, .16, .26), 2300, paint, lambda q: 1 - edge(q), .0078, .1, belly=1), *straps(t, '#f3dfae', 0, .013)]


# ---- before the eyes
def lens(t, outline, r, c, own, gloss=.5):
    """Two rims that lie before the eyes, and what joins them."""
    p = t.p
    x, z = p.eye
    a = np.linspace(0, TAU, 37)
    out = []
    for s in (1, -1):
        dx, dz = outline(a)
        q, nor = p.front(s * x + dx, z + dz)
        mid = (q + nor * .026).mean(0)
        way = unit(nor.mean(0)[None])[0]
        pts = q + nor * .026
        pts = pts - (((pts - mid) @ way) * .6)[:, None] * way
        out.append(cord(pts, r, c, own, 8, 1, gloss, head=1))
    return out


def bridge(t, w, r, c, own, gloss=.5):
    x, z = t.p.eye
    s = np.linspace(-1, 1, 9)
    q, nor = t.p.front(s * (x - w), z + .012 + .012 * (1 - s ** 2))
    return [cord(q + nor * .026, r, c, own, 8, 1, gloss, head=1)]


def hearts(t):
    def outline(a):
        k = np.sin(a)
        return .0052 * 16 * k ** 3 * .98, .0052 * (13 * np.cos(a) - 5 * np.cos(2 * a) - 2 * np.cos(3 * a) - np.cos(4 * a)) + .008
    return lens(t, outline, .0125, WHITE, 1) + bridge(t, .074, .0105, WHITE, 1)


def monocle(t):
    p = t.p
    ring = lens(t, lambda a: (np.cos(a) * .077, np.sin(a) * .077), .0095, GOLD, 0, .7)[0]
    x, z = p.eye
    s = np.linspace(0, 1, 13)
    q, nor = p.front(x + .066 + .012 * s, z - .04 - .125 * s)
    beads = [lump(a + n * .016, (.0068,) * 3, GOLD, 0, None, 8, 6, .6, head=1) for a, n in zip(q, nor)]
    return [ring, *beads]


# ---- for festivals (src/seasons.json); in a file of their own, because few need them on any day
def valentine_(t, at, way, size, c, own=0., **b):
    """A plump heart, round on both sides."""
    n = unit(A(*way)[None])[0]
    u = unit(np.cross(A(0, 0, 1), n)[None])[0]
    w = np.cross(n, u)
    m = 22
    a = np.arange(m) * TAU / m + TAU / m / 2
    o = np.stack([16 * np.sin(a) ** 3, 13 * np.cos(a) - 5 * np.cos(2 * a) - 2 * np.cos(3 * a) - np.cos(4 * a) + 1.5], 1) / 32
    o = (np.roll(o, 1, 0) + 2 * o + np.roll(o, -1, 0)) / 4
    out = []
    for side in (1, -1):
        rings = ((1., 0., 0.), (.93, .1, .45), (.7, .19, .8), (.36, .235, .95))
        v = [A(*at) + (u * p[0] * k + w * p[1] * k + n * side * h) * size for k, h, _ in rings for p in o] + [A(*at) + n * side * .245 * size]
        nor = [unit(((u * p[0] + w * p[1]) * 2 * (1 - e) + n * side * (e + .05))[None])[0] for _, _, e in rings for p in o] + [n * side]
        f = [q for r in range(3) for i in range(m) for q in ((r * m + i, r * m + (i + 1) % m, (r + 1) * m + (i + 1) % m), (r * m + i, (r + 1) * m + (i + 1) % m, (r + 1) * m + i))] + [(3 * m + i, 3 * m + (i + 1) % m, 4 * m) for i in range(m)]
        v, nor = np.array(v), np.array(nor)
        f = np.array(f)
        wrong = np.einsum('ij,ij->i', np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]]), nor[f].sum(1)) < 0
        f[wrong] = f[wrong][:, ::-1]
        out.append(Cut(v, [tuple(q) for q in f], nor, rgb(c), own, .35, **b))
    return out


def flower_(at, way, r, c='#fbbccb', own=0., middle='#f8d06a', n=5, **b):
    d = unit(A(*way)[None])[0]
    u = unit(np.cross(A(0, 0, 1) if abs(d[2]) < .95 else A(0, 1, 0), d)[None])[0]
    w = np.cross(d, u)
    out = []
    for i in range(n):
        a = TAU * i / n + .3
        e = u * math.cos(a) + w * math.sin(a)
        out.append(lump(A(*at) + e * r * .58 + d * r * .1, (r * .5, r * .42, r * .2), c, own, np.stack([e, np.cross(d, e), d]), 8, 5, **b))
    return out + [lump(A(*at) + d * r * .24, (r * .28, r * .28, r * .2), middle, 0, np.stack([u, w, d]), 7, 5, **b)]


def santa(t):
    line_ = [((0, 0, .02), .138), ((.004, .0, .1), .116), ((.03, 0, .185), .086), ((.095, 0, .235), .062), ((.16, 0, .21), .046), ((.19, 0, .15), .034)]

    def far(q):
        d = np.full(len(q), 9.)
        for (a, ra), (b, rb) in zip(line_, line_[1:]):
            d = join(d, limb(q, a, b, ra, rb), .02)
        d = np.maximum(d, -q[:, 2] - .03)
        rim = np.hypot(np.hypot(q[:, 0], q[:, 1]) - .137, (q[:, 2] - .012) * .82) - .0345 - .0025 * np.sin(q[:, 0] * 90) * np.sin(q[:, 1] * 90) * np.sin(q[:, 2] * 90)
        return np.minimum(d, rim)
    fur = lambda q: step(.036, .04, np.hypot(np.hypot(q[:, 0], q[:, 1]) - .137, (q[:, 2] - .012) * .82))
    out = [t.hat(far, 2300, lambda q: mix(flat('#fffdf8')(q), rgb(WHITE), fur(q)), fur, wide=.26, high=.31)]
    return out + [t.pinned(lump((.196, 0, .112), (.047, .047, .047), '#fffdf8', 0, None, 16, 11, head=1))]


def cone(t):
    def far(q):
        r = np.hypot(q[:, 0], q[:, 1])
        body = np.maximum((r - (.125 - .36 * q[:, 2])) * .94, np.maximum(-q[:, 2] - .02, q[:, 2] - .315)) - .006
        a = np.arctan2(q[:, 1], q[:, 0])
        frill = np.hypot(r - .14, q[:, 2] - .004 - .008 * np.sin(a * 13)) - .014
        return np.minimum(body, frill)
    r = lambda q: np.hypot(q[:, 0], q[:, 1])
    wind = lambda q: step(.42, .5, np.abs(((q[:, 2] / .105 + np.arctan2(q[:, 1], q[:, 0]) / TAU) % 1) - .5) * 2) * step(.012, .02, q[:, 2])
    out = [t.hat(far, 2800, lambda q: mix(flat('#fff6e2')(q), rgb(WHITE), wind(q)), wind, wide=.18, high=.35)]
    for i in range(9):
        a = i * TAU / 9
        out.append(t.pinned(lump((math.cos(a) * .012, math.sin(a) * .012, .325 + .018 * (i % 2)), (.026, .026, .026), ('#ffe08a', '#ffb3c0', '#a9dcff')[i % 3], 0, None, 8, 6, head=1)))
    return out


def cupid(t):
    y = -.06 if t.bunny else -.02
    far = lambda q: np.minimum(t.skull(q), 9)
    a = np.linspace(.35, math.pi - .35, 23)
    band = np.array([t.reach(far, (0, y, .7), (math.cos(k), 0, math.sin(k)), .012) for k in a])
    out = [cord(band, .0165, WHITE, 1, 8, 2, .1, head=1)]
    x = .055 if t.bunny else .075
    for s in (1, -1):
        foot = t.reach(far, (0, y, .7), (s * x / .3, 0, 1), .015)
        tip = foot + A(s * .035, -.01, .1)
        k = np.linspace(0, 1, 26)
        line_ = foot + (tip - foot) * k[:, None] + np.stack([np.cos(k * TAU * 3.5), np.sin(k * TAU * 3.5), 0 * k], 1) * .0105
        out.append(cord(line_, .0048, '#f3d9c8', 0, 5, 1, .3, head=1))
        out += valentine_(t, tip + A(s * .006, 0, .034), (s * .12, -1, .12), .115, WHITE, 1., head=1)
    return out


def posy(t):
    a = np.linspace(0, TAU, 25)
    out = [t.pinned(cord(np.stack([np.cos(a) * .148, np.sin(a) * .148, .012 + .004 * np.sin(a * 3)], 1), .014, '#9ccf8a', 0, 7, 0, head=1))]
    for i in range(9):
        q = i * TAU / 9 - math.pi / 2
        d = (math.cos(q), math.sin(q), .62)
        r = (.056, .042, .047)[i % 3]
        c, own = ((WHITE, 1.), ('#fffaf5', 0.), ('#fdd3dd', 0.))[i % 3]
        for p in flower_((math.cos(q) * .152, math.sin(q) * .152, .026), d, r, c, own, head=1):
            out.append(t.pinned(p))
        e = q + TAU / 18
        out.append(t.pinned(lump((math.cos(e) * .162, math.sin(e) * .162, .016), (.013, .028, .009), '#8fca7c', 0, np.stack([A(-math.sin(e), math.cos(e), 0), A(math.cos(e), math.sin(e), .3) / 1.044, A(-.3 * math.cos(e), -.3 * math.sin(e), 1) / 1.044]), 8, 5, head=1)))
    return out


def straw(t):
    def far(q):
        r = np.hypot(q[:, 0], q[:, 1])
        dome = egg(q, (0, 0, .03), (.138, .138, .112))
        dome = np.maximum(dome, -q[:, 2] - .005)
        brim = np.hypot(np.maximum(r - .222, 0), q[:, 2] - .012 + .5 * np.maximum(r - .13, 0) ** 1.6 - .012 * np.sin(np.arctan2(q[:, 1], q[:, 0]) * 3) * step(.13, .22, r)) - .0105
        return join(np.minimum(dome, 9), brim, .014)
    r = lambda q: np.hypot(q[:, 0], q[:, 1])
    band = lambda q: step(.02, .025, q[:, 2]) * step(.066, .061, q[:, 2]) * step(.165, .155, r(q))
    weave = lambda q: rgb('#f3d48c') * (.93 + .07 * np.sin((r(q) + np.maximum(q[:, 2], 0) * .8) * 330))[:, None]
    out = [t.hat(far, 2300, lambda q: mix(weave(q), rgb(WHITE), band(q)), band, wide=.26, high=.17)]
    for p in flower_((.085, -.118, .05), (.55, -.8, .25), .045, '#fffdf6', 0., head=1):
        out.append(t.pinned(p))
    return out


def acorn(t):
    def far(q):
        cap = egg(q, (0, 0, .015), (.178, .175, .098))
        cap = np.maximum(cap, -q[:, 2] - .012) - .004
        return join(cap, limb(q, (0, 0, .09), (.022, 0, .165), .02, .015), .02)

    def paint(q):
        a, h = np.arctan2(q[:, 1], q[:, 0]), np.hypot(q[:, 0], q[:, 1])
        net = np.minimum(np.abs(((a / TAU * 16 + h * 11) % 1) - .5), np.abs(((a / TAU * 16 - h * 11) % 1) - .5)) * 2
        return mix(flat('#b98156')(q), rgb('#8f5f41'), step(.3, .1, net) * step(.03, .06, h) * .75)
    out = [t.hat(far, 2100, paint, wide=.2, high=.2)]
    for side, c in ((1, '#f2a65a'), (-1, '#e87e64')):  # two small oak leaves
        d = unit(A(side * .8, -.45, .28)[None])[0]
        up = unit(np.cross(A(0, -1, .2), d)[None])[0]
        for k, r in ((.028, .03), (.062, .036), (.095, .028)):
            out.append(t.pinned(lump(A(.012, -.04, .118) + d * k, (r * .95, r, .0085), c, 0, np.stack([d, np.cross(up, d), up]), 9, 6, head=1)))
    return out


def pumpkin(t):
    def far(q):
        a, r = np.arctan2(q[:, 1], q[:, 0]), np.hypot(q[:, 0], q[:, 1])
        body = egg(q, (0, 0, .075), (.172, .17, .115)) + .017 * (1 - np.abs(np.sin(a * 4.5)) ** .6) * step(0, .1, r)
        body = body + .03 * np.exp(-(r / .05) ** 2) * step(.1, .16, q[:, 2])
        return np.maximum(body, -q[:, 2] - .022)
    out = [t.hat(far, 2300, lambda q: rgb('#f6a55a') * (.84 + .18 * np.abs(np.sin(np.arctan2(q[:, 1], q[:, 0]) * 4.5)) ** .6)[:, None], wide=.2, high=.22)]
    out.append(t.pinned(cord(np.array([(0, 0, .14), (.004, 0, .2), (.03, 0, .235)]), .021, '#8fb768', 0, 9, 2, head=1)))
    s = np.linspace(0, 1, 26)
    out.append(t.pinned(cord(np.stack([-.03 - .11 * s + np.cos(s * 17) * .018 * s, -.02 + np.sin(s * 17) * .018 * s, .185 + .045 * np.sin(s * 3)], 1), .006, '#8fb768', 0, 5, 1, head=1)))
    for r, x in ((.034, .045), (.04, .085), (.028, .125)):
        out.append(t.pinned(lump((x, -.045, .196 - x * .12), (r, r * 1.05, .009), '#9fca78', 0, None, 9, 6, head=1)))
    # A small smile, so nobody is afraid of it.
    for g in (1, -1):
        out.append(t.pinned(lump((g * .052, -.158, .09), (.0125, .008, .018), '#6b4a3c', 0, None, 9, 7, .4, head=1)))
    k = np.linspace(-1, 1, 9)
    return out + [t.pinned(cord(np.stack([.03 * k, -.166 + .003 * k * k, .055 + .012 * k * k], 1), .0052, '#6b4a3c', 0, 5, 1, head=1))]


def lotus(t):
    x = .1 if t.bunny else .15
    at = t.reach(t.skull, (x, -.05, .8), (.42, -.55, .72)) + A(0, -.004, .004)
    n = unit(A(.42, -.7, .58)[None])[0]
    u = unit(np.cross(A(0, 0, 1), n)[None])[0]
    w = np.cross(n, u)
    out = []
    for ring, (m, open_, long_, c, own) in enumerate(((8, 1.12, .092, WHITE, 1.), (8, .68, .088, '#fff1f4', 0.), (5, .28, .07, WHITE, 1.))):
        for i in range(m):
            a = TAU * (i + .5 * (ring % 2)) / m
            e = u * math.cos(a) + w * math.sin(a)
            d = e * math.sin(open_) + n * math.cos(open_)
            side = np.cross(n, e)
            out.append(lump(at + n * .012 + d * long_ * .5, (long_ * .56, .0245, .009), c, own, np.stack([d, side, np.cross(d, side)]), 10, 6, .1, head=1))
    out.append(lump(at + n * .034, (.022, .022, .022), '#f8d06a', 0, None, 10, 7, head=1))
    for g in (-.9, 2.6):
        e = u * math.cos(g) + w * math.sin(g)
        out.append(lump(at + e * .085 - n * .004, (.05, .034, .008), '#93cc80', 0, np.stack([e, np.cross(n, e), n]), 10, 6, head=1))
    return out


def cake(t):
    drip = lambda q: .088 - .021 * (.5 + .5 * np.sin(np.arctan2(q[:, 1], q[:, 0]) * 8)) ** 1.5

    def far(q):
        r = np.hypot(q[:, 0], q[:, 1])
        body = np.hypot(np.maximum(r - .118, 0), np.maximum(np.abs(q[:, 2] - .045) - .05, 0)) - .013
        icing = np.hypot(np.maximum(r - .121, 0), np.maximum(np.maximum(q[:, 2] - .1, drip(q) - q[:, 2]), 0)) - .017
        plate = np.hypot(np.maximum(r - .158, 0), q[:, 2] + .014) - .009
        return np.minimum(np.minimum(body, icing), plate)
    top = lambda q: step(-.012, -.006, q[:, 2] - drip(q))
    plate = lambda q: step(.0, -.006, q[:, 2])
    out = [t.hat(far, 2400, lambda q: mix(mix(flat('#f6dca6')(q), rgb('#fff9ee'), plate(q)), rgb(WHITE), top(q)), top, wide=.19, high=.14)]
    for i in range(8):
        a = i * TAU / 8 + .2
        out.append(t.pinned(lump((math.cos(a) * .1, math.sin(a) * .1, .127), (.02, .02, .018), '#fffaf0', 0, None, 9, 7, head=1)))
        out.append(t.pinned(lump((math.cos(a) * .1, math.sin(a) * .1, .148), (.0125, .0125, .0125), '#ee7480', 0, None, 8, 6, .4, head=1)))
    s = np.linspace(0, 1, 9)
    out.append(t.pinned(cord(np.stack([0 * s, 0 * s, .11 + .1 * s], 1), .0125, '#a9dcff', 0, 9, 1, head=1)))
    return out + [t.pinned(lump((0, 0, .234), (.012, .012, .021), '#ffd27a', 0, None, 9, 7, 0, 1., head=1))]


FESTIVAL = (santa, cone, cupid, posy, straw, acorn, pumpkin, lotus, cake)
SLOTS = {
    'head': (ribbon, headphones, crown, chef, wizard, sprout, sailor, berry, frog),
    'neck': (bowtie, bell, lei, collar),
    'body': (sweater, overalls, raincoat, apron, dress),
    'back': (wings, cape, backpack, turtle),
    'face': (hearts, monocle),
    'party': FESTIVAL,
}
CLOTHES = {f.__name__: f for fs in SLOTS.values() for f in fs}


def skeleton(name):
    """The same bones as the animal has (rig.py), and nothing else."""
    p = PALS[name]()
    arm = bpy.data.armatures.new(f'{name}_rig')
    rig = add(name, arm)
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.mode_set(mode='EDIT')
    plan = bones(p)
    for b, (at, _) in plan.items():
        e = arm.edit_bones.new(b)
        e.head, e.tail = at, (at[0], at[1], at[2] + .06)
    for b, (_, up) in plan.items():
        arm.edit_bones[b].parent = arm.edit_bones[up] if up else None
    bpy.ops.object.mode_set(mode='OBJECT')
    return rig


def sew(name, what, rig, tag=''):
    return merge(f'{tag}{what}', CLOTHES[what](Tailor(name)), rig)
