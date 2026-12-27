"""What grows in the planters. Every plant is made three times: leaves, buds, and ready to be picked.

One stands about half a unit tall on z = 0. Small ones stand three to a planter, large ones alone (src/garden.ts).
"""
from kit import *

STEM, DEEP, SOFT, SOIL = '#7fbf72', '#74b56b', '#a6d98f', '#94705a'
GOLD = '#f8cf6a'
c_, s_ = math.cos, math.sin


def leaf(k, a, out, z, size, c=LEAF, up=.5, wide=.42):
    with k.at(c_(a) * out, s_(a) * out, z, a, lean=-up):
        k.ball(size * .85, 0, 0, (size, size * wide, size * .13), c, 9)


def rosette(k, n, out, z, size, c=LEAF, up=.5, wide=.42, off=.3):
    for i in range(n):
        leaf(k, off + i * TAU / n, out, z + .012 * (i % 2), size * (.92 + .1 * (i % 3)), (rgb(c) if isinstance(c, str) else c) * (.92 + .06 * (i % 3)), up + .1 * (i % 2), wide)


def ring(k, n, out, z, size, c, up=.3, off=0., thick=.3):
    """Petals around a middle. `size` is (long, wide)."""
    for i in range(n):
        a = off + i * TAU / n
        with k.at(c_(a) * out, s_(a) * out, z, a, lean=-up):
            k.ball(0, 0, 0, (size[0], size[1], size[1] * thick), c(i) if callable(c) else c, 7 if size[0] < .06 else 8)


def stem(k, x, y, h, r=.014, c=STEM, bend=.02):
    k.rod([(x * .5, y * .5, -.04), (x + bend, y, h * .55), (x, y, h)], r, c, 6, 0)


def petals(k, r, n, c):
    """A small flower seen from above: one soft shape with a wavy edge and a pale middle."""
    m = n * 3
    a = np.arange(m) * TAU / m
    e = r * (.72 + .28 * np.abs(np.cos(a * n / 2)) ** .6)
    up = lambda q, t, z: np.stack([np.cos(a) * e * q, np.sin(a) * e * q, np.full(m, r * z)], 1)
    v = np.concatenate([[(0, 0, r * .3)], up(.3, 0, .2), up(1, 0, .06)])
    nor = unit(np.concatenate([[(0, 0, 1.)], np.stack([np.cos(a) * .4, np.sin(a) * .4, np.ones(m)], 1), np.stack([np.cos(a) * .7, np.sin(a) * .7, np.ones(m)], 1)]))
    f = [(0, 1 + i, 1 + (i + 1) % m) for i in range(m)] + [t for i in range(m) for t in ((1 + i, 1 + m + i, 1 + m + (i + 1) % m), (1 + i, 1 + m + (i + 1) % m, 1 + (i + 1) % m))]
    c = rgb(c) if isinstance(c, str) else c
    k.put(v, f, nor, np.concatenate([[rgb('#ffe9a6')], np.tile(mix(c, rgb('#fff3cf'), .45), (m, 1)), np.tile(c * 1.03, (m, 1))]))


# ---- flowers
def daisy(s, tones=('#ffffff',), middle=GOLD, seed=501):
    k = Kit(seed)
    rosette(k, 6, .02, .02, .1, SOFT, .45, .34)
    for i, (x, y, h, r) in enumerate(((0, -.02, .4, .115), (-.1, .05, .3, .095), (.11, .04, .27, .09))):
        if not s and i:
            continue
        h *= (.55, .85, 1)[s]
        stem(k, x, y, h, .012)
        leaf(k, i * 2.2, .01, h * .4, .065, LEAF, .6)
        if s == 1:
            k.ball(x, y, h + .015, (.034, .034, .036), SOFT, 9).ball(x, y, h + .036, (.024, .024, .026), tones[i % len(tones)], 8)
        if s == 2:
            with k.at(x, y, h, i, tip=.5 - .22 * i):
                ring(k, 12, r * .62, 0, (r * .46, r * .19), lambda j: rgb(tones[j % len(tones)]) * (1 - .05 * (j % 2)), .12)
                k.ball(0, 0, .014, (r * .34, r * .34, r * .22), middle, 12)
    return k


def skydaisy(s):
    return daisy(s, ('#a9d3f8', '#c9b8f6', '#f9c1da', '#fbe3a0'), '#fff6d8', 502)


def tulip(s, tones=('#f58fa6', '#fbd37a', '#f58fa6'), seed=503):
    k = Kit(seed)
    for i, a in enumerate((.4, 2.1, 3.7, 5.2)):
        with k.at(.03 * c_(a), .03 * s_(a), 0, a, lean=-1.12 + .12 * (i % 2)):
            k.ball(.12, 0, 0, (.15, .036, .014), rgb(DEEP) * (.95 + .05 * (i % 3)), 9)
    if s:
        for i, (x, y, h) in enumerate(((0, -.03, .42), (-.09, .05, .32), (.1, .04, .35))):
            c = tones[i]
            stem(k, x, y, h * (.8 if s == 1 else 1), .014)
            if s == 1:
                k.ball(x, y, h * .8 + .03, (.032, .032, .055), mix(rgb(c), rgb(SOFT), .45), 10)
            else:
                k.ball(x, y, h + .045, (.045, .045, .062), rgb(c) * .88, 10)
                for j in range(6):
                    a, inner = j * TAU / 6 + i, j % 2
                    with k.at(x + c_(a) * (.03 + .008 * (1 - inner)), y + s_(a) * (.03 + .008 * (1 - inner)), h + .055, a, lean=-1.42 + .1 * (1 - inner)):
                        k.ball(0, 0, 0, (.078, .042, .02), rgb(c) * (.94 if inner else 1.03), 9)
    return k


def heartleaf(w, n=26):
    return [(w * .5 * s_(a) ** 3, w * .0313 * (13 * c_(a) - 5 * c_(2 * a) - 2 * c_(3 * a) - c_(4 * a))) for a in np.linspace(0, TAU, n + 1)[:-1] + .06]


def hearttulip(s):
    if s < 2:
        return tulip(s, ('#ff8fae', '#ff8fae', '#ff8fae'), 504)
    k = Kit(504)
    for i, a in enumerate((.4, 2.1, 3.7, 5.2)):
        with k.at(.03 * c_(a), .03 * s_(a), 0, a, lean=-1.12 + .12 * (i % 2)):
            k.ball(.12, 0, 0, (.15, .036, .014), DEEP, 9)
    for i, (x, y, h, w) in enumerate(((0, -.03, .4, .17), (-.11, .05, .28, .135), (.11, .05, .31, .135))):
        stem(k, x, y, h, .014)
        k.ball(x, y, h + .04, (.04, .04, .055), '#e8637f', 10)
        for j in range(3):
            a = -PI / 2 + j * TAU / 3
            with k.at(x + c_(a) * .05, y + s_(a) * .05, h + .068, a + PI / 2, tip=.1):
                k.plate(heartleaf(w), .03, '#ff9db8' if i % 2 else '#ff86a5', .013, back=True)
    return k


def lavender(s):
    k = Kit(505)
    rosette(k, 9, .02, .02, .13, '#a9cfa2', 1.05, .16)
    if s:
        for i, (x, y, h) in enumerate(((0, -.03, .3), (-.08, .03, .25), (.085, .02, .26), (-.035, .09, .22), (.05, .09, .21))):
            stem(k, x, y, h, .009, '#93b98a')
            for j in range(5 if s == 2 else 3):
                z, r = h + .036 * j, (.036 - .0045 * j) * (1 if s == 2 else .62)
                for q in range(3):
                    a = q * TAU / 3 + j * .8
                    k.ball(x + c_(a) * r * .5, y + s_(a) * r * .5, z, (r * .84, r * .84, r * .82), mix(rgb('#a892ee'), rgb('#d3c5fb'), j / 5) if s == 2 else mix(rgb('#a9cfa2'), rgb('#b7a4f0'), .55), 6)
    return k


def rosehead(k, x, y, z, r, c, edge):
    with k.at(x, y, z, x * 9, tip=.3):
        k.ball(0, 0, r * .3, (r * .36, r * .36, r * .46), rgb(c) * .84, 10)
        for q, (n, out, up, size, t) in enumerate(((3, .24, 1.32, .5, .0), (5, .46, 1.0, .56, .35), (6, .7, .55, .58, .75))):
            ring(k, n, r * out, r * (.4 - .13 * q), (r * size * .78, r * size), mix(rgb(c), rgb(edge), t) * (.93 + .035 * q), up, q * .7, .28)


def rose(s, c='#f0728a', edge='#fbb3bf', seed=506):
    k = Kit(seed)
    k.rod([(0, 0, -.04), (.015, 0, .16), (0, 0, .24)], .018, DEEP, 7, 0)
    for i in range(9):
        a = i * 2.4
        leaf(k, a, .02 + .01 * (i % 2), .05 + .017 * i, .085, rgb(DEEP) * (.95 + .05 * (i % 3)), .35 + .1 * (i % 2), .55)
    if s:
        for i, (x, y, h, r) in enumerate(((0, -.04, .38, .098), (-.105, .05, .29, .075), (.11, .045, .26, .07))):
            stem(k, x, y, h, .013, DEEP)
            if s == 1:
                k.ball(x, y, h + .02, (.026, .026, .042), mix(rgb(c), rgb(edge), .3), 9)
                ring(k, 3, .02, h + .005, (.034, .014), LEAF, 1.1)
            else:
                rosehead(k, x, y, h, r, c, edge)
    return k


def duskrose(s):
    return rose(s, '#b98ae8', '#ffc9a3', 507)


def hydrangea(s):
    k = Kit(508)
    rosette(k, 8, .06, .06, .17, DEEP, .35, .62)
    rosette(k, 6, .05, .13, .14, LEAF, .3, .62, .8)
    if s:
        for i, (x, y, h, r) in enumerate(((-.02, -.1, .31, .175), (-.21, .08, .28, .14), (.21, .06, .29, .145))):
            r *= 1 if s == 2 else .62
            stem(k, x * .6, y * .6, h, .016, DEEP)
            k.ball(x, y, h, (r * .9, r * .9, r * .78), mix(rgb('#8fb4ee'), rgb('#d3b4f0'), .5 * i) * .93 if s == 2 else rgb('#b9dca0'), 12)
            n = 28 if s == 2 else 14
            for j in range(n):
                t, a = 1 - (j + .5) / n * 1.45, j * 2.39996
                q = math.sqrt(max(0, 1 - t * t))
                p, tone = (q * c_(a), q * s_(a), t), mix(rgb('#97c0f7'), rgb('#e3b9ef'), .5 + .5 * s_(a + i * 2)) if s == 2 else mix(rgb('#cfe6ae'), rgb('#b9cdf3'), .35 + .2 * s_(j))
                with k.at(x + p[0] * r * .84, y + p[1] * r * .84, h + p[2] * r * .72, a, lean=math.acos(max(-1, min(1, t)))):
                    if s == 2:
                        petals(k, r * .36, 4, tone)
                    else:
                        k.ball(0, 0, 0, (r * .2, r * .2, r * .14), tone, 6)
    return k


def bell(k, x, y, z, r, c, glow=0.):
    k.turned(x, y, z, [(r * .98, -r * .1), (r * .8, r * .12), (r * .72, r * .7), (r * .5, r * 1.25), (r * .12, r * 1.5)], c, 11, glow=glow)
    for i in range(6):
        a = i * TAU / 6
        k.ball(x + c_(a) * r * .84, y + s_(a) * r * .84, z - r * .1, (r * .34, r * .34, r * .24), c, 5, glow=glow)


def bellflower(s, c='#fffdf6', seed=509):
    k = Kit(seed)
    for i, a in enumerate((.3, 2.2, 4.1)):
        with k.at(.02 * c_(a), .02 * s_(a), 0, a, lean=-1.02):
            k.ball(.13, 0, 0, (.16, .06, .015), rgb(DEEP) * (.95 + .05 * i), 10)
    if s:
        for g, y, h in ((1, -.03, .42), (-1, .05, .33)):
            p = [(0, y, 0), (.0, y, h * .6), (g * .06, y, h * .92), (g * .15, y, h), (g * .22, y, h * .9)]
            k.rod(p, .011, STEM, 6, 1)
            for j in range(4):
                x, z = g * (.055 + .055 * j), h * (.93, 1., .98, .9)[j] - .055
                k.rod([(x, y, z + .06), (x, y - .01, z + .03)], .006, STEM, 4, 0)
                if s == 1:
                    k.ball(x, y - .01, z + .015, (.017, .017, .021), mix(rgb(c), rgb(SOFT), .5), 7)
                else:
                    bell(k, x, y - .01, z - .015, .03 - .002 * j, c)
    return k


def starbell(s):
    if s < 2:
        return bellflower(s, '#ffe08a', 510)
    k = Kit(510)
    for i, a in enumerate((.3, 2.2, 4.1)):
        with k.at(.02 * c_(a), .02 * s_(a), 0, a, lean=-1.02):
            k.ball(.13, 0, 0, (.16, .06, .015), rgb('#7fb9a6') * (.95 + .05 * i), 10)
    star = [(c_(PI / 2 + PI * i / 5) * (.56 if i % 2 else 1), s_(PI / 2 + PI * i / 5) * (.56 if i % 2 else 1)) for i in range(10)]
    for g, y, h in ((1, -.03, .42), (-1, .05, .33)):
        k.rod([(0, y, 0), (0, y, h * .6), (g * .06, y, h * .92), (g * .15, y, h), (g * .23, y, h * .92)], .011, '#8cc4ae', 6, 1)
        for j in range(3):
            x, z, r = g * (.07 + .075 * j), h * (.95, 1., .93)[j] - .07, .052 - .004 * j
            k.rod([(x, y, z + .08), (x, y - .01, z + .03)], .006, '#8cc4ae', 4, 0)
            with k.at(x, y, z, .2 * g, tip=.0):
                k.plate([(px * r, pz * r) for px, pz in star], .034, '#ffe08a' if j % 2 else '#ffd166', .014, back=True, glow=1.)
    return k


# ---- fruit
def berryleaves(k, n=7):
    for i in range(n):
        a = i * TAU / n + .2
        out, h = .13 + .03 * (i % 2), .13 + .05 * (i % 3)
        k.rod([(0, 0, 0), (c_(a) * out * .6, s_(a) * out * .6, h * .9), (c_(a) * out, s_(a) * out, h)], .008, STEM, 5, 0)
        with k.at(c_(a) * out, s_(a) * out, h, a):
            for g in (-1, 0, 1):
                leaf(k, g * 1.15, .0, 0, .05, rgb(DEEP) * (.95 + .05 * (i % 3)), .2, .68)


def strawberry(s, c='#ef5f6e', seeds='#ffe2a0', seed=511, hearts=False):
    k = Kit(seed)
    berryleaves(k)
    if s:
        for i, a in enumerate((-1.9, -1.1, -.3, -2.7)):
            x, y, z = c_(a) * .19, s_(a) * .19, .085
            k.rod([(0, 0, .06), (x * .7, y * .7, .17), (x, y, z + .055)], .007, STEM, 5, 0)
            if s == 1:
                with k.at(x, y, z + .055, a, tip=.5):
                    ring(k, 5, .02, 0, (.022, .018), '#ffffff', .2)
                    k.ball(0, 0, .006, (.012, .012, .01), GOLD, 7)
                continue
            if hearts:
                with k.at(x, y, z, a + PI / 2, tip=.12):
                    k.plate(heartleaf(.12), .055, c, .024, back=True).ball(-.022, -.056, .022, (.012, .005, .008), '#ffffff', 6)
            else:
                k.turned(x, y, z - .055, [(.004, 0), (.03, .012), (.05, .045), (.055, .075), (.042, .1), (.006, .108)], c, 13, gloss=.3)
                for j in range(9):
                    t, q = .028 + .056 * (j % 3) / 2, j * 2.4
                    r = np.interp(t, [0, .012, .045, .075, .1], [.004, .03, .05, .055, .042])
                    k.ball(x + c_(q) * r, y + s_(q) * r, z - .055 + t, (.005, .005, .007), seeds, 4)
            ring(k, 6, .02, z + .058, (.03, .012), LEAF, -.25)
    return k


def pinkberry(s):
    return strawberry(s, '#ffb3cb', '#ffffff', 512, True)


def blueberry(s):
    k = Kit(513)
    for i, (x, y, h) in enumerate(((0, 0, .34), (-.12, .03, .27), (.12, .02, .28), (0, .12, .26), (.02, -.11, .23))):
        k.rod([(x * .3, y * .3, -.03), (x, y, h)], .012, '#b48f6b', 5, 0)
        for j in range(5):
            leaf(k, j * 2.4 + i, .01, h * (.55 + .1 * j), .068, rgb(('#8cc98e', '#7dbf88', '#9dd39a')[(i + j) % 3]), .35, .5)
        for j in range(5 if s == 2 else 3 if s else 0):
            a = j * 2.4 + i
            q = (x + c_(a) * .062, y + s_(a) * .062 - .02, h * (.72 + .1 * (j % 3)))
            if s == 1:
                k.ball(*q, (.017, .017, .02), '#fff1f4', 7)
            else:
                k.ball(*q, .032, ('#6d86d8', '#7d95e6', '#5f78c9')[(i + j) % 3], 8, gloss=.12).ball(q[0], q[1], q[2] + .029, (.013, .013, .005), '#4d61ad', 7)
    return k


def carrot(s):
    k = Kit(514)
    for i, (x, y) in enumerate(((-.12, .03), (.12, .03), (0, -.09))):
        up = (.0, .025, .075)[s]
        if s:
            k.turned(x, y, -.1 + up, [(.02, 0), (.045, .07), (.053, .1), (.045, .125), (.012, .132)], '#ff9f55', 13).rod([(x - .04, y - .034, .04 + up * .4), (x + .02, y - .054, .042 + up * .4)], .003, '#e98638', 4, 0)
        for j in range(6):
            a, h = j * TAU / 6 + i, (.12, .18, .22)[s] * (1 + .12 * (j % 2))
            tip = (x + c_(a) * .062, y + s_(a) * .062, up + h)
            k.rod([(x, y, up), (x + c_(a) * .025, y + s_(a) * .025, up + h * .6), tip], .006, STEM, 4, 0)
            for q in range(3):
                e = .5 + .5 * q / 2
                k.ball(x + (tip[0] - x) * e, y + (tip[1] - y) * e, up + h * (.38 + .62 * q / 2), (.028 - .004 * q, .028 - .004 * q, .026), rgb(('#8fd07f', '#7fc474', '#a2dc8e')[(j + q) % 3]), 6)
    return k


def tree(k, r, h, c, trunk='#b98c74'):
    k.rod([(0, 0, -.05), (.012, 0, h * .5), (0, 0, h)], [.036, .026, .022], trunk, 9, 0)
    k.leafy(0, 0, h + r * .6, r, c, 7)


def orange(s):
    k = Kit(515)
    tree(k, .2 if s else .15, .26, '#86c67c')
    if s:
        z0 = .26 + .12
        for i in range(9):
            a, t = i * 2.4 - 1.2, -.35 + .95 * (i / 8)
            q = math.sqrt(1 - t * t) * .2
            p = (c_(a) * q, s_(a) * q, z0 + t * .17)
            if s == 1:
                with k.at(*p, a, lean=.9):
                    ring(k, 5, .015, 0, (.017, .013), '#ffffff', .2)
                    k.ball(0, 0, .004, (.009, .009, .007), GOLD, 6)
            else:
                k.ball(*p, .044, '#ffab4a' if i % 2 else '#ff9c3c', 12, gloss=.15).ball(p[0], p[1], p[2] + .042, (.01, .01, .005), '#5f9a55', 6)
                leaf(k, a, q * .98, p[2] + .044, .024, '#6fb566', .4, .5)
    return k


# ---- seasons
def sakura(s):
    k = Kit(516)
    tops = [(-.17, .02, .4), (.16, .05, .44), (.02, -.05, .52), (-.04, .13, .38)]
    k.rod([(0, 0, -.05), (.02, 0, .14), (-.01, 0, .26)], [.036, .028, .022], '#a9796a', 9, 0)
    for x, y, z in tops:
        k.rod([(0, 0, .16), (x * .55, y * .55, z * .72), (x, y, z)], [.019, .015, .01], '#a9796a', 6, 0)
    for i, (x, y, z) in enumerate(tops):
        r = (.0, .06, .125)[s] * (1 - .08 * (i % 2))
        if not s:
            for j in range(3):
                leaf(k, j * 2.1 + i, .0, z - .02 * j, .05, '#b7dd95', .4, .45)
            continue
        if s == 1:
            for j in range(6):
                a = j * 2.4 + i
                k.ball(x + c_(a) * r * .7, y + s_(a) * r * .7, z + r * .6 * s_(j * 1.7), (.018, .018, .022), ('#f58fb0', '#f9b0c6')[j % 2], 7)
            continue
        k.ball(x, y, z, (r * .94, r * .94, r * .84), '#fcc6d7', 13)
        for j in range(11):
            t, a = 1 - (j + .5) / 11 * 1.5, j * 2.39996 + i
            q = math.sqrt(max(0, 1 - t * t))
            with k.at(x + q * c_(a) * r * .84, y + q * s_(a) * r * .84, z + t * r * .74, a, lean=math.acos(max(-1, min(1, t)))):
                petals(k, r * .46, 5, ('#ffdbe6', '#fbc0d2', '#ffcedd')[j % 3])
    if s == 2:
        for i in range(7):
            a = i * 2.4
            k.ball(c_(a) * (.1 + .03 * i), s_(a) * (.08 + .025 * i), .008, (.016, .011, .004), '#ffcedd', 5)
    return k


def sunflower(s):
    k = Kit(517)
    h = (.24, .42, .5)[s]
    k.rod([(0, 0, -.05), (.015, .01, h * .5), (0, 0, h)], .022, STEM, 8, 0)
    for i in range(6 if s else 4):
        leaf(k, i * 2.4 + .4, .015, h * (.16 + .12 * i), .1, rgb(LEAF) * (.94 + .05 * (i % 3)), .3, .62)
    if s:
        with k.at(0, -.02, h + .01, tip=1.02):
            if s == 1:
                ring(k, 9, .05, .01, (.05, .02), SOFT, .95)
                k.ball(0, 0, .02, (.056, .056, .04), '#ffd257', 11)
            else:
                ring(k, 15, .13, 0, (.066, .032), lambda j: '#ffd257', .05)
                ring(k, 15, .115, .012, (.056, .028), lambda j: '#ffc132', .22, PI / 15)
                k.ball(0, 0, .014, (.09, .09, .036), '#9a6a4b', 15).ball(0, 0, .034, (.052, .052, .024), '#7f543c', 11)
                for j in range(18):
                    a, r = j * 2.4, .018 * math.sqrt(j) + .008
                    k.ball(c_(a) * r, s_(a) * r, .054 - r * .16, (.0065, .0065, .005), '#c08d63', 4)
    return k


def pumpkin(s):
    k = Kit(518)
    for i in range(7):
        a = i * TAU / 7 + .5
        out, h = .22 + .04 * (i % 2), .11 + .05 * (i % 3)
        k.rod([(0, 0, 0), (c_(a) * out * .6, s_(a) * out * .6, h), (c_(a) * out, s_(a) * out, h)], .011, STEM, 5, 0)
        with k.at(c_(a) * out, s_(a) * out, h, a):
            for g in (-1, 0, 1):
                leaf(k, g * .95, -.02, 0, .062, rgb(DEEP) * (.95 + .05 * (i % 3)), .12, .75)
    if s:
        R, c, y = ((.085, '#b9d68a', -.06), (.2, '#ff9f4d', -.07))[s - 1]
        for i in range(9):
            a = i * TAU / 9
            k.ball(c_(a) * R * .5, y + s_(a) * R * .5, R * .7, (R * .56, R * .56, R * .72), rgb(c) * (.95 + .06 * (i % 2)), 12 if s == 2 else 8)
        k.rod([(0, y, R * 1.3), (.008, y, R * 1.55), (.045, y - .01, R * 1.78)], [.034 * R / .2 + .006, .022 * R / .2 + .005, .02 * R / .2 + .005], '#8aa65f', 8, 1)
        with k.at(.21, -.12, .12, .4, tip=.5):
            ring(k, 5, .035, 0, (.042, .024), '#ffd666', .5)
            k.ball(0, 0, .01, (.018, .018, .02), '#f5b945', 7)
        k.rod([(.02, y - .02, R * 1.5), (.09, y - .1, R * 1.65), (.13, y - .08, R * 1.35), (.17, y - .1, R * 1.5)], .006, STEM, 5, 0)
    return k


def poinsettia(s):
    k = Kit(519)
    k.rod([(0, 0, -.04), (0, 0, .24)], .02, DEEP, 7, 0)
    rosette(k, 8, .03, .1, .15, '#6fae69', .2, .5)
    rosette(k, 7, .02, .17, .125, '#7dbb74', .35, .5, .7)
    if s == 1:
        rosette(k, 6, .012, .24, .075, mix(rgb('#7dbb74'), rgb('#f0616d'), .5), .5, .48)
    if s == 2:
        for q, (n, out, z, size, up, c) in enumerate(((8, .03, .24, .125, .08, '#e44f60'), (7, .024, .265, .1, .28, '#ef6070'), (5, .014, .285, .066, .55, '#f97d87'))):
            rosette(k, n, out, z, size, c, up, .46, q * .5)
    if s:
        for i in range(6):
            a = i * TAU / 6
            k.ball(c_(a) * .02, s_(a) * .02, .3 if s == 2 else .262, .011, GOLD, 7)
    return k


PLANTS = {f.__name__: f for f in (daisy, tulip, lavender, rose, hydrangea, bellflower, strawberry, blueberry, carrot, orange, sakura, sunflower, pumpkin, poinsettia, skydaisy, hearttulip, duskrose, starbell, pinkberry)}


# ---- shared by all of them
def seeded():
    """Just planted: a small heap and a wooden tag."""
    k = Kit(520)
    k.ball(0, 0, 0, (.1, .085, .05), rgb(SOIL) * 1.12, 12)
    for i in range(5):
        k.ball(c_(i * 2.4) * .06, s_(i * 2.4) * .05, .03, (.02, .017, .012), rgb(SOIL) * (.9 + .07 * i), 6)
    k.box(.1, -.03, -.02, .016, .012, .14, WOOD, .004).box(.1, -.036, .07, .085, .012, .06, '#fff6e4', .008)
    return k


def sprout():
    k = Kit(521)
    k.ball(0, 0, 0, (.075, .07, .03), rgb(SOIL) * 1.05, 10).rod([(0, 0, 0), (.01, 0, .07), (0, 0, .11)], .013, SOFT, 7, 0)
    for g in (0, PI):
        leaf(k, g + .25, .0, .11, .062, SOFT, .55, .55)
    return k


def pot():
    k = Kit(522)
    k.turned(0, 0, 0, [(0, 0), (.115, 0), (.13, .012), (.165, .17), (.185, .175), (.192, .19), (.192, .225), (.182, .24), (.155, .238), (.15, .205)], '#ffffff', 26, tint=True)
    k.ball(0, 0, .2, (.152, .152, .02), SOIL, 14)
    return k


def potted(name):
    """A grown plant in its pot. The page puts the two together in the same way (src/world/shapes.ts)."""
    k, plant = pot(), PLANTS[name](2)
    k.parts += [(v * .85 + (0, 0, .2), *rest) for v, *rest in plant.parts]
    return k


def grown():
    """Every shape by the name it has in the file: rose_0, rose_1, rose_2 …"""
    out = {'seeded': seeded, 'sprout': sprout, 'pot': pot}
    for n, make in PLANTS.items():
        for s in range(3):
            out[f'{n}_{s}'] = lambda make=make, s=s: make(s)
    return out
