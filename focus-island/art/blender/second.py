"""The second island: houses on stilts around a lagoon, under a tree as tall as a castle. Fronts look at -y, the ground is z = 0."""
from kit import *
from finds import net
from homes import bamboo, chimney, round_window

TEAK, TEAK2, REED, REED2 = '#d9a878', '#c08e62', '#f0d9a2', '#e2c283'
DECK = ('#ecc898', '#e4bb88', '#f2d3a8')
WALL = ('#fff1dc', '#fbe3d0', '#eef2e0', '#f3e7f2')
CREST = '#fff6e6'


# ---- pieces they share
def deck(k, x, y, z, w, d, posts=((1, 1), (1, -1), (-1, 1), (-1, -1)), deep=.5):
    """Boards on posts. `z` is the top."""
    n = max(4, round(w / .17))
    for i in range(n):
        k.box(x - w / 2 + w * (i + .5) / n, y, z - .07, w / n * .9, d + .03 * (i % 2), .07, DECK[i % 3], .014)
    k.box(x, y, z - .15, w * .96, d * .94, .08, TEAK2, .02)
    for a, b in posts:
        k.rod([(x + a * (w / 2 - .14), y + b * (d / 2 - .14), -deep), (x + a * (w / 2 - .14), y + b * (d / 2 - .14), z - .1)], .075, OAK, 9, 1)
        k.ball(x + a * (w / 2 - .14), y + b * (d / 2 - .14), .0, (.13, .13, .07), STONE, 9)
    return k


def rail(k, points, z, h=.26, c=CREST):
    for (x0, y0), (x1, y1) in zip(points, points[1:]):
        long = math.hypot(x1 - x0, y1 - y0)
        n = max(1, round(long / .16))
        for i in range(n + 1):
            q = i / n
            k.box(x0 + (x1 - x0) * q, y0 + (y1 - y0) * q, z, .034, .034, h, c, .01)
        k.rod([(x0, y0, z + h), (x1, y1, z + h)], .026, c, 7, 1)
    return k


def steps(k, x, y, z, w=.62, n=4, run=.17):
    """Down from the edge of a deck, towards you."""
    for i in range(n):
        k.box(x, y - run * (i + .5), z * (1 - (i + 1) / (n + 1)) - .05, w, run * 1.05, .06, DECK[i % 3], .015)
    for g in (1, -1):
        k.rod([(x + g * w * .5, y, z - .06), (x + g * w * .5, y - run * n, .02)], .032, TEAK2, 7, 1)
    return k


def lantern(k, x, y, z, r=.1, c='#ffd9a0', cord=.12):
    """A paper lantern on a cord."""
    k.rod([(x, y, z + cord + r), (x, y, z + r * .8)], .008, OAK, 5, 1)
    k.turned(x, y, z, [(r * .42, -r * .95), (r * .86, -r * .55), (r, 0), (r * .86, r * .55), (r * .42, r * .95), (0, r * .96)], c, 14, glow=1.)
    k.turned(x, y, z, [(r * .46, r * .86), (r * .46, r * 1.06), (0, r * 1.08)], TEAK2, 10).turned(x, y, z, [(0, -r * 1.12), (r * .4, -r * 1.08), (r * .44, -r * .88)], TEAK2, 10)
    return k.rod([(x, y, z - r * 1.1), (x, y, z - r * 1.7)], .012, PINK, 5, 1)


def horns(k, x, y, z, w, d, h, over=.13, side=.14):
    """The curled ends of a Thai roof whose ridge runs from side to side."""
    W, D = w + side * 2, d / 2 + over
    for e in (1, -1):
        k.rod([(x + e * W / 2, y, z + h - .02), (x + e * (W / 2 + .05), y, z + h + .16), (x + e * (W / 2 + .01), y, z + h + .3), (x + e * (W / 2 + .07), y, z + h + .4)], [.05, .04, .028, .012], CREST, 8, 2)
        for g in (1, -1):
            low = z + h - D * h / (d / 2) + .1
            k.rod([(x + e * W / 2, y + g * D * .94, low + .05), (x + e * W / 2, y + g * (D + .07), low + .04), (x + e * W / 2, y + g * (D + .13), low + .16)], [.036, .034, .012], CREST, 7, 2)
    return k


def thai(k, x, y, z, w, d, h, roof=1.0, wall=WALL[0], turn=0., door=None, trim='#f0b98c', windows=True):
    """One room with walls that lean in and a steep roof. The ridge runs from side to side."""
    with k.at(x, y, z, turn):
        k.box(0, 0, 0, w, d, h, wall, .05, taper=.93, split=2)
        for e in (1, -1):  # corner posts and a belt
            for g in (1, -1):
                k.rod([(e * w * .49, g * d * .49, 0), (e * w * .458, g * d * .458, h)], .038, TEAK, 7, 1)
        k.box(0, 0, h * .02, w + .05, d + .05, .07, TEAK, .02).box(0, 0, h - .05, w * .94 + .06, d * .94 + .06, .07, TEAK, .02)
        # Two roofs, the upper one steeper.
        k.gable(0, 0, h, w * .96, d * .96, roof, TINT, .24, 6, wall, CREST, .2, .16, .2)
        horns(k, 0, 0, h, w * .96, d * .96, roof, .24, .16)
        with k.at(0, -d * .475, 0):
            if door is not None:
                k.door(door, .44, .72, trim, CREST, y=-.0)
                if windows:
                    for a in (door - w * .36, door + w * .36):
                        if abs(a) < w * .4:
                            k.window(a, .3, .3, .4, CREST, trim)
            elif windows:
                k.window(0, .3, .4, .42, CREST, trim)
        if windows:
            for e in (1, -1):
                with k.at(e * w * .475, 0, 0, e * PI / 2):
                    k.window(0, .32, .34, .4, CREST)
            with k.at(0, d * .475, 0, PI):
                k.window(0, .32, .4, .4, CREST)
    return k


def jar(k, x, y, r=.15, c='#c98f6b', z=0.):
    """A water jar with a wooden lid."""
    k.turned(x, y, z, [(r * .55, 0), (r * .92, r * .5), (r, r * 1.0), (r * .82, r * 1.5), (r * .62, r * 1.62), (r * .72, r * 1.75), (0, r * 1.72)], c, 16, gloss=.35)
    return k.turned(x, y, z + r * 1.74, [(r * .78, 0), (r * .78, .025), (0, .03)], TEAK, 14).ball(x, y, z + r * 1.95, r * .18, TEAK2, 7)


# ---- eight houses
def hut():
    """Bamboo walls and a thick round roof of reed."""
    k = Kit(901)
    deck(k, 0, 0, .42, 1.9, 1.75)
    k.turned(0, .12, .42, [(.72, 0), (.7, .8), (0, .81)], lambda v: rgb(REED2) * (.96 + .06 * np.sin(np.arctan2(v[:, 1:2], v[:, :1]) * 24)), 48)
    for z in (.5, 1.12):
        k.turned(0, .12, z, [(.735, 0), (.745, .03), (.735, .06)], TEAK, 28)
    k.dome(0, .12, 1.14, 1.12, .92, TINT, 5, .25)
    k.turned(0, .12, 1.06, [(.62, .02), (1.0, .05), (1.13, .1), (1.09, .04), (.68, -.02)], REED2, 26)
    k.turned(0, .12, 1.96, [(.24, 0), (.2, .12), (.1, .2), (0, .22)], REED, 14).rod([(0, .12, 2.14), (.03, .12, 2.34)], [.05, .02], REED2, 7, 2)
    with k.at(0, -.58, .42):
        k.door(0, .42, .64, '#e6a08f', CREST, y=.0)
    for a in (1.15, -1.15, PI):
        with k.at(math.sin(a) * .7, .12 - math.cos(a) * .7, .42, a):
            round_window(k, 0, .44, .15, CREST, -.015)
    rail(k, [(-.4, -.84), (-.91, -.84), (-.91, .4)], .42), rail(k, [(.4, -.84), (.91, -.84), (.91, .4)], .42)
    steps(k, 0, -.88, .42, .6, 3), lantern(k, .72, -.86, .98, .1)
    k.rod([(.72, -.86, .42), (.72, -.86, 1.3)], .022, OAK, 6, 1)
    return jar(k, -.66, -.55, .14, z=.42).bush(1.12, .5, .2, flowers=PINK)


def upturned():
    """An old boat, turned over, makes a good roof."""
    k = Kit(902)
    deck(k, 0, 0, .42, 2.0, 1.7)
    k.box(0, .12, .42, 1.42, 1.1, .74, WALL[1], .06, taper=.96, split=2)
    # The hull: ribs from side to side, higher in the middle, pointed at both ends.
    m, n = fine(19, 9), fine(13, 7)
    q, a = np.linspace(-1, 1, m)[:, None], np.linspace(-PI / 2, PI / 2, n)[None]
    wide = np.sqrt(np.clip(1 - np.abs(q) ** 2.6, 0, 1))
    v = np.stack([q * 1.24 * np.ones_like(a), .12 + .86 * wide * np.sin(a), 1.06 + .16 * np.abs(q) ** 3 + (.86 * wide ** .7) * np.cos(a) ** .8], 2)
    c = rgb(TINT) * (.94 + .06 * np.cos(a * 9))[..., None] * np.ones_like(v)
    net(k, v, c, m, n, tint=True), net(k, (v - A(0, .12, 1.0)) * .965 + A(0, .12, .99), np.broadcast_to(rgb(TEAK), v.shape), m, n)
    p = np.linspace(-1, 1, 17)
    k.rod(np.stack([p * 1.27, np.full(17, .12), 1.07 + .16 * np.abs(p) ** 3 + .87 * np.clip(1 - np.abs(p) ** 2.6, 0, 1) ** .35], 1), .045, CREST, 8, 2)
    for g in (1, -1):
        k.rod(np.stack([p * 1.26, .12 + g * .88 * np.sqrt(np.clip(1 - np.abs(p) ** 2.6, 0, 1)), 1.06 + .16 * np.abs(p) ** 3], 1), .038, CREST, 7, 2)
    with k.at(0, -.42, .42):
        k.door(-.3, .42, .66, '#8fbfd2', CREST), k.window(.34, .26, .36, .34, CREST, '#8fbfd2', True)
    for g in (1, -1):
        with k.at(g * .7, .12, .42, g * PI / 2):
            round_window(k, 0, .42, .15, CREST, -.0)
    with k.at(0, .67, .42, PI):
        k.window(0, .26, .44, .36, CREST)
    steps(k, -.3, -.86, .42, .6, 3)
    rail(k, [(.14, -.8), (.94, -.8), (.94, .2)], .42)
    with k.at(1.16, -.1, .0, .3, lean=.12):  # an oar and a ring
        k.rod([(0, 0, 0), (0, 0, 1.15)], .024, TEAK, 7, 1).ball(0, 0, 1.24, (.085, .02, .17), '#f7b6bf', 10)
    k.rod([(.94 + .0, -.55 + .13 * math.cos(b), .6 + .13 * math.sin(b)) for b in np.linspace(0, TAU, 17)], .034, '#ffffff', 8, 0)
    chimney(k, .5, .45, 1.5, .55, .19)
    return jar(k, .7, -.55, .13, '#9fb9a9', .42).bush(-1.18, .3, .2, flowers=BUTTER)


def porch_house():
    """A Thai house with a wide veranda in front."""
    k = Kit(903)
    deck(k, 0, -.08, .52, 2.3, 2.1, ((1, 1), (1, -1), (-1, 1), (-1, -1), (0, 1), (0, -1)))
    thai(k, 0, .32, .52, 1.75, 1.1, .92, 1.12, WALL[0], door=-.3, trim='#8fc0a4')
    # A lower roof over the veranda.
    for g in (1, -1):
        k.rod([(g * .92, -.92, .52), (g * .92, -.92, 1.22)], .036, TEAK, 7, 1)
    k.skin(lambda u, t: np.stack([(u - .5) * 2.16, -.1 - t * .98, 1.5 - t * .3 + .05 * t ** 3], 1), 4, 10, TINT)
    k.rod([(-1.08, -.1, 1.52), (1.08, -.1, 1.52)], .036, CREST, 7, 1)
    v = np.array([(a, b, c) for b, c in ((-.1, 1.46), (-1.05, 1.17)) for a in (-1.06, 1.06)])
    k.put(v, [(0, 1, 3), (0, 3, 2)], np.tile([0, 0, -1.], (4, 1)), rgb(CREST) * .82)
    rail(k, [(-.62, -1.08), (-1.1, -1.08), (-1.1, .1)], .52), rail(k, [(.06, -1.08), (1.1, -1.08), (1.1, .1)], .52)
    steps(k, -.3, -1.12, .52, .62, 4, .15)
    lantern(k, .5, -.9, 1.0, .1, '#ffcf9a', .1)
    k.box(.66, -.5, .52, .62, .4, .16, TEAK, .03).ball(.52, -.5, .74, (.16, .15, .08), '#f7b6bf', 11).ball(.82, -.5, .74, (.15, .15, .08), MINT, 11)
    chimney(k, -.55, .62, 1.9, .55, .2)
    return jar(k, -.86, -.8, .14, z=.52).bush(1.32, .55, .22, flowers='#ffffff').pot(.98, -1.36, bloom=PINK)


def lantern_house():
    """Round as a paper lantern, and as bright."""
    k = Kit(904)
    deck(k, 0, 0, .5, 2.0, 1.9)
    ribs = lambda v: mix(rgb('#ffe9c4') * np.ones_like(v), rgb('#ffd8b0'), np.clip(np.sin(v[:, 2:3] * 15), 0, 1) ** 4)
    k.turned(0, .08, .5, [(.56, 0), (.6, .05), (.86, .36), (.94, .76), (.86, 1.16), (.6, 1.44), (.56, 1.48), (0, 1.49)], ribs, 30, glow=.12)
    for z, r in ((.13, .7), (.36, .87), (.76, .95), (1.16, .87), (1.39, .7)):
        k.turned(0, .08, .5 + z, [(r - .01, -.022), (r + .022, 0), (r - .01, .022)], TEAK, 30)
    k.cone(0, .08, 1.94, 1.08, .86, TINT, 5, .24, .2, None)
    k.ball(0, .08, 2.86, .1, BUTTER, 12, gloss=.3).rod([(0, .08, 2.92), (0, .08, 3.1)], [.03, .01], BUTTER, 7, 2)
    with k.at(0, -.74, .5):
        k.door(0, .46, .78, '#b69ad0', CREST, y=-.06)
    for a in (.95, -.95, 2.2, -2.2):
        with k.at(math.sin(a) * .945, .08 - math.cos(a) * .945, .5, a):
            round_window(k, 0, .76, .19, CREST, -.01)
    rail(k, [(-.4, -.92), (-.96, -.92), (-.96, .92), (.96, .92), (.96, -.92), (.4, -.92)], .5)
    steps(k, 0, -.95, .5, .6, 4, .15)
    for g in (1, -1):
        k.rod([(g * .94, -.9, .5), (g * .94, -.9, 1.34), (g * .8, -.98, 1.46)], .024, OAK, 6, 1), lantern(k, g * .8, -.98, 1.18, .1, '#ffc7b0', .1)
    return k.bush(-1.18, -.3, .21, flowers=LAV).pot(1.2, .2, bloom=BUTTER)


def twins():
    """Two Thai houses share a terrace with a small tree in the middle."""
    k = Kit(905)
    deck(k, 0, -.05, .56, 2.7, 2.2, ((1, 1), (1, -1), (-1, 1), (-1, -1), (0, 1), (0, -1), (.5, -1), (-.5, 1)))
    thai(k, .16, .46, .56, 1.7, 1.02, .98, 1.16, WALL[0], door=.3, trim='#e39a94')
    thai(k, -.86, -.32, .56, 1.36, .84, .86, .98, WALL[3], turn=PI / 2, trim='#e39a94', windows=False)
    with k.at(-.86, -.96, .56):
        k.window(0, .3, .36, .4, CREST, '#e39a94', True)
    with k.at(-.47, -.35, .56, PI / 2):
        k.window(0, .3, .32, .38, CREST)
    with k.at(-1.25, -.32, .56, -PI / 2):
        k.window(-.3, .3, .32, .38, CREST), k.window(.3, .3, .32, .38, CREST)
    # The tree grows up through the boards.
    k.turned(.86, -.5, .5, [(.24, 0), (.26, .05), (.24, .1), (.2, .08)], CREST, 16).rod([(.86, -.5, -.2), (.88, -.5, .9), (.82, -.48, 1.36)], [.07, .055, .045], TEAK2, 8, 1)
    k.leafy(.84, -.48, 1.62, .42, '#a5d6a4', 6).blooms([(.84 + .36 * math.cos(i * 2.4), -.48 + .36 * math.sin(i * 2.4) - .06, 1.6 + .1 * (i % 4)) for i in range(9)], .055, ('#ffffff', '#fff0b8'))
    rail(k, [(-.2, -1.12), (.0, -1.12)], .56), rail(k, [(.72, -1.12), (1.32, -1.12), (1.32, 1.02)], .56)
    steps(k, .36, -1.16, .56, .64, 4, .15)
    lantern(k, 1.3, -1.1, 1.24, .1), k.rod([(1.3, -1.1, .56), (1.3, -1.1, 1.5)], .022, OAK, 6, 1)
    chimney(k, .7, .72, 1.95, .6, .2)
    return jar(k, -.28, -.86, .13, z=.56), k.bush(-1.5, .7, .24, flowers=PINK).pot(1.05, -.95, bloom=BUTTER)


def windpipes():
    """A long hall with a curved roof of reed, open at the front."""
    k = Kit(906)
    deck(k, 0, 0, .56, 2.5, 2.2, ((1, 1), (1, -1), (-1, 1), (-1, -1), (0, 1), (0, -1)))
    k.box(0, .28, .56, 2.0, 1.34, 1.02, WALL[2], .06, taper=.96, split=2)
    for x in (-.98, -.33, .33, .98):
        k.rod([(x, -.42, .56), (x * .97, -.4, 1.58)], .036, TEAK, 7, 1)
    # Ridge from front to back, sagging in the middle and lifted at both ends.
    for g in (1, -1):
        k.skin(lambda u, t: np.stack([g * (1.3 * t), (u - .5) * 2.62, 1.54 + 1.3 * (1 - t) ** 1.35 - .04 * t + .16 * np.abs(u * 2 - 1) ** 2.2], 1), 7, 11, TINT)
    s = np.linspace(-1.31, 1.31, 13)
    k.rod(np.stack([np.zeros(13), s, 2.86 + .16 * np.abs(s / 1.31) ** 2.2], 1), .055, CREST, 8, 2)
    end = [(1.24 * a, 1.5 + 1.26 * (1 - abs(a)) ** 1.35) for a in np.linspace(-1, 1, 17)]
    for t, y in ((0, -.4), (PI, .93)):
        with k.at(0, y, 0, t):
            k.plate([(a * .96, b) for a, b in end], .04, WALL[2], .01)
            round_window(k, 0, 2.05, .2, CREST, -.05)
    for y in (-1.3, 1.3):
        q = np.linspace(-1, 1, 15)
        k.rod(np.stack([1.31 * q, np.full(15, y), 1.68 + 1.3 * (1 - np.abs(q)) ** 1.35], 1), .042, CREST, 7, 2)
        for g in (1, -1):
            k.rod([(g * .05, y, 2.98), (g * -.1, y * 1.02, 3.2), (g * -.2, y * 1.02, 3.34)], [.036, .028, .012], CREST, 7, 2)
    with k.at(0, -.41, .56):
        k.door(0, .56, .82, '#7fb3c9', CREST)
        for g in (1, -1):
            k.window(g * .65, .28, .38, .48, CREST, '#7fb3c9', True)
    for g in (1, -1):
        with k.at(g * .975, .28, .56, g * PI / 2):
            k.window(-.34, .3, .36, .46, CREST), k.window(.34, .3, .36, .46, CREST)
    with k.at(0, .95, .56, PI):
        k.window(-.45, .3, .4, .46, CREST), k.window(.45, .3, .4, .46, CREST)
    rail(k, [(-.42, -1.06), (-1.2, -1.06), (-1.2, .5)], .56), rail(k, [(.42, -1.06), (1.2, -1.06), (1.2, .5)], .56)
    steps(k, 0, -1.1, .56, .72, 4, .15)
    for i in range(5):  # chimes of bamboo in the wind
        k.rod([(-.9 + .07 * i, -1.02, 1.52), (-.9 + .07 * i, -1.02, 1.42)], .006, OAK, 4, 1).rod([(-.9 + .07 * i, -1.02, 1.42), (-.9 + .07 * i, -1.02, 1.12 + .05 * i)], .02, '#a9d483', 7, 1)
    lantern(k, .82, -1.0, 1.3, .11, '#ffcf9a', .12)
    return jar(k, .95, -.75, .15, '#9fb9a9', .56).bush(1.42, .4, .22).bush(-1.42, -.4, .2, flowers=PINK)


def spire():
    """A tall house of three storeys, each smaller than the one below, with a needle on top."""
    k = Kit(907)
    deck(k, 0, 0, .56, 2.3, 2.2)
    z = .56
    for i, (w, h, c) in enumerate(((1.55, 1.0, WALL[0]), (1.18, .8, WALL[1]), (.84, .66, WALL[3]))):
        k.box(0, .06, z, w, w, h, c, .05, taper=.95, split=2)
        for e in (1, -1):
            for g in (1, -1):
                k.rod([(e * w * .49, .06 + g * w * .49, z), (e * w * .465, .06 + g * w * .465, z + h)], .036, TEAK, 7, 1)
        top = z + h
        W, R = w * .5 + .32, w * .5 * .62  # a four-sided roof with lifted corners
        for t in range(4):
            with k.at(0, .06, 0, t * PI / 2):
                k.skin(lambda u, q: np.stack([(u - .5) * 2 * (R + (W - R) * q), -(R + (W - R) * q), top + .5 * (1 - q) ** 1.3 - .1 * q + .16 * q * np.abs(u * 2 - 1) ** 5], 1), 4, max(5, round(W * 9)), TINT)
                v = np.array([(-W, -W, top + .02), (W, -W, top + .02), (R, -R, top - .02), (-R, -R, top - .02)])
                k.put(v, [(0, 1, 2), (0, 2, 3)], np.tile([0, 0, -1.], (4, 1)), rgb(CREST) * .82)
                k.rod([(R, -R, top + .5), ((R + W) / 2, -(R + W) / 2, top + .2), (W, -W, top + .06), (W + .08, -W - .08, top + .2)], [.034, .034, .034, .012], CREST, 7, 2)
        for t in range(4):
            with k.at(0, .06, z, t * PI / 2):
                with k.at(0, -w * .485, 0):
                    if i == 0 and t == 0:
                        k.door(0, .5, .8, '#d9939c', CREST), k.window(-.52, .32, .28, .42, CREST), k.window(.52, .32, .28, .42, CREST)
                    elif i == 0:
                        k.window(-.36, .32, .34, .44, CREST, '#d9939c'), k.window(.36, .32, .34, .44, CREST, '#d9939c')
                    else:
                        k.window(0, .24, .36 - .05 * i, .4 - .04 * i, CREST, None, t == 0)
        z = top + .42
    k.turned(0, .06, z - .1, [(.32, 0), (.24, .12), (.26, .18), (.16, .3), (.18, .36), (.1, .5), (.06, .8), (.02, 1.2), (0, 1.22)], '#fbd98f', 18, gloss=.45)
    rail(k, [(-.42, -1.06), (-1.1, -1.06), (-1.1, 1.02), (1.1, 1.02), (1.1, -1.06), (.42, -1.06)], .56)
    steps(k, 0, -1.1, .56, .72, 4, .15)
    for g in (1, -1):
        lantern(k, g * .98, -.98, 1.28, .11, '#ffcf9a', .14)
    return k.pot(.88, -1.32, bloom=PINK).pot(-.88, -1.32, bloom=BUTTER).bush(1.35, .3, .22, flowers='#ffffff')


def stacked():
    """Three round rooms like a stack of bowls, and a lookout at the top."""
    k = Kit(908)
    deck(k, 0, 0, .56, 2.2, 2.2)
    z = .56
    for i, (r, h, c) in enumerate(((.86, .98, WALL[2]), (.68, .8, WALL[1]), (.5, .62, WALL[0]))):
        k.turned(0, .05, z, [(r * .94, 0), (r, h * .3), (r, h * .75), (r * .92, h), (0, h + .01)], c, 28)
        k.turned(0, .05, z + h * .94, [(r + .02, -.04), (r + .05, 0), (r + .02, .04)], TEAK, 28)
        top = z + h
        k.dome(0, .05, top, r + .34, .46, TINT, 4, .22)
        k.turned(0, .05, top - .06, [(r * .8, .02), (r + .24, .04), (r + .35, .08), (r + .3, .02), (r * .86, -.02)], CREST, 28)
        n = 5 - i
        for j in range(n + 1):
            a = TAU * j / (n + 1)
            if i == 0 and j == 0:
                continue
            with k.at(math.sin(a) * r, .05 - math.cos(a) * r, z, a):
                k.window(0, h * .3, .3, .42 - .05 * i, CREST, None, i == 1) if i < 2 else round_window(k, 0, h * .5, .13, CREST, -.01)
        z = top + .36
    with k.at(0, -.8, .56):
        k.door(0, .5, .8, '#8ab0d6', CREST, y=.0)
    k.turned(0, .05, z, [(.16, 0), (.12, .1), (.1, .3), (.34, .36), (.36, .42), (0, .43)], CREST, 16)
    for i in range(6):
        a = TAU * i / 6
        k.rod([(.3 * math.cos(a), .05 + .3 * math.sin(a), z + .4), (.3 * math.cos(a), .05 + .3 * math.sin(a), z + .72)], .018, TEAK, 6, 1)
    k.ball(0, .05, z + .55, .13, '#ffe6a8', 12, glow=1.).cone(0, .05, z + .7, .46, .5, TINT, 3, .18, .1).turned(0, .05, z + 1.18, [(.03, 0), (.012, .22), (0, .23)], BUTTER, 8)
    rail(k, [(-.42, -1.06), (-1.06, -1.06), (-1.06, 1.06), (1.06, 1.06), (1.06, -1.06), (.42, -1.06)], .56)
    steps(k, 0, -1.1, .56, .72, 4, .15)
    lantern(k, .84, -.9, 1.3, .11, '#ffc7b0', .13), k.rod([(.84, -.9, .56), (.84, -.9, 1.56)], .022, OAK, 6, 1)
    return jar(k, -.82, -.8, .14, z=.56).bush(-1.32, .4, .22, flowers=LAV).pot(1.3, -.7, bloom=PINK)


STILTS = {'stilt_1a': hut, 'stilt_1b': upturned, 'stilt_2a': porch_house, 'stilt_2b': lantern_house, 'stilt_3a': twins, 'stilt_3b': windpipes, 'stilt_4a': spire, 'stilt_4b': stacked}


# ---- large things
def waterside():
    """The companion's house here: a terrace over a pool of lotus."""
    k = Kit(911)
    deck(k, 0, .12, .5, 2.9, 2.35, ((1, 1), (1, -1), (-1, 1), (-1, -1), (0, 1), (0, -1)))
    thai(k, -.3, .52, .5, 2.0, 1.3, 1.02, 1.34, WALL[0], door=.0, trim='#8fc4b4')
    thai(k, .98, .02, .5, 1.25, .84, .84, .94, WALL[1], turn=PI / 2, trim='#8fc4b4', windows=False)
    with k.at(.98, -.58, .5):
        k.window(0, .28, .4, .4, CREST, '#8fc4b4', True)
    with k.at(1.38, .02, .5, PI / 2):
        k.window(0, .28, .4, .4, CREST)
    with k.at(-.3, -.12, 1.2):  # paws over the door
        k.paw(0, .28, .15, PINK, -.03)
    rail(k, [(-.38, -1.0), (-1.4, -1.0), (-1.4, .3)], .5), rail(k, [(.42, -1.0), (1.4, -1.0)], .5)
    steps(k, 0, -1.05, .5, .74, 4, .16)
    for g, c in ((1, '#ffcf9a'), (-1, '#ffc7b0')):
        k.rod([(g * .52, -1.02, .5), (g * .52, -1.02, 1.5)], .024, OAK, 6, 1), lantern(k, g * .52, -1.05, 1.24, .11, c, .13)
    # The pool, with its stones, lotus and a fish.
    k.turned(-1.35, -1.32, -.05, [(.6, 0), (.6, .09), (0, .091)], '#9adbe0', 26, gloss=.85)
    for i in range(13):
        a = TAU * i / 13
        k.ball(-1.35 + .64 * math.cos(a), -1.32 + .64 * math.sin(a), .03, (.14, .12, .09 + .02 * (i % 3)), (STONE, '#efe6da', '#ddd3e2')[i % 3], 9)
    for x, y, r in ((-1.6, -1.2, .14), (-1.18, -1.5, .12), (-1.2, -1.12, .1)):
        k.turned(x, y, .045, [(r, 0), (r * .95, .014), (0, .008)], '#8fc98a', 14)
    for x, y in ((-1.58, -1.2), (-1.19, -1.49)):
        for j in range(6):
            a = TAU * j / 6
            k.ball(x + .045 * math.cos(a), y + .045 * math.sin(a), .1, (.035, .035, .05), '#ffb9cb', 7)
        k.ball(x, y, .12, .03, BUTTER, 7)
    k.ball(-1.42, -1.42, .045, (.09, .035, .02), '#ff9f7a', 8)
    bamboo(k, -1.72, .55, 1.9, .045, .1), bamboo(k, -1.6, .85, 2.3, .05, -.08)
    chimney(k, -.95, .92, 2.2, .62, .22)
    return jar(k, 1.12, -.78, .16, z=.5).pot(-.95, -.78, bloom=PINK).bush(1.72, .7, .26, flowers=PINK).bush(1.6, -.95, .2, flowers='#ffffff')


def moonbridge():
    """A high round bridge to the hot spring, with a row of lanterns. x runs along it; heights are above the sea."""
    k = Kit(912)
    L, y0, y1, W = math.hypot(6.05, 3.1), .52, 1.0, 1.0
    z = lambda t: y0 + (y1 - y0) * t + math.sin(PI * t) * 1.55
    rose, n = '#f0a59c', fine(38, 20)
    for i in range(n):
        t = (i + .5) / n
        with k.at(t * L, 0, z(t), lean=-math.atan2(z(t + .01) - z(t - .01), L * .02)):
            k.box(0, 0, -.05, L / n * .97, W + .04 * (i % 2), .07, DECK[i % 3], .016)
    q = np.linspace(-.02, 1.02, 27)
    for g in (1, -1):
        k.rod([(t * L, g * W * .43, z(t) - .13) for t in q], .1, rose, 9, 1)
        k.rod([(t * L, g * W * .54, z(t) + .5) for t in q], .048, rose, 9, 2).rod([(t * L, g * W * .54, z(t) + .25) for t in q], .026, CREST, 7, 1)
        for i in range(11):
            t = i / 10
            k.box(t * L, g * W * .54, z(t) - .14, .085, .085, .76, rose, .025).turned(t * L, g * W * .54, z(t) + .62, [(.06, 0), (.07, .04), (.03, .1), (0, .13)], BUTTER, 10, gloss=.4)
        for i in range(5):
            t = .1 + i * .2
            k.rod([(t * L, g * W * .54, z(t) + .5), (t * L, g * W * .54, z(t) + 1.15), (t * L, g * (W * .54 + .14), z(t) + 1.24), (t * L, g * (W * .54 + .22), z(t) + 1.2)], .02, OAK, 6, 1)
            lantern(k, t * L, g * (W * .54 + .22), z(t) + .94, .12, ('#ffd9a0', '#ffc2b4', '#ffe6b0')[i % 3], .1)
        for t in (.26, .74):
            k.rod([(t * L, g * W * .43, -2.5), (t * L, g * W * .43, z(t) - .08)], .1, rose, 9, 0).ball(t * L, g * W * .43, .02, (.18, .18, .1), STONE, 10)
    return k


def spring():
    """A warm pool among round stones, a spout of bamboo, and somewhere to leave a towel."""
    k = Kit(913)
    k.turned(0, 0, -.3, [(1.98, 0), (1.9, .5), (1.72, .6), (1.6, .56), (1.5, .3), (.0, .28)], '#e9ded0', 34)
    for i in range(23):
        a, r = TAU * i / 23, 1.8 + .07 * math.sin(i * 2.7)
        s_ = .22 + .07 * math.sin(i * 1.9 + 1)
        k.ball(r * math.cos(a), r * math.sin(a), .26, (s_, s_ * .92, s_ * .78), ('#e8dfd6', '#d9d0dd', '#f1e6d8', '#d5dcd6')[i % 4], 12)
    for x, y, r in ((-1.05, 1.92, .5), (-.55, 2.12, .4), (-1.55, 1.55, .38), (-1.02, 1.86, .3)):
        k.ball(x, y, .28 + (r < .35) * .5, (r, r * .86, r * .82), '#dcd3dc', 13)
    # Water runs from the rocks through a split cane.
    k.rod([(-1.0, 1.85, 1.02), (-.62, 1.16, .84)], .075, '#a9d483', 10, 1).rod([(-.62, 1.16, .82), (-.56, 1.05, .7), (-.55, 1.02, .34)], [.04, .045, .06], '#c9f0f2', 9, 1, gloss=.7)
    # A roof on two posts, with the towels under it.
    with k.at(1.62, 1.3, .1, -.86):
        for g in (1, -1):
            k.rod([(g * .62, 0, 0), (g * .62, 0, 1.45)], .05, TEAK, 8, 1)
        k.gable(0, 0, 1.42, 1.35, .9, .5, '#9fd0c0', .16, 4, TEAK, CREST, .1, .14, .2), horns(k, 0, 0, 1.42, 1.35, .9, .5, .16, .14)
        k.box(0, 0, .3, 1.2, .42, .07, DECK[0], .02).rod([(-.62, 0, .95), (.62, 0, .95)], .022, TEAK2, 7, 1)
        for x, c in ((-.3, '#ffffff'), (.02, '#f9bcc6'), (.32, '#b4dcf2')):
            k.box(x, -.0, .52, .24, .07, .47, c, .03)
        for i, c in enumerate(('#fff4e0', '#f9bcc6', '#b9e4cb')):
            k.rod([(-.38, -.05, .43 + .11 * i), (-.12, -.05, .43 + .11 * i)], .06, c, 10, 2)
        lantern(k, 0, -.42, 1.32, .13, '#ffd9a0', .1)
    for x, y in ((-1.95, .35), (.6, 2.0)):  # stone lamps
        k.turned(x, y, .1, [(.17, 0), (.15, .08), (.07, .14), (.07, .42), (.17, .5), (.17, .54), (0, .55)], '#e6dbd0', 12).box(x, y, .64, .2, .2, .18, '#ffe6a8', .03, glow=1.)
        k.cone(x, y, .82, .25, .2, '#e6dbd0', 2, .2, .05, None).ball(x, y, 1.03, .04, '#e6dbd0', 7)
    k.turned(.95, -1.72, .32, [(.19, 0), (.22, .2), (.18, .2), (.16, .05), (0, .04)], TEAK, 16).turned(.95, -1.72, .38, [(.21, -.008), (.222, 0), (.21, .02)], OAK, 16)
    k.ball(.3, -.2, .36, (.13, .12, .1), '#ffe08f', 12).ball(.3, -.27, .5, .075, '#ffe08f', 11).ball(.3, -.35, .49, (.028, .03, .016), '#f6a05c', 7)
    for g in (1, -1):
        k.ball(.3 + g * .032, -.335, .525, .011, '#5a4640', 6, gloss=.8)
    k.bush(-2.05, -.6, .24, flowers=PINK).bush(2.12, .1, .24).bush(-.3, 2.5, .26, flowers='#ffffff')
    bamboo(k, 2.1, .75, 1.7, .045, .1), bamboo(k, -1.9, 1.35, 2.1, .05, -.1), bamboo(k, -1.75, 1.75, 1.7, .045, .06)
    return k


def balloonpad():
    k = Kit(914)
    k.turned(0, 0, -.35, [(2.1, 0), (2.05, .36), (1.95, .43), (0, .44)], '#f6ead8', 40)
    for r, c in ((1.6, '#f9bcc6'), (1.05, '#ffffff'), (.6, '#b9d6f5')):
        k.turned(0, 0, .085, [(r, 0), (r, .012), (0, .013)], c, 36)
    for i in range(8):
        a = TAU * i / 8 + .2
        x, y = 1.92 * math.cos(a), 1.92 * math.sin(a)
        k.rod([(x, y, 0), (x, y, .62)], .03, CREST, 7, 1).ball(x, y, .66, .06, (PINK, BUTTER, MINT, BLUE)[i % 4], 9)
        b = a + TAU / 8
        if i != 5:
            k.rod([(1.92 * (math.cos(a) * (1 - q) + math.cos(b) * q), 1.92 * (math.sin(a) * (1 - q) + math.sin(b) * q), .56 - .12 * math.sin(PI * q)) for q in np.linspace(0, 1, 7)], .012, CREST, 5, 1)
    with k.at(1.5, 1.35, .08, -.8):  # tickets
        k.box(0, 0, 0, .7, .55, .72, '#fff1dc', .05).cone(0, 0, .72, .58, .42, '#f9bcc6', 3, .2, .1)
        with k.at(0, -.275, 0):
            k.window(0, .3, .4, .3, CREST, cross=False), k.awning(0, .68, .6, .2, .09, '#9fd0ee')
    for i, (x, y) in enumerate(((-1.45, 1.2), (-1.2, 1.42))):
        k.ball(x, y, .2, (.16, .15, .15), ('#e2b684', '#efcb9f')[i], 10).rod([(x, y, .33), (x, y, .4)], .04, OAK, 7, 1)
    return k


def balloon():
    """Stripes of pastel cloth over a basket. It floats a little above its ring."""
    k = Kit(915)
    tones = ['#ffb9c4', '#fff4e0', '#ffe08f', '#fff4e0', '#b9e6cd', '#fff4e0', '#b9d6f5', '#fff4e0', '#d3c4f7', '#fff4e0', '#ffcba6', '#fff4e0']
    m, n = fine(24, 11), fine(97, 25)
    t, a = np.linspace(0, 1, m)[:, None], np.linspace(0, TAU, n)[None]
    r = 1.62 * np.sin(np.clip(t, 0, 1) ** .72 * PI * .965 + .035 * PI) ** .82 + .2 * (1 - t) ** 3
    puff = 1 + .045 * np.abs(np.sin(a * 6))
    z = 1.55 + 3.3 * (1 - np.cos(t * PI)) / 2 * (1.0)
    v = np.stack([np.cos(a) * r * puff, np.sin(a) * r * puff, z * np.ones_like(a)], 2)
    which = np.floor(a / TAU * 12 - 1e-6).clip(0).astype(int) % 12
    c = np.stack([rgb(x) for x in tones])[which[0]][None] * np.ones((m, 1, 1))
    net(k, v[:, ::1], c, m, n)
    k.turned(0, 0, 4.82, [(.3, 0), (.2, .05), (0, .08)], '#f39aa8', 16).turned(0, 0, 1.44, [(.24, 0), (.3, .14), (.26, .16), (.2, .02)], '#f39aa8', 18)
    for i in range(8):  # a scalloped skirt and ropes
        b = TAU * i / 8
        k.rod([(.27 * math.cos(b), .27 * math.sin(b), 1.5), (.34 * math.cos(b), .34 * math.sin(b), .55)], .012, OAK, 5, 1)
    k.box(0, 0, 0, .74, .74, .52, lambda v: rgb('#e2b684') * (.94 + .07 * np.sign(np.sin(v[:, 2:3] * 40) * np.sin((v[:, :1] + v[:, 1:2]) * 40))), .08, taper=1.08, split=5)
    k.rod([(.4 * math.copysign(abs(math.cos(b)) ** .4, math.cos(b)), .4 * math.copysign(abs(math.sin(b)) ** .4, math.sin(b)), .53) for b in np.linspace(0, TAU, 33)], .05, '#c98f56', 8, 0)
    for g in (1, -1):
        k.ball(g * .41, -.2, .2, (.09, .1, .12), '#f7e0b6', 9)
    k.ball(0, 0, 1.2, (.07, .07, .11), '#ffd9a0', 9, glow=1.).turned(0, 0, 1.02, [(.12, 0), (.12, .06), (0, .07)], '#e6dbd0', 10)
    for i in range(12):
        b = TAU * (i + .5) / 12  # small flags round the middle
        k.plate([(-.0, 0), (.0, .0), (.0, 0)], .001, PINK) if False else k.ball(1.66 * math.cos(b), 1.66 * math.sin(b), 3.0, (.07, .07, .07), BUTTER, 7)
    return k


def wheelstand():
    k = Kit(916)
    H = 3.55
    k.box(0, 0, -.3, 4.4, 2.0, .42, '#f6ead8', .1).box(0, 0, .1, 4.1, 1.75, .06, '#fff6e8', .03)
    for y in (.56, -.56):
        for g in (1, -1):
            k.rod([(g * 1.45, y * 1.25, .08), (g * .1, y * .82, H)], [.1, .075], '#f7b6bf', 10, 1)
        k.rod([(-.86, y * 1.06, 1.42), (.86, y * 1.06, 1.42)], .045, CREST, 8, 1)
        k.ball(0, y * .82, H, (.22, .1, .22), BUTTER, 14, gloss=.3)
    k.rod([(0, -.5, H), (0, .5, H)], .09, CREST, 10, 1)
    # A step to get in, a hut, and bunting on the posts.
    k.box(0, -.92, .1, 1.3, .5, .12, DECK[0], .03)
    with k.at(1.72, -.62, .14):
        k.box(0, 0, 0, .6, .55, .74, '#fff1dc', .05).dome(0, 0, .74, .5, .34, '#b9d6f5', 3, .2)
        with k.at(0, -.275, 0):
            k.window(0, .3, .34, .3, CREST, cross=False)
    fence = [(-2.1, -.9), (-2.1, .9), (2.1, .9)]
    with k.at(0, 0, .12):
        k.fence(fence, CREST, .3, .16)
    for x, y in ((-2.0, -.9), (-1.0, -.95)):
        k.pot(x, y - .15, bloom=PINK)
    return k


def wheelring():
    """The part that turns. Its middle is the origin and it turns about y."""
    k = Kit(917)
    R = 2.72
    for y in (.33, -.33):
        k.rod([(R * math.cos(a), y, R * math.sin(a)) for a in np.linspace(0, TAU, fine(65, 33))], .055, CREST, 9, 0)
        k.rod([(1.55 * math.cos(a), y, 1.55 * math.sin(a)) for a in np.linspace(0, TAU, fine(49, 25))], .034, '#ffd1da', 8, 0)
        for i in range(8):
            a = TAU * i / 8
            k.rod([(.12 * math.cos(a), y * .9, .12 * math.sin(a)), (R * math.cos(a), y, R * math.sin(a))], .032, ('#ffd1da', '#fff0c4', '#cfeadd', '#cfe2f8')[i % 4], 7, 1)
            b = a + TAU / 16
            k.rod([(1.55 * math.cos(a), y, 1.55 * math.sin(a)), (R * math.cos(b), y, R * math.sin(b)), (1.55 * math.cos(a + TAU / 8), y, 1.55 * math.sin(a + TAU / 8))], .018, CREST, 6, 1)
        for i in range(24):
            a = TAU * i / 24
            k.ball(R * math.cos(a), y * 1.24, R * math.sin(a), .058, ('#ffe6a8', '#ffc9b8')[i % 2], 8, glow=1.)
        with k.at(0, y * 1.35, 0, 0 if y < 0 else PI):  # a flower in the middle
            for i in range(8):
                a = TAU * i / 8
                k.ball(.26 * math.cos(a), 0, .26 * math.sin(a), (.13, .05, .13), '#ffb9c4', 10)
            k.ball(0, -.03, 0, (.17, .08, .17), BUTTER, 12)
    for i in range(8):
        a = TAU * i / 8
        k.rod([(R * math.cos(a), -.36, R * math.sin(a)), (R * math.cos(a), .36, R * math.sin(a))], .036, OAK, 8, 1)
    return k


def cabin():
    """Hangs from the origin."""
    k = Kit(918)
    for g in (1, -1):
        k.rod([(0, g * .26, 0), (0, g * .24, -.16), (0, 0, -.2)], .02, OAK, 6, 1)
    k.turned(0, 0, -.72, [(0, 0), (.2, .02), (.3, .1), (.32, .2), (.3, .21), (.27, .12), (0, .1)], TINT, 18, tint=True)
    k.turned(0, 0, -.34, [(.36, 0), (.32, .07), (.2, .14), (.05, .18), (0, .18)], TINT, 18, tint=True).turned(0, 0, -.36, [(.0, .0), (.35, 0), (.37, .02), (.35, .04)], CREST, 18)
    for i in range(6):
        a = TAU * (i + .5) / 6
        k.rod([(.3 * math.cos(a), .3 * math.sin(a), -.54), (.3 * math.cos(a), .3 * math.sin(a), -.33)], .016, CREST, 6, 1)
    return k.ball(0, 0, -.58, (.2, .2, .07), CREAM, 10)


def stars():
    """A small round house for looking at the sky."""
    k = Kit(919)
    k.turned(0, 0, -.5, [(2.0, 0), (1.95, .52), (1.86, .58), (0, .59)], STONE, 32)
    k.turned(0, 0, .08, [(1.5, 0), (1.46, .12), (1.38, .9), (1.4, 1.5), (0, 1.51)], '#f3e7f2', 36)
    for z, c in ((.1, '#cdbce6'), (1.44, CREST)):
        k.turned(0, 0, z, [(1.46, 0), (1.52, .05), (1.46, .1)], c, 36)
    # The dome, open along one side where the telescope looks out.
    m, n = fine(13, 7), fine(41, 21)
    t, a = np.linspace(0, 1, m)[:, None], np.linspace(.2, TAU - .2, n)[None] + PI * 1.5 + .35
    slot = lambda u: np.stack([1.5 * np.cos(u[1]) * np.cos(u[0] * PI / 2), 1.5 * np.sin(u[1]) * np.cos(u[0] * PI / 2), 1.6 + 1.42 * np.sin(u[0] * PI / 2)], 2)
    v = slot((t * np.ones_like(a), a * np.ones_like(t)))
    c = mix(rgb('#8f9ad6') * np.ones_like(v), rgb('#b7a6e4'), t[..., None] * np.ones_like(v))
    net(k, v, c, m, n), net(k, (v - A(0, 0, 1.6)) * .96 + A(0, 0, 1.6), np.broadcast_to(rgb('#6f78b8'), v.shape), m, n)
    for e in (0, -1):
        k.rod(v[:, e], .05, CREST, 8, 1)
    k.turned(0, 0, 1.56, [(1.5, 0), (1.56, .05), (1.5, .1)], '#fbd98f', 36, gloss=.4)
    for i in range(16):  # stars sewn on the dome
        b, h = i * 2.4, .16 + .62 * ((i * .618) % 1)
        d = (b - (PI * 1.5 + .35)) % TAU
        if .45 < d < TAU - .45:
            q = 1.53 * math.cos(h * PI / 2)
            k.ball(q * math.cos(b), q * math.sin(b), 1.6 + 1.45 * math.sin(h * PI / 2), .06 + .02 * (i % 3), '#ffeeb8', 8, glow=.8)
    with k.at(0, 0, 1.75, .35, tip=.72):
        k.rod([(0, .2, .2), (0, -1.0, .2), (0, -1.05, .2), (0, -1.75, .2)], [.17, .17, .22, .24], '#fff4e0', 16, 1).rod([(0, -1.74, .2), (0, -1.8, .2)], .26, '#fbd98f', 16, 1, gloss=.4).ball(0, -1.8, .2, (.19, .03, .19), '#a9d8ea', 12, gloss=.9)
        k.rod([(0, -.9, .2), (0, -.96, .2)], .22, '#fbd98f', 14, 1, gloss=.4)
    with k.at(0, -1.42, .08):
        k.door(0, .54, .92, '#8f9ad6', CREST, y=-.02)
    for b in (.95, -.95, 2.2, -2.2):
        with k.at(math.sin(b) * 1.4, -math.cos(b) * 1.4, .08, b):
            round_window(k, 0, .8, .22, CREST, -.02)
    with k.at(1.55, -1.25, .08, .5):  # a small globe of the sky
        k.turned(0, 0, 0, [(.16, 0), (.05, .06), (.04, .4), (.08, .44)], TEAK, 12).ball(0, 0, .62, .17, '#8f9ad6', 14, gloss=.3)
        for w in (0, 1):
            k.rod([(.22 * math.cos(q), .22 * math.sin(q) * w, .62 + .22 * math.sin(q) * (1 - w)) for q in np.linspace(0, TAU, 21)], .014, '#fbd98f', 6, 0, gloss=.4)
    return k.bush(-1.75, -.7, .24, flowers=LAV).bush(1.8, .5, .24, flowers='#ffffff').pot(-.62, -1.72, bloom=LAV)


# ---- the tree
LEAVES = ('#9fd8ae', '#b5e2a6', '#8ccfb0', '#c4e8ac')
RADII = ((-.8, 3.1), (0, 2.35), (.8, 1.92), (2, 1.62), (3.6, 1.46), (5.6, 1.28), (7.6, 1.05), (9.4, .74), (11.2, .36))
rad = lambda z: np.interp(z, *np.array(RADII).T)
mid = lambda z: np.stack([.26 * np.sin(np.asarray(z) * .5), .2 * np.sin(np.asarray(z) * .37 + 1) - .168], -1)


def trunk(k, z0, z1):
    m, n = fine(round((z1 - z0) * 5) + 2, round((z1 - z0) * 2) + 2), fine(61, 25)
    z, a = np.linspace(z0, z1, m)[:, None], np.linspace(0, TAU, n)[None]
    low = np.clip(1 - z / 1.6, 0, 1)
    rib = np.sin(a * 9 + z * .55) + .5 * np.sin(a * 17 - z * .8)
    r = rad(z) * (1 + (.028 + .07 * low) * rib)
    c0 = mid(z[:, 0])
    v = np.stack([c0[:, :1] + np.cos(a) * r, c0[:, 1:] + np.sin(a) * r, z * np.ones_like(a)], 2)
    tone = mix(rgb('#c79c7c') * np.ones_like(v), rgb('#e3bd98'), (.5 + .33 * rib)[..., None] * np.ones_like(v))
    return net(k, v, tone, m, n)


def crown(k, x, y, z, r, i=0, n=7):
    return k.leafy(x, y, z, r, LEAVES[i % 4], n, .8)


def ring(k, z, r, out, n, first=0., skip=()):
    c = mid(z)
    for i in range(n):
        if i in skip:
            continue
        a = first + TAU * i / n
        crown(k, c[0] + math.cos(a) * out, c[1] + math.sin(a) * out, z + .22 * math.sin(i * 2.3), r * (.9 + .14 * math.sin(i * 1.7)), i, 6)
    return k


def limb(k, points, radii):
    k.rod(points, radii, '#d3aa88', 14, 1)
    return k


def giant_door():
    """Roots, a door between them, and the first leaves."""
    k = Kit(921)
    trunk(k, -.8, 3.5)
    for i in range(9):
        a = -PI / 2 + .62 + i * (TAU - 1.24) / 8
        c, s_, l = math.cos(a), math.sin(a), 3.5 + .55 * math.sin(i * 2.1)
        k.rod([(c * 1.35, s_ * 1.35, 1.35), (c * 2.1, s_ * 2.1, .5), (c * 2.9 + s_ * .25, s_ * 2.9 - c * .25, .16), (c * l + s_ * .2, s_ * l - c * .2, -.22)], [.5, .44, .3, .12], '#cda481', 12, 2)
    with k.at(0, -1.78, 0):
        k.box(0, -.1, -.2, 1.5, .5, .24, STONE, .05).door(0, .86, 1.34, '#e8958f', CREST, y=-.12, z=.04)
        k.awning(0, 1.75, 1.35, .42, .2, '#9fd0c0', y=-.02)
    for a, z in ((.72, 1.9), (-.75, 2.3), (1.7, 1.5), (-1.75, 1.7), (2.8, 2.2)):
        c = mid(z)
        with k.at(c[0] + math.sin(a) * (rad(z) * 1.02), c[1] - math.cos(a) * (rad(z) * 1.02), 0, a):
            round_window(k, 0, z, .3, CREST, -.03)
    ring(k, 3.75, .95, 1.55, 6, .3)
    crown(k, *mid(4.2), 4.2, 1.35, 1)
    for i, a in enumerate((-.95, -2.2)):
        lantern(k, 1.95 * math.cos(a), 1.95 * math.sin(a) - .25, 2.35, .17, '#ffd9a0', .75)
    for i in range(8):
        a = -PI / 2 + .95 + i * .62
        k.bush(3.0 * math.cos(a), 3.0 * math.sin(a), .26, z=.02, flowers=(PINK, BUTTER, '#ffffff', LAV)[i % 4])
    for i, (x, y) in enumerate(((1.25, -2.7), (1.5, -2.45), (-1.45, -2.6))):  # toadstools
        k.rod([(x, y, 0), (x, y, .2)], .05, '#fff4e0', 8, 1).turned(x, y, .18, [(.0, .0), (.16, 0), (.15, .06), (.08, .13), (0, .15)], '#f39aa8', 13)
    return k


def giant_mid():
    k = Kit(922)
    trunk(k, 3.3, 6.2)
    for a, z in ((.3, 5.3), (-1.2, 5.5), (2.2, 5.2)):
        c = mid(z)
        with k.at(c[0] + math.sin(a) * rad(z) * 1.02, c[1] - math.cos(a) * rad(z) * 1.02, 0, a):
            round_window(k, 0, z, .27, CREST, -.03)
    ring(k, 6.2, 1.1, 1.5, 5, .9)
    return crown(k, *mid(6.7), 6.7, 1.35, 0)


def giant_left():
    """The first great branch, with a tree house."""
    k = Kit(923)
    limb(k, [(-.5, 0, 3.7), (-1.9, -.2, 4.7), (-3.2, -.35, 5.2), (-4.5, -.2, 6.1)], [.62, .5, .38, .2])
    limb(k, [(-2.6, -.3, 5.0), (-3.1, .9, 5.7), (-3.4, 1.9, 6.4)], [.34, .26, .14])
    for i, (x, y, z, r) in enumerate(((-4.7, -.3, 6.7, 1.5), (-3.5, 2.0, 6.8, 1.35), (-5.5, .8, 6.3, 1.1), (-3.6, -1.0, 7.3, 1.15), (-4.4, 1.0, 7.5, 1.25))):
        crown(k, x, y, z, r, i)
    with k.at(-3.1, -1.05, 3.75):
        k.turned(0, 0, 0, [(1.02, 0), (1.05, .05), (1.02, .1), (0, .101)], DECK[0], 26)
        k.turned(0, .1, .1, [(.62, 0), (.6, .85), (0, .86)], WALL[1], 22).cone(0, .1, .9, .95, .85, '#f4a9a4', 5, .22, .16)
        with k.at(0, -.5, .1):
            k.door(0, .4, .64, '#8fc4b4', CREST)
        for g in (1, -1):
            with k.at(g * .6, .1, .1, g * PI / 2):
                round_window(k, 0, .45, .14, CREST)
        pts = [(math.sin(a) * .97, -math.cos(a) * .97) for a in np.linspace(.35, TAU - .35, 14)]
        rail(k, pts, .1, .24)
        k.rod([(0, .3, 0), (.9, 1.0, .2)], .1, OAK, 8, 1).rod([(0, .3, -.02), (.3, .9, .9)], .07, OAK, 8, 1)
        for x in (-.17, .17):  # the ladder
            k.rod([(x, -1.05, .1), (x * 1.1, -1.35, -3.9)], .035, TEAK, 7, 1)
        for i in range(13):
            q = (i + .5) / 13
            k.rod([(-.18, -1.05 - .3 * q, .1 - 4.0 * q), (.18, -1.05 - .3 * q, .1 - 4.0 * q)], .026, CREST, 6, 1)
    return lantern(k, -4.4, -.5, 4.6, .17, '#ffc2b4', .75)


def giant_high():
    k = Kit(924)
    trunk(k, 6.0, 8.9)
    ring(k, 8.6, 1.15, 1.45, 6, .5)
    return crown(k, *mid(9.2), 9.2, 1.4, 2)


def giant_right():
    """The second great branch, with a swing."""
    k = Kit(925)
    limb(k, [(.5, 0, 4.6), (1.9, .1, 5.5), (3.3, .0, 5.9), (4.7, .15, 6.9)], [.58, .46, .35, .18])
    limb(k, [(2.6, .1, 5.7), (3.0, 1.2, 6.3), (3.1, 2.1, 7.0)], [.32, .24, .13])
    limb(k, [(2.4, 0, 5.6), (2.9, -1.0, 6.0), (3.3, -1.7, 6.6)], [.28, .2, .12])
    for i, (x, y, z, r) in enumerate(((4.9, .2, 7.4, 1.5), (3.2, 2.2, 7.4, 1.35), (3.5, -1.8, 7.1, 1.25), (5.4, -1.0, 6.9, 1.05), (4.2, .8, 8.2, 1.25))):
        crown(k, x, y, z, r, i + 1)
    for x in (3.35, 3.95):
        k.rod([(x, -.1, 6.0), (x, -.1, .75)], .026, '#e2c283', 6, 1)
        for i in range(10):
            k.ball(x, -.1, 1.0 + i * .5, .055, (LEAF, PINK, LEAF)[i % 3], 7)
    k.box(3.65, -.1, .7, .78, .32, .07, DECK[1], .025)
    lantern(k, 2.6, -.6, 4.5, .17, '#ffe6b0', .8)
    return k


def giant_stairs():
    """Steps round the trunk, all the way up, with a lamp at every turn."""
    k = Kit(926)
    n, up, turns = fine(62, 31), 8.0, 2.15
    pos = lambda q: (lambda z, a: (mid(z)[0] + math.cos(a) * (rad(z) + .36), mid(z)[1] + math.sin(a) * (rad(z) + .36), z, a))(.35 + up * q, -PI / 2 + .75 + q * turns * TAU)
    for i in range(n):
        x, y, z, a = pos(i / (n - 1))
        with k.at(x, y, z, a):
            k.box(0, 0, -.05, .8, .34, .07, DECK[i % 3], .018)
            k.rod([(.36, 0, 0), (.36, 0, .4)], .02, CREST, 6, 1)
    path = [pos(q) for q in np.linspace(0, 1, 90)]
    k.rod([(x + math.cos(a) * .36, y + math.sin(a) * .36, z + .41) for x, y, z, a in path], .028, CREST, 7, 1)
    for i in range(8):
        x, y, z, a = pos((i + .4) / 8)
        k.lamp(x + math.cos(a) * .37, y + math.sin(a) * .37, z + .42, 1.7)
    return k


def giant_crown():
    k = Kit(927)
    trunk(k, 8.7, 11.2)
    for i in range(5):
        a = i * TAU / 5 + .4
        limb(k, [(*mid(9), 9.2), (1.3 * math.cos(a), 1.3 * math.sin(a), 10.2), (2.3 * math.cos(a), 2.3 * math.sin(a), 11.0)], [.36, .26, .14])
        crown(k, 2.5 * math.cos(a), 2.5 * math.sin(a), 11.0 + .3 * math.sin(i * 2), 1.6, i)
    for i in range(4):
        a = i * TAU / 4 + .9
        crown(k, 1.35 * math.cos(a), 1.35 * math.sin(a), 12.1, 1.35, i + 2)
    return crown(k, .1, 0, 12.9, 1.5, 3, 7)


def giant_bloom():
    """Flowers, strings of light, and a star at the very top."""
    k = Kit(928)
    r, spots = np.random.default_rng(3), []
    heads = [(2.5 * math.cos(i * TAU / 5 + .4), 2.5 * math.sin(i * TAU / 5 + .4), 11.0 + .3 * math.sin(i * 2), 1.6) for i in range(5)] + [(.1, 0, 12.9, 1.5), (-4.7, -.3, 6.7, 1.5), (-3.6, -1.0, 7.3, 1.15), (-4.4, 1.0, 7.5, 1.25), (4.9, .2, 7.4, 1.5), (3.5, -1.8, 7.1, 1.25), (4.2, .8, 8.2, 1.25), (3.2, 2.2, 7.4, 1.35), (-3.5, 2.0, 6.8, 1.35)]
    for x, y, z, s_ in heads:
        for _ in range(fine(9, 5)):
            d = unit(np.array([r.normal(), r.normal(), abs(r.normal()) + .15]))
            spots.append((x + d[0] * s_ * 1.0, y + d[1] * s_ * 1.0, z + d[2] * s_ * .86))
    for i, (x, y, z) in enumerate(spots):
        c = ('#ffb9cb', '#ffd3dc', '#ffffff')[i % 3]
        k.ball(x, y, z, .2, c, 9)
        if FINE[0]:
            for j in range(4):
                a = j * TAU / 4 + i
                k.ball(x + .17 * math.cos(a), y + .17 * math.sin(a), z - .02, .13, rgb(c) * .985, 7)
    for (x0, y0, z0), (x1, y1, z1) in (((-4.6, -1.0, 5.7), (0, -2.2, 5.6)), ((0, -2.2, 5.6), (4.4, -1.4, 6.0)), ((-1.2, -2.4, 9.8), (1.6, -2.4, 9.8))):
        q = np.linspace(0, 1, 15)
        p = np.stack([x0 + (x1 - x0) * q, y0 + (y1 - y0) * q, z0 + (z1 - z0) * q - .7 * np.sin(q * PI)], 1)
        k.rod(p, .015, OAK, 5, 1)
        for i in range(1, 14, 2):
            k.ball(p[i, 0], p[i, 1], p[i, 2] - .1, .11, ('#ffe6a8', '#ffc9b8', '#fff2c8')[i % 3], 9, glow=1.)
    star = [((.62 if i % 2 == 0 else .28) * math.sin(i * PI / 5), (.62 if i % 2 == 0 else .28) * math.cos(i * PI / 5)) for i in range(10)]
    for t in (0, PI):
        with k.at(.1, 0, 14.75, t):
            k.plate(star, .13, '#ffe08f', .06, gloss=.4, glow=.9)
    return k.rod([(.1, 0, 13.9), (.1, 0, 14.4)], .05, '#fbd98f', 8, 1)


GIANT = {f'giant_{i}': f for i, f in enumerate((giant_door, giant_mid, giant_left, giant_high, giant_right, giant_stairs, giant_crown, giant_bloom))}
SECOND = {**GIANT, 'waterside': waterside, 'balloon': balloon, 'stars': stars}
ONCE = {'moonbridge': moonbridge, 'spring': spring, 'balloonpad': balloonpad, 'wheelstand': wheelstand, 'wheelring': wheelring, 'cabin': cabin}
