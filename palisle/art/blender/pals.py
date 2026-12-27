"""The six animals, cut from one pattern: the same round head, pear body, stubby paws and button eyes.

Only ears, tail, markings and small proportions differ, so they belong to one family of plush toys.
A finished animal stands 1 unit tall without its ears.
"""
import numpy as np
from toy import A, ball, cut, egg, join, limb, mix, rgb, sculpt, slope, step, tube, unit, worm

HEAD = A(0, 0, .7)
LINE = '#5b3b38'  # mouths and closed eyes


def blob(p, c, r, soft=.18):
    """1 inside a round patch, 0 outside, on both sides of the body."""
    q = p * A(1, 1, 1)
    q[:, 0] = np.abs(q[:, 0])
    return step(1 + soft, 1 - soft, np.linalg.norm((q - A(*c)) / A(*r), axis=1))


def stroke(p, a, b, wide, soft=.012):
    q = p * A(1, 1, 1)
    q[:, 0] = np.abs(q[:, 0])
    return step(wide + soft, wide - soft, limb(q, a, b, 0, 0))


def mark(p, a, b, wide, flat, soft=.008):
    """A line drawn on the fur, seen along one direction: `flat` is the axis that does not count."""
    q = p * A(1, 1, 1)
    q[:, 0] = np.abs(q[:, 0])
    q[:, flat] = 0
    a, b = A(*a), A(*b)
    a[flat] = b[flat] = 0
    d = b - a
    t = np.clip((q - a) @ d / (d @ d), 0, 1)
    return step(wide + soft, wide - soft, np.linalg.norm(q - a - t[:, None] * d, axis=1) + wide * .55 * t)


class Piece:
    """Points with colour, gloss, and which bones they follow."""
    def __init__(s, v, f, n, c, gloss=0., glow=0., **bones):
        k = len(v)
        s.v, s.f, s.n = np.asarray(v, float), np.array(f), np.asarray(n, float)
        # Every face looks the way its points do.
        a, b, c2 = (s.v[s.f[:, i]] for i in range(3))
        wrong = np.einsum('ij,ij->i', np.cross(b - a, c2 - a), s.n[s.f].sum(1)) < 0
        s.f[wrong] = s.f[wrong][:, ::-1]
        s.c = np.broadcast_to(c, (k, 3)).astype(float)
        s.gloss, s.glow = np.broadcast_to(gloss, k), np.broadcast_to(glow, k)
        s.bones = {b.replace('_L', '.L').replace('_R', '.R'): np.broadcast_to(w, k).astype(float) for b, w in bones.items()}

    def mirror(s):
        m = A(-1, 1, 1)
        swap = lambda b: b[:-1] + {'L': 'R', 'R': 'L'}[b[-1]] if b[-2:] in ('.L', '.R') else b
        q = Piece(s.v * m, s.f[:, ::-1], s.n * m, s.c, s.gloss, s.glow)
        q.bones = {swap(b): w for b, w in s.bones.items()}
        return q


class Pal:
    """What they all share. Each animal below changes a little of it."""
    fur, pale, dark, inner = '#f5c08a', '#fff8ee', '#de9857', '#f7b3ac'
    nose, blush, iris = '#e88f8b', '#f79d94', '#9a6a3c'
    lid = LINE  # closed eyes
    head_r, cheek, muzzle = (.335, .292, .272), (.205, -.085, .605, .135), ((0, -.262, .607), (.105, .062, .062))
    eye, eye_r = (.142, .672), (.04, .051, .022)
    nose_at, nose_r = .636, (.024, .016, .017)
    ear = (.23, .02, .86)  # where the ear bone starts; ear_mid and ear_tip follow it
    ear_mid, ear_tip = (.25, .02, .94), (.27, .02, 1.03)
    tail = ((0, .15, .13), (0, .24, .12), (0, .3, .2), (0, .32, .32))
    tail_r = (.045, .045, .045, .04)
    tris, detail = 7600, 1.

    # ---- shapes. `m` is folded, so the right half is the left half.
    def skull(s, m):
        d = egg(m, HEAD, s.head_r)
        x, y, z, r = s.cheek
        d = join(d, egg(m, (x, y, z), (r, r * .95, r * .86)), .12)
        return join(d, egg(m, *s.muzzle), .05)

    def ears(s, m):
        raise NotImplementedError

    def head(s, p):
        m = p * A(1, 1, 1)
        m[:, 0] = np.abs(m[:, 0])
        return join(s.skull(m), s.ears(m), .035)

    def body(s, p):
        d = join(egg(p, (0, .005, .3), (.178, .158, .19)), egg(p, (0, .012, .185), (.218, .196, .165)), .1)
        return d

    def arm(s, p):
        return join(limb(p, (.15, -.005, .385), (.245, -.035, .235), .058, .062), egg(p, (.25, -.04, .225), (.066, .07, .064)), .03)

    def leg(s, p):
        d = join(limb(p, (.1, 0, .14), (.112, -.02, .07), .085, .08), egg(p, (.114, -.055, .056), (.08, .112, .058)), .04)
        return cut(d, p[:, 2] - .004, .02)

    def tail_far(s, p):
        return worm(p, s.tail, s.tail_r, .04)

    # ---- colours
    def paint_head(s, p):
        raise NotImplementedError

    def paint_body(s, p):
        return mix(np.broadcast_to(rgb(s.fur), p.shape), rgb(s.pale), blob(p, (0, -.2, .22), (.13, .14, .16)))

    def paint_arm(s, p):
        return np.broadcast_to(rgb(s.fur), p.shape)

    paint_leg = paint_arm

    def paint_tail(s, p):
        return np.broadcast_to(rgb(s.fur), p.shape)

    def pads(s, p, c, r):
        return blob(p, c, r, .12)

    # ---- the face, laid onto the surface of the head
    def front(s, x, z):
        """The surface point straight ahead at (x, z), and which way it faces."""
        x, z = np.atleast_1d(x).astype(float), np.atleast_1d(z).astype(float)
        q = np.stack([x, np.full_like(x, -.6), z], 1)
        for _ in range(60):
            q[:, 1] += np.maximum(s.head(q), 0) * .8
        return q, slope(s.head, q)

    def decal(s, outline, colors, lift=.0025, rings=6, **k):
        """A flat shape pressed onto the head. `outline` gives (x, z) for a circle of angles; `colors` paints (x, z)."""
        n, rings = (28, rings) if s.detail == 1 else (14, 2)
        a = np.arange(n) / n * 2 * np.pi
        ox, oz = outline(a)
        cx, cz = ox.mean(), oz.mean()
        t = np.concatenate([[0], np.repeat(np.arange(1, rings + 1) / rings, n)])
        x, z = cx + t * np.concatenate([[0], np.tile(ox - cx, rings)]), cz + t * np.concatenate([[0], np.tile(oz - cz, rings)])
        q, nor = s.front(x, z)
        f = [(0, 1 + (j + 1) % n, 1 + j) for j in range(n)]
        for i in range(rings - 1):
            for j in range(n):
                a0, b0 = 1 + i * n + j, 1 + i * n + (j + 1) % n
                f += [(a0, b0, b0 + n), (a0, b0 + n, a0 + n)]
        return Piece(q + nor * lift, f, nor, colors(x, z), **k)

    def string(s, x, z, radius, color=LINE, lift=.6, **bones):
        q, nor = s.front(np.asarray(x), np.asarray(z))
        v, f, n = tube(q + nor * radius * lift, radius, 8 if s.detail == 1 else 4)
        return Piece(v, f, n, rgb(color), .15, **bones)

    def button(s, x, z, r, color, **k):
        """A round thing half sunk into the face."""
        q, nor = s.front(x, z)
        n = nor[0]
        u = unit(np.cross(A(0, 0, 1), n)[None])[0]
        axes = np.stack([u, np.cross(n, u), n])
        v, f, vn = ball(q[0] + n * r[2] * .25, (r[0], r[1], r[2]), axes, *((24, 14) if s.detail == 1 else (10, 6)))
        local = (v - q[0]) @ axes.T / A(r[0], r[1], r[2])
        return Piece(v, f, vn, color(local) if callable(color) else rgb(color), **k), axes, q[0] + n * r[2] * .25

    def eyes(s):
        x, z = s.eye
        out = []
        paint = lambda q: mix(np.broadcast_to(rgb('#33232a'), q.shape), rgb(s.iris), step(-.15, -.95, q[:, 1]) * .85)
        for side in (1, -1):
            e, axes, c = s.button(side * x, z, s.eye_r, paint, gloss=.5, eyes=1)
            out.append(e)
            # The light comes from the same side in both eyes.
            for lx, ly, size in ((-.3, .4, .3), (.33, -.38, .14)):
                k = np.sqrt(1 - lx * lx - ly * ly)
                at = c + A(lx, ly, k) * A(*s.eye_r) @ axes
                n = unit((A(lx, ly, k) / A(*s.eye_r) @ axes)[None])[0]
                u = unit(np.cross(A(0, 0, 1), n)[None])[0]
                v, f, vn = ball(at - n * .002, (size * s.eye_r[0], size * s.eye_r[0] * 1.12, .0045), np.stack([u, np.cross(n, u), n]), *((14, 6) if s.detail == 1 else (7, 3)))
                out.append(Piece(v, f, vn, (1, 1, 1), 0, .6, eyes=1))
        return out

    def face(s):
        x, z = s.eye
        t = np.linspace(-1, 1, 15)
        out = s.eyes()
        for side in (1, -1):
            out.append(s.string(side * x + t * .046, z - .012 - .02 * (1 - t * t), .0075, s.lid, shut=1))       # asleep: a soft bow
            out.append(s.string(side * x + t * .046, z - .018 + .034 * (1 - t * t), .0085, s.lid, joy=1))      # laughing: a small hill
        nose, _, _ = s.button(0, s.nose_at, s.nose_r, s.nose, gloss=.35, head=1)
        out.append(nose)
        w, y = .031, s.nose_at - .034
        for side in (1, -1):
            a = np.linspace(0, np.pi, 11)
            out.append(s.string(side * (w * .98 - np.cos(a) * w), y - np.sin(a) * .02 + .004, .0056, mouth=1))
        # The laughing mouth: a round D with a tongue.
        def outline(a):
            c, n = np.cos(a), np.sin(a)
            return c * .05 * np.where(n > 0, 1, .92), y + .004 + np.where(n > 0, n * .008, n * .062)
        tongue = lambda px, pz: mix(np.broadcast_to(rgb('#8c3b47'), (len(px), 3)), rgb('#f58d95'), step(1.15, .85, np.hypot(px / .034, (pz - y + .055) / .026)))
        out.append(s.decal(outline, tongue, .003, yum=1, gloss=.1))
        return out

    # ---- everything, with its bones
    def pieces(s):
        out = []
        base, mid = A(*s.ear), A(*s.ear_mid)
        way = unit((mid - base)[None])[0]
        way2 = unit((A(*s.ear_tip) - mid)[None])[0]
        v, f, n, c, g = sculpt('head', s.head, (-.52, -.42, .36), (.52, .42, max(s.ear_tip[2] + .14, 1.05)), .0105, int(s.tris * s.detail), s.paint_head)
        q = v * A(1, 1, 1)
        q[:, 0] = np.abs(q[:, 0])
        near = step(.17, .11, limb(q, base, s.ear_tip, 0, 0))
        up1, up2 = step(-.02, .05, (q - base) @ way) * near, step(-.03, .05, (q - mid) @ way2) * near
        L = v[:, 0] > 0
        w1, w2 = up1 * (1 - up2), up1 * up2
        out.append(Piece(v, f, n, c, g, head=1 - up1, ear1_L=w1 * L, ear2_L=w2 * L, ear1_R=w1 * ~L, ear2_R=w2 * ~L))
        out += s.face()
        v, f, n, c, g = sculpt('body', s.body, (-.3, -.28, -.02), (.3, .28, .54), .0115, int(3800 * s.detail), s.paint_body)
        up = step(.12, .3, v[:, 2])
        out.append(Piece(v, f, n, c, g, hips=1 - up, belly=up))
        v, f, n, c, g = sculpt('arm', s.arm, (.05, -.16, .12), (.36, .12, .48), .0085, int(1250 * s.detail), s.paint_arm)
        d = (v - A(.15, -.005, .385)) @ unit(A(.095, -.03, -.15)[None])[0]
        bend = step(.055, .125, d)
        arm = Piece(v, f, n, c, g, arm_L=1 - bend, hand_L=bend)
        v, f, n, c, g = sculpt('leg', s.leg, (0, -.2, -.02), (.24, .14, .26), .0085, int(1250 * s.detail), s.paint_leg)
        leg = Piece(v, f, n, c, g, leg_L=1)
        out += [arm, arm.mirror(), leg, leg.mirror()]
        t = np.array(s.tail)
        pad = max(s.tail_r) + .03
        v, f, n, c, g = sculpt('tail', s.tail_far, t.min(0) - pad, t.max(0) + pad, .0095, int(1250 * s.detail), s.paint_tail)
        along = np.min([np.linalg.norm(v - (t[i] + (t[i + 1] - t[i]) * k), axis=1) - (i + k) * 1e-6 for i in range(3) for k in np.linspace(0, 1, 9)], 0)  # keeps the search simple
        pts = np.concatenate([[t[i] + (t[i + 1] - t[i]) * k for k in np.linspace(0, 1, 9)] for i in range(3)])
        where = np.concatenate([i + np.linspace(0, 1, 9) for i in range(3)])
        u = where[np.argmin(np.linalg.norm(v[:, None] - pts[None], axis=2), 1)]
        b, c3 = step(.6, 1.4, u), step(1.6, 2.4, u)
        out.append(Piece(v, f, n, c, g, tail1=1 - b, tail2=b * (1 - c3), tail3=b * c3))
        return out


def flat_ear(m, a, b, ra, rb, thin=1.9, hollow=None):
    """A soft triangle, thinner from front to back."""
    k = A(1, thin, 1)
    y = a[1]
    q = (m - A(0, y, 0)) * k
    d = limb(q, (a[0], 0, a[2]), (b[0], 0, b[2]), ra, rb) / 1.25
    if hollow:
        d = cut(d, egg(m, *hollow), .02)
    return d


class Cat(Pal):
    fur, pale, dark, iris = '#f6bf8b', '#fffaf2', '#e39a5c', '#8f8a3e'
    ear, ear_mid, ear_tip = (.215, .015, .87), (.24, .015, .945), (.262, .015, 1.03)
    tail = ((0, .15, .11), (.05, .29, .075), (.17, .38, .13), (.21, .39, .29))
    tail_r = (.046, .044, .043, .043)

    def ears(s, m):
        return flat_ear(m, (.186, .015, .865), (.258, .015, 1.03), .092, .03, 1.8, ((.226, -.062, .945), (.045, .042, .075)))

    def paint_head(s, p):
        c = np.broadcast_to(rgb(s.fur), p.shape)
        front = step(.02, -.1, p[:, 1])
        c = mix(c, rgb(s.dark), np.maximum.reduce([mark(p, (0, 0, .95), (0, 0, .845), .019, 1) * front, mark(p, (.075, 0, .935), (.062, 0, .86), .016, 1) * front, *[mark(p, (0, .1, z), (0, -.09, z - .012), .015, 0) * step(.24, .27, np.abs(p[:, 0])) for z in (.7, .64)]]) * .85)
        c = mix(c, rgb(s.pale), np.maximum(blob(p, (.07, -.3, .585), (.16, .2, .088)), step(.045, .015, np.abs(p[:, 0]) + (p[:, 2] - .69) * .22) * step(.8, .74, p[:, 2]) * step(.56, .6, p[:, 2])) * front)
        c = mix(c, rgb(s.inner), blob(p, (.229, -.035, .945), (.047, .046, .072), .16) * step(.875, .9, p[:, 2]))
        return mix(c, rgb(s.blush), blob(p, (.232, -.24, .612), (.05, .12, .032), .6) * .6 * front)

    def paint_body(s, p):
        c = mix(np.broadcast_to(rgb(s.fur), p.shape), rgb(s.dark), np.maximum.reduce([mark(p, (0, 0, z), (.12, 0, z - .012), .016, 1) for z in (.2, .275, .35)]) * step(.02, .06, p[:, 1]) * .85)
        return mix(c, rgb(s.pale), blob(p, (0, -.2, .235), (.125, .15, .2)))

    def paint_arm(s, p):
        return mix(np.broadcast_to(rgb(s.fur), p.shape), rgb(s.pale), step(.262, .236, p[:, 2] + .1 * (p[:, 0] - .25)))

    def paint_leg(s, p):
        return mix(np.broadcast_to(rgb(s.fur), p.shape), rgb(s.pale), step(.03, -.015, p[:, 1] + (p[:, 2] - .06) * .5))

    def paint_tail(s, p):
        t = np.array(s.tail)
        u = np.linalg.norm(p - t[0], axis=1)
        c = mix(np.broadcast_to(rgb(s.fur), p.shape), rgb(s.dark), np.maximum(step(.022, .012, np.abs(u - .2)), step(.022, .012, np.abs(u - .28))) * .85)
        return mix(c, rgb(s.pale), step(.215, .24, p[:, 2]))


class Dog(Pal):
    fur, pale, dark, iris = '#fbe8c8', '#fffaf1', '#c98d5a', '#8a5a34'
    nose, nose_r = '#5a3d3a', (.032, .021, .02)
    muzzle = ((0, -.262, .6), (.118, .078, .07))
    ear, ear_mid, ear_tip = (.245, .0, .865), (.325, -.01, .775), (.365, -.02, .65)
    tail = ((0, .15, .2), (0, .245, .265), (0, .25, .36), (0, .175, .4))
    tail_r = (.05, .05, .047, .036)

    def ears(s, m):
        k = A(1.75, 1, 1)
        q = (m - A(.3, 0, 0)) * k + A(.3, 0, 0)
        return worm(q, ((.2, .0, .885), (.325, -.005, .83), (.372, -.012, .74), (.378, -.02, .64)), (.045, .07, .085, .092), .08) / 1.3

    def paint_head(s, p):
        c = np.broadcast_to(rgb(s.fur), p.shape)
        front = step(.02, -.1, p[:, 1])
        patch = step(1.12, .9, np.linalg.norm((p - A(.165, -.2, .715)) / A(.105, .22, .125), axis=1))
        c = mix(c, rgb(s.dark), patch * .92)
        c = mix(c, rgb(s.pale), blob(p, (0, -.32, .598), (.135, .14, .082)))
        q = p * A(1, 1, 1)
        q[:, 0] = np.abs(q[:, 0])
        far = s.ears(q)
        c = mix(c, rgb('#b97c4c'), step(.012, -.002, far))
        return mix(c, rgb(s.blush), blob(p, (.236, -.22, .6), (.048, .12, .031), .6) * .55 * front * step(-.002, .012, far))

    def paint_body(s, p):
        c = mix(np.broadcast_to(rgb(s.fur), p.shape), rgb(s.dark), step(1.1, .9, np.linalg.norm((p - A(-.08, .19, .28)) / A(.13, .1, .12), axis=1)) * .92)
        return mix(c, rgb(s.pale), blob(p, (0, -.2, .23), (.12, .15, .18)))

    def paint_tail(s, p):
        return mix(np.broadcast_to(rgb(s.fur), p.shape), rgb(s.dark), step(.33, .37, p[:, 2]) * .92)

    def paint_leg(s, p):
        return mix(np.broadcast_to(rgb(s.fur), p.shape), rgb(s.pale), step(.03, -.015, p[:, 1] + (p[:, 2] - .06) * .5))


class Rabbit(Pal):
    fur, pale, dark, inner, iris = '#f8e4de', '#fffaf7', '#e9d3d6', '#f9b9c0', '#a04a5e'
    nose, blush = '#f0909c', '#fb9aa6'
    head_r, cheek = (.318, .285, .27), (.195, -.09, .6, .14)
    nose_r = (.02, .014, .015)
    ear, ear_mid, ear_tip = (.115, .03, .92), (.142, .03, 1.1), (.165, .03, 1.33)
    tail = ((0, .17, .15), (0, .195, .155), (0, .215, .16), (0, .235, .165))
    tail_r = (.06, .07, .075, .068)

    def ears(s, m):
        k = A(1, 1.7, 1)
        q = (m - A(0, .03, 0)) * k
        d = worm(q, ((.108, 0, .9), (.145, 0, 1.12), (.165, 0, 1.33)), (.048, .076, .058), .05) / 1.25
        return cut(d, egg(m, (.144, -.043, 1.15), (.04, .034, .2)), .018)

    def paint_head(s, p):
        c = np.broadcast_to(rgb(s.fur), p.shape)
        front = step(.02, -.1, p[:, 1])
        c = mix(c, rgb(s.pale), blob(p, (0, -.33, .592), (.11, .13, .07), .3))
        c = mix(c, rgb(s.inner), blob(p, (.144, -.02, 1.15), (.046, .04, .195), .14))
        c = mix(c, rgb('#e6c4c0'), step(1.28, 1.36, p[:, 2]) * .8)
        return mix(c, rgb(s.blush), blob(p, (.222, -.23, .607), (.056, .13, .037), .6) * .7 * front)

    def paint_body(s, p):
        return mix(np.broadcast_to(rgb(s.fur), p.shape), rgb(s.pale), blob(p, (0, -.2, .22), (.13, .14, .17)))

    def paint_tail(s, p):
        return np.broadcast_to(rgb(s.pale), p.shape)


class Bear(Pal):
    fur, pale, dark, iris = '#c99468', '#f7e3c4', '#a8744c', '#7a4a2c'
    nose, nose_r, blush = '#5a3a34', (.034, .022, .021), '#ee8f78'
    head_r, cheek = (.345, .3, .275), (.215, -.08, .6, .14)
    muzzle = ((0, -.268, .602), (.12, .075, .078))
    eye = (.148, .682)
    ear, ear_mid, ear_tip = (.225, .02, .88), (.245, .02, .925), (.262, .02, .98)
    tail = ((0, .17, .14), (0, .185, .145), (0, .2, .15), (0, .215, .155))
    tail_r = (.045, .05, .05, .045)

    def ears(s, m):
        return cut(egg(m, (.247, .02, .92), (.092, .055, .09)), egg(m, (.25, -.05, .925), (.055, .035, .055)), .02)

    def body(s, p):
        return join(egg(p, (0, .005, .3), (.188, .168, .19)), egg(p, (0, .008, .19), (.24, .216, .175)), .1)

    def paint_head(s, p):
        c = np.broadcast_to(rgb(s.fur), p.shape)
        front = step(.02, -.1, p[:, 1])
        c = mix(c, rgb(s.pale), blob(p, (0, -.33, .603), (.128, .13, .084), .12))
        c = mix(c, rgb('#f0c79c'), blob(p, (.25, -.02, .925), (.058, .04, .058), .16))
        return mix(c, rgb(s.blush), blob(p, (.24, -.22, .607), (.05, .13, .033), .6) * .55 * front)

    def paint_body(s, p):
        return mix(np.broadcast_to(rgb(s.fur), p.shape), rgb(s.pale), blob(p, (0, -.22, .215), (.145, .15, .145), .12))


class Fox(Pal):
    fur, pale, dark, iris = '#f19a5b', '#fff7ea', '#6e4640', '#a5622a'
    nose, nose_r = '#5a3a38', (.026, .018, .017)
    head_r, cheek = (.33, .29, .265), (.235, -.075, .6, .12)
    muzzle = ((0, -.275, .598), (.088, .092, .058))
    ear, ear_mid, ear_tip = (.215, .015, .86), (.25, .015, .96), (.285, .015, 1.09)
    tail = ((0, .15, .12), (.02, .3, .12), (.06, .44, .22), (.08, .47, .42))
    tail_r = (.05, .098, .118, .03)

    def ears(s, m):
        return flat_ear(m, (.195, .015, .86), (.285, .015, 1.085), .104, .026, 1.8, ((.245, -.066, .94), (.055, .042, .105)))

    def paint_head(s, p):
        c = np.broadcast_to(rgb(s.fur), p.shape)
        front = step(.05, -.04, p[:, 1])
        x = np.abs(p[:, 0])
        # White cheeks that rise beside the muzzle, like two leaves.
        c = mix(c, rgb(s.pale), np.maximum(step(.012, -.012, p[:, 2] - (.6 + .42 * np.maximum(x - .07, 0) - 1.15 * np.maximum(x - .2, 0))), blob(p, (0, -.35, .592), (.082, .12, .05), .12)) * front)
        c = mix(c, rgb('#fbd9c0'), blob(p, (.247, -.035, .95), (.05, .05, .1), .15) * step(.875, .905, p[:, 2]))
        c = mix(c, rgb(s.dark), step(1.02, 1.05, p[:, 2]))
        return mix(c, rgb(s.blush), blob(p, (.24, -.22, .615), (.045, .12, .028), .6) * .6 * front)

    def paint_body(s, p):
        return mix(np.broadcast_to(rgb(s.fur), p.shape), rgb(s.pale), blob(p, (0, -.2, .27), (.12, .15, .19)))

    def paint_arm(s, p):
        return mix(np.broadcast_to(rgb(s.fur), p.shape), rgb(s.dark), step(.272, .246, p[:, 2] + .1 * (p[:, 0] - .25)))

    def paint_leg(s, p):
        return mix(np.broadcast_to(rgb(s.fur), p.shape), rgb(s.dark), step(.105, .08, p[:, 2]))

    def paint_tail(s, p):
        return mix(np.broadcast_to(rgb(s.fur), p.shape), rgb(s.pale), step(.3, .335, p[:, 2] + .02 * np.sin(np.arctan2(p[:, 0] - .07, p[:, 1] - .46) * 5)))


class Panda(Pal):
    lid = '#fff0e2'
    fur, pale, dark, iris = '#fffaf3', '#fffdf8', '#574e5c', '#6a5248'
    nose, nose_r, blush = '#4b4048', (.03, .02, .019), '#fba3a0'
    head_r, cheek = (.35, .3, .272), (.222, -.075, .598, .145)
    muzzle = ((0, -.27, .605), (.108, .064, .064))
    eye, eye_r = (.146, .672), (.038, .048, .022)
    ear, ear_mid, ear_tip = (.23, .02, .885), (.25, .02, .93), (.265, .02, .98)
    tail = Bear.tail
    tail_r = Bear.tail_r
    body = Bear.body

    def ears(s, m):
        return cut(egg(m, (.25, .02, .925), (.09, .055, .088)), egg(m, (.253, -.05, .93), (.052, .034, .052)), .02)

    def paint_head(s, p):
        c = np.broadcast_to(rgb(s.fur), p.shape)
        front = step(.02, -.1, p[:, 1])
        q = np.stack([np.abs(p[:, 0]), p[:, 2]], 1) - A(.158, .662)
        a = .55  # the patches lean outwards
        u, v = q @ A(np.cos(a), np.sin(a)), q @ A(-np.sin(a), np.cos(a))
        c = mix(c, rgb(s.dark), step(1.1, .92, np.hypot(u / .066, v / .088)) * front)
        far = s.ears(np.abs(p * A(1, 0, 0)) + p * A(0, 1, 1))
        c = mix(c, rgb(s.dark), step(.014, .0, far) * step(.85, .87, p[:, 2]))
        return mix(c, rgb(s.blush), blob(p, (.248, -.22, .592), (.046, .13, .03), .6) * .65 * front)

    def paint_body(s, p):
        return mix(np.broadcast_to(rgb(s.fur), p.shape), rgb(s.dark), step(.318, .342, p[:, 2] + .12 * (p[:, 1] + .1) * (p[:, 1] < 0)))

    def paint_arm(s, p):
        return np.broadcast_to(rgb(s.dark), p.shape)

    paint_leg = paint_arm


PALS = {'cat': Cat, 'dog': Dog, 'rabbit': Rabbit, 'bear': Bear, 'fox': Fox, 'panda': Panda}
