"""Trees, flowers, stones, and the small life of the island. Many of each stand at once, so they are light."""
from kit import *

BARK = '#c99a72'


def crown(k, x, y, z, r, c=TINT, n=6, seg=9, squash=.84):
    """A cloud of leaves that takes the colour of the one tree. A little lighter on top."""
    own = isinstance(c, str) and c == TINT
    tone = lambda e: (rgb(c) if isinstance(c, str) else c) * e
    k.ball(x, y, z, (r * .84, r * .84, r * .78), tone(.96), seg + 2, tint=own)
    for i in range(n):
        a = TAU * i / n + .3
        e = r * (.5 + .06 * math.sin(i * 3.1))
        k.ball(x + math.cos(a) * r * .58, y + math.sin(a) * r * .58, z + r * (.16 * math.sin(i * 2.3) - .17), (e, e, e * squash), tone(.86 + .06 * (i % 3)), seg, tint=own)
    return k.ball(x + r * .1, y - r * .06, z + r * .46, (r * .55, r * .55, r * .44), tone(1.0), seg, tint=own)


def petals(k, r, n=6, c=TINT):
    """A flower seen from above: one soft shape with a wavy edge."""
    m = n * 4
    a = np.arange(m) * TAU / m
    e = r * (.72 + .28 * np.abs(np.cos(a * n / 2)) ** .6)
    v = np.concatenate([[(0, 0, 0)], np.stack([np.cos(a) * e * .6, np.sin(a) * e * .6, np.full(m, r * .16)], 1), np.stack([np.cos(a) * e, np.sin(a) * e, np.full(m, r * .06)], 1)])
    nor = unit(np.concatenate([[(0, 0, 1.)], np.stack([np.cos(a) * .12, np.sin(a) * .12, np.ones(m)], 1), np.stack([np.cos(a) * .7, np.sin(a) * .7, np.ones(m)], 1)]))
    f = [(0, 1 + i, 1 + (i + 1) % m) for i in range(m)] + [t for i in range(m) for t in ((1 + i, 1 + m + i, 1 + m + (i + 1) % m), (1 + i, 1 + m + (i + 1) % m, 1 + (i + 1) % m))]
    shade = np.concatenate([[.82], np.full(m, .95), np.full(m, 1.)])[:, None]
    k.put(v, f, nor, rgb('#ffffff') * shade, tint=c == TINT)
    return k.ball(0, 0, r * .17, (r * .36, r * .36, r * .2), '#f8cf6a', 6)


def raintree():
    k = Kit(201)
    k.rod([(0, 0, -.15), (.03, 0, .5), (0, 0, .95)], [.17, .11, .1], BARK, 14, 0).rod([(0, 0, .7), (.3, .05, 1.2)], [.07, .05], BARK, 9, 0).rod([(0, 0, .75), (-.3, -.05, 1.15)], [.07, .05], BARK, 9, 0)
    crown(k, 0, 0, 1.55, .92, n=8, seg=17)
    return k


def trumpet():
    k = Kit(202)
    k.rod([(0, 0, -.15), (-.05, 0, .55), (.04, 0, 1.1)], [.13, .085, .07], '#b98c74', 13, 0)
    crown(k, .02, 0, 1.5, .68, n=7, seg=16)
    crown(k, -.32, .12, 1.12, .34, n=5, seg=12)
    for i in range(8):  # petals on the grass
        k.ball(.55 * math.cos(i * 2.4), .5 * math.sin(i * 2.4) - .05, .014, (.045, .03, .012), TINT, 6, tint=True)
    return k


def pine():
    """Soft skirts, one on another."""
    k = Kit(203)
    k.rod([(0, 0, -.15), (0, 0, .4)], [.12, .1], BARK, 13, 0)
    for i, (r, z, h) in enumerate(((.62, .32, .72), (.5, .76, .66), (.37, 1.16, .6), (.22, 1.52, .5))):
        n = 30
        prof = [(r * .5, .1), (r * .8, .015), (r * .93, .0), (r * .995, .03), (r, .07), (r * .95, .12), (r * .86, .18), (r * .68, h * .43), (r * .5, h * .62), (r * .3, h * .82), (r * .14, h * .96), (r * .05, h * 1.005), (0, h * 1.01)]
        k.turned(0, 0, z, prof, lambda v, e=.86 + i * .05: rgb('#ffffff') * (e + .08 * step(.0, h, v[:, 2:3])), n, tint=True)
    return k


def palm():
    k = Kit(204)
    q = np.linspace(0, 1, 9)
    k.rod([(.34 * t * t, 0, -.1 + 1.75 * t) for t in q], [.125, .11, .098, .089, .083, .079, .077, .075, .075], '#d3ac83', 14, 0)
    for t in q[1:-1]:
        k.turned(.34 * t * t, 0, -.1 + 1.75 * t - .02, [(.085 + .02 * (1 - t), 0), (.105 + .02 * (1 - t), .03), (.08 + .02 * (1 - t), .05)], '#c49a72', 14)
    for i in range(7):
        a = i * TAU / 7 + .2
        w = np.linspace(0, 1, 13)
        p = np.stack([.34 + np.cos(a) * w * .92, np.sin(a) * w * .92, 1.66 + .32 * np.sin(w * 2.2) - .55 * w ** 2.4], 1)
        wide = .17 * np.sin(np.clip(w * 1.02 + .06, 0, 1) * PI) ** .7 + .012
        side = A(-math.sin(a), math.cos(a), 0)
        v = np.concatenate([p + side * wide[:, None] - A(0, 0, .05), p + A(0, 0, .02), p - side * wide[:, None] - A(0, 0, .05)])
        m = len(w)
        f = [t_ for j in range(m - 1) for r in (0, m) for t_ in ((r + j, r + j + 1, r + m + j + 1), (r + j, r + m + j + 1, r + m + j))]
        up = np.concatenate([unit(np.tile(side * .5 + A(0, 0, 1), (m, 1))), np.tile([0, 0, 1.], (m, 1)), unit(np.tile(-side * .5 + A(0, 0, 1), (m, 1)))])
        k.put(v, f, up, rgb('#ffffff') * (.9 + .1 * (i % 2)), tint=True).put(v - A(0, 0, .008), f, -up, rgb('#ffffff') * .72, tint=True)
    for i in range(3):
        a = i * TAU / 3
        k.ball(.34 + math.cos(a) * .11, math.sin(a) * .11, 1.56, .085, '#b98657', 9)
    return k


def bougain():
    """A round bush in bloom; the flowers take the colour."""
    k = Kit(205)
    for i in range(4):
        a = TAU * i / 4 + .4
        k.ball(math.cos(a) * .2, math.sin(a) * .2, .2, (.25, .25, .22), rgb('#9fd08a') * (.92 + .05 * (i % 3)), 14)
    k.ball(0, 0, .32, (.27, .27, .24), '#a9d994', 15)
    ways = []
    for i in range(20):
        a, q = i * 2.4, .25 + 1.15 * ((i + .5) / 20)
        ways.append((math.cos(a) * math.sin(q), math.sin(a) * math.sin(q), math.cos(q)))
    for i, (x, y, z) in enumerate(k.around((0, 0, .2), ways)):
        k.ball(x, y, z, .068, rgb('#ffffff') * (.93 + .035 * (i % 3)), 6, tint=True)
        if i % 2 == 0:
            k.ball(x * 1.13, y * 1.13, z + .04, .026, '#fff6d8', 5)
    return k


def daisy():
    k = Kit(206)
    for i in range(9):
        a, r = i * 2.4, .1 + .3 * math.sqrt(i / 9)
        x, y, h = math.cos(a) * r, math.sin(a) * r, .17 + .07 * math.sin(i * 1.9)
        k.rod([(x * .8, y * .8, -.03), (x, y, h)], .011, '#93c77e', 4, 0)
        with k.at(x, y, h, a, tip=.35):
            petals(k, .088)
    for i in range(6):
        with k.at(.2 * math.cos(i * 2.1), .2 * math.sin(i * 2.1), .03, i * 1.3, tip=.6):
            k.ball(0, -.06, 0, (.032, .09, .012), '#a4d490', 6)
    return k


def lavender():
    k = Kit(207)
    for i in range(12):
        a, r = i * 2.4, .08 + .3 * math.sqrt(i / 12)
        x, y, h = math.cos(a) * r, math.sin(a) * r, .2 + .07 * math.sin(i * 1.9)
        k.rod([(x * .7, y * .7, -.03), (x, y, h)], .01, '#93c77e', 4, 0)
        for j in range(3):
            k.ball(x * (1 + .04 * j), y * (1 + .04 * j), h + .055 * j, (.034 - .006 * j, .034 - .006 * j, .036), rgb('#ffffff') * (.9 + .05 * j), 6, tint=True)
    k.ball(0, 0, .05, (.27, .27, .09), '#9dce88', 9)
    return k


def tulips():
    k = Kit(208)
    for i in range(6):
        a, r = i * 2.4, .06 + .19 * math.sqrt(i / 6)
        x, y, h = math.cos(a) * r, math.sin(a) * r, .22 + .05 * math.sin(i * 1.9)
        k.rod([(x, y, -.03), (x, y, h)], .012, '#93c77e', 4, 0)
        k.turned(x, y, h - .01, [(0, 0), (.042, .02), (.05, .06), (.036, .1), (0, .075)], TINT, 7, tint=True)
        with k.at(x, y, .04, a, tip=.9):
            k.ball(0, -.07, 0, (.022, .085, .01), '#a4d490', 5)
    return k


def boulder():
    k = Kit(209)
    k.ball(0, 0, .16, (.48, .4, .34), TINT, 22, tint=True).ball(.34, -.18, .07, (.2, .18, .15), rgb('#ffffff') * .94, 15, tint=True)
    k.ball(-.06, .02, .3, (.36, .3, .235), '#a9d994', 20)  # moss, like icing
    for i in range(3):
        k.ball(-.2 + .17 * i, -.12 + .1 * (i % 2), .52, .032, ('#ffffff', PINK, BUTTER)[i], 6)
    return k


def stack():
    """Stones someone balanced on a quiet day."""
    k = Kit(210)
    for x, y, z, r in ((0, 0, .1, (.34, .3, .15)), (.02, .01, .31, (.25, .22, .115)), (-.02, 0, .475, (.18, .16, .085)), (.01, 0, .595, (.11, .1, .06))):
        k.ball(x, y, z, r, rgb('#ffffff') * (.92 + .12 * z), 20, tint=True)
    k.ball(.38, -.15, .04, (.13, .11, .085), rgb('#ffffff') * .95, 9, tint=True).ball(-.35, .14, .04, (.12, .11, .08), rgb('#ffffff') * .9, 9, tint=True)
    return k.blooms([(.28, .22, .1), (-.3, -.2, .09)], .045, ('#ffffff', PINK))


# ---- the tree of the round
def sprout():
    k = Kit(221)
    k.ball(0, 0, .0, (.3, .3, .09), '#b98c6a', 14)
    k.rod([(0, 0, 0), (.015, 0, .16), (0, 0, .34)], [.032, .027, .024], '#9ccf7e', 8, 1)
    for g in (1, -1):
        with k.at(0, 0, .33, lean=0):
            with k.at(g * .15, 0, .07, lean=-g * .5):
                k.ball(0, 0, 0, (.165, .09, .034), rgb('#a8dc88') * (1.02 if g > 0 else .95), 14)
                k.ball(g * -.01, 0, .02, (.13, .016, .022), '#c9efb0', 8)
    return k


def sapling():
    k = Kit(222)
    k.ball(0, 0, .0, (.32, .32, .08), '#b98c6a', 14)
    k.rod([(0, 0, -.02), (.02, 0, .45), (0, 0, .95)], [.06, .045, .035], BARK, 9, 1)
    crown(k, 0, 0, 1.12, .42, '#a8dc88', 6, 12)
    for g, z in ((1, .5), (-1, .66)):
        with k.at(g * .13, 0, z, lean=-g * .6):
            k.ball(0, 0, 0, (.12, .06, .025), '#b7e497', 10)
    k.rod([(.12, 0, 0), (.12, 0, .8)], .018, '#f3d3a4', 6, 1).rod([(-.03, 0, .55), (.05, -.05, .57), (.14, 0, .55)], .015, PINK, 6, 1)
    return k


def grandtree():
    """What the sapling has become when the round is over."""
    k = Kit(223)
    bark = lambda v: rgb(BARK) * (1 + .07 * np.sin(np.arctan2(v[:, 1], v[:, 0]) * 7 + v[:, 2] * 2))[:, None]
    k.turned(0, 0, -.12, [(.46, 0), (.33, .14), (.25, .4), (.21, .9), (.23, 1.4), (.1, 1.7)], bark, 20)
    for i in range(5):
        a = i * TAU / 5 + .5
        k.rod([(math.cos(a) * .2, math.sin(a) * .2, .16), (math.cos(a) * .42, math.sin(a) * .42, .02), (math.cos(a) * .6, math.sin(a) * .6, -.06)], [.1, .08, .04], BARK, 8, 1)
    for a, h in ((.4, 1.75), (2.5, 1.65), (4.4, 1.85)):
        k.rod([(0, 0, 1.0), (math.cos(a) * .4, math.sin(a) * .4, h)], [.12, .07], BARK, 8, 0)
    green = '#a6db8b'
    for x, y, z, r, e in ((0, 0, 2.35, 1.0, 1.), (.78, .1, 2.0, .62, .95), (-.74, .2, 1.98, .66, .97), (.1, -.66, 1.95, .56, 1.), (.05, .7, 2.05, .6, .92), (.0, .05, 2.95, .55, 1.04)):
        crown(k, x, y, z, r, rgb(green) * e, 7, 13)
    ways = []
    for i in range(40):  # blossom
        a, q = i * 2.4, .2 + 1.6 * ((i + .5) / 40)
        ways.append((math.cos(a) * math.sin(q), math.sin(a) * math.sin(q), math.cos(q)))
    for i, (x, y, z) in enumerate(k.around((0, 0, 2.2), ways)):
        k.ball(x, y, z, .08, ('#ffffff', PINK, '#fff3d0')[i % 3], 7)
    # A swing.
    k.rod([(1.02, -.12, 1.75), (1.02, -.12, .5)], .013, CREAM, 5, 0).rod([(1.02, .2, 1.75), (1.02, .2, .5)], .013, CREAM, 5, 0).box(1.02, .04, .46, .2, .46, .045, PINK, .015)
    return k


# ---- along the lanes
def lanepost():
    k = Kit(231)
    k.turned(0, 0, -.2, [(.09, 0), (.075, .24), (.035, .28), (.028, 1.05)], '#fffaf0', 9)
    k.rod([(0, 0, .82), (.0, 0, .98), (.09, 0, 1.06), (.17, 0, .99)], .02, '#fffaf0', 6, 1)
    k.ball(.17, 0, .88, (.075, .075, .085), '#ffe6a8', 10, glow=1.).turned(.17, 0, .93, [(.085, 0), (.03, .05), (0, .07)], PINK, 9)
    return k.blooms([(.06 * math.cos(i * 2.1), .06 * math.sin(i * 2.1), .1) for i in range(3)], .045)


def seat():
    k = Kit(232)
    for i in range(3):
        k.box(0, -.1 + i * .1, .2, .85, .085, .035, '#f3d3a4', .012)
    k.box(0, .18, .32, .85, .035, .09, '#f3d3a4', .012).box(0, .18, .44, .85, .035, .07, '#f3d3a4', .012)
    for g in (1, -1):
        k.box(g * .35, 0, 0, .05, .28, .21, '#fffaf0', .015).box(g * .35, .19, .1, .045, .045, .42, '#fffaf0', .015)
    return k


def rail():
    """One length of low fence, along x."""
    k = Kit(233)
    for x in (-.45, 0, .45):
        k.box(x, 0, -.1, .07, .06, .42, '#fffaf0', .025)
    return k.box(0, 0, .1, 1.02, .03, .045, '#fffaf0', .012).box(0, 0, .22, 1.02, .03, .045, '#fffaf0', .012)


def shrub():
    return Kit(234).bush(0, 0, .26, '#a4d68c', flowers='#ffffff')


def tuft():
    k = Kit(235)
    for i in range(3):
        with k.at(.035 * (i - 1), 0, -.02, 0, lean=(i - 1) * .4):
            h = .13 if i == 1 else .1
            v = np.array([(-.02, 0, 0), (.02, 0, 0), (-.017, -.004, h * .55), (.017, -.004, h * .55), (0, -.01, h)])
            k.put(v, [(0, 1, 3), (0, 3, 2), (2, 3, 4)], np.tile([0, -.5, .85], (5, 1)), np.array([rgb('#ffffff') * e for e in (.8, .8, .95, .95, 1.08)]), tint=True)
            k.put(v, [(0, 1, 3), (0, 3, 2), (2, 3, 4)], np.tile([0, .5, .85], (5, 1)), np.array([rgb('#ffffff') * e for e in (.8, .8, .95, .95, 1.08)]), tint=True)
    return k


def bud():
    """One small flower for the lawn."""
    k = Kit(236)
    with k.at(0, 0, .05):
        return petals(k, .062, 5)


def pebble():
    return Kit(237).ball(0, 0, .01, (.13, .11, .07), TINT, 8, tint=True)


def slab():
    """A stepping stone."""
    return Kit(238).ball(0, 0, .0, (.42, .35, .075), TINT, 24, tint=True)


def mat():
    """Where the companion spends its days: a round rug, a lantern, books, and a cushion for whoever comes by."""
    k = Kit(240)
    ring = lambda v: np.where((np.floor(np.hypot(v[:, 0:1], v[:, 1:2]) * 4.4) % 2) == 0, rgb('#fff3de'), rgb('#f9c3cb'))
    k.turned(0, 0, -.03, [(1.06, 0), (1.07, .05), (1.03, .075), (.92, .078), (.69, .078), (.68, .078), (.46, .078), (.45, .078), (.23, .078), (.22, .078), (0, .078)], ring, 48)
    for i in range(36):
        a = i * TAU / 36
        k.ball(math.cos(a) * 1.09, math.sin(a) * 1.09, .012, (.045, .045, .02), '#fff3de', 6)
    with k.at(.88, .5, .03):  # the lantern
        k.turned(0, 0, 0, [(.14, 0), (.13, .05), (.1, .07)], '#fffaf0', 16).turned(0, 0, .06, [(.085, 0), (.105, .09), (.085, .19)], '#ffe6a8', 14, gloss=.5, glow=1.)
        k.cone(0, 0, .24, .15, .12, PINK, 2, .1, .02).rod([(math.cos(q) * .07, 0, .37 + math.sin(q) * .08) for q in np.linspace(0, PI, 9)], .012, OAK, 6, 0)
    for i, (c, w) in enumerate(((BLUE, .36), (BERRY, .33), (BUTTER, .3))):  # books
        with k.at(-.86, .42, .045 + i * .075, .3 + .35 * math.sin(i * 2)):
            k.box(0, 0, 0, w, w * .74, .07, c, .015).box(.012, 0, .013, w - .015, w * .74 - .02, .044, '#fffaf0', .006)
    k.ball(-.42, .84, .1, (.25, .25, .085), MINT, 18).ball(-.42, .84, .175, (.03, .03, .015), CREAM, 7)
    return k.pot(1.02, -.12, bloom=BUTTER)


def toadstool():
    k = Kit(239)
    for x, y, r in ((0, 0, .1), (.15, .04, .065)):
        k.turned(x, y, -.02, [(r * .5, 0), (r * .36, r * .8), (r * .4, r * 1.3)], '#fff1df', 8).ball(x, y, r * 1.15, (r * 1.15, r * 1.15, r * .8), TINT, 11, tint=True)
        for i in range(4):
            k.ball(x + math.cos(i * 1.6) * r * .7, y + math.sin(i * 1.6) * r * .7, r * 1.72, r * .17, '#ffffff', 5)
    return k


# ---- in the air
def cloud_a():
    k = Kit(251)
    for x, y, z, r in ((0, 0, .2, .95), (.95, .1, .02, .72), (-.95, .05, 0, .76), (.45, -.35, -.05, .62), (-.45, -.32, .02, .66), (1.62, .0, -.16, .45), (-1.62, 0, -.18, .48), (.05, .1, .62, .62)):
        k.ball(x, y, z, (r, r * .85, r * .72), '#ffffff', 16)
    return k


def cloud_b():
    k = Kit(252)
    for x, y, z, r in ((0, 0, .1, .72), (.72, 0, -.02, .54), (-.68, 0, -.03, .5), (.1, -.2, -.1, .56), (1.2, 0, -.14, .34)):
        k.ball(x, y, z, (r, r * .85, r * .72), '#ffffff', 14)
    return k


def wing():
    """One wing of a butterfly, from the body out along +x."""
    k = Kit(253)
    k.ball(.055, .025, 0, (.055, .045, .006), TINT, 8, tint=True).ball(.045, -.032, 0, (.04, .034, .005), rgb('#ffffff') * .88, 7, tint=True).ball(.07, .03, .003, (.02, .017, .005), '#fffaf0', 6)
    return k


def bird():
    """Flies towards -y; the wings are `feather`."""
    k = Kit(254)
    k.ball(0, 0, 0, (.1, .17, .09), TINT, 12, tint=True).ball(0, -.14, .06, .085, TINT, 12, tint=True).ball(0, -.02, -.025, (.075, .13, .07), '#fffaf0', 10).ball(0, -.235, .05, (.02, .04, .016), '#f6a05c', 6)
    for g in (1, -1):
        k.ball(g * .055, -.19, .085, .013, '#4d3a45', 5)
        with k.at(g * .035, .2, .02, -g * .2):
            k.ball(0, 0, 0, (.03, .1, .012), rgb('#ffffff') * .9, 6, tint=True)
    return k


def feather():
    k = Kit(255)
    return k.ball(.15, 0, 0, (.17, .075, .014), TINT, 9, tint=True).ball(.24, .02, 0, (.1, .06, .012), rgb('#ffffff') * .9, 8, tint=True)


def balloon():
    """A hot-air balloon that drifts past now and then."""
    k = Kit(256)
    seg = 24
    prof = [(.16, 0), (.4, .35), (.78, .95), (.92, 1.45), (.8, 1.95), (.45, 2.28), (0, 2.38)]
    q = np.linspace(0, len(prof) - 1, 15)
    p = [(np.interp(t, range(len(prof)), [a for a, _ in prof]), np.interp(t, range(len(prof)), [b for _, b in prof])) for t in q]
    k.turned(0, 0, .55, p, lambda v: np.where((np.floor(np.arctan2(v[:, 1:2], v[:, 0:1]) / TAU * 8 + 8) % 2) == 0, rgb(PINK), rgb('#fffaf0')), 48)
    for i in range(4):
        a = i * PI / 2 + PI / 4
        k.rod([(math.cos(a) * .15, math.sin(a) * .15, .2), (math.cos(a) * .17, math.sin(a) * .17, .58)], .008, OAK, 4, 0)
    k.box(0, 0, 0, .3, .3, .22, '#d9a56c', .05).box(0, 0, .2, .34, .34, .05, '#e8bd86', .02)
    return k


ITEMS = {f.__name__: f for f in (raintree, trumpet, pine, palm, bougain, daisy, lavender, boulder, stack)}
GROWING = {'sprout': sprout, 'sapling': sapling, 'grandtree': grandtree}
LANE = {f.__name__: f for f in (tulips, lanepost, seat, rail, shrub, tuft, bud, pebble, slab, toadstool, mat)}
AIR = {f.__name__: f for f in (cloud_a, cloud_b, wing, bird, feather, balloon)}
NATURE = {**ITEMS, **GROWING, **LANE, **AIR}
