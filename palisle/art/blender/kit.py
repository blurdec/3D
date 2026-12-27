"""Building blocks for the toy town: soft boxes, scalloped roofs, arched windows, awnings and little signs.

A building faces -y and stands on z = 0. `u` of the UV keeps two things: below .5 how glossy a point is
(times two), from .5 on the same for points that take the colour of the one building (roofs, doors).
`v` is light: 1 for lamps, anything else above 0 for a window that lights up when someone is home.
"""
import math
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from toy import A, F, ball, mesh, mix, rgb, step, tube, unit

TAU, PI = 2 * math.pi, math.pi
# Whatever is this white takes the colour of the one building.
TINT = '#ffffff'
CREAM, BUTTER, BLUE, MINT, PEACH, PINK, LAV, BERRY = '#fff4e0', '#fbe09a', '#b4dcf2', '#b9e4cb', '#fcd0ae', '#f9bcc6', '#d3c5f1', '#ef8b97'
WOOD, OAK, STONE, BRICK, GLASS, LEAF, GRASS = '#e2b684', '#b98657', '#e3dbce', '#e9ab93', '#a9d8ea', '#8fc87a', '#a9d483'
FINE = [True]
fine = lambda a, b: a if FINE[0] else b


class Kit:
    def __init__(s, seed=1):
        s.parts, s.m, s.roll = [], np.eye(4), np.random.default_rng(seed)

    # ---- where things go
    def at(s, x=0., y=0., z=0., turn=0., size=1., tip=0., lean=0.):
        """Use as `with k.at(...):`; everything inside is placed from there. `turn` counts to the left."""
        kit = s

        class Here:
            def __enter__(h):
                h.old = kit.m
                c, n = math.cos(turn), math.sin(turn)
                ct, st, cl, sl = math.cos(tip), math.sin(tip), math.cos(lean), math.sin(lean)
                r = np.array([[c, -n, 0], [n, c, 0], [0, 0, 1]]) @ np.array([[cl, 0, sl], [0, 1, 0], [-sl, 0, cl]]) @ np.array([[1, 0, 0], [0, ct, -st], [0, st, ct]])
                m = np.eye(4)
                m[:3, :3], m[:3, 3] = r * size, (x, y, z)
                kit.m = h.old @ m

            def __exit__(h, *_):
                kit.m = h.old
        return Here()

    def put(s, v, f, n, c, gloss=0., glow=0., tint=False):
        v, n, f = np.asarray(v, F), np.asarray(n, F), np.array(f)
        k = len(v)
        c = np.broadcast_to(rgb(c) if isinstance(c, str) else c, (k, 3)).astype(F)
        a, b, d = (v[f[:, i]] for i in range(3))
        wrong = np.einsum('ij,ij->i', np.cross(b - a, d - a), n[f].sum(1)) < 0
        f[wrong] = f[wrong][:, ::-1]
        r = s.m[:3, :3]
        s.parts.append((v @ r.T + s.m[:3, 3], f, unit(n @ r.T), c, np.broadcast_to(np.clip(np.asarray(gloss, F), 0, .98) * .5 + (.502 if tint else 0), k), np.broadcast_to(glow, k)))
        return s

    # ---- blocks
    def box(s, x, y, z, w, d, h, c, r=.03, taper=1., puff=0., split=1, **k):
        """A soft box. `z` is its bottom. `puff` swells the walls a little, `split` gives them more points."""
        r = min(r, w / 2.01, d / 2.01, h / 2.01)

        def line(half, n):
            edge = [-half, -half + r * .35, -half + r] if fine(r > .024, False) else [-half, -half + r]
            mid = list(np.linspace(-half + r, half - r, n + 1)[1:-1])
            return np.array(edge + mid + [-e for e in edge[::-1]])
        X, Y, Z = line(w / 2, split), line(d / 2, split), line(h / 2, split + (split > 1))
        V, T = [], []
        n0 = 0
        for axis in range(3):
            P, Q = [(Y, Z), (X, Z), (X, Y)][axis]
            half = (w / 2, d / 2, h / 2)[axis]
            for side in (1, -1):
                p, q = np.meshgrid(P, Q, indexing='ij')
                v = np.empty((p.size, 3))
                o = [i for i in range(3) if i != axis]
                v[:, axis], v[:, o[0]], v[:, o[1]] = side * half, p.ravel(), q.ravel()
                V.append(v)
                a, b = len(P), len(Q)
                i, j = np.meshgrid(np.arange(a - 1), np.arange(b - 1), indexing='ij')
                i = (i * b + j).ravel() + n0
                T += [np.stack([i, i + b, i + b + 1], 1), np.stack([i, i + b + 1, i + 1], 1)]
                n0 += a * b
        v = np.concatenate(V)
        inner = np.clip(v, -A(w / 2 - r, d / 2 - r, h / 2 - r), A(w / 2 - r, d / 2 - r, h / 2 - r))
        nor = unit(v - inner)
        v = inner + nor * r
        t = v[:, 2] / h + .5
        grow = (1 + (taper - 1) * t) * (1 + puff * np.sin(PI * np.clip(t, 0, 1)))
        v = v * np.stack([grow, grow, np.ones_like(t)], 1)
        col = c(v + A(0, 0, h / 2)) if callable(c) else c
        return s.put(v + A(x, y, z + h / 2), np.concatenate(T), nor, col, **k)

    def turned(s, x, y, z, profile, c, seg=20, **k):
        """Something made on a lathe. `profile` is (radius, height) from bottom to top."""
        seg = fine(seg, max(6, seg // 2))
        p = np.asarray(profile, F)
        d = np.gradient(p, axis=0)
        n2 = unit(np.stack([d[:, 1], -d[:, 0]], 1))
        a = np.arange(seg + 1) / seg * TAU
        m = len(p)
        v = np.stack([np.outer(np.cos(a), p[:, 0]), np.outer(np.sin(a), p[:, 0]), np.tile(p[:, 1], (seg + 1, 1))], -1).reshape(-1, 3)
        n = np.stack([np.outer(np.cos(a), n2[:, 0]), np.outer(np.sin(a), n2[:, 0]), np.tile(n2[:, 1], (seg + 1, 1))], -1).reshape(-1, 3)
        i, j = np.meshgrid(np.arange(seg), np.arange(m - 1), indexing='ij')
        i = (i * m + j).ravel()
        f = np.concatenate([np.stack([i, i + m, i + m + 1], 1), np.stack([i, i + m + 1, i + 1], 1)])
        col = c(v) if callable(c) else c
        return s.put(v + A(x, y, z), f, n, col, **k)

    def ball(s, x, y, z, r, c, seg=14, **k):
        r = (r, r, r) if np.isscalar(r) else r
        seg = fine(seg, max(6, seg // 2))
        v, f, n = ball((0, 0, 0), r, None, seg, max(4, seg * 5 // 9))
        col = c(v) if callable(c) else c
        return s.put(v + A(x, y, z), f, n, col, **k)

    def rod(s, points, r, c, sides=8, ends=2, **k):
        v, f, n = tube(points, r, fine(sides, 4), ends)
        return s.put(v, f, n, c, **k)

    def plate(s, outline, deep, c, soft=.012, back=False, **k):
        """A flat shape with a soft edge, standing in the x-z plane and coming `deep` towards you. `back` closes it behind."""
        o = np.asarray(outline, F)
        if np.sum(o[:, 0] * np.roll(o[:, 1], -1) - np.roll(o[:, 0], -1) * o[:, 1]) < 0:
            o = o[::-1]
        m = len(o)
        t = unit(np.roll(o, -1, 0) - np.roll(o, 1, 0))
        out = np.stack([t[:, 1], -t[:, 0]], 1)
        soft = min(soft, deep * .9)
        rings = [(o, 0, 0.), (o, -(deep - soft), 0.), (o - out * soft * .3, -(deep - soft * .3), .7), (o - out * soft, -deep, 1.)]
        v = np.concatenate([np.stack([q[:, 0], np.full(m, y), q[:, 1]], 1) for q, y, _ in rings] + [np.array([[o[:, 0].mean(), -deep, o[:, 1].mean()]])])
        n = np.concatenate([unit(np.stack([out[:, 0] * (1 - e), np.full(m, -e), out[:, 1] * (1 - e)], 1)) for _, _, e in rings] + [np.array([[0, -1., 0]])])
        f = []
        for r in range(3):
            for i in range(m):
                a, b = r * m + i, r * m + (i + 1) % m
                f += [(a, b, b + m), (a, b + m, a + m)]
        f += [(4 * m, 3 * m + i, 3 * m + (i + 1) % m) for i in range(m)]
        if back:  # seen from behind too
            v, n = np.concatenate([v, np.stack([o[:, 0], np.zeros(m), o[:, 1]], 1), [[o[:, 0].mean(), 0, o[:, 1].mean()]]]), np.concatenate([n, np.tile([[0, 1., 0]], (m + 1, 1))])
            f += [(5 * m + 1, 4 * m + 1 + i, 4 * m + 1 + (i + 1) % m) for i in range(m)]
        col = c(v) if callable(c) else c
        return s.put(v, f, n, col, **k)

    # ---- roofs
    def skin(s, fn, rows, count, c, deep=.55, lift=.03, round_=True, shade=.07, **k):
        """Rows of round shingles on a surface. `fn(u, t)` gives points across (u) and from the top down (t)."""
        k.setdefault('tint', c == TINT)
        tone_of = c if callable(c) else lambda t, a=c: rgb(a)

        def frame(u, t):
            p, e = fn(u, t), 1e-3
            n = unit(np.cross(fn(u + e, t) - fn(u - e, t), fn(u, t + e) - fn(u, t - e)))
            return p, n
        up = frame(np.array([.5]), np.array([.5]))[1][0]
        flip = 1.
        if abs(up[2]) > 1e-6 and up[2] < 0:
            flip = -1.
        if not FINE[0]:
            nu, nt = max(5, count(1.) // 2 if callable(count) else 4), rows
            u, t = np.meshgrid(np.linspace(0, 1, nu + 1), np.linspace(0, 1.03, nt + 1), indexing='ij')
            p, n = frame(u.ravel(), t.ravel())
            i, j = np.meshgrid(np.arange(nu), np.arange(nt), indexing='ij')
            i = (i * (nt + 1) + j).ravel()
            f = np.concatenate([np.stack([i, i + nt + 1, i + nt + 2], 1), np.stack([i, i + nt + 2, i + 1], 1)])
            return s.put(p + n * flip * lift * .5, f, n * flip, np.array([tone_of(q) for q in t.ravel()]) * .97, **k)
        for r in range(rows):
            t0, t1 = r / rows, (r + 1) / rows
            n = count(t1) if callable(count) else count
            off = .5 * (r % 2)
            V, N, C, T = [], [], [], []
            for j in range(-(r % 2), n):
                us = np.linspace(max(0, (j + off) / n), min(1, (j + off + 1) / n), 5)
                if us[-1] - us[0] < 1e-4:
                    continue
                w = (us - (j + off) / n) * n * 2 - 1
                low = t1 + (np.sqrt(np.clip(1 - w * w, 0, 1)) - 1) * deep / rows * (1 if round_ else .25)
                if r == rows - 1:
                    low = low + .25 / rows
                tone = tone_of((r + .5) / rows) * (1 + s.roll.uniform(-shade, shade))
                k0 = len(V) * 15
                rowsv = []
                for t, h in ((np.full(5, max(0, t0 - .66 / rows)), .004), (low, lift), (low, -.004)):
                    p, nn = frame(us, np.asarray(t))
                    rowsv.append((p + nn * flip * h, nn * flip))
                down = unit(fn(us, low + 1e-3) - fn(us, low - 1e-3))
                V.append(np.concatenate([rowsv[0][0], rowsv[1][0], rowsv[2][0]]))
                N.append(np.concatenate([rowsv[0][1], unit(rowsv[1][1] + down * .8), down]))
                C.append(np.concatenate([np.tile(tone * .9, (5, 1)), np.tile(tone * 1.02, (5, 1)), np.tile(tone * .74, (5, 1))]))
                for a in (0, 5):
                    for i in range(4):
                        q = k0 + a + i
                        T += [(q, q + 1, q + 6), (q, q + 6, q + 5)]
            s.put(np.concatenate(V), T, np.concatenate(N), np.clip(np.concatenate(C), 0, 1), **k)
        return s

    def gable(s, x, y, z, w, d, h, c=TINT, over=.13, rows=5, wall=CREAM, trim=CREAM, flare=.1, side=.1, size=.2):
        """A roof with its ridge from side to side; `wall` fills the ends."""
        W, D = w + side * 2, d / 2 + over
        slope = h / (d / 2)
        fall = lambda t: h - t * D * slope + flare * t ** 3
        ys = np.linspace(0, d / 2, 5)
        end = [(-q, fall(q / D) - .03) for q in ys[::-1]] + [(q, fall(q / D) - .03) for q in ys[1:]] + [(d / 2, -.04), (-d / 2, -.04)]
        with s.at(x, y, z):
            for g in (1, -1):
                s.skin(lambda u, t: np.stack([(u - .5) * W, -g * t * D, fall(t)], 1), rows, max(4, round(W / size)), c)
                # The underside and the edge below the eaves.
                t = np.linspace(0, 1.03, 5)
                v = np.concatenate([np.stack([np.full(5, e * W / 2), -g * t * D, fall(t) - .02], 1) for e in (1, -1)])
                f = [(i, i + 1, i + 6) for i in range(4)] + [(i, i + 6, i + 5) for i in range(4)]
                s.put(v, f, np.tile([0, 0, -1.], (10, 1)), rgb(trim) * .8)
                for e in (1, -1):
                    q = np.linspace(0, 1.04, 7)
                    s.rod(np.stack([np.full(7, e * (W / 2 - .005)), -g * q * D, fall(q) + .004], 1), .032, trim, 7, 1)
                with s.at(g * (w / 2 - .004), 0, 0, g * PI / 2):
                    s.plate(end, .012, wall, .004)
            s.rod(np.stack([np.linspace(-W / 2, W / 2, 5), np.zeros(5), np.full(5, h + .018)], 1), .042, trim, 8, 1)
        return s

    def cone(s, x, y, z, r, h, c=TINT, rows=5, size=.2, bell=.12, tip=BUTTER):
        prof = lambda t: r * (t * (1 - bell) + bell * t ** 3) + .012
        with s.at(x, y, z):
            s.skin(lambda u, t: np.stack([np.cos(u * TAU) * prof(t), np.sin(u * TAU) * prof(t), h * (1 - t)], 1), rows, lambda t: max(6, round(TAU * prof(t) / size)), c)
            s.turned(0, 0, 0, [(r * .3, .005), (r * .98, .0)], rgb(CREAM) * .82, 16)
            if tip:
                s.ball(0, 0, h + .045, .055, tip, 10, gloss=.3)
        return s

    def dome(s, x, y, z, r, h, c=TINT, rows=5, size=.2, **k):
        with s.at(x, y, z):
            s.skin(lambda u, t: np.stack([np.cos(u * TAU) * r * np.sin(np.clip(t, 0, 1.04) * PI / 2), np.sin(u * TAU) * r * np.sin(np.clip(t, 0, 1.04) * PI / 2), h * np.cos(t * PI / 2)], 1), rows, lambda t: max(6, round(TAU * r * math.sin(t * PI / 2) / size)), c, **k)
        return s

    def pillow(s, x, y, z, w, d, h, c=TINT, rows=5, size=.2, square=3.4, flat=.8, **k):
        """A plump roof with a square plan and round corners."""
        def fn(u, t):
            a, t = u * TAU, np.clip(t, 0, 1.06)
            r = (np.abs(np.cos(a)) ** square + np.abs(np.sin(a)) ** square) ** (-1 / square)
            m = np.sin(np.minimum(t, 1) * PI / 2) ** flat * (1 + np.maximum(t - 1, 0) * .3)
            return np.stack([np.cos(a) * r * m * w / 2, np.sin(a) * r * m * d / 2, h * np.cos(t * PI / 2)], 1)
        with s.at(x, y, z):
            s.skin(fn, rows, lambda t: max(8, round((w + d) * 1.7 * math.sin(min(t, 1) * PI / 2) ** flat / size)), c, **k)
            s.box(0, 0, -.05, w - .42, d - .42, .08, rgb(CREAM) * .85, .02)
        return s

    def bent(s, x, y, z, r, h, c=TINT, lean=(.3, 0.), rows=8, size=.2, bell=.2):
        """A tall cone whose tip leans over."""
        def fn(u, t):
            up = np.maximum(1 - t, 0)
            q = r * (t * (1 - bell) + bell * t ** 3) + .02
            return np.stack([np.cos(u * TAU) * q + lean[0] * up ** 2.2, np.sin(u * TAU) * q + lean[1] * up ** 2.2, h * (np.sin(up * PI / 2 * .92) - 1.3 * np.maximum(t - 1, 0)) / math.sin(PI / 2 * .92)], 1)
        with s.at(x, y, z):
            s.skin(fn, rows, lambda t: max(6, round(TAU * r * t / size)), c)
            s.turned(0, 0, 0, [(r * .3, .005), (r * .97, .0)], rgb(CREAM) * .82, 16)
        return s

    # ---- on the walls. The wall is y = 0 and you stand at -y.
    @staticmethod
    def arch(w, h, n=8):
        """An outline with a round top."""
        r = w / 2
        a = np.linspace(0, PI, n + 1)
        return [(-r, 0), (r, 0)] + [(math.cos(q) * r, h - r + math.sin(q) * r) for q in a]

    def window(s, x, z, w, h, c=CREAM, shutters=None, box=False, cross=True, y=0., arch=True):
        with s.at(x, y, z):
            o = s.arch(w, h, fine(8, 4)) if arch else [(-w / 2, 0), (w / 2, 0), (w / 2, h), (-w / 2, h)]
            s.plate(o, .012, lambda v: mix(rgb('#8fc7e2') * np.ones_like(v), rgb('#d9f1f6'), step(-.1, .9, v[:, 2] / h + v[:, 0] / w)), .003, gloss=.8, glow=float(s.roll.uniform(.08, .92)))
            p = np.array([(a, -.014, b) for a, b in o + [o[0]]])
            s.rod(p, .02, c, 6, 0)
            if cross and FINE[0]:
                s.box(0, -.014, 0, .016, .014, h - .01, c, .005).box(0, -.014, h * .45, w, .014, .016, c, .005)
            s.box(0, -.03, -.035, w + .09, .07, .035, c, .014)
            if shutters:
                for g in (1, -1):
                    s.box(g * (w * .5 + .075), -.014, .0, .1, .03, h - w * .22, shutters, .014, tint=shutters == TINT)
            if box:
                s.box(0, -.07, -.1, w + .06, .1, .08, OAK, .02)
                s.blooms([(-w * .42 + i * w * .84 / 4, -.075 - .02 * (i % 2), -.005) for i in range(5)], .038)
        return s

    def door(s, x, w, h, c=TINT, frame=CREAM, z=.06, y=0., lamp=True, pane=True):
        with s.at(x, y, z):
            s.plate(s.arch(w, h, fine(10, 5)), .03, lambda v: (rgb(c) if isinstance(c, str) else c) * (1 - .1 * step(.006, .003, np.abs((v[:, 0:1] + 10 * w) % (w / 3.01) - w / 6)) * np.ones_like(v)), .01, tint=c == TINT)
            o = s.arch(w, h, fine(10, 5))
            s.rod(np.array([(a * 1.06, -.02, b * (1.03 if b else 1)) for a, b in o[1:] + [o[0]]]), .032, frame, 7, 0)
            s.ball(w * .3, -.045, h * .42, .02, BUTTER, 8, gloss=.6)
            if pane:
                s.plate([(math.cos(q) * w * .17, h * .72 + math.sin(q) * w * .17) for q in np.linspace(0, TAU, 11)[:-1]], .036, GLASS, .004, gloss=.8, glow=.35)
            s.box(0, -.1, -z, w * 1.5, .24, z, STONE, .025)
            if lamp:
                s.lamp(w * .78, -.03, h * .8)
        return s

    def lamp(s, x, y, z, size=1.):
        with s.at(x, y, z, size=size):
            s.box(0, -.03, 0, .055, .055, .075, '#ffe6a8', .018, glow=1.).box(0, -.03, .075, .08, .08, .022, OAK, .01).ball(0, -.03, .11, .014, OAK, 6)
        return s

    def awning(s, x, z, w, out=.32, drop=.16, c=TINT, other='#fffaf0', y=0.):
        """Striped cloth with a scalloped edge."""
        n, tint = max(4, round(w / .13)), c == TINT
        with s.at(x, y, z):
            for i in range(n):
                x0, x1 = -w / 2 + w * i / n, -w / 2 + w * (i + 1) / n
                q = np.linspace(0, 1, fine(5, 3))
                xs = np.linspace(x0, x1, 5)
                curve = [(-out * a, -drop * a ** 1.5) for a in q]
                v = [(a, b, e) for b, e in curve for a in xs] + [(a, -out - .004, -drop - .07 * math.sin(PI * (j / 4)) - .012) for j, a in enumerate(xs)]
                f = [t for r in range(len(q)) for j in range(4) for t in ((r * 5 + j, r * 5 + j + 1, r * 5 + j + 6), (r * 5 + j, r * 5 + j + 6, r * 5 + j + 5))]
                nor = unit(np.array([(0, -.45, .9)] * (len(v) - 10) + [(0, -.8, .55)] * 5 + [(0, -1, .1)] * 5, F))
                on = i % 2 == 0
                s.put(v, f, nor, c if on else other, tint=tint and on)
                s.put(np.array(v) - A(0, 0, .008), f, -nor, (rgb(c if on else other)) * .72, tint=tint and on)
            for g in (1, -1):
                s.rod([(g * w * .47, 0, -drop * .9), (g * w * .47, -out * .95, -drop)], .01, OAK, 5, 1)
        return s

    # ---- green things and small things
    def blooms(s, places, r=.045, tones=(PINK, BUTTER, '#ffffff', LAV, BERRY)):
        for i, (x, y, z) in enumerate(places):
            t = tones[i % len(tones)]
            if FINE[0]:
                s.ball(x, y, z - r * .5, r * .95, LEAF, 6)
            s.ball(x + r * .15, y - r * .3, z + r * .35, r * .82, t, 7)
            if r > .04 and FINE[0]:
                s.ball(x + r * .1, y - r * .8, z + r * .85, r * .34, '#fff6d8' if t != BUTTER else PEACH, 5)
        return s

    def bush(s, x, y, r, c=LEAF, n=4, z=0., flowers=None):
        for i in range(n):
            a = TAU * i / n + .4
            e = r * (.62 + .16 * math.sin(i * 2.4))
            s.ball(x + math.cos(a) * r * .5, y + math.sin(a) * r * .5, z + e * .7, (e, e, e * .92), rgb(c) * (.93 + .05 * (i % 3)), 9)
        s.ball(x, y, z + r * .78, r * .72, c, 10)
        if flowers and FINE[0]:
            for i in range(7):
                a, h = i * 2.4, .45 + (i % 3) * .22
                s.ball(x + math.cos(a) * r * (1.12 - h * .35), y + math.sin(a) * r * (1.12 - h * .35), z + r * h * 1.35, r * .15, flowers, 6)
        return s

    def leafy(s, x, y, z, r, c, n=6, squash=.86):
        """A round crown made of soft balls."""
        s.ball(x, y, z, (r * .86, r * .86, r * .8), c, 14)
        for i in range(n):
            a = TAU * i / n + .3
            e = r * (.5 + .07 * math.sin(i * 3.1))
            s.ball(x + math.cos(a) * r * .6, y + math.sin(a) * r * .6, z + r * (.18 * math.sin(i * 2.3) - .16), (e, e, e * squash), rgb(c) * (.92 + .06 * (i % 3)), 11)
        s.ball(x + r * .1, y - r * .05, z + r * .5, (r * .56, r * .56, r * .46), rgb(c) * 1.05, 11)
        return s

    def fence(s, points, c='#fffaf0', h=.24, step_=.115):
        for (x0, y0), (x1, y1) in zip(points, points[1:]):
            long = math.hypot(x1 - x0, y1 - y0)
            n = max(1, round(long / step_))
            turn = math.atan2(y1 - y0, x1 - x0)
            with s.at(x0, y0, 0, turn):
                for i in range(n + 1):
                    s.box(long * i / n, 0, 0, .05, .022, h * (1 + .06 * (i % 2)), c, .02)
                for z in (.33, .7):
                    s.box(long / 2, .014, h * z, long, .014, .026, c, .006)
        return s

    def pot(s, x, y, c=BRICK, r=.07, bloom=PINK):
        s.turned(x, y, 0, [(r * .62, 0), (r * .95, r * 1.25), (r * 1.1, r * 1.3), (r * 1.1, r * 1.6), (r * .8, r * 1.55)], c, 10)
        s.ball(x, y, r * 2.05, r * 1.0, LEAF, 8)
        if bloom:
            for i in range(4):
                a = i * 1.7
                s.ball(x + math.cos(a) * r * .6, y + math.sin(a) * r * .6 - r * .25, r * 2.55, r * .42, bloom, 6)
        return s

    def paw(s, x, z, r, c, y=0.):
        with s.at(x, y, z):
            s.ball(0, 0, -r * .15, (r * .55, .012, r * .45), c, 8)
            for i, a in enumerate((-.75, -.26, .26, .75)):
                s.ball(math.sin(a) * r * .8, 0, math.cos(a) * r * .72 - .1 * r, (r * .2, .012, r * .24), c, 6)
        return s

    def sign(s, x, y, z, icon, c=CREAM, r=.13, arm=.2):
        """A round board that hangs from the wall and shows what the shop sells."""
        with s.at(x, y, z):
            s.rod([(0, 0, 0), (0, -arm, .02), (0, -arm * 1.7, 0)], .012, OAK, 5, 1)
            with s.at(0, -arm, -r - .03, PI / 2 * .0):
                s.plate([(math.cos(q) * r, math.sin(q) * r) for q in np.linspace(0, TAU, 17)[:-1]], .03, c, .01)
                s.rod([(math.cos(q) * r, -.015, math.sin(q) * r) for q in np.linspace(0, TAU, 17)], .012, OAK, 5, 0)
                with s.at(0, -.034, 0, size=r / .13):
                    icon(s)
        return s

    def around(s, centre, ways, far=9.):
        """Where lines from outside towards a point first touch what is there, in the way of `ways`."""
        V, T, k = [], [], 0
        for v, f, *_ in s.parts:
            V.append(v), T.append(f + k)
            k += len(v)
        tree = BVHTree.FromPolygons([tuple(p) for p in np.concatenate(V)], [tuple(int(i) for i in t) for t in np.concatenate(T)])
        out = []
        for w in ways:
            w = Vector(w).normalized()
            hit = tree.ray_cast(Vector(centre) + w * far, -w, far)
            if hit[0] is not None:
                out.append(tuple(hit[0]))
        return out

    # ---- finishing
    def shade(s, rays=40, far=.9, ground=True):
        """Soft darkness where walls, roofs and ground come close together."""
        k, V, T, N, C, U, G = 0, [], [], [], [], [], []
        for v, f, n, c, u, g in s.parts:
            V.append(v), T.append(f + k), N.append(n), C.append(c), U.append(u), G.append(g)
            k += len(v)
        v, f, n, c, u, g = np.concatenate(V), np.concatenate(T), np.concatenate(N), np.concatenate(C), np.concatenate(U), np.concatenate(G)
        tri, pts = f, v
        if ground:
            e = 9.
            pts = np.concatenate([v, [(-e, -e, -.001), (e, -e, -.001), (e, e, -.001), (-e, e, -.001)]])
            tri = np.concatenate([f, [(k, k + 1, k + 2), (k, k + 2, k + 3)]])
        tree = BVHTree.FromPolygons([tuple(p) for p in pts], [tuple(int(i) for i in t) for t in tri])
        r = np.random.default_rng(3)
        z = r.uniform(0, 1, rays) ** .5
        a = np.arange(rays) * 2.39996
        d0 = np.stack([np.cos(a) * np.sqrt(1 - z * z), np.sin(a) * np.sqrt(1 - z * z), z], 1)
        side = unit(np.cross(n, np.where(np.abs(n[:, 2:3]) < .9, A(0, 0, 1)[None], A(1, 0, 0)[None])))
        other = np.cross(n, side)
        # Points that share a place and a direction share their shade, so nothing is cast twice.
        key = np.unique(np.round(np.concatenate([v * 200, n * 6], 1)).astype(int), axis=0, return_index=True, return_inverse=True)
        open_ = np.empty(len(key[1]))
        for q, i in enumerate(key[1]):
            if g[i] > .97:
                open_[q] = 1
                continue
            o = Vector(v[i] + n[i] * .006)
            m = d0[:, :1] * side[i] + d0[:, 1:2] * other[i] + d0[:, 2:] * n[i]
            hit = 0.
            for w in m:
                h = tree.ray_cast(o, Vector(w), far)
                if h[0] is not None:
                    hit += 1 - (h[3] / far) ** 1.2 * .8
            open_[q] = 1 - hit / rays
        light = open_[key[2].ravel()][:, None]
        dark = A(.64, .53, .6)
        c = c * (dark + (1 - dark) * np.clip(light * 1.12, 0, 1) ** .9)
        return v, f, n, np.clip(c, 0, 1), u, g

    def build(s, name, rays=None):
        v, f, n, c, u, g = s.shade(rays or fine(40, 20))
        return mesh(name, v, f, c, n, u, g)


# ---- what the signs show
def bread(k):
    k.ball(0, 0, 0, (.085, .02, .05), '#d99a5b', 10)
    for i in (-1, 0, 1):
        k.rod([(i * .04 - .012, -.02, .025), (i * .04 + .012, -.02, -.02)], .007, '#fbe3b8', 5, 1)


def cup(k):
    k.ball(0, 0, -.015, (.06, .02, .055), '#ffffff', 10).box(0, 0, .02, .125, .03, .03, '#8a5a44', .01).rod([(.055, -.01, .015), (.09, -.01, -.0), (.055, -.01, -.04)], .009, '#ffffff', 5, 0)
    for i in (-1, 1):
        k.rod([(i * .025, -.01, .055), (i * .025 + .012, -.01, .075), (i * .025, -.01, .095)], .006, '#d8c6b8', 5, 1)


def bloom(k, c=BERRY):
    for i in range(6):
        k.ball(math.cos(i * TAU / 6) * .048, 0, math.sin(i * TAU / 6) * .048, (.033, .016, .033), c, 8)
    k.ball(0, -.012, 0, (.028, .016, .028), BUTTER, 8)


def tome(k):
    for g in (1, -1):
        k.box(g * .036, 0, -.05, .068, .02, .095, '#ffffff', .008)
    k.box(0, .008, -.056, .16, .012, .105, BERRY, .005)


def pencil(k):
    with k.at(0, 0, 0, lean=.7):
        k.box(0, 0, -.06, .034, .02, .1, BUTTER, .006).box(0, 0, -.08, .036, .022, .022, PINK, .008)
        k.plate([(-.017, .04), (.017, .04), (0, .08)], .012, '#8a6a55', .003)


def scoop(k):
    k.plate([(-.042, 0), (.042, 0), (0, -.095)], .02, '#e8b878', .006).ball(0, -.006, .026, (.052, .022, .048), PINK, 10)


def leafy_icon(k):
    k.ball(-.022, 0, .02, (.045, .014, .032), LEAF, 8).ball(.032, 0, -.0, (.04, .014, .028), GRASS, 8).rod([(0, 0, -.075), (0, 0, .01)], .008, '#6fa35c', 5, 1)
