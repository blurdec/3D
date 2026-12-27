"""What a home is furnished with, three of each kind, and what comes out of the oven.

A name is <place>_<which>. It stands on z = 0 and faces -y; what hangs on the wall has its middle in the origin and the wall behind it.
Sweets are half a unit wide, on a plate of their own, so one can stand on the island too.
"""
from kit import *
from rooms import books, cup_, frame, heart, sea, seat, shelf, flower

WHITE, PLANK, CHOC = '#fffaf0', '#f3d3a4', '#a9704f'


def star(k, x, y, z, r, c='#f8d383', deep=.04, glow=0.):
    with k.at(x, y, z):
        k.plate([(math.sin(a) * r * (1 if e % 2 == 0 else .5), math.cos(a) * r * (1 if e % 2 == 0 else .5)) for e, a in enumerate(np.linspace(0, TAU, 11)[:-1])], deep, c, min(.014, deep / 3), back=True, glow=glow)
    return k


# ---- beds: 1.35 wide, 1.85 long, the head at the back
def mattress(k, w=1.25, d=1.7, z=.2, quilt='#ffffff', tint=True, fold=WHITE):
    k.box(0, 0, z, w, d, .2, WHITE, .07, split=4)
    k.box(0, -d * .16, z + .1, w + .06, d * .72, .16, quilt, .075, split=6, puff=.02, tint=tint).box(0, d * .2, z + .2, w + .07, .2, .075, fold, .035, split=4)
    for g in (1, -1):
        k.ball(g * w * .24, d * .36, z + .26, (w * .22, .17, .1), WHITE, 16)
    return k


def bed_wood():
    k = Kit(601)
    for y, h in ((.88, .92), (-.88, .5)):
        with k.at(0, y, 0):
            k.plate([(-.68, .08), (.68, .08), (.68, h - .2), (.54, h - .05), (.24, h), (-.24, h), (-.54, h - .05), (-.68, h - .2)], .08, WOOD, .028, back=True)
            for g in (1, -1):
                k.ball(g * .66, .04, .05, .06, OAK, 9)
            with k.at(0, -.1, h - .24, size=.42):
                heart(k, .7, .7)
    for g in (1, -1):
        k.box(g * .64, 0, .14, .07, 1.72, .2, WOOD, .025, split=3)
    return mattress(k)


def bed_cloud():
    k = Kit(602)
    k.box(0, 0, .06, 1.4, 1.8, .22, '#f7fbff', .1, split=4)
    for g in (1, -1):
        for y in (-.66, .66):
            k.ball(g * .6, y, .07, .1, '#cfe0f4', 10)
    for x, z, r in ((-.56, .5, .27), (-.24, .74, .32), (.17, .82, .34), (.52, .56, .29), (0, .45, .42)):
        k.ball(x, .9, z, (r, .13, r), '#f4f9ff', 20)
    mattress(k, z=.24)
    for x, y, r in ((-.38, -.5, .1), (.3, -.28, .08), (.05, -.62, .07)):
        with k.at(x, y, .505 + .09, tip=PI / 2):
            star(k, 0, 0, 0, r, WHITE, .02)
    k.rod([(-.62, .95, .7), (-.62, .9, 1.5), (-.4, .8, 1.72), (-.12, .7, 1.7)], .018, BUTTER, 7, 1, gloss=.4).rod([(-.12, .7, 1.7), (-.12, .7, 1.5)], .006, BUTTER, 4, 0)
    return star(k, -.12, .7, 1.4, .13, '#ffe08f', .06, .9)


def bed_tent():
    k = Kit(603)
    k.box(0, 0, .04, 1.42, 1.86, .16, PLANK, .05, split=4)
    mattress(k, 1.26, 1.7, .16)
    # Two frames and the cloth over them.
    for y in (-.86, .86):
        for g in (1, -1):
            k.rod([(g * .74, y, .02), (0, y, 1.62), (-g * .09, y, 1.76)], .026, WOOD, 8, 1)
    k.rod([(0, -.98, 1.62), (0, .98, 1.62)], .026, WOOD, 8, 1)

    def cloth(u, t):
        side = np.where(u < .5, -1, 1)
        q = np.abs(u - .5) * 2
        drop = 1.6 - q * 1.32
        return np.stack([side * (.02 + q * .6 + .045 * np.sin(t * 9) * q), .1 + (t - .5) * 1.62 + 0 * u, drop + .03 * np.cos(t * 9) * q], 1)
    q = np.linspace(0, 1, 23)
    t = np.linspace(0, 1, 19)
    U, T = np.meshgrid(q, t, indexing='ij')
    v = cloth(U.ravel(), T.ravel())
    i, j = np.meshgrid(np.arange(22), np.arange(18), indexing='ij')
    i = (i * 19 + j).ravel()
    f = np.concatenate([np.stack([i, i + 19, i + 20], 1), np.stack([i, i + 20, i + 1], 1)])
    nor = unit(np.stack([np.sign(U.ravel() - .5) * .91, 0 * v[:, 1], np.full(len(v), .41)], 1))
    keep = v[f].mean(1)[:, 1] > .12  # the front half stays open
    f = f[keep]
    k.put(v, f, nor, '#ffffff', tint=True), k.put(v - nor * .014, f[:, ::-1], -nor, '#fff6e8')
    with k.at(0, .92, 0):
        k.plate([(-.62, .3), (.62, .3), (0, 1.6)], .02, '#fff6e8', .004)
        star(k, 0, -.03, .95, .16, BUTTER)
    for i in range(9):
        s = (i + .5) / 9
        x, z = (-.74 + s * 1.48), 1.62 - abs(-.74 + s * 1.48) * 2.12 - .02
        k.ball(x, -.89, max(z, .3), .036, ('#ffd9a0', '#ffc2cf', '#cfe8ff')[i % 3], 8, glow=1.)
    return k


# ---- tables, with what stands on them
def table_round():
    k = Kit(604)
    k.turned(0, 0, 0, [(.3, 0), (.27, .04), (.06, .07), (.05, .48)], WOOD, 24).turned(0, 0, .48, [(.52, 0), (.55, .025), (.52, .06), (0, .062)], PLANK, 38)
    k.turned(0, 0, .5, [(.34, .045), (.33, .05), (0, .052)], '#ffffff', 30, tint=True)
    cup_(k, -.16, -.16, .55, PINK), cup_(k, .22, -.02, .55, BLUE)
    k.turned(0, .16, .55, [(.06, 0), (.08, .06), (.045, .13), (.055, .16)], WHITE, 14, gloss=.3)
    for i, c in enumerate((PINK, BUTTER, LAV, WHITE)):
        a = i * 1.7
        k.rod([(0, .16, .66), (math.cos(a) * .07, .16 + math.sin(a) * .07, .84)], .008, '#7db56a', 5, 0)
        flower(k, math.cos(a) * .07, .16 + math.sin(a) * .07, .85, .05, c)
    return seat(seat(k, -.74, -.1, .3, '#f7e1d0', .32), .74, -.1, .3, '#f7e1d0', .32)


def table_warm():
    """A low table with a quilt, to put one's feet under."""
    k = Kit(605)
    n = 64
    a = np.linspace(0, TAU, n + 1)
    sq = lambda q, r: np.stack([np.sign(np.cos(q)) * np.abs(np.cos(q)) ** .45 * r, np.sign(np.sin(q)) * np.abs(np.sin(q)) ** .45 * r * .82], 1)
    rows = [(.52, .36, 0), (.6, .3, .01), (.7, .16, .035), (.8, .05, .05), (.86, .012, .05), (.87, 0, .05)]
    v, m = [], []
    for r, z, w in rows:
        p = sq(a, r) * (1 + w * np.sin(a * 13))[:, None]
        v.append(np.column_stack([p, np.full(n + 1, z)]))
        m.append(np.column_stack([np.cos(a) * .7, np.sin(a) * .7, np.full(n + 1, .5 + (z > .3) * 2)]))
    v, m = np.concatenate(v), unit(np.concatenate(m))
    i, j = np.meshgrid(np.arange(len(rows) - 1), np.arange(n), indexing='ij')
    i = (i * (n + 1) + j).ravel()
    k.put(v, np.concatenate([np.stack([i, i + n + 1, i + n + 2], 1), np.stack([i, i + n + 2, i + 1], 1)]), m, '#ffffff', tint=True)
    k.box(0, 0, .35, 1.12, .92, .06, PLANK, .03, split=4)
    k.turned(.1, .1, .41, [(.08, 0), (.17, .05), (.18, .08), (.16, .075), (0, .03)], '#d9a273', 22)
    for x, y, z in ((.04, .08, .5), (.17, .08, .5), (.1, .18, .5), (.1, .1, .58)):
        k.ball(x, y, z, (.062, .062, .054), '#f7a452', 12).ball(x, y, z + .05, (.012, .012, .008), LEAF, 6)
    cup_(k, -.32, -.18, .41, WHITE, '#a9c98a'), cup_(k, .36, -.24, .41, WHITE, '#a9c98a')
    k.box(-.28, .16, .41, .24, .17, .035, BERRY, .01).box(-.28, .16, .445, .22, .16, .03, BLUE, .01)
    for x, y in ((-1.0, 0), (.05, -.9)):
        k.box(x, y, 0, .42, .42, .1, '#f7e1d0', .05, split=2, puff=.04)
    return k


def table_desk():
    """A desk with a window's worth of plans above it."""
    k = Kit(606)
    k.box(0, 0, .5, 1.5, .62, .06, WHITE, .025, split=4)
    for g in (1, -1):
        k.box(g * .55, .02, .02, .36, .52, .48, '#ffffff', .03, split=2, tint=True)
        for z in (.08, .28):
            k.box(g * .55, -.246, z, .3, .02, .16, WHITE, .01).ball(g * .55, -.27, z + .08, .022, BUTTER, 8, gloss=.5)
    k.box(0, .27, .56, 1.42, .04, .72, '#ffffff', .02, split=3, tint=True).box(0, .245, .62, 1.3, .012, .6, '#f6ddb4', .004)
    for x, z, w, h, c, t in ((-.44, .84, .28, .24, PINK, .06), (-.08, .92, .26, .2, WHITE, -.05), (.28, .84, .3, .26, MINT, .04), (-.3, .66, .22, .14, BUTTER, -.03), (.08, .67, .26, .17, BLUE, .05), (.5, .98, .16, .16, LAV, -.08)):
        with k.at(x, .236, z, lean=t):
            k.box(0, 0, 0, w, .008, h, c, .003).ball(0, -.01, h - .02, .014, BERRY, 7)
            for j in range(2):
                k.box(-w * .06, -.006, h * .55 - j * h * .2, w * .6, .003, .012, '#9d8f98', .001)
    with k.at(-.05, -.08, .56, .06):
        k.box(-.12, 0, 0, .23, .3, .02, WHITE, .008).box(.12, 0, 0, .23, .3, .02, WHITE, .008).box(0, 0, -.004, .49, .32, .012, BERRY, .005)
        for i in range(8):
            k.box(-.12 + .24 * (i // 4), -.09 + .055 * (i % 4), .02, .16, .008, .003, '#b8aec2', .001)
        k.rod([(.18, -.1, .035), (.3, .06, .05)], .012, BUTTER, 6, 1)
    k.turned(.56, .06, .56, [(.1, 0), (.09, .025), (.016, .04)], BUTTER, 16).rod([(.56, .06, .58), (.63, .1, .82), (.48, .02, 1.0)], .014, BUTTER, 7, 1).turned(.44, 0, .92, [(.1, 0), (.05, .11), (0, .12)], BUTTER, 16).ball(.44, 0, .93, .04, '#fff0b8', 9, glow=1.)
    k.turned(-.6, .1, .56, [(.055, 0), (.06, .13), (.05, .125), (.045, .01)], BLUE, 14, gloss=.2)
    for i, c in enumerate((BERRY, BUTTER, MINT, LAV)):
        k.rod([(-.6, .1, .58), (-.6 + .05 * math.cos(i * 1.6), .1 + .05 * math.sin(i * 1.6), .82)], .011, c, 6, 1)
    return seat(k, 0, -.55, .3, '#f7e1d0', .34)


# ---- rugs
def disc(k, r, c, z=0., x=0., y=0., tint=False, squash=1.):
    with k.at(x, y, z):
        k.ball(0, 0, .012, (r, r * squash, .018), c, 34, tint=tint)
    return k


def rug_round():
    k = Kit(607)
    disc(k, .98, WHITE, 0), disc(k, .86, '#ffffff', .008, tint=True), disc(k, .56, WHITE, .016), disc(k, .48, '#ffffff', .022, tint=True)
    for i in range(36):
        a = i * TAU / 36
        k.rod([(math.cos(a) * .95, math.sin(a) * .95, .01), (math.cos(a) * 1.05, math.sin(a) * 1.05, .008)], .014, WHITE, 5, 1)
    return k


def rug_paw():
    k = Kit(608)
    disc(k, .74, '#ffffff', 0, 0, -.18, True, .84), disc(k, .46, WHITE, .016, 0, -.2, False, .78)
    for x, y, r in ((-.72, .36, .25), (-.27, .68, .27), (.27, .68, .27), (.72, .36, .25)):
        disc(k, r, '#ffffff', 0, x, y, True, 1.1), disc(k, r * .58, WHITE, .013, x, y, False, 1.1)
    return k


def rug_flower():
    k = Kit(609)
    for i in range(8):
        a = i * TAU / 8
        with k.at(math.cos(a) * .62, math.sin(a) * .62, 0, a):
            k.ball(0, 0, .012, (.46, .3, .018), '#ffffff', 26, tint=True).ball(.04, 0, .024, (.3, .17, .014), WHITE, 20)
    return disc(disc(k, .42, BUTTER, .02), .3, '#ffe9b0', .028)


# ---- lamps that stand beside the bed
def lamp_floor():
    k = Kit(610)
    k.turned(0, 0, 0, [(.2, 0), (.18, .035), (.026, .06), (.022, 1.22)], WOOD, 20).turned(0, 0, 1.12, [(.3, 0), (.31, .012), (.19, .32), (.18, .32), (0, .325)], '#ffffff', 26, tint=True, glow=.45)
    k.ball(0, 0, 1.2, .07, '#fff0b8', 10, glow=1.).turned(0, 0, 1.115, [(.303, 0), (.318, .012), (.303, .034)], WHITE, 26)
    return k.rod([(.12, 0, 1.12), (.12, 0, .9)], .006, OAK, 4, 0).ball(.12, 0, .88, .022, BERRY, 8)


def lamp_moon():
    k = Kit(611)
    k.turned(0, 0, 0, [(.22, 0), (.2, .035), (.03, .06), (.026, .56)], '#ffffff', 20, tint=True)
    a = np.linspace(.7, TAU - 1.05, 26)
    k.rod(np.stack([.03 + np.cos(a) * .32, np.zeros(26), .92 + np.sin(a) * .32], 1), .02 + .11 * np.sin(np.linspace(.12, PI - .12, 26)) ** .8, '#ffe9a6', 14, 2, glow=.75)
    k.ball(-.16, -.09, 1.04, (.018, .012, .024), '#6b5a55', 7).rod([(-.1, -.1, .92), (-.07, -.105, .9), (-.03, -.09, .91)], .007, '#6b5a55', 5, 1)
    for x, z, r in ((.2, .98, .06), (.3, .72, .045)):
        k.rod([(x, 0, z + .3 if z > .8 else z + .26), (x, 0, z)], .004, BUTTER, 4, 0)
        star(k, x, 0, z, r, '#ffd977', .03, .8)
    return k


def lamp_mushroom():
    k = Kit(612)
    with k.at(0, 0, size=.78):
        mushroom(k)
    return k


def mushroom(k):
    k.turned(0, 0, 0, [(.2, 0), (.24, .06), (.17, .3), (.13, .6), (.15, .74)], '#fff6e6', 24, glow=.25)
    v = [(.52, .0), (.54, .05), (.5, .2), (.36, .37), (.16, .45), (0, .46)]
    k.turned(0, 0, .66, v, '#ffffff', 34, tint=True, glow=.35).turned(0, 0, .64, [(0, .12), (.3, .09), (.52, .03)], '#fff1c9', 30, glow=.9)
    for i in range(9):
        a, e = i * 2.4, .12 + .3 * ((i * 4) % 9) / 9
        z = .66 + .46 * math.sqrt(max(0, 1 - (e / .54) ** 2)) - .015
        k.ball(math.cos(a) * e, math.sin(a) * e, z, (.06, .06, .035), WHITE, 11, glow=.9)
    k.ball(.3, -.12, .07, (.1, .1, .07), LEAF, 10).ball(-.27, -.12, .06, (.08, .08, .06), rgb(LEAF) * 1.05, 10)
    k.ball(-.055, -.155, .42, (.018, .012, .024), '#6b5a55', 7).ball(.055, -.155, .42, (.018, .012, .024), '#6b5a55', 7).rod([(-.025, -.168, .37), (0, -.17, .355), (.025, -.168, .37)], .007, '#6b5a55', 5, 1)


# ---- things to keep things in, 1.2 wide
def shelf_low():
    k = Kit(613)
    k.box(0, 0, .0, 1.2, .38, .08, WOOD, .02, split=3).box(0, 0, .98, 1.28, .42, .06, WOOD, .022, split=3).box(0, .17, .06, 1.16, .03, .94, '#ffffff', .008, split=4, tint=True)
    for x in (-.58, 0, .58):
        k.box(x, 0, .06, .05, .36, .94, WOOD, .016, split=3)
    k.box(0, 0, .5, 1.14, .35, .04, WOOD, .01, split=3)
    books(k, -.54, -.12, .54, .22, -.02, seed=2, high=.34), books(k, .06, .52, .08, .22, -.02, seed=6, high=.34)
    k.box(-.29, -.02, .08, .44, .3, .28, '#ffffff', .03, tint=True).box(-.29, -.175, .2, .13, .012, .05, WHITE, .012)
    k.ball(.29, 0, .66, (.13, .1, .12), WHITE, 14).ball(.29, -.03, .82, .1, WHITE, 14)
    for g in (1, -1):
        k.ball(.29 + g * .05, -.02, .95, (.024, .02, .07), WHITE, 8).ball(.29 + g * .035, -.125, .83, .011, '#4a3b42', 6)
    k.ball(.29, -.13, .8, (.014, .01, .01), PINK, 6)
    with k.at(-.36, 0, 1.04):
        k.pot(0, 0, PEACH, .09, PINK)
    k.turned(.1, 0, 1.04, [(.05, 0), (.07, .05), (.04, .12), (.05, .15)], BLUE, 14, gloss=.3)
    return k.box(.4, .0, 1.04, .26, .2, .045, MINT, .012).box(.39, .0, 1.085, .23, .19, .04, BERRY, .012)


def shelf_mirror():
    k = Kit(614)
    k.box(0, 0, .1, 1.2, .42, .62, '#ffffff', .05, split=4, tint=True).box(0, 0, .72, 1.28, .46, .05, WHITE, .02, split=4)
    for g in (1, -1):
        for y in (-.14, .14):
            k.ball(g * .5, y, .06, (.045, .045, .07), WOOD, 9)
    for g in (1, -1):
        for z in (.15, .43):
            k.box(g * .295, -.215, z, .53, .02, .24, WHITE, .02)
            with k.at(g * .295, -.232, z + .12, size=.13):
                heart(k, .8, .8)
    a = np.linspace(0, TAU, 33)
    with k.at(0, .1, 1.2):
        k.plate([(math.cos(q) * .34, math.sin(q) * .38) for q in a[:-1]], .03, lambda v: mix(rgb('#cfe8f2') * np.ones_like(v), rgb('#f3fbfd'), step(.9, 1.5, v[:, 2])), .006, gloss=.9).rod([(math.cos(q) * .35, -.02, math.sin(q) * .39) for q in a], .042, '#f3c56b', 9, 0, gloss=.35)
        for g in (1, -1):
            k.ball(g * .13, -.03, .42, (.12, .035, .08), BERRY, 11)
        k.ball(0, -.05, .42, .045, '#f4a3ad', 9)
    k.turned(-.44, -.04, .77, [(.05, 0), (.075, .04), (.03, .11), (.035, .14)], LAV, 14, gloss=.4).ball(-.44, -.04, .93, .035, BUTTER, 9, gloss=.5)
    k.turned(.42, -.02, .77, [(.09, 0), (.1, .06), (.0, .075)], PINK, 18).ball(.42, -.02, .85, .02, WHITE, 8)
    return k.turned(-.24, -.1, .77, [(.05, 0), (.055, .07), (0, .075)], WHITE, 14)


def shelf_house():
    """A shelf that is a little house of its own."""
    k = Kit(615)
    k.box(0, .16, .05, 1.1, .04, 1.1, '#fff6e6', .01, split=4)
    with k.at(0, .16, 1.13):
        k.plate([(-.56, 0), (.56, 0), (0, .52)], .02, '#fff6e6', .005)
    for x in (-.55, .55):
        k.box(x, 0, .0, .06, .36, 1.16, WHITE, .018, split=4)
    for z in (0, .56, 1.1):
        k.box(0, 0, z, 1.12, .36, .05, WHITE, .014, split=4)
    k.box(.02, 0, .6, .05, .34, .52, WHITE, .012, split=2)
    for g in (1, -1):
        with k.at(g * .31, 0, 1.36, lean=g * .75):
            k.box(0, 0, 0, .92, .46, .07, '#ffffff', .03, split=4, tint=True)
    k.box(.34, .0, 1.42, .13, .13, .3, BRICK, .02)
    # The rooms in it: books, a tiny table, a teapot, stars in the attic.
    books(k, -.5, -.06, .61, .2, 0, seed=4, high=.36)
    k.turned(.29, 0, .61, [(.07, 0), (.02, .02), (.02, .12), (.13, .13), (.13, .15), (0, .15)], WOOD, 16).turned(.29, 0, .76, [(.05, 0), (.065, .05), (.04, .1), (0, .12)], PINK, 14, gloss=.3).rod([(.34, 0, .8), (.4, 0, .85)], .014, PINK, 6, 1)
    k.box(-.27, 0, .05, .4, .28, .3, '#ffffff', .04, tint=True).ball(-.27, 0, .37, (.17, .11, .06), PINK, 12)
    k.ball(.27, -.02, .19, (.15, .12, .14), '#c99a6c', 14).ball(.27, -.05, .4, .13, '#c99a6c', 14)
    for g in (1, -1):
        k.ball(.27 + g * .09, -.03, .51, .045, '#c99a6c', 9).ball(.27 + g * .045, -.165, .42, .013, '#4a3b42', 6)
    k.ball(.27, -.165, .37, (.045, .03, .035), '#f3dcc0', 10).ball(.27, -.195, .385, (.014, .01, .01), '#4a3b42', 6)
    star(k, 0, .05, 1.32, .11, '#ffd977', .05, .8)
    return k


# ---- on the wall
def wall_picture():
    k = Kit(616)
    with k.at(0, 0, -.3):
        frame(k, -.3, 0, .72, .56, WOOD, sea)
        k.box(.36, -.012, .22, .4, .025, .42, '#ffffff', .01, tint=True).box(.36, -.027, .25, .34, .008, .36, WHITE, .003)
        with k.at(.36, -.036, .43, size=.5):
            heart(k, .6, .6)
        k.box(.36, -.012, -.08, .34, .025, .26, BUTTER, .01).box(.36, -.027, -.05, .28, .008, .2, WHITE, .003)
        with k.at(.36, -.038, .05, size=.9):
            bloom(k, PINK)
    return k


def wall_clock():
    """A cuckoo clock."""
    k = Kit(617)
    k.box(0, -.1, -.24, .56, .2, .46, '#ffffff', .03, split=2, tint=True)
    for g in (1, -1):
        with k.at(g * .17, -.11, .32, lean=g * .72):
            k.box(0, 0, 0, .54, .28, .05, WOOD, .02, split=2)
    with k.at(0, -.1, .2):
        k.plate([(-.27, 0), (.27, 0), (0, .24)], .1, '#fff6e6', .01, back=True)
    a = np.linspace(0, TAU, 25)
    with k.at(0, -.205, -.02):
        k.plate([(math.cos(q) * .17, math.sin(q) * .17) for q in a[:-1]], .015, WHITE, .004).rod([(math.cos(q) * .175, -.012, math.sin(q) * .175) for q in a], .022, WOOD, 7, 0)
        k.rod([(0, -.026, 0), (0, -.026, .11)], .01, '#6b5a55', 5, 1).rod([(0, -.026, 0), (.065, -.026, .035)], .012, '#6b5a55', 5, 1).ball(0, -.028, 0, .018, BERRY, 7)
        for i in range(4):
            q = i * PI / 2
            k.ball(math.cos(q) * .135, -.02, math.sin(q) * .135, .012, BUTTER, 6)
    k.box(0, -.21, .24, .13, .02, .14, '#8a5a44', .008).ball(0, -.26, .3, (.05, .06, .055), '#a9d4f0', 11).ball(0, -.31, .345, .038, '#a9d4f0', 10).ball(0, -.352, .342, (.011, .02, .01), BUTTER, 6)
    for g in (1, -1):
        k.ball(g * .02, -.338, .358, .007, '#4a3b42', 5)
        k.rod([(g * .12, -.08, -.24), (g * .12, -.08, -.5 - .08 * (g > 0))], .005, BUTTER, 4, 0).ball(g * .12, -.08, -.55 - .08 * (g > 0), (.032, .032, .07), OAK, 9)
    return k.rod([(0, -.12, -.24), (.03, -.12, -.44)], .008, BUTTER, 5, 0).ball(.032, -.12, -.47, (.055, .014, .055), BUTTER, 12, gloss=.5)


def wall_lights():
    """Photographs on a string of lights."""
    k = Kit(618)
    p = [(x, -.05, .3 - .22 * (1 - (x / .85) ** 2)) for x in np.linspace(-.85, .85, 19)]
    k.rod(p, .009, OAK, 5, 0)
    for g in (1, -1):
        k.ball(g * .85, -.03, .3, .025, OAK, 7)
    for i in range(1, 18, 2):
        x, y, z = p[i]
        k.ball(x, y - .01, z - .035, (.026, .026, .034), ('#ffe3a0', '#ffc9d4', '#cfeaff')[i // 2 % 3], 8, glow=1.)
    for i, c in enumerate((PINK, BLUE, None, BUTTER)):
        x = -.54 + .36 * i
        z = .3 - .22 * (1 - (x / .85) ** 2)
        with k.at(x, -.05, z - .34, lean=.07 * (1 if i % 2 else -1)):
            k.box(0, 0, 0, .25, .012, .3, WHITE, .004).box(0, -.008, .07, .2, .008, .19, c or '#ffffff', .002, tint=c is None).box(0, -.008, .27, .03, .025, .06, WOOD, .006)
            with k.at(0, -.018, .165, size=.24):
                heart(k, .7, .7) if i % 2 else star(k, 0, 0, 0, .32, WHITE, .02)
    return k


# ---- in the corner nearest to you
def corner_plant():
    k = Kit(619)
    k.turned(0, 0, 0, [(.2, 0), (.27, .3), (.3, .32), (.3, .4), (.25, .4), (0, .36)], '#ffffff', 26, tint=True).ball(0, 0, .36, (.24, .24, .05), '#a9704f', 14)
    for g in (1, -1):
        k.ball(g * .07, -.262, .2, (.016, .012, .022), '#6b5a55', 7)
    k.rod([(-.03, -.272, .15), (0, -.275, .135), (.03, -.272, .15)], .008, '#6b5a55', 5, 1)
    for i in range(11):
        a, up, out = i * 2.4, .45 + .5 * ((i * 5) % 11) / 11, .18 + .2 * ((i * 7) % 11) / 11
        top = (math.cos(a) * out, math.sin(a) * out, .4 + up)
        k.rod([(0, 0, .36), (top[0] * .35, top[1] * .35, .4 + up * .6), top], .013, '#7db56a', 6, 1)
        with k.at(*top, a, lean=.75):
            k.ball(.12, 0, 0, (.2, .13, .02), rgb(LEAF) * (.9 + .05 * (i % 4)), 14).rod([(-.05, 0, .02), (.28, 0, .014)], .006, '#d9f0c4', 4, 1)
    return k


def corner_tank():
    """A little sea with three fish."""
    k = Kit(620)
    k.box(0, 0, .04, .84, .46, .42, '#ffffff', .05, split=3, tint=True).box(0, 0, .46, .9, .5, .05, WHITE, .02, split=3)
    for g in (1, -1):
        k.box(g * .2, -.235, .1, .34, .02, .3, WHITE, .02).ball(g * .06, -.255, .25, .02, BUTTER, 7)
        k.ball(g * .34, .0, .03, .04, OAK, 8)
    k.box(0, .19, .51, .8, .02, .5, '#a5dcf0', .01, gloss=.3, glow=.25).box(0, 0, .51, .8, .4, .07, '#f3dcab', .02, split=4)
    for g in (1, -1):
        for y in (-.2, .2):
            k.box(g * .4, y, .51, .025, .025, .52, WHITE, .006)
    k.box(0, 0, 1.03, .86, .46, .05, WHITE, .018, split=3).box(0, -.0, 1.0, .7, .3, .03, '#fff6cf', .006, glow=.9)
    for i, (x, y, z, c, s, t) in enumerate(((-.2, -.05, .82, '#f9a05c', 1, 0), (.16, .04, .9, BERRY, .8, PI), (.08, -.1, .7, BUTTER, .75, 0))):
        with k.at(x, y, z, t, s):
            k.ball(0, 0, 0, (.085, .04, .06), c, 12)
            with k.at(-.1, 0, 0):
                k.plate([(.04, 0), (-.05, .055), (-.03, 0), (-.05, -.055)], .012, c, .004, back=True)
            k.ball(.045, -.034, .015, .012, WHITE, 6).ball(.049, -.044, .015, .007, '#4a3b42', 5)
    for x, y, c in ((-.3, .08, LEAF), (.3, .1, '#8fd3b4'), (.24, -.05, LEAF)):
        for j in range(3):
            k.rod([(x + .02 * j, y, .57), (x + .02 * j + .03, y, .67), (x + .03 * j - .02, y, .77 + .05 * j)], [.014, .013, .005], c, 6, 1)
    k.ball(-.06, .06, .6, (.09, .07, .06), '#d9cfe0', 10).ball(-.32, -.1, .59, (.045, .04, .03), PINK, 9)
    for i in range(4):
        k.ball(-.09 + .03 * (i % 2), -.05, .76 + .055 * i, .012, WHITE, 6, gloss=.7)
    return k


def corner_climb():
    """A tower to climb, with a hut and a bed at the top."""
    k = Kit(621)
    k.box(0, 0, 0, .92, .72, .08, '#ffffff', .035, split=3, tint=True)
    for x, y, h in ((-.28, .16, 1.24), (.28, -.1, .66)):
        k.rod([(x, y, .06), (x, y, h)], .058, '#e9cf9f', 14, 1)
        for i in range(int(h / .06) - 1):
            k.rod([(x + math.cos(a) * .058, y + math.sin(a) * .058, .1 + i * .06) for a in np.linspace(0, TAU, 13)], .013, '#dcbc86', 5, 0)
    k.box(.24, -.08, .64, .5, .46, .07, '#ffffff', .03, split=2, tint=True).ball(.24, -.08, .72, (.21, .19, .05), WHITE, 16)
    k.turned(-.28, .16, 1.22, [(.2, 0), (.3, .05), (.32, .15), (.27, .15), (.22, .07), (0, .06)], '#ffffff', 26, tint=True).ball(-.28, .16, 1.3, (.22, .22, .05), WHITE, 16)
    with k.at(.2, .1, .08):
        k.box(0, 0, 0, .44, .4, .36, WHITE, .06, split=2)
        with k.at(0, -.2, .02):
            k.plate(k.arch(.24, .27), .012, '#a98a78', .003)
        for g in (1, -1):
            with k.at(g * .13, -.15, .34):
                k.plate([(-.075, 0), (.075, 0), (g * .02, .11)], .05, WHITE, .014, back=True).plate([(-.04, .012), (.04, .012), (g * .012, .075)], .031, PINK, .004)
    k.rod([(.44, -.26, .64), (.44, -.27, .5)], .006, OAK, 4, 0)
    k.ball(.44, -.27, .46, .05, BERRY, 11)
    k.ball(-.18, -.26, .13, .06, BLUE, 12)
    with k.at(.12, -.28, .1, .5):
        k.ball(0, 0, .02, (.07, .035, .03), BUTTER, 10).ball(-.08, 0, .02, (.03, .03, .025), BUTTER, 8)
    return k


INDOOR = {f.__name__: f for f in (bed_wood, bed_cloud, bed_tent, table_round, table_warm, table_desk, rug_round, rug_paw, rug_flower, lamp_floor, lamp_moon, lamp_mushroom,
                                  shelf_low, shelf_mirror, shelf_house, wall_picture, wall_clock, wall_lights, corner_plant, corner_tank, corner_climb)}


# ---- from the oven, each on its own plate
def plate_(k, r=.27, c=WHITE, foot=.07):
    """A cake stand whose colour can be chosen."""
    k.turned(0, 0, 0, [(r * .52, 0), (r * .5, .012), (.035, .024), (.03, foot)], '#ffffff', 22, tint=True, gloss=.15)
    k.turned(0, 0, foot, [(r * .3, 0), (r, .014), (r * 1.03, .026), (r * .97, .03), (0, .024)], '#ffffff', 32, tint=True, gloss=.15)
    return foot + .026


def cream(k, x, y, z, r=.035, c=WHITE):
    return k.turned(x, y, z, [(r, 0), (r * 1.1, r * .4), (r * .7, r * .9), (r * .75, r * 1.05), (r * .3, r * 1.5), (0, r * 1.9)], c, 11)


def berry(k, x, y, z, r=.045, turn=0.):
    k.ball(x, y, z + r * .9, (r, r, r * 1.15), '#e8505f', 12)
    for i in range(6):
        a = i * TAU / 6 + turn
        k.ball(x + math.cos(a) * r * .8, y + math.sin(a) * r * .8, z + r * (1.0 + .3 * (i % 2)), r * .09, '#ffe9b0', 4)
    for i in range(5):
        a = i * TAU / 5
        k.ball(x + math.cos(a) * r * .4, y + math.sin(a) * r * .4, z + r * 2, (r * .4, r * .4, r * .1), LEAF, 6)
    return k


def shortcake():
    k = Kit(631)
    z = plate_(k)
    for i, (c, h) in enumerate((('#fbe3b0', .07), ('#fffaf0', .03), ('#fbe3b0', .07), ('#fffaf0', .045))):
        k.turned(0, 0, z, [(.205, 0), (.212, .008), (.212, h - .006), (.2, h), (0, h)], c, 32)
        if i == 1:
            for j in range(12):
                a = j * TAU / 12
                k.ball(math.cos(a) * .205, math.sin(a) * .205, z + h * .5, (.022, .022, .018), '#ee6b78', 7)
        z += h
    for j in range(8):
        a = j * TAU / 8
        cream(k, math.cos(a) * .165, math.sin(a) * .165, z, .03)
    for j in range(5):
        a = j * TAU / 5 + .3
        berry(k, math.cos(a) * .075, math.sin(a) * .075, z, .042, j)
    return k


def tart():
    k = Kit(632)
    z = plate_(k)
    k.turned(0, 0, z, [(.17, 0), (.225, .075), (.235, .085), (.215, .088), (.2, .065), (0, .062)], '#e0a866', 36)
    for j in range(22):
        a = j * TAU / 22
        k.ball(math.cos(a) * .226, math.sin(a) * .226, z + .078, (.025, .025, .02), '#eab878', 7)
    k.turned(0, 0, z + .06, [(.205, 0), (.2, .012), (0, .016)], '#fff0bd', 26)
    for ring, n in ((.165, 14), (.1, 9), (.035, 3)):
        for j in range(n):
            a = j * TAU / n + ring * 9
            k.ball(math.cos(a) * ring, math.sin(a) * ring, z + .098, (.034, .034, .031), '#6f7fd0' if (j + n) % 3 else '#8a78cf', 9, gloss=.35).turned(math.cos(a) * ring, math.sin(a) * ring, z + .124, [(.012, 0), (.011, .006), (.004, .002)], '#5460ab', 6)
    cream(k, 0, 0, z + .115, .035)
    return k.ball(.03, .03, z + .15, (.03, .012, .006), LEAF, 7).ball(-.03, .03, z + .15, (.03, .012, .006), LEAF, 7)


def carrotcake():
    k = Kit(633)
    z = plate_(k)
    for c, h in (('#d9985c', .08), ('#fff6e6', .026), ('#d9985c', .08), ('#fff6e6', .04)):
        k.box(0, 0, z, .36, .3, h, c, .016, split=2)
        z += h
    for i in range(5):
        k.ball(-.15 + .075 * i, -.142, z - .015, (.024, .016, .035 - .012 * (i % 2)), '#fff6e6', 8)
    for i, (x, y) in enumerate(((-.1, -.06), (0, .05), (.1, -.05))):
        with k.at(x, y, z + .008, .5 + i, tip=0):
            k.rod([(-.055, 0, .022), (.03, 0, .026)], [.008, .027], '#f58d43', 10, 2)
            for g in (-1, 0, 1):
                k.rod([(.035, 0, .028), (.075, g * .022, .04)], .008, LEAF, 5, 1)
    for i in range(10):
        k.ball(-.14 + .03 * i, .1 - .03 * ((i * 3) % 4), z + .004, .009, '#b97a48', 5)
    return k


def jelly():
    k = Kit(634)
    z = plate_(k)
    n, m = 49, 9
    a = np.linspace(0, TAU, n)
    t = np.linspace(0, 1, m)
    r = [(.2 - .055 * s) * (1 + .055 * np.cos(a * 9) * (1 - s * .4)) for s in t]
    v = np.concatenate([np.column_stack([np.cos(a) * q, np.sin(a) * q, np.full(n, z + .19 * s)]) for q, s in zip(r, t)])
    nor = unit(np.concatenate([np.column_stack([np.cos(a), np.sin(a), np.full(n, .28)])] * m))
    i, j = np.meshgrid(np.arange(m - 1), np.arange(n - 1), indexing='ij')
    i = (i * n + j).ravel()
    k.put(v, np.concatenate([np.stack([i, i + 1, i + n + 1], 1), np.stack([i, i + n + 1, i + n], 1)]), nor, mix(rgb('#ff9d3d') * np.ones_like(v), rgb('#ffc468'), np.clip((v[:, 2] - z) / .19, 0, 1)), gloss=.8, glow=.12)
    k.turned(0, 0, z + .175, [(.15, 0), (.138, .02), (.1, .028), (0, .024)], '#ffc468', 26, gloss=.8)
    with k.at(0, -.01, z + .2, tip=-.35):
        k.ball(0, 0, .07, (.085, .018, .085), '#ff9a3c', 18).ball(0, -.012, .07, (.07, .012, .07), '#ffd08a', 16)
        for i in range(6):
            q = i * TAU / 6
            k.rod([(0, -.026, .07), (math.cos(q) * .064, -.022, .07 + math.sin(q) * .064)], .004, '#fff3d6', 4, 0)
    for q in (.6, 2.4, 4.4):
        cream(k, math.cos(q) * .225, math.sin(q) * .225, z, .028)
    return k.ball(.07, .03, z + .22, (.035, .014, .008), LEAF, 8)


def pumpkinpie():
    k = Kit(635)
    z = plate_(k)
    k.turned(0, 0, z, [(.18, 0), (.23, .07), (.24, .08), (.21, .085), (.2, .06), (0, .06)], '#dca062', 36).turned(0, 0, z + .058, [(.21, 0), (.2, .016), (0, .022)], '#ee9245', 30, gloss=.15)
    for j in range(20):
        a = j * TAU / 20
        with k.at(math.cos(a) * .226, math.sin(a) * .226, z + .08, a + .5):
            k.ball(0, 0, 0, (.036, .02, .02), '#e8b270', 8)
    for j in range(8):
        a = j * TAU / 8
        cream(k, math.cos(a) * .15, math.sin(a) * .15, z + .076, .026)
    for j in range(8):  # a pumpkin on top
        a = j * TAU / 8
        k.ball(math.cos(a) * .035, math.sin(a) * .035, z + .125, (.034, .034, .046), '#f7a452' if j % 2 else '#f39440', 9)
    return k.rod([(0, 0, z + .155), (.012, 0, z + .195)], .011, '#8aa85a', 6, 1).ball(.045, 0, z + .175, (.03, .018, .007), LEAF, 7)


def cookies():
    k = Kit(636)
    z = plate_(k)

    def biscuit(x, y, h, turn, tip, c):
        with k.at(x, y, h, turn, tip=tip):
            k.turned(0, 0, 0, [(.088, 0), (.096, .012), (.09, .028), (0, .032)], '#efc98f', 22).turned(0, 0, .028, [(.072, 0), (.068, .008), (0, .01)], c, 20)
            for i in range(4):
                k.ball(-.026 + .012 * i, -.03 + .02 * i, .04, (.013, .011, .008), '#9c86dc', 7)
            k.rod([(-.03, -.042, .038), (.015, .04, .038)], .004, '#7db56a', 4, 0)
    for i in range(6):
        a = i * TAU / 6
        biscuit(math.cos(a) * .135, math.sin(a) * .135, z + .012, a, -.14, ('#d9cdf6', '#fff6e6')[i % 2])
    for i in range(3):
        a = i * TAU / 3 + .5
        biscuit(math.cos(a) * .07, math.sin(a) * .07, z + .05, a, -.1, ('#fff6e6', '#d9cdf6')[i % 2])
    biscuit(0, -.02, z + .1, .3, .35, '#d9cdf6')
    return k


def mochi():
    k = Kit(637)
    z = plate_(k)
    for i, (x, y, h) in enumerate(((-.11, -.07, 0), (.11, -.07, 0), (0, .1, 0), (0, -.02, .1))):
        c = ('#fbc3d2', '#fff6f0', '#fbc3d2', '#fbd0dc')[i]
        with k.at(x, y, z + h, i * 1.3):
            k.ball(0, 0, .058, (.1, .092, .066), c, 18)
            for g in (1, -1):  # the leaf around it
                with k.at(0, g * .02, .034, 0, tip=g * .9):
                    k.ball(0, g * .07, 0, (.082, .066, .01), '#8dbf78', 12)
            flower(k, 0, 0, .122, .036, '#f799b4', '#ffe9b0')
    return k


def macaron():
    k = Kit(638)
    z = plate_(k)

    def one(x, y, h, c, lean=0., tip=0., turn=0.):
        with k.at(x, y, h, turn, tip=tip, lean=lean):
            k.turned(0, 0, 0, [(.07, 0), (.082, .02), (.084, .034)], c, 22).turned(0, 0, .03, [(.088, 0), (.09, .008), (.084, .014)], rgb(c) * .95, 22).turned(0, 0, .042, [(.078, 0), (.08, .01), (.076, .02)], '#fff6e6', 20)
            k.turned(0, 0, .06, [(.084, 0), (.09, .006), (.088, .014)], rgb(c) * .95, 22).turned(0, 0, .072, [(.084, 0), (.082, .016), (.06, .034), (0, .042)], c, 22)
    for i, c in enumerate(('#f7a9b8', '#fbe0e6', '#f38ba0', '#fbd0d9', '#f7a9b8')):
        a = i * TAU / 5
        one(math.cos(a) * .135, math.sin(a) * .135, z, c)
    one(-.02, .0, z + .105, '#f38ba0'), one(.06, -.13, z + .1, '#fbe0e6', 0, .95, .3)
    for i, (r, c) in enumerate(((.05, '#f38ba0'), (.036, '#ee7189'), (.018, '#e05f79'))):  # a rosebud
        for j in range(5):
            a = j * TAU / 5 + i * .6
            k.ball(-.02 + math.cos(a) * r * .6, math.sin(a) * r * .6, z + .24 + i * .012, (r * .62, r * .62, r * .7), c, 9)
    return k.ball(.05, .02, z + .225, (.036, .017, .008), LEAF, 7).ball(-.09, .02, z + .225, (.036, .017, .008), LEAF, 7)


def parfait():
    k = Kit(639)
    k.turned(0, 0, 0, [(.13, 0), (.125, .012), (.025, .03), (.022, .07)], '#ffffff', 22, tint=True, gloss=.15)
    z = .07
    for c, r0, r1, h in (('#f7a9c0', .04, .095, .07), ('#fffaf0', .095, .115, .04), ('#ffc46b', .115, .135, .05), ('#fffaf0', .135, .148, .035), ('#c9b4f2', .148, .16, .045)):
        k.turned(0, 0, z, [(r0, 0), (r1, h)], c, 28, gloss=.7)
        z += h
    k.turned(0, 0, z, [(.16, 0), (.168, .008), (.16, .016), (0, .01)], '#fffaf0', 28, gloss=.5)
    k.ball(-.07, -.03, z + .07, (.09, .09, .085), '#fbb7c8', 18).ball(.075, -.02, z + .07, (.088, .088, .083), '#fff3cf', 18).ball(0, .07, z + .08, (.088, .088, .083), '#c5b0f0', 18)
    cream(k, 0, 0, z + .135, .055)
    berry(k, 0, -.01, z + .215, .036)
    k.rod([(.09, .06, z + .05), (.15, .1, z + .3)], .015, '#e0a866', 8, 1)
    with k.at(-.11, .06, z + .1, .4, tip=-.3):
        k.ball(0, 0, .05, (.075, .014, .075), '#ff9a3c', 16).ball(0, -.01, .05, (.06, .01, .06), '#ffd08a', 14)
    for i in range(5):
        a = i * 1.3
        k.ball(math.cos(a) * .13, math.sin(a) * .13 - .02, z + .03, .02, '#6f7fd0', 7, gloss=.3)
    return k


SWEETS = {f.__name__: f for f in (shortcake, tart, carrotcake, jelly, pumpkinpie, cookies, mochi, macaron, parfait)}
