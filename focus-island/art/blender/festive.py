"""What the festivals bring (src/seasons.json), the umbrellas for rain, and what falls and flies on those days.

White paint and cloth take the colour someone picks, as in goods.py. Every face here is a friendly one."""
from kit import *
from goods import WHITE, PLANK, book, disc, heart, ring, star

PINE, SNOW, RED, GOLD, NIGHT = '#8ccfa4', '#fdfdff', '#ec7f88', '#f7cd6b', '#8f83c9'


# ---- pieces used more than once
def bow(k, x, y, z, w, c=TINT, turn=0., tip=0., **o):
    o.setdefault('tint', c == TINT)
    with k.at(x, y, z, turn, tip=tip):
        for g in (1, -1):
            with k.at(g * w * .27, 0, w * .1, lean=-g * .35):
                k.ball(0, 0, 0, (w * .27, w * .12, w * .19), c, 12, **o)
            k.rod([(0, 0, 0), (g * w * .14, -w * .05, -w * .12), (g * w * .3, -w * .03, -w * .3)], [w * .05, w * .07, w * .08], c, 7, 1, **o)
        k.ball(0, -w * .04, w * .04, (w * .1, w * .1, w * .1), c, 9, **o)
    return k


def gift(k, x, y, z, w, d, h, c=TINT, band=BUTTER, turn=0., knot=True):
    with k.at(x, y, z, turn):
        t = dict(tint=c == TINT)
        k.box(0, 0, 0, w, d, h * .8, c, .03, **t).box(0, 0, h * .76, w * 1.07, d * 1.07, h * .24, c, .028, **t)
        k.box(0, 0, -.002, w * .17, d * 1.09, h * 1.012, band, .012).box(0, 0, -.002, w * 1.09, d * .17, h * 1.012, band, .012)
        if knot:
            bow(k, 0, 0, h + .02, w * .62, band)
    return k


def swirl(k, points, r, tones, turns=5., sides=14, share=.5, **o):
    """A string in two colours that wind around it."""
    v, f, n = tube(points, r, fine(sides, 7), 3)
    s = fine(sides, 7)
    m = len(points)
    i, j = np.repeat(np.arange(m), s) / (m - 1), np.tile(np.arange(s), m) / s
    on = np.concatenate([((i * turns + j) % 1) < share, [True, True]])
    return k.put(v, f, n, np.where(on[:, None], rgb(tones[0]), rgb(tones[1])), **o)


def smooth(points, n=60):
    """More points along the same bends."""
    p = np.asarray(points, F)
    t, u = np.linspace(0, 1, len(p)), np.linspace(0, 1, n)
    q = np.stack([np.interp(u, t, p[:, i]) for i in range(3)], 1)
    for _ in range(max(2, n // 9)):
        q[1:-1] = (q[:-2] + 2 * q[1:-1] + q[2:]) / 4
    return q


def canopy(k, r, h, tones=(TINT, WHITE), n=8, z=0., thick=.02):
    """The cloth of an umbrella: ribs that hold it, and a rim that hangs between them."""
    m, rows = fine(8, 4), fine(9, 5)
    for i in range(n):
        a0 = TAU * i / n
        u, t = np.meshgrid(np.linspace(0, 1, m + 1), np.linspace(0, 1, rows + 1), indexing='ij')
        u, t = u.ravel(), t.ravel()
        a, sag = a0 + u * TAU / n, np.sin(PI * u)
        e = r * np.sin(t * PI / 2 * .98) * (1 - .06 * sag * t)
        v = np.stack([np.cos(a) * e, np.sin(a) * e, z + h * np.cos(t * PI / 2 * .98) - .05 * r * sag * t ** 2 - .1 * r * t ** 6 * (1 - .6 * sag)], 1)
        out = unit(np.stack([np.cos(a) * np.sin(t * PI / 2) * h, np.sin(a) * np.sin(t * PI / 2) * h, np.cos(t * PI / 2) * r + .05], 1))
        p, q = np.meshgrid(np.arange(m), np.arange(rows), indexing='ij')
        p = (p * (rows + 1) + q).ravel()
        f = np.concatenate([np.stack([p, p + rows + 1, p + rows + 2], 1), np.stack([p, p + rows + 2, p + 1], 1)])
        c = tones[i % len(tones)]
        k.put(v, f, out, c, tint=c == TINT).put(v - out * thick, f, -out, rgb(c) * .8, tint=c == TINT)
        edge = np.linspace(0, TAU / n, m + 1) + a0
        s = np.sin(PI * np.linspace(0, 1, m + 1))
        k.rod(np.stack([np.cos(edge) * r * (1 - .06 * s), np.sin(edge) * r * (1 - .06 * s), z + h * math.cos(PI / 2 * .98) - .05 * r * s - .1 * r * (1 - .6 * s)], 1), thick * .85, WHITE, 6, 0)
    return k.ball(0, 0, z + h + .02, (.045, .045, .06), WHITE, 9)


def pumpkin(k, x, y, z, r, c='#f6a65b', face=0, turn=0., ribs=9):
    with k.at(x, y, z, turn):
        v, f, n = ball((0, 0, 0), (1, 1, 1), None, fine(36, 14), fine(16, 8))
        a = np.arctan2(v[:, 1], v[:, 0])
        flat_ = np.hypot(v[:, 0], v[:, 1])
        deep = np.abs(np.sin(a * ribs / 2)) ** .55
        e = 1 - .13 * (1 - deep) * flat_
        p = v * A(r, r, r * .78) * e[:, None]
        p[:, 2] -= .16 * r * np.exp(-(flat_ / .28) ** 2) * np.sign(v[:, 2])
        k.put(p + A(0, 0, r * .74), f, n, rgb(c) * (.82 + .2 * deep * np.minimum(1, flat_ * 1.6 + .2))[:, None])
        k.rod([(0, 0, r * 1.3), (.02 * r, 0, r * 1.5), (.16 * r, 0, r * 1.68)], [r * .15, r * .1, r * .08], '#8fae62', 8, 1)
        if face:
            on = lambda px, pz, lift=.02: (px * r, -r * math.sqrt(max(0, 1 - px ** 2 - ((pz - .74) / .8) ** 2)) * .985 - lift * r, pz * r)
            lit = dict(glow=1.)
            for g in (1, -1):
                k.ball(*on(g * .33, .92), (r * .105, r * .05, r * .145), '#ffdf86', 10, **lit)
                k.ball(*on(g * .56, .66, .0), (r * .12, r * .05, r * .075), '#f78f7f', 8)
            t = np.linspace(-1, 1, 11)
            k.rod([on(.3 * q, .6 + (.15 if face == 1 else .1) * q * q - .04) for q in t], r * .055, '#ffdf86', 7, 2, **lit)
            if face == 2:
                k.ball(*on(.1, .555, .04), (r * .055, r * .04, r * .05), '#fff6dc', 7)
    return k


def rose(k, x, y, z, r, c=PINK, **o):
    k.ball(x, y, z, r, c, 10, **o)
    for i in range(5):
        a = i * TAU / 5
        k.ball(x + math.cos(a) * r * .55, y + math.sin(a) * r * .55, z - r * .12, (r * .62, r * .62, r * .7), rgb(c) * (.9 + .05 * (i % 2)), 9, **o)
    t = np.linspace(0, TAU * 1.6, 15)
    return k.rod(np.stack([x + np.cos(t) * r * (.1 + .09 * t / 2), y + np.sin(t) * r * (.1 + .09 * t / 2), np.full(15, z + r * .93) - .05 * r * t / 3], 1), r * .075, rgb(c) * .72, 5, 1, **o)


leaf = lambda w: [(0, -.52 * w), (.1 * w, -.3 * w), (.42 * w, -.24 * w), (.3 * w, -.02 * w), (.5 * w, .2 * w), (.2 * w, .22 * w), (0, .55 * w), (-.2 * w, .22 * w), (-.5 * w, .2 * w), (-.3 * w, -.02 * w), (-.42 * w, -.24 * w), (-.1 * w, -.3 * w)]


# ---- Christmas
def xmastree():
    k = Kit(501)
    k.turned(0, 0, 0, [(.24, 0), (.27, .05), (.25, .22), (.2, .23)], BRICK, 18).turned(0, 0, .1, [(.262, 0), (.27, .02), (.262, .05)], WHITE, 18).rod([(0, 0, .1), (0, 0, .5)], .085, OAK, 9, 0)
    layers = ((.36, .66, .62), (.74, .53, .56), (1.1, .4, .5), (1.42, .26, .42))
    for i, (z, r, h) in enumerate(layers):
        k.cone(0, 0, z, r, h, PINE if i % 2 else '#9ad8ad', rows=4, size=.17, tip=PINE)
        for j in range(round(r * 17)):  # a little snow along the edge
            a = TAU * j / round(r * 17) + i
            k.ball(math.cos(a) * r * 1.0, math.sin(a) * r * 1.0, z + .012, (.055, .055, .032), SNOW, 7)
    # Lights wind round it, with glass balls between them.
    t = np.linspace(0, 1, 44)
    far = np.interp(.42 + t * 1.3, [.36, .72, .74, 1.08, 1.1, 1.4, 1.42, 1.8], [.68, .4, .56, .3, .43, .17, .29, .06])
    a = t * TAU * 4.2
    p = np.stack([np.cos(a) * far, np.sin(a) * far, .45 + t * 1.28], 1)
    for i in range(0, 44, 2):
        k.ball(*p[i], .034, ('#ffe08a', '#ffb3bd', '#a9dcff')[(i // 2) % 3], 7, glow=1.)
        if i % 4 == 0 and i < 40:
            q = p[i + 1]
            k.ball(q[0] * 1.03, q[1] * 1.03, q[2] - .05, .062, TINT if i % 8 else GOLD, 11, gloss=.6, tint=bool(i % 8))
    with k.at(0, 0, 1.98):
        k.plate(star(.19, .5), .035, '#ffe08a', .014, back=True, glow=1.)
        with k.at(0, 0, 0, PI):
            k.plate(star(.19, .5), .035, '#ffe08a', .014, glow=1.)
    return k


def presents():
    k = Kit(502)
    gift(k, -.22, .12, 0, .56, .5, .44, TINT, GOLD, .15)
    gift(k, .36, -.02, 0, .4, .38, .3, MINT, RED, -.35)
    gift(k, -.1, -.38, 0, .3, .28, .22, BUTTER, BLUE, .5)
    gift(k, .32, -.02, .33, .24, .22, .18, LAV, WHITE, .2)
    return k


def candycane():
    k = Kit(503)
    k.ball(0, 0, 0, (.42, .3, .1), SNOW, 16).ball(.18, -.08, .02, (.24, .2, .09), SNOW, 13)
    for g, high, back, tones in ((1, 1.12, .05, (RED, WHITE)), (-1, .92, -.06, (WHITE, MINT))):
        with k.at(-g * .12, back, .02, lean=g * .16):
            r = .15
            a = np.linspace(0, PI * 1.05, 12)
            line_ = [(0, 0, z) for z in np.linspace(0, high - r, 10)] + [(g * (r - math.cos(q) * r), 0, high - r + math.sin(q) * r) for q in a[1:]]
            swirl(k, smooth(line_, 70), .062, tones, 7. * high, gloss=.55)
    return bow(k, 0, -.12, .42, .4)


def snowman():
    k = Kit(504)
    k.ball(0, 0, .02, (.52, .46, .08), SNOW, 18).ball(0, 0, .34, (.4, .38, .35), SNOW, 20).ball(0, -.01, .88, (.31, .3, .29), SNOW, 20)
    for g in (1, -1):
        k.ball(g * .105, -.275, .93, (.032, .02, .04), '#4a3f4c', 9).ball(g * .097, -.294, .945, .009, '#ffffff', 5)
        k.ball(g * .185, -.235, .845, (.05, .02, .03), '#f9b7bf', 8)
        k.rod([(g * .33, -.02, .5), (g * .52, -.06, .66), (g * .6, -.1, .8)], [.026, .02, .014], OAK, 6, 1).rod([(g * .52, -.06, .66), (g * .66, -.06, .68)], [.016, .011], OAK, 5, 1)
    k.rod([(0, -.28, .88), (0, -.42, .865)], [.042, .012], '#f6a25c', 9, 1)
    t = np.linspace(-1, 1, 9)
    k.rod([(.075 * q, -.292 + .015 * q * q, .8 + .022 * q * q) for q in t], .0085, '#4a3f4c', 5, 1)
    for z in (.5, .36):
        k.ball(0, -.37 + (.5 - z) * -.06, z, .03, '#5a4c5c', 8)
    # Scarf and hat in the colour someone picks.
    a = np.linspace(0, TAU, 25)
    k.rod(np.stack([np.cos(a) * .25, np.sin(a) * .24, .645 + .02 * np.cos(a)], 1), .068, TINT, 10, 0, tint=True)
    with k.at(.15, -.25, .6, .1, lean=-.1):
        k.box(0, 0, -.28, .13, .05, .3, TINT, .02, tint=True).box(0, -.004, -.21, .134, .052, .04, WHITE, .012)
    with k.at(.05, .02, 1.1, lean=.16):
        k.turned(0, 0, 0, [(.0, .0), (.25, .0), (.27, .02), (.25, .04), (.17, .045), (.165, .24), (.15, .265), (0, .27)], '#6e6484', 20).turned(0, 0, .05, [(.17, 0), (.178, .02), (.172, .055)], TINT, 20, tint=True)
        k.ball(.12, -.13, .085, .035, '#8ccfa4', 7).ball(.155, -.1, .075, .02, RED, 6)
    return k


# ---- New Year
def lanternrow():
    k = Kit(511)
    for g in (1, -1):
        k.rod([(g * .86, 0, -.05), (g * .82, 0, 1.42)], .05, OAK, 9, 1).ball(g * .86, 0, .03, (.13, .12, .07), STONE, 10)
    k.rod(smooth([(-1.02, 0, 1.44), (-.8, 0, 1.38), (0, 0, 1.34), (.8, 0, 1.38), (1.02, 0, 1.44)], 24), .048, OAK, 9, 1)
    for i, x in enumerate((-.5, 0, .5)):
        with k.at(x, 0, .94 - .04 * (i % 2)):
            c = TINT if i % 2 == 0 else GOLD
            z = np.linspace(-1, 1, fine(17, 9))
            body = [(.17 * math.sqrt(max(.12, 1 - q * q * .86)) * (1 + .025 * (j % 2)), q * .17) for j, q in enumerate(z)]
            k.rod([(0, 0, .17), (0, 0, .42)], .011, OAK, 5, 0)
            k.turned(0, 0, 0, body, c, 18, tint=c == TINT, glow=0.).turned(0, 0, .15, [(.085, 0), (.09, .015), (.085, .05), (0, .05)], GOLD, 14, gloss=.5).turned(0, 0, -.2, [(0, 0), (.085, 0), (.09, .035), (.085, .05)], GOLD, 14, gloss=.5)
            k.ball(0, 0, -.2, (.07, .07, .03), '#ffe6a8', 9, glow=1.)
            for q in range(5):
                k.rod([(math.cos(q * TAU / 5) * .025, math.sin(q * TAU / 5) * .025, -.2), (math.cos(q * TAU / 5) * .035, math.sin(q * TAU / 5) * .035, -.37)], .012, RED, 5, 1)
    for g in (1, -1):
        k.leafy(g * .86, -.02, 1.5, .1, PINE, 5)
        k.blooms([(g * .86 + .05, -.1, 1.52), (g * .86 - .06, -.09, 1.47)], .045, (RED, WHITE))
    return k


def popper():
    k = Kit(512)
    r = np.random.default_rng(6)
    with k.at(-.2, .05, .1, lean=.62):
        n = fine(26, 10)
        z = np.linspace(0, .62, n)
        for i in range(6):  # stripes around the cone
            lo, hi = i / 6 * .62, (i + 1) / 6 * .62
            k.turned(0, 0, 0, [(.045 + .32 * lo, lo), (.045 + .32 * hi, hi)], TINT if i % 2 == 0 else WHITE, 24, tint=i % 2 == 0)
        k.turned(0, 0, .6, [(.24, 0), (.262, .015), (.25, .04), (.2, .035), (0, -.03)], GOLD, 24, gloss=.4).ball(0, 0, -.02, .06, GOLD, 10, gloss=.4)
        for i, c in enumerate((PINK, BLUE, BUTTER, MINT, LAV)):
            a = i * TAU / 5 + .4
            t = np.linspace(0, 1, 30)
            w = .05 * t ** .5
            k.rod(np.stack([math.cos(a) * .34 * t + np.cos(t * 21 + i) * w, math.sin(a) * .34 * t + np.sin(t * 21 + i) * w, .6 + .62 * t - .22 * t * t], 1), .017, c, 6, 2)
        for i in range(fine(30, 14)):
            a, e, h = r.uniform(0, TAU), r.uniform(.05, .5), r.uniform(.74, 1.3)
            with k.at(math.cos(a) * e, math.sin(a) * e, h, r.uniform(0, 6), tip=r.uniform(0, 3)):
                c = (PINK, BLUE, BUTTER, MINT, LAV, RED)[i % 6]
                k.ball(0, 0, 0, (.032, .032, .009), c, 7) if i % 2 else k.box(0, 0, 0, .05, .036, .012, c, .004)
    with k.at(.32, -.28, 0, .4):
        gift(k, 0, 0, 0, .26, .24, .2, WHITE, RED)
    return k


# ---- Valentine
def heartarch():
    k = Kit(521)
    a = np.linspace(.05, TAU - .05, 400)
    x = .9 * np.sin(a) ** 3
    z = 1.0 + .057 * (13 * np.cos(a) - 5 * np.cos(2 * a) - 2 * np.cos(3 * a) - np.cos(4 * a))
    # The point of the heart is open, so it stands on two feet. The bushes are evenly spaced.
    far = np.concatenate([[0], np.cumsum(np.hypot(np.diff(x), np.diff(z)))])
    q = np.linspace(0, far[-1], fine(42, 24))
    x, z = np.interp(q, far, x), np.interp(q, far, z)
    for i in range(len(q)):
        if z[i] < .26:
            continue
        e = .148 + .014 * math.sin(i * 2.7)
        k.ball(x[i], .02 * math.sin(i * 1.9), z[i], (e, e * .9, e), rgb(LEAF) * (.93 + .06 * (i % 3)), 10)
        if i % 2 == 0:
            for side in (-1, 1):
                rose(k, x[i] + .02 * math.sin(i), side * .115, z[i] + .02 * math.cos(i * 1.3), .088 + .012 * (i % 3), TINT if i % 4 == 0 else WHITE if i % 3 else '#f9a9b8', tint=i % 4 == 0)
    for g in (1, -1):
        k.rod([(g * .3, 0, -.06), (g * .3, 0, .34)], .05, WHITE, 9, 1).ball(g * .31, 0, .17, (.19, .16, .17), LEAF, 11)
        rose(k, g * .27, -.13, .22, .085, TINT, tint=True)
        rose(k, g * .42, -.09, .17, .06, WHITE)
    return bow(k, 0, -.15, 1.3, .42, RED)


def full(w, n=36):
    """A round heart whose points go once around, seen from its own middle."""
    a = np.arange(n) * TAU / n + TAU / n / 2
    x, z = 16 * np.sin(a) ** 3, 13 * np.cos(a) - 5 * np.cos(2 * a) - 2 * np.cos(3 * a) - np.cos(4 * a)
    p = np.stack([x, z + 1.5], 1) * w / 32
    for _ in range(2):  # soft corners
        p = (np.roll(p, 1, 0) + 2 * p + np.roll(p, -1, 0)) / 4
    return p


def chocobox():
    k = Kit(522)
    with k.at(0, -.1, 0, tip=-PI / 2):
        k.plate(full(1.12), .22, TINT, .04, tint=True)
    with k.at(0, -.1, .215, tip=-PI / 2):
        k.plate(full(1.0), .012, '#fff3ea', .005)
    r = np.random.default_rng(3)
    spots = [(-.3, .12), (-.1, .02), (.1, .02), (.3, .12), (-.22, -.1), (0, -.17), (.22, -.1), (-.11, -.29), (.11, -.29), (0, -.42), (-.28, .27), (.28, .27)]
    for i, (x, y) in enumerate(spots):
        c = ('#8a5a48', '#f5d9c0', '#6f4638', '#f3a9b4')[i % 4]
        k.turned(x, y - .06, .24, [(.085, 0), (.09, .012), (.075, .02)], WHITE, 12)
        if i % 3 == 0:
            k.ball(x, y - .06, .285, (.07, .07, .055), c, 11, gloss=.35).rod([(x - .04, y - .07, .335), (x + .04, y - .05, .335)], .009, WHITE, 5, 1)
        elif i % 3 == 1:
            k.box(x, y - .06, .248, .115, .115, .075, c, .02, gloss=.35).ball(x, y - .06, .33, .02, RED, 7)
        else:
            with k.at(x, y - .06, .25, tip=-PI / 2):
                k.plate(full(.15, 16), .08, c, .02, gloss=.35)
    # The lid leans against the back.
    with k.at(0, .52, .5, tip=-.32):
        k.plate(full(1.16), .1, TINT, .035, back=True, tint=True)
        bow(k, 0, -.13, .06, .5, WHITE)
    return k


def bouquet():
    k = Kit(523)
    k.turned(0, 0, 0, [(.2, 0), (.24, .05), (.2, .2), (.13, .34), (.16, .4), (.12, .38)], BLUE, 20, gloss=.5)
    n, rows = fine(48, 24), 6
    for size, c in ((1.08, WHITE), (1., TINT)):  # two sheets of paper folded around the stems
        a, t = np.meshgrid(np.linspace(0, TAU, n + 1), np.linspace(0, 1, rows + 1), indexing='ij')
        a, t = a.ravel(), t.ravel()
        r = (.13 + .23 * t ** .8) * (1 + (size - 1) * t) * (1 + .09 * np.sin(a * 8 + size * 9) * t)
        v = np.stack([np.cos(a) * r, np.sin(a) * r, .36 + (.36 + .03 * np.sin(a * 8 + 1)) * t * size], 1)
        out = unit(np.stack([np.cos(a), np.sin(a), np.full(len(a), -.55)], 1))
        i, j = np.meshgrid(np.arange(n), np.arange(rows), indexing='ij')
        i = (i * (rows + 1) + j).ravel()
        f = np.concatenate([np.stack([i, i + rows + 1, i + rows + 2], 1), np.stack([i, i + rows + 2, i + 1], 1)])
        k.put(v, f, out, c, tint=c == TINT).put(v - out * .008, f, -out, rgb(c) * .93, tint=c == TINT)
    for i in range(13):
        a, e = i * 2.4, .085 * math.sqrt(i)
        rose(k, math.cos(a) * e, math.sin(a) * e, .94 - e * e * 1.5, .105, ('#f08a97', '#f9b8c4', '#fff1ee', '#ef9fae')[i % 4])
    for i in range(9):
        a = i * TAU / 9 + .2
        k.ball(math.cos(a) * .35, math.sin(a) * .35, .74, (.1, .1, .05), LEAF, 8).ball(math.cos(a + .3) * .33, math.sin(a + .3) * .33, .86, .028, '#ffffff', 6)
    return bow(k, 0, -.21, .43, .4, RED)


# ---- cherry blossom time
def hanami():
    k = Kit(531)
    k.box(0, 0, 0, 1.75, 1.2, .035, TINT, .015, tint=True)
    for y in (-.5, .5):
        k.box(0, y, .003, 1.75, .06, .036, WHITE, .006)
    with k.at(-.35, .12, .035, .12):  # a lunch box in two layers
        k.box(0, 0, 0, .5, .38, .13, '#b6605f', .025).box(0, 0, .115, .46, .34, .03, '#8f4a4d', .01)
        for i in range(3):
            k.ball(-.15 + .15 * i, .08, .15, (.065, .06, .055), WHITE, 10).box(-.15 + .15 * i, .035, .1, .05, .025, .06, '#4d5a55', .006)
            k.ball(-.15 + .15 * i, -.08, .15, (.06, .055, .045), ('#f7a08d', '#a8d48c', '#f8d56f')[i], 9)
    for i in range(3):  # sweet dumplings on sticks
        with k.at(.22 + i * .13, .02 + .05 * i, .06, .35):
            k.rod([(0, -.24, .02), (0, .2, .02)], .009, PLANK, 5, 0)
            for j, c in enumerate(('#a9d694', WHITE, '#f8b4c2')):
                k.ball(0, -.02 + j * .092, .03, .05, c, 10, gloss=.15)
    k.box(.35, .06, .035, .52, .52, .02, '#b6605f', .008)
    with k.at(-.62, -.34, .035):
        k.turned(0, 0, 0, [(.08, 0), (.13, .05), (.12, .13), (.06, .17), (.05, .165)], '#8fbfa4', 16, gloss=.35).ball(0, 0, .19, .025, '#6f9f86', 7).rod([(.11, 0, .07), (.2, 0, .13)], [.025, .015], '#8fbfa4', 7, 1)
        k.rod([(-.09, 0, .13), (-.05, 0, .27), (.05, 0, .27), (.09, 0, .13)], .01, OAK, 5, 1)
    for x, y in ((.02, -.36), (.2, -.42)):
        k.turned(x, y, .035, [(.035, 0), (.05, .06), (.043, .055), (0, .045)], '#dff0e4', 12, gloss=.3)
    r = np.random.default_rng(8)
    for i in range(fine(22, 10)):
        x, y = r.uniform(-.84, .84), r.uniform(-.56, .56)
        if abs(x + .35) > .3 or abs(y - .12) > .25:
            k.ball(x, y, .042, (.03, .022, .005), ('#f9bccb', '#fddde4')[i % 2], 6)
    return k


def paperlamp():
    k = Kit(532)
    k.turned(0, 0, 0, [(.2, 0), (.22, .03), (.19, .06), (.05, .07), (.035, .12), (.035, .62), (.12, .66), (.13, .69), (0, .7)], '#a35d5b', 16)
    six = np.arange(7) * TAU / 6 + TAU / 12
    lo, hi, z0, z1 = .15, .22, .69, 1.05
    for i in range(6):
        a, b = six[i], six[i + 1]
        p = [A(math.cos(q) * r, math.sin(q) * r, z) for q, r, z in ((a, lo, z0), (b, lo, z0), (b, hi, z1), (a, hi, z1))]
        n = unit(np.cross(p[1] - p[0], p[3] - p[0])[None])[0]
        c = (p[0] + p[1] + p[2] + p[3]) / 4
        n = n if n @ (c * A(1, 1, 0)) > 0 else -n
        k.put(p, [(0, 1, 2), (0, 2, 3)], np.tile(n, (4, 1)), '#ffeef0', glow=1.)
        k.rod([p[0], p[3]], .014, '#a35d5b', 6, 0).rod([p[3], p[2]], .016, '#a35d5b', 6, 0).rod([p[0], p[1]], .014, '#a35d5b', 6, 0)
        # One blossom painted on each side.
        u, w = unit((p[1] - p[0])[None])[0], unit((p[3] - p[0])[None])[0]
        for j in range(5):
            q = c + n * .008 + (u * math.cos(j * TAU / 5) + w * math.sin(j * TAU / 5)) * .04 + w * .02 * (-1) ** i
            k.ball(*q, .026, TINT, 6, tint=True)
    k.turned(0, 0, 1.05, [(.28, 0), (.27, .03), (.14, .11), (.04, .17), (0, .175)], TINT, 6 if FINE[0] else 12, tint=True).ball(0, 0, 1.24, .03, GOLD, 8, gloss=.5)
    with k.at(.17, -.12, 1.06):
        k.ball(0, 0, 0, (.07, .05, .03), LEAF, 7)
        for i in range(5):
            k.ball(.03 + math.cos(i * TAU / 5) * .035, -.04 + math.sin(i * TAU / 5) * .035, .03, .026, '#fbbccb', 6)
    return k


# ---- summer by the sea
def parasol():
    k = Kit(541)
    with k.at(-.28, .2, -.05, lean=.16):
        k.rod([(0, 0, 0), (0, 0, 1.62)], .03, WHITE, 8, 1)
        canopy(k, .86, .34, z=1.28)
    k.ball(-.28, .2, 0, (.2, .18, .07), '#f7e3b5', 12)
    with k.at(.12, -.2, 0, .1):
        k.box(0, 0, 0, .56, 1.0, .03, TINT, .012, tint=True)
        for i in range(4):
            k.box(0, -.36 + .24 * i, .003, .562, .07, .03, WHITE, .006)
        k.ball(0, .4, .07, (.2, .1, .06), BUTTER, 12)
    r = .17
    with k.at(.6, .22, r):  # a ball in six colours
        v, f, n = ball((0, 0, 0), (r,) * 3, None, fine(24, 12), fine(14, 8))
        i = (np.floor((np.arctan2(v[:, 1], v[:, 0]) / TAU + .5) * 6 - 1e-6)).astype(int) % 6
        k.put(v @ np.array([[1, 0, 0], [0, .82, .57], [0, -.57, .82]]), f, n @ np.array([[1, 0, 0], [0, .82, .57], [0, -.57, .82]]), np.array([rgb(c) for c in (RED, WHITE, BLUE, WHITE, BUTTER, WHITE)])[i], gloss=.35)
    return k


def melon():
    k = Kit(542)
    rind, inner = '#7cc07a', '#f58089'
    with k.at(-.14, .14, .33, .3, tip=-.35):
        a = np.linspace(-PI / 2, 0, 9)
        v = lambda p: rgb(rind) * (1 - .24 * (np.abs(np.sin(np.arctan2(p[:, 1], p[:, 0]) * 6)) > .72))[:, None]
        k.turned(0, 0, 0, [(math.cos(q) * .36, math.sin(q) * .34) for q in a], v, 36, gloss=.3)
        k.turned(0, 0, 0, [(.36, 0), (.335, .008), (.33, .009)], '#e8f6cf', 36).turned(0, 0, .009, [(.33, 0), (.31, .004), (0, .012)], inner, 36, gloss=.25)
        for i in range(14):
            q, e = i * 2.4, .06 + .06 * math.sqrt(i)
            k.ball(math.cos(q) * e, math.sin(q) * e, .02, (.013, .02, .006), '#5a4148', 6)
    for x, y, t, s in ((.36, -.12, -.3, 1.), (.02, -.4, .25, .86)):
        with k.at(x, y, .02, t, s, tip=-.12):
            half = lambda r, n=15: [(math.cos(q) * r, .27 - math.sin(q) * r) for q in np.linspace(0, PI, n)]
            k.plate(half(.27), .1, rind, .012, back=True)
            with k.at(0, -.004, 0):
                k.plate(half(.245), .1, '#eaf7d4', .01)
            with k.at(0, -.009, 0):
                k.plate(half(.22), .1, inner, .012, gloss=.25)
            for i, (px, pz) in enumerate(((-.1, .2), (.0, .17), (.1, .2), (-.05, .11), (.06, .1))):
                k.ball(px, -.111, pz, (.011, .006, .017), '#5a4148', 6)
    return k


def waterbowl():
    k = Kit(543)
    silver, gold = '#dfe6f0', '#f3cf7f'
    k.turned(0, 0, 0, [(.27, 0), (.29, .03), (.2, .07), (.1, .13), (.1, .17), (.26, .25), (.36, .28), (.37, .31), (.33, .315), (0, .3)], gold, 30, gloss=.55)
    k.turned(0, 0, .3, [(.18, 0), (.29, .07), (.35, .17), (.35, .25), (.33, .27), (.32, .24), (.31, .2), (0, .2)], silver, 34, gloss=.75).turned(0, 0, .5, [(.32, 0), (0, .006)], '#a5e2ee', 30, gloss=.9)
    for i in range(16):  # a pattern pressed into the side
        a = i * TAU / 16
        k.ball(math.cos(a) * .335, math.sin(a) * .335, .44, (.032, .032, .045), rgb(silver) * .94, 7, gloss=.7)
    r = np.random.default_rng(5)
    for i in range(11):
        a, e = i * 2.4, .05 + .062 * math.sqrt(i)
        x, y = math.cos(a) * e, math.sin(a) * e
        if i % 3:
            k.ball(x, y, .512, (.045, .035, .01), ('#f7a5b3', '#fbd0d8')[i % 2], 8)
        else:
            for j in range(5):
                k.ball(x + math.cos(j * TAU / 5) * .024, y + math.sin(j * TAU / 5) * .024, .517, (.02, .02, .012), '#ffffff', 6)
            k.ball(x, y, .525, .013, BUTTER, 5)
    # A string of jasmine over the edge.
    t = np.linspace(-1, 1, 25)
    for i, q in enumerate(t):
        a = -PI / 2 + q * .75
        k.ball(math.cos(a) * .375, math.sin(a) * .375, .52 - .24 * (1 - q * q), .032, '#fffdf4', 7)
    k.ball(0, -.385, .24, .05, '#f0909b', 9).rod([(0, -.385, .22), (0, -.39, .06)], [.02, .034], '#fffdf4', 7, 1)
    with k.at(.44, -.18, 0, .5):  # and a small one to pour with
        k.turned(0, 0, 0, [(.05, 0), (.11, .05), (.115, .11), (.105, .115), (.095, .08), (0, .075)], TINT, 18, tint=True, gloss=.5)
    return k


def duckring():
    k = Kit(544)
    a, b = np.meshgrid(np.linspace(0, TAU, fine(33, 17)), np.linspace(0, TAU, fine(17, 9)), indexing='ij')
    n, m = a.shape
    a, b = a.ravel(), b.ravel()
    nor = np.stack([np.cos(a) * np.cos(b), np.sin(a) * np.cos(b), np.sin(b)], 1)
    v = np.stack([np.cos(a) * .4, np.sin(a) * .4, np.full(len(a), .17)], 1) + nor * A(.18, .18, .17)
    i, j = np.meshgrid(np.arange(n - 1), np.arange(m - 1), indexing='ij')
    i = (i * m + j).ravel()
    k.put(v, np.concatenate([np.stack([i, i + m, i + m + 1], 1), np.stack([i, i + m + 1, i + 1], 1)]), nor, TINT, gloss=.45, tint=True)
    with k.at(0, -.4, .26):
        k.rod([(0, .02, 0), (0, -.02, .14), (0, -.02, .24)], [.15, .12, .11], TINT, 14, 1, tint=True, gloss=.45).ball(0, -.03, .34, (.2, .19, .18), TINT, 18, tint=True, gloss=.45)
        k.ball(0, -.215, .31, (.085, .075, .03), '#f7a25e', 11, gloss=.4)
        for g in (1, -1):
            k.ball(g * .095, -.185, .385, (.028, .018, .034), '#453a42', 9, gloss=.5).ball(g * .088, -.202, .398, .009, '#ffffff', 5).ball(g * .135, -.155, .31, (.036, .02, .022), '#f9b1a4', 7)
        k.rod([(0, 0, .5), (0, .04, .56), (0, .09, .55)], [.03, .024, .012], TINT, 7, 1, tint=True, gloss=.4)
    for g in (1, -1):
        with k.at(g * .55, .06, .24, lean=-g * .5):
            k.ball(0, 0, 0, (.06, .17, .1), TINT, 11, tint=True, gloss=.45)
    return k.rod([(0, .55, .22), (0, .66, .3), (0, .68, .37)], [.09, .06, .02], TINT, 9, 1, tint=True, gloss=.45)


# ---- picnic under falling leaves
def basket():
    k = Kit(551)
    k.box(0, 0, 0, 1.5, 1.15, .03, WHITE, .012)
    for i in range(7):
        for j in range(5):
            if (i + j) % 2 == 0:
                k.box(-.63 + .21 * i, -.44 + .22 * j, .004, .2, .21, .03, TINT, .004, tint=True)
    with k.at(-.22, .14, .03, .16):
        weave = lambda p: rgb('#d9a468') * (.86 + .16 * ((np.floor(p[:, 2] / .045) + np.floor((p[:, 0] + p[:, 1]) / .075)) % 2))[:, None]
        k.box(0, 0, 0, .62, .42, .3, weave, .05, 1.08, split=fine(9, 3)).box(0, 0, .28, .7, .5, .045, '#c48d53', .02)
        k.rod(smooth([(-.34, 0, .3), (-.3, 0, .55), (0, 0, .7), (.3, 0, .55), (.34, 0, .3)], 26), .026, '#c48d53', 8, 1)
        k.ball(.0, -.06, .32, (.3, .2, .05), WHITE, 14)
        k.rod([(-.2, .06, .33), (-.12, .1, .58)], .052, '#e9b877', 9, 2).rod([(-.12, .02, .33), (0, .06, .6)], .05, '#dfa765', 9, 2)
        k.ball(.14, -.02, .38, .085, RED, 12, gloss=.3).rod([(.14, -.02, .45), (.155, -.02, .5)], .009, OAK, 5, 1).ball(.24, .07, .37, .075, '#a8d17e', 11, gloss=.3)
        k.rod([(.04, .1, .3), (.04, .1, .56)], .045, '#b56b78', 9, 1, gloss=.5).rod([(.04, .1, .55), (.04, .1, .64)], .02, '#e8c79a', 6, 1)
    with k.at(.42, -.24, .03):
        k.turned(0, 0, 0, [(.14, 0), (.16, .015), (.15, .02), (0, .012)], '#ffffff', 18, gloss=.3)
        for g in (1, -1):
            with k.at(g * .045, 0, .02, g * .2):
                k.plate([(-.09, 0), (.09, 0), (0, .13)], .05, '#fff3dc', .008, back=True)
                with k.at(0, -.052, .012):
                    k.plate([(-.07, 0), (.07, 0), (0, .02)], .004, '#a8d17e', .001)
    k.turned(.12, -.38, .03, [(.05, 0), (.065, .02), (.065, .1), (.055, .1), (0, .085)], BLUE, 13, gloss=.4)
    for x, y, t, c in ((.55, .35, .3, '#f0a05c'), (-.6, -.38, 1.2, '#e87e64'), (.6, .1, 2.2, '#f6c765')):
        with k.at(x, y, .04, t, tip=-PI / 2 + .1):
            k.plate(leaf(.16), .012, c, .003)
    return k


def leafpile():
    k = Kit(552)
    r = np.random.default_rng(12)
    k.ball(0, 0, -.02, (.6, .5, .3), '#e9955a', 16)
    tones = ('#f2a65a', '#ea8062', '#f7c866', '#d96f5a', '#f6b36c')
    for i in range(fine(74, 34)):
        a, h = r.uniform(0, TAU), r.uniform(0, 1)
        e = math.sqrt(max(0, 1 - h * h))
        with k.at(math.cos(a) * e * .62, math.sin(a) * e * .52, h * .29, r.uniform(0, 6), tip=-PI / 2 + r.uniform(-.5, .5), lean=r.uniform(-.4, .4)):
            k.plate(leaf(r.uniform(.17, .25)), .014, tones[i % 5], .004, back=True)
    for x, y in ((-.72, -.34), (.68, -.4)):
        with k.at(x, y, .02, x * 3, tip=-PI / 2):
            k.plate(leaf(.17), .014, tones[0 if x < 0 else 1], .004)
    for x, y, t in ((.42, -.46, .3), (.56, -.36, -.8)):  # two acorns
        with k.at(x, y, .07, t, lean=1.2):
            k.ball(0, 0, 0, (.05, .05, .066), '#c98f55', 10, gloss=.35).ball(0, 0, .035, (.058, .058, .035), '#8d6547', 10).rod([(0, 0, .06), (.01, 0, .095)], .009, '#8d6547', 5, 1)
    with k.at(-.42, .3, .12, lean=-.3, tip=-.12):
        k.rod([(0, 0, -.1), (0, 0, 1.0)], .024, PLANK, 7, 1).box(0, 0, 1.0, .34, .04, .05, TINT, .016, tint=True)
        for i in range(6):
            k.rod([(-.14 + .056 * i, 0, 1.04), (-.17 + .068 * i, 0, 1.18), (-.17 + .068 * i, -.04, 1.23)], .011, TINT, 5, 1, tint=True)
    return k


def scarecrow():
    k = Kit(553)
    k.ball(0, 0, 0, (.24, .22, .07), '#cfa878', 12).rod([(0, 0, 0), (0, 0, .5)], .04, OAK, 8, 0)
    k.rod([(-.52, 0, .78), (.52, 0, .78)], .03, OAK, 7, 1)
    k.box(0, 0, .36, .42, .27, .5, TINT, .09, .82, .06, tint=True)
    for g in (1, -1):
        k.rod([(g * .15, 0, .79), (g * .44, 0, .77)], [.095, .085], TINT, 11, 1, tint=True).ball(g * .45, 0, .77, (.035, .09, .09), WHITE, 9)
        for i in range(7):
            a = i * TAU / 7
            k.rod([(g * .46, math.cos(a) * .03, .77 + math.sin(a) * .03), (g * .6, math.cos(a) * .07, .76 + math.sin(a) * .07)], .011, '#f3d27c', 5, 1)
    for i in range(12):
        a = i * TAU / 12
        k.rod([(math.cos(a) * .15, math.sin(a) * .09, .37), (math.cos(a) * .19, math.sin(a) * .13, .22)], .013, '#f3d27c', 5, 1)
    k.box(.1, -.14, .47, .13, .02, .13, BUTTER, .01).box(-.11, -.135, .62, .11, .02, .11, BLUE, .01)
    for z in (.76, .56, .42):
        k.ball(0, -.15 + abs(z - .6) * .05, z, .02, WHITE, 7)
    k.ball(0, 0, 1.06, (.225, .21, .2), '#f6dfb4', 18)
    for g in (1, -1):
        k.ball(g * .08, -.195, 1.08, (.022, .014, .028), '#5a4650', 8).ball(g * .074, -.207, 1.09, .007, '#ffffff', 5).ball(g * .135, -.165, 1.015, (.036, .016, .024), '#f5a698', 8)
    t = np.linspace(-1, 1, 11)
    k.rod([(.075 * q, -.208 + .02 * q * q, .985 + .03 * q * q) for q in t], .008, '#8a6152', 5, 1)
    k.ball(0, -.215, 1.035, (.026, .02, .02), '#ef9a6b', 8)
    a = np.linspace(0, TAU, 20)
    k.rod(np.stack([np.cos(a) * .13, np.sin(a) * .12, np.full(20, .88)], 1), .045, RED, 8, 0)
    with k.at(0, .06, 1.2, size=.86, lean=.1, tip=-.42):
        straw = lambda p: rgb('#f0cf82') * (.9 + .1 * np.sin(np.hypot(p[:, 0], p[:, 1]) * 95))[:, None]
        k.turned(0, 0, 0, [(0, -.01), (.2, -.015), (.36, -.045), (.37, -.03), (.22, .01), (.175, .04), (.155, .16), (.1, .2), (0, .205)], straw, 26).turned(0, 0, .035, [(.185, 0), (.182, .045)], TINT, 24, tint=True)
        for i in range(6):
            k.ball(.12 + math.cos(i * TAU / 6) * .05, -.155, .06 + math.sin(i * TAU / 6) * .05, .026, '#ffffff', 6)
        k.ball(.12, -.175, .06, .026, '#f8cf6a', 7)
    return k


# ---- Halloween, the friendly kind
def jackos():
    k = Kit(561)
    pumpkin(k, -.24, .06, 0, .37, '#f6a55a', 1, .12)
    pumpkin(k, .36, -.06, 0, .26, '#f9bb76', 2, -.25)
    pumpkin(k, .1, -.38, 0, .16, '#fff0dc', 1, .1)
    k.rod(smooth([(-.24, .06, .5), (-.55, -.1, .3), (-.62, -.3, .04), (-.4, -.42, .02), (-.22, -.4, .05)], 26), .016, '#8fae62', 6, 1)
    for x, y in ((-.6, -.24), (-.36, -.44)):
        with k.at(x, y, .05, x * 4, tip=-PI / 2 + .3):
            k.plate(leaf(.2), .012, '#a4c777', .004)
    return bow(k, .4, -.1, .42, .24, TINT, -.2)


def ghost():
    k = Kit(562)
    n, rows = fine(40, 18), fine(16, 8)
    a, t = np.meshgrid(np.linspace(0, TAU, n + 1), np.linspace(0, 1, rows + 1), indexing='ij')
    a, t = a.ravel(), t.ravel()
    # A sheet over a round head: folds grow towards the hem.
    r = np.where(t < .42, np.sin(np.clip(t / .42, 0, 1) * PI / 2) * .29, .29 + (t - .42) * .17) * (1 + .1 * np.sin(a * 7) * np.clip((t - .5) * 2, 0, 1) ** 1.5)
    z = np.where(t < .42, .62 + np.cos(np.clip(t / .42, 0, 1) * PI / 2) * .28, .62 - (t - .42) / .58 * .6 - .035 * np.sin(a * 7 + 1) * np.clip((t - .7) * 3.3, 0, 1))
    v = np.stack([np.cos(a) * r, np.sin(a) * r, z], 1)
    nor = unit(np.stack([np.cos(a), np.sin(a), np.where(t < .42, np.cos(np.clip(t / .42, 0, 1) * PI / 2) * 1.6, .18)], 1))
    i, j = np.meshgrid(np.arange(n), np.arange(rows), indexing='ij')
    i = (i * (rows + 1) + j).ravel()
    f = np.concatenate([np.stack([i, i + rows + 1, i + rows + 2], 1), np.stack([i, i + rows + 2, i + 1], 1)])
    k.put(v, f, nor, TINT, tint=True)
    for g in (1, -1):
        k.ball(g * .095, -.272, .7, (.034, .02, .046), '#4a3f4c', 10, gloss=.4).ball(g * .086, -.29, .718, .011, '#ffffff', 6).ball(g * .165, -.24, .625, (.042, .016, .026), '#f8b3bd', 8)
        with k.at(g * .3, -.14, .44, g * .3):
            k.ball(0, 0, 0, (.085, .09, .06), TINT, 11, tint=True)
    q = np.linspace(-1, 1, 9)
    k.rod([(.045 * e, -.291 + .006 * e * e, .612 + .022 * e * e) for e in q], .008, '#4a3f4c', 5, 1)
    with k.at(-.3, -.28, .16):  # a bucket for sweets
        pumpkin(k, 0, 0, -.09, .13, '#f6a55a', 1)
        k.rod(smooth([(-.11, 0, .06), (-.08, 0, .21), (0, 0, .26), (.08, 0, .21), (.11, 0, .06)], 18), .01, '#6b5a70', 5, 1)
    with k.at(.06, .02, .88, lean=.2):
        k.turned(0, 0, 0, [(.21, 0), (.2, .02), (.12, .03), (.075, .13), (.03, .24), (0, .27)], '#8b7ac2', 20).turned(0, 0, .03, [(.122, 0), (.112, .04)], GOLD, 18)
    return k


def cauldron():
    k = Kit(563)
    pot, goo = '#6d6288', '#b4eea0'
    for i in range(3):
        a = i * TAU / 3 + .5
        k.rod([(math.cos(a) * .24, math.sin(a) * .24, .2), (math.cos(a) * .32, math.sin(a) * .32, -.02)], [.045, .035], pot, 8, 1)
    for i in range(5):
        a = i * TAU / 5
        k.rod([(math.cos(a) * .04, math.sin(a) * .04, .1), (math.cos(a) * .33, math.sin(a) * .33, .03)], .038, WOOD, 7, 1)
    for i in range(6):
        a = i * TAU / 6 + .3
        k.ball(math.cos(a) * .15, math.sin(a) * .15, .12, (.05, .05, .09), ('#ffb36b', '#ffd97a')[i % 2], 8, glow=1.)
    k.turned(0, 0, .13, [(0, 0), (.2, .03), (.35, .14), (.39, .28), (.33, .42), (.29, .46), (.35, .49), (.36, .53), (.31, .54), (.28, .48)], pot, 32, gloss=.25)
    k.turned(0, 0, .6, [(.3, 0), (.2, .02), (0, .03)], goo, 26, glow=1.)
    for x, y, r in ((-.12, -.08, .085), (.1, .03, .11), (-.03, .15, .065), (.16, -.14, .06), (-.2, .08, .05)):
        k.ball(x, y, .63 + r * .3, r, goo, 11, gloss=.6, glow=1.)
    k.ball(.02, -.03, .92, .045, goo, 9, gloss=.6, glow=1.).ball(-.13, .04, 1.02, .03, goo, 8, gloss=.6, glow=1.)
    for a, low in ((-2.3, .5), (-2.12, .43), (-1.95, .52)):  # a little that ran over
        k.rod([(math.cos(a) * .3, math.sin(a) * .3, .625), (math.cos(a) * .37, math.sin(a) * .37, .6), (math.cos(a) * .375, math.sin(a) * .375, low)], [.034, .03, .036], goo, 9, 2, glow=1.)
    k.rod([(.12, .1, .5), (.34, .2, 1.08)], .025, PLANK, 7, 1)
    for g in (1, -1):
        k.rod(smooth([(g * .35, 0, .5), (g * .46, 0, .5), (g * .46, 0, .36), (g * .38, 0, .36)], 12), .02, GOLD, 6, 1, gloss=.5)
    with k.at(0, -.375, .4):
        k.plate(star(.09, .5), .03, TINT, .01, tint=True)
    return k


# ---- the night of floating lights
def krathong():
    k = Kit(571)
    k.turned(0, 0, 0, [(.3, 0), (.34, .03), (.34, .1), (.3, .12), (0, .12)], '#d8e6a4', 28)
    for ring_, (n, r, h, w, tip, c, z) in enumerate(((16, .335, .2, .14, .34, '#7fbf77', .06), (16, .29, .2, .125, .2, '#95ce84', .1), (12, .235, .2, .125, .1, '#aedd98', .12))):
        for i in range(n):  # leaves folded to a point
            a = TAU * (i + .5 * (ring_ % 2)) / n
            with k.at(math.cos(a) * r, math.sin(a) * r, z, a + PI / 2, tip=tip):
                k.plate([(-w / 2, 0), (w / 2, 0), (w * .3, h * .55), (0, h), (-w * .3, h * .55)], .028, rgb(c) * (.96 + .05 * (i % 2)), .01, back=True)
                if ring_ == 0:
                    k.ball(0, -.03, .035, .025, '#fffdf2', 7)
    for i in range(22):
        a = i * TAU / 22
        k.ball(math.cos(a) * .345, math.sin(a) * .345, .045, .033, TINT if i % 2 else '#fff3cf', 7, tint=bool(i % 2))
    for ring_, (n, r, h, tip) in enumerate(((8, .15, .17, .75), (8, .1, .19, .4), (5, .05, .18, .15))):  # a lotus
        for i in range(n):
            a = TAU * (i + .5 * (ring_ % 2)) / n
            with k.at(math.cos(a) * r, math.sin(a) * r, .15, a + PI / 2, tip=tip):
                k.ball(0, 0, h * .5, (.048, .016, h * .55), TINT, 9, tint=True)
    k.ball(0, 0, .19, .05, BUTTER, 9).rod([(0, .02, .18), (0, .02, .42)], .021, '#fff6da', 8, 1).ball(0, .02, .465, (.018, .018, .036), '#ffd27a', 8, glow=1.)
    for x, y in ((-.07, .07), (0, .1), (.07, .07)):
        k.rod([(x, y, .16), (x * 1.5, y * 1.4, .5)], .0075, '#c4707a', 5, 0).ball(x * 1.5, y * 1.4, .505, .012, '#ffb36b', 5, glow=1.)
    return k


def balloonlamp(k, z=0.):
    """A paper lantern that rides on warm air."""
    prof = [(.17, 0), (.21, .06), (.265, .22), (.28, .36), (.25, .49), (.16, .575), (0, .6)]
    k.turned(0, 0, z, prof, '#ffe7be', 20, glow=1.).turned(0, 0, z, [(.172, -.02), (.18, 0), (.172, .02)], '#d8a05c', 20)
    for i in range(8):
        a = i * TAU / 8
        k.rod([(math.cos(a) * r * 1.004, math.sin(a) * r * 1.004, z + h) for r, h in prof[:-1]], .006, '#eec58a', 5, 0)
    return k.ball(0, 0, z + .01, (.07, .07, .05), '#ffc36e', 9, glow=1.)


def skylantern():
    k = Kit(572)
    k.ball(0, 0, 0, (.2, .18, .07), STONE, 12).rod([(0, 0, 0), (0, 0, .32)], .035, OAK, 8, 1)
    k.rod(smooth([(0, 0, .3), (.05, -.02, .5), (.0, 0, .74)], 14), .008, '#f7e7cc', 5, 0)
    bow(k, 0, -.04, .28, .2)
    balloonlamp(k, .78)
    return k.pot(.28, -.12, BLUE, .065, PINK)


# ---- birthdays
def bunting():
    k = Kit(581)
    for g in (1, -1):
        k.rod([(g * .98, 0, -.06), (g * .98, 0, 1.24)], .036, WHITE, 8, 1).ball(g * .98, 0, 1.27, .06, GOLD, 10, gloss=.4).ball(g * .98, 0, .02, (.13, .12, .06), LEAF, 9)
        bow(k, g * .98, -.05, 1.06, .26, RED)
    t = np.linspace(-1, 1, 31)
    y = lambda q: 1.16 - .3 * (1 - q * q)
    k.rod(np.stack([t * .97, np.zeros(31), y(t)], 1), .011, OAK, 5, 0)
    for i in range(9):
        q = -.86 + .215 * i
        with k.at(q * .97, 0, y(q) - .005, lean=-.6 * q * .55):
            c = (TINT, BUTTER, BLUE, TINT, MINT, LAV)[i % 6]
            k.plate([(-.092, 0), (.092, 0), (.012, -.23), (-.012, -.23)], .014, c, .004, back=True, tint=c == TINT)
    return k


def pinata():
    k = Kit(582)
    k.rod(smooth([(-.62, 0, -.06), (-.62, 0, .9), (-.54, 0, 1.46), (-.3, 0, 1.6), (0, 0, 1.6)], 30), .045, OAK, 9, 1).ball(-.62, 0, .02, (.18, .16, .08), LEAF, 10)
    k.rod([(0, 0, 1.6), (0, 0, 1.28)], .012, WHITE, 5, 0)
    with k.at(0, 0, .92):
        k.ball(0, 0, 0, .23, TINT, 18, tint=True)
        for i in range(5):  # five horns in rings of paper
            a = PI / 2 + i * TAU / 5
            d = A(math.cos(a), 0, math.sin(a))
            for j in range(6):
                r0, r1 = .145 * (1 - j / 6) + .02, .145 * (1 - (j + 1) / 6) + .02
                p, q = d * (.18 + .05 * j), d * (.18 + .05 * (j + 1.1))
                c = (TINT, BUTTER, BLUE, TINT, PINK, WHITE)[(j + i) % 6]
                k.rod([p, q], [r0 * 1.05, r1 * 1.0], c, 12, 0, tint=c == TINT)
            tip = d * .5
            if i:
                for g in range(4):
                    k.rod([tip, tip + A(math.cos(g * TAU / 4) * .03, math.sin(g * TAU / 4) * .03, -.17)], .009, (PINK, BUTTER, MINT, BLUE)[g], 5, 1)
        for i in range(24):
            a, h = i * 2.4, -.75 + 1.5 * (i / 23)
            e = math.sqrt(1 - h * h)
            if abs(math.sin(a) * e) > .55:
                k.ball(math.cos(a) * e * .23, math.sin(a) * e * .23, h * .23, .032, (WHITE, BUTTER, BLUE)[i % 3], 7)
    for i, (x, y) in enumerate(((.12, -.22), (.3, .1), (-.16, -.3), (.42, -.18), (-.1, .2))):  # sweets on the grass
        with k.at(x, y, .035, i * 1.3):
            c = (RED, BLUE, BUTTER, MINT, LAV)[i]
            k.ball(0, 0, 0, (.05, .04, .038), c, 9, gloss=.35)
            for g in (1, -1):
                k.ball(g * .066, 0, 0, (.024, .035, .03), rgb(c) * .92, 7)
    return k


FESTIVE = {f.__name__: f for f in (xmastree, presents, candycane, snowman, lanternrow, popper, heartarch, chocobox, bouquet, hanami, paperlamp, parasol, melon, waterbowl, duckring, basket, leafpile, scarecrow,
                                   jackos, ghost, cauldron, krathong, skylantern, bunting, pinata)}


# ---- not for sale: umbrellas for a wet day, and what is in the air
def rainshade():
    """Stands beside the rug and keeps the companion dry."""
    k = Kit(591)
    k.ball(0, 0, 0, (.2, .18, .08), STONE, 12)
    with k.at(0, 0, 0, lean=.0):
        k.rod([(0, 0, 0), (0, 0, 1.9)], .034, WHITE, 9, 1)
        canopy(k, 1.12, .42, ('#f79fb2', '#f48ba2'), 8, 1.5)
    for i in range(8):
        a = i * TAU / 8
        k.rod([(0, 0, 1.45), (math.cos(a) * .98, math.sin(a) * .98, 1.52)], .01, WHITE, 5, 0)
    return k


def brolly():
    """Small enough to carry."""
    k = Kit(592)
    k.rod(smooth([(0, 0, .74), (0, 0, .1), (0, -.0, .04), (0, -.05, .02), (0, -.075, .07)], 24), .014, OAK, 6, 1)
    return canopy(k, .44, .2, (TINT, WHITE), 8, .56, .012)


def lonelantern():
    return balloonlamp(Kit(593))


def bat():
    k = Kit(594)
    k.ball(0, 0, 0, (.07, .06, .075), '#7d70a6', 10)
    for g in (1, -1):
        k.rod([(g * .035, 0, .05), (g * .05, 0, .12)], [.028, .006], '#7d70a6', 6, 1).ball(g * .026, -.052, .012, (.013, .008, .016), '#ffffff', 6)
    return k


def batwing():
    k = Kit(595)
    o = np.array([(0, .04), (.12, .1), (.25, .06), (.23, -.03), (.17, -.0), (.14, -.055), (.08, -.02), (.04, -.06), (0, -.04)])
    v = np.stack([o[:, 0], o[:, 1], np.zeros(len(o))], 1)
    return k.put(np.concatenate([v, [(.1, .02, .015)]]), [(9, i, (i + 1) % 9) for i in range(9)], [(0, 0, 1.)] * 10, '#8f82bb')


def thin(outline, c=TINT):
    """Something light enough to fall slowly: a flat shape, seen from both sides."""
    def make():
        o = np.asarray(outline, F)
        v = np.concatenate([np.stack([o[:, 0], o[:, 1], -.12 * np.abs(o[:, 0])], 1), [(0, 0, .02)]])
        n = len(o)
        return Kit(596).put(v, [(n, i, (i + 1) % n) for i in range(n)], [(0, 0, 1.)] * (n + 1), c, tint=True)
    return make


AIR = {'rainshade': rainshade, 'brolly': brolly, 'lonelantern': lonelantern, 'bat': bat, 'batwing': batwing, 'fall_heart': thin(heart(1., 16)), 'fall_leaf': thin(leaf(.95)), 'fall_paper': thin([(-.4, -.25), (.4, -.25), (.4, .25), (-.4, .25)])}
