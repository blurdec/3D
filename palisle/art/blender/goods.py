"""Things to buy with shells and put anywhere on the island. White paint and cloth take the colour someone picks."""
from kit import *
from nature import petals

WHITE = '#fffaf0'
PLANK = '#f3d3a4'
heart = lambda w, n=28: [(w * .0625 * 16 * math.sin(a) ** 3 * .5, w * .0625 * .5 * (13 * math.cos(a) - 5 * math.cos(2 * a) - 2 * math.cos(3 * a) - math.cos(4 * a))) for a in np.linspace(0, TAU, n + 1)[:-1]]
star = lambda r, inner=.52, n=5: [(math.sin(PI * i / n) * r * (inner if i % 2 else 1), math.cos(PI * i / n) * r * (inner if i % 2 else 1)) for i in range(2 * n)]
disc = lambda r, n=20: [(math.cos(a) * r, math.sin(a) * r) for a in np.linspace(0, TAU, n + 1)[:-1]]


def ring(k, r, thick, c, z=0., n=20, **o):
    """A round string lying flat."""
    a = np.linspace(0, TAU, n + 1)
    return k.rod(np.stack([np.cos(a) * r, np.sin(a) * r, np.full(n + 1, z)], 1), thick, c, 8, 0, **o)


def book(k, x, y, z, w, c, turn=0., h=.06):
    with k.at(x, y, z, turn):
        k.box(0, 0, 0, w, w * .74, h, c, .014).box(.012, 0, h * .18, w - .012, w * .74 - .02, h * .64, WHITE, .006)
    return k


# ---- places to rest
def heartseat():
    k = Kit(301)
    k.box(0, 0, .2, 1.0, .4, .09, '#ffffff', .04, puff=.03, tint=True)
    for x in (-.4, .4):
        for y in (-.13, .13):
            k.turned(x, y, 0, [(.045, 0), (.03, .1), (.04, .21)], WHITE, 10)
    for x in (-.25, .25):
        with k.at(x, .2, .52, tip=-.12):
            k.plate(heart(.56), .07, '#ffffff', .025, tint=True)
    k.ball(-.24, -.02, .33, (.15, .12, .08), BUTTER, 14)
    return book(k, .22, -.03, .29, .2, BLUE, .3)


def swing():
    k = Kit(302)
    for x in (-.62, .62):
        for y in (-.34, .34):
            k.rod([(x, y, -.05), (x, 0, 1.52)], .042, WHITE, 9, 1)
    k.rod([(-.76, 0, 1.52), (.76, 0, 1.52)], .05, WHITE, 10, 1)
    for x in (-.33, .33):
        k.rod([(x, 0, 1.5), (x, -.05, .5)], .013, OAK, 5, 0).rod([(x, 0, 1.5), (x, .16, .72)], .013, OAK, 5, 0)
    k.box(0, -.04, .43, .78, .34, .06, '#ffffff', .025, tint=True)
    with k.at(0, .15, .48, tip=-.14):
        k.box(0, 0, 0, .78, .05, .34, '#ffffff', .022, tint=True)
    k.ball(0, .03, .54, (.17, .11, .1), CREAM, 12)
    k.leafy(-.66, 0, 1.56, .17, LEAF, 5).leafy(.66, 0, 1.56, .17, LEAF, 5)
    return k.blooms([(-.74 + i * .185, -.06, 1.58 + .04 * (i % 2)) for i in range(9)], .06)


def hammock():
    k = Kit(303)
    for g in (1, -1):
        k.rod([(g * .98, 0, -.1), (g * .92, 0, .55), (g * .98, 0, 1.08)], [.075, .06, .05], WOOD, 9, 1).leafy(g * .99, 0, 1.12, .2, '#a5d98a', 6)
    n, m = 21, 9
    x, y = np.meshgrid(np.linspace(-.72, .72, n), np.linspace(-.3, .3, m), indexing='ij')
    x, y = x.ravel(), y.ravel()
    narrow = 1 - .55 * (np.abs(x) / .72) ** 3
    z = .27 + .42 * (x / .72) ** 2 + .35 * y ** 2
    i, j = np.meshgrid(np.arange(n - 1), np.arange(m - 1), indexing='ij')
    i = (i * m + j).ravel()
    f = np.concatenate([np.stack([i, i + m, i + m + 1], 1), np.stack([i, i + m + 1, i + 1], 1)])
    v = np.stack([x, y * narrow, z], 1)
    nor = unit(np.stack([-1.62 * x, -.7 * y, np.ones_like(x)], 1))
    c = np.where((np.floor((x + .72) / .144) % 2 == 0)[:, None], rgb('#ffffff'), rgb('#e9dfe4'))
    k.put(v, f, nor, c, tint=True).put(v - A(0, 0, .02), f, -nor, c * .8, tint=True)
    for g in (1, -1):
        for t in (-.12, 0, .12):
            k.rod([(g * .72, t, .69), (g * .94, 0, .88)], .01, CREAM, 5, 0)
        k.ball(g * .94, 0, .88, .03, OAK, 7)
    return k.ball(-.42, 0, .5, (.17, .15, .08), BUTTER, 12)


def teaset():
    k = Kit(304)
    k.turned(0, 0, 0, [(.2, 0), (.05, .05), (.04, .36), (.06, .4)], WHITE, 14).turned(0, 0, .4, [(.42, -.07), (.44, -.02), (.42, .02), (0, .025)], '#ffffff', 26, tint=True)
    ring(k, .425, .02, WHITE, .345, 26)
    for g in (1, -1):
        with k.at(g * .62, .05, 0):
            k.turned(0, 0, 0, [(.12, 0), (.1, .16), (.17, .19), (.18, .23), (.15, .26), (0, .27)], '#ffffff', 16, tint=True)
    k.turned(-.1, .1, .425, [(.05, 0), (.1, .05), (.095, .11), (.04, .15), (.02, .17), (0, .18)], WHITE, 16, gloss=.4).rod([(0, .1, .49), (.06, .1, .52), (.08, .1, .56)], .016, WHITE, 6, 1)
    k.rod([(-.19, .1, .54), (-.25, .1, .52), (-.24, .1, .47), (-.19, .1, .46)], .011, WHITE, 6, 0)
    k.turned(.16, -.08, .425, [(.12, 0), (.14, .02), (0, .015)], '#ffffff', 16).turned(.16, -.08, .44, [(.09, 0), (.09, .07), (0, .072)], '#ffe9d2', 14).turned(.16, -.08, .505, [(.095, 0), (.09, .03), (0, .035)], PINK, 14).ball(.16, -.08, .55, .024, BERRY, 7)
    for x, y in ((-.22, -.18), (.12, .24)):
        k.turned(x, y, .425, [(.05, 0), (.055, .01), (.02, .012)], WHITE, 10).turned(x, y, .435, [(.02, 0), (.035, .045), (.03, .044)], WHITE, 10)
    return k


def lounger():
    k = Kit(305)
    with k.at(.12, -.05, 0, .25):
        for x in (-.22, .22):
            k.box(x, 0, .14, .04, 1.0, .05, WHITE, .015)
            for y in (-.4, .3):
                k.box(x, y, 0, .045, .045, .16, WHITE, .014)
        k.box(0, -.16, .18, .46, .66, .06, '#ffffff', .028, tint=True)
        with k.at(0, .17, .2, tip=.72):
            k.box(0, .22, 0, .46, .46, .06, '#ffffff', .028, tint=True).box(0, .33, .055, .32, .15, .05, WHITE, .024)
    k.rod([(-.42, .2, -.12), (-.36, .16, 1.32)], .024, WOOD, 7, 1)
    with k.at(-.36, .16, 1.14, tip=.1, lean=.1):
        k.skin(lambda u, t: np.stack([np.cos(u * TAU) * t * .74, np.sin(u * TAU) * t * .74, .34 * (1 - np.abs(t) ** 1.7)], 1), 4, lambda t: 12, '#ffffff', .25, .012, shade=.04).ball(0, 0, .36, .035, BUTTER, 8)
    k.ball(.62, .34, .11, .12, '#ffffff', 14)
    for i in range(3):
        a = i * TAU / 3
        k.ball(.62 + math.cos(a) * .05, .34 + math.sin(a) * .05 - .02, .125, (.085, .085, .1), (BERRY, BLUE, BUTTER)[i], 10)
    return k


def campfire():
    k = Kit(306)
    for i in range(9):
        a = i * TAU / 9
        k.ball(math.cos(a) * .3, math.sin(a) * .3, .03, (.085, .075, .065), rgb(STONE) * (.93 + .05 * (i % 3)), 9)
    for a in (.3, 1.35, 2.4):
        k.rod([(math.cos(a) * .22, math.sin(a) * .22, .04), (-math.cos(a) * .05, -math.sin(a) * .05, .17)], .042, OAK, 8, 1)
    k.turned(0, 0, .08, [(.05, 0), (.14, .1), (.11, .24), (.05, .36), (0, .46)], lambda v: mix(rgb('#ff9f5a') * np.ones_like(v), rgb('#ffd97a'), step(.0, .34, v[:, 2])), 12, glow=1.)
    k.turned(.02, -.05, .09, [(.03, 0), (.08, .07), (.05, .18), (0, .26)], '#fff0b8', 10, glow=1.)
    for a, c in ((-.5, WOOD), (1.55, '#d9a56c'), (3.7, WOOD)):
        with k.at(math.cos(a) * .72, math.sin(a) * .72, .11, a + PI / 2):
            k.rod([(-.26, 0, 0), (.26, 0, 0)], .11, c, 12, 0)
            for g in (1, -1):
                k.ball(g * .262, 0, 0, (.008, .098, .098), '#f7ddb2', 12).ball(g * .268, 0, 0, (.006, .045, .045), '#e2b684', 10)
    k.rod([(.34, -.44, .02), (.16, -.2, .42)], .012, OAK, 5, 1).ball(.15, -.18, .45, (.05, .045, .055), '#ffffff', 9)
    return k


def piano():
    k = Kit(307)
    k.box(0, .12, .0, 1.0, .26, .92, '#ffffff', .05, tint=True).box(0, .12, .9, 1.08, .33, .055, WHITE, .025)
    k.box(0, -.1, .4, 1.0, .3, .1, '#ffffff', .03, tint=True)
    for x in (-.43, .43):
        k.turned(x, -.19, 0, [(.045, 0), (.03, .1), (.045, .41)], '#ffffff', 10, tint=True)
    k.box(0, -.15, .49, .86, .15, .025, WHITE, .008)
    for i in range(10):
        if i % 7 not in (2, 6):
            k.box(-.345 + i * .0775, -.125, .512, .035, .09, .018, '#7c6a7c', .006)
    with k.at(0, -.02, .6, tip=-.16):
        k.box(0, 0, 0, .4, .02, .02, WHITE, .008).box(-.082, -.005, .02, .16, .012, .2, '#ffffff', .006).box(.082, -.005, .02, .16, .012, .2, '#ffffff', .006)
        for i in range(4):
            k.box(-.08 + .16 * (i % 2), -.013, .07 + .08 * (i // 2), .11, .004, .01, '#b9a9c4', .002)
    k.turned(0, -.52, 0, [(.13, 0), (.04, .04), (.035, .24), (.17, .26), (.18, .31), (.15, .34), (0, .35)], '#ffffff', 18, tint=True)
    with k.at(-.34, .12, .955):
        k.pot(0, 0, BLUE, .06, PINK)
    k.turned(.34, .12, .955, [(.05, 0), (.05, .09), (0, .1)], WHITE, 10).ball(.34, .12, 1.09, (.016, .016, .03), '#ffd97a', 7, glow=1.)
    return k


# ---- lights
def starlamp():
    k = Kit(311)
    k.turned(0, 0, -.15, [(.13, 0), (.13, .16), (.05, .22), (.03, .3), (.028, 1.3)], '#ffffff', 12, tint=True)
    a = np.linspace(PI, .15, 11)
    k.rod(np.stack([.17 + np.cos(a) * .17, np.zeros(11), 1.14 + np.sin(a) * .22], 1), .024, '#ffffff', 8, 1, tint=True)
    k.rod([(.335, 0, 1.18), (.335, 0, 1.04)], .008, OAK, 5, 0)
    with k.at(.335, .045, .9):
        k.plate(star(.17, .56), .09, '#ffe08a', .035, glow=1.)
    with k.at(.335, -.044, .9, PI):
        k.plate(star(.17, .56), .05, '#ffe08a', .03, glow=1.)
    return k.blooms([(.1 * math.cos(i * 1.3), .1 * math.sin(i * 1.3), .06) for i in range(5)], .05)


def moonlamp():
    k = Kit(312)
    k.turned(0, 0, -.05, [(.26, 0), (.27, .07), (.2, .11), (0, .12)], WHITE, 20)
    outer = [(math.cos(q + .9) * .42, math.sin(q + .9) * .42) for q in np.linspace(.62, TAU - .62, 26)]
    inner = [(math.cos(q + .9) * .33 + .17 * math.cos(.9), math.sin(q + .9) * .33 + .17 * math.sin(.9)) for q in np.linspace(TAU - .84, .84, 22)]
    with k.at(0, .06, .5):
        # A crescent in strips, so that its hollow side stays hollow.
        n = 25
        o, i = np.array([outer[round(t * 25)] for t in np.linspace(0, 1, n)]), np.array([inner[::-1][round(t * 21)] for t in np.linspace(0, 1, n)])
        mid = (o + i) / 2
        thick = np.linalg.norm(o - i, axis=1) / 2 + .012
        k.rod(np.stack([mid[:, 0], np.zeros(n), mid[:, 1]], 1), thick, '#ffe9a6', 12, 2, glow=1.)
    with k.at(.2, 0, .66):
        k.plate(star(.085, .55), .04, '#ffd97a', .015, glow=1.)
    k.rod([(.2, -.02, .75), (.22, -.01, .84)], .006, OAK, 4, 0)
    return k.ball(-.26, -.12, .02, (.13, .1, .07), WHITE, 9).ball(.25, -.12, .02, (.16, .11, .08), WHITE, 9)


def garland():
    k = Kit(313)
    for g in (1, -1):
        k.turned(g * .95, 0, -.2, [(.05, 0), (.042, .2), (.03, 1.5), (.045, 1.52), (0, 1.58)], WHITE, 9)
        k.blooms([(g * .95 + .07 * math.cos(i * 2.1), .07 * math.sin(i * 2.1), .06) for i in range(3)], .05)
    for low, y in ((.34, 0),):
        x = np.linspace(-.95, .95, 17)
        z = 1.3 - low * (1 - (x / .95) ** 2)
        k.rod(np.stack([x, np.full(17, y), z], 1), .009, OAK, 5, 0)
        for i in range(1, 16, 2):
            c = ('#ffd97a', '#ffb3a8', '#fff0c2', '#ffcf96')[(i // 2) % 4]
            k.box(x[i], y, z[i] - .035, .022, .022, .035, OAK, .006).ball(x[i], y, z[i] - .075, (.045, .045, .055), c, 9, glow=1.)
    x = np.linspace(-.95, .95, 13)
    for i in range(12):
        m = (x[i] + x[i + 1]) / 2
        z = 1.33 - .16 * (1 - (m / .95) ** 2)
        with k.at(m, .01, z):
            k.plate([(-.06, 0), (.06, 0), (0, -.13)], .012, ('#ffffff', PINK, BUTTER, BLUE, MINT)[i % 5], .004, tint=i % 5 == 0)
    x2 = np.linspace(-.95, .95, 13)
    return k.rod(np.stack([x2, np.full(13, .005), 1.335 - .16 * (1 - (x2 / .95) ** 2)], 1), .008, WHITE, 5, 0)


def jars():
    k = Kit(314)
    k.box(0, .05, 0, .52, .36, .26, WOOD, .02)
    for z in (.06, .15):
        k.box(0, -.135, z, .53, .012, .05, '#f0cf9c', .006)
    for x, y, z, s_ in ((-.12, .05, .26, 1.), (.14, .1, .26, .8), (.38, -.08, 0, 1.1), (-.4, -.05, 0, .85)):
        with k.at(x, y, z, 0, s_):
            k.turned(0, 0, 0, [(.07, 0), (.09, .03), (.09, .14), (.065, .18), (.065, .2)], '#ffe6b0', 14, gloss=.7, glow=1.)
            ring(k, .066, .012, '#ffffff', .19, 14, tint=True)
            k.rod([(-.066, 0, .19), (-.05, 0, .28), (.05, 0, .28), (.066, 0, .19)], .007, OAK, 5, 0)
    return k.blooms([(.22, -.2, .06), (.13, -.23, .06), (-.24, -.2, .06), (-.33, .16, .06)], .05)


def toro():
    k = Kit(315)
    k.turned(0, 0, -.05, [(.25, 0), (.25, .07), (.18, .13), (.12, .16), (.1, .4), (.13, .44), (.24, .5), (.24, .56), (.15, .57)], STONE, 6)
    k.turned(0, 0, .52, [(.15, 0), (.17, .12), (.15, .24)], '#ffe6a8', 6, glow=1.)
    for i in range(6):
        a = i * TAU / 6
        k.rod([(math.cos(a) * .165, math.sin(a) * .165, .52), (math.cos(a) * .165, math.sin(a) * .165, .77)], .024, STONE, 5, 0)
    k.turned(0, 0, .75, [(.37, -.02), (.4, .035), (.24, .13), (.1, .2), (0, .22)], '#ffffff', 6, tint=True).ball(0, 0, .985, (.05, .05, .06), STONE, 10)
    return k.ball(.26, -.12, .02, (.1, .08, .06), rgb(LEAF) * 1.05, 9).ball(-.22, .18, .02, (.12, .1, .05), LEAF, 9)


def glowcaps():
    k = Kit(316)
    for x, y, h, r, l in ((0, .06, .62, .34, .02), (.36, -.12, .34, .2, .12), (-.34, -.1, .4, .23, -.1)):
        k.rod([(x, y, -.05), (x + l * .4, y, h * .5), (x + l, y, h)], [r * .36, r * .24, r * .27], '#fff1df', 10, 0)
        with k.at(x + l, y, h - .02, lean=l):
            k.turned(0, 0, 0, [(r * .3, .02), (r * .95, .0), (r, .04), (r * .86, r * .42), (r * .5, r * .68), (0, r * .78)], '#ffffff', 18, tint=True)
            k.turned(0, 0, 0, [(r * .92, .004), (r * .3, .03)], '#ffe2a0', 16, glow=1.)
            for i in range(6):
                a, e = i * 2.4, .35 + .09 * (i % 4)
                k.ball(math.cos(a) * r * e * 1.35, math.sin(a) * r * e * 1.35, r * (.74 - e * e * .72), (r * .12, r * .12, r * .05), '#fff6cf', 7, glow=1.)
    return k.blooms([(.2, -.32, .05), (-.12, -.3, .05), (-.52, .1, .05)], .045)


# ---- the garden
def bloomarch():
    k = Kit(321)
    for y in (-.13, .13):
        a = np.linspace(0, PI, 17)
        k.rod(np.concatenate([[(.62, y, -.1)], np.stack([np.cos(a) * .62, np.full(17, y), .95 + np.sin(a) * .55], 1), [(-.62, y, -.1)]]), .026, WHITE, 8, 0)
    for z in (.2, .45, .7):
        for g in (1, -1):
            k.rod([(g * .62, -.13, z), (g * .62, .13, z)], .015, WHITE, 6, 0)
    spots = [(g * .62, z) for g in (1, -1) for z in (.12, .38, .64, .88)] + [(math.cos(a) * .62, .95 + math.sin(a) * .55) for a in np.linspace(.18, PI - .18, 9)]
    for i, (x, z) in enumerate(spots):
        r = .15 + .03 * math.sin(i * 2.7)
        for j, (e, w) in enumerate(((-.5, .8), (.5, .9), (0, 1.))):
            k.ball(x + r * e, .05 * (j - 1), z + r * .5 * (j == 2), (r * w, r * w, r * w * .9), rgb(LEAF if (i + j) % 2 else '#9fd488') * (.97 + .03 * j), 8)
        for j in range(4):
            q = i * 1.9 + j * 1.6
            with k.at(x + math.cos(q) * .13, -.15 if j % 2 else .15, z + math.sin(q) * .13):
                k.ball(0, 0, 0, (.055, .04, .055), ('#ffffff', '#ffffff', BUTTER)[(i + j) % 3], 6, tint=(i + j) % 3 != 2)
    return k


def bloomcart():
    k = Kit(322)
    k.box(0, .02, .26, .92, .5, .07, WOOD, .02)
    for y in (-.22, .26):
        k.box(0, y, .32, .92, .04, .15, '#ffffff', .018, tint=True)
    for x in (-.44, .44):
        k.box(x, .02, .32, .04, .5, .15, '#ffffff', .018, tint=True)
    for y in (-.3, .34):
        with k.at(.12, y, .22):
            a = np.linspace(0, TAU, 21)
            k.rod(np.stack([np.cos(a) * .2, np.zeros(21), np.sin(a) * .2], 1), .024, WHITE, 7, 0).ball(0, 0, 0, .04, OAK, 8)
            for i in range(4):
                q = i * PI / 4
                k.rod([(math.cos(q) * .2, 0, math.sin(q) * .2), (-math.cos(q) * .2, 0, -math.sin(q) * .2)], .011, WHITE, 5, 0)
    for y in (-.2, .24):
        k.rod([(-.4, y, .3), (-.75, y, .42), (-.88, y, .4)], .024, OAK, 7, 1)
    k.box(-.36, .02, 0, .05, .36, .28, OAK, .015)
    tones = (PINK, BUTTER, '#ffffff', LAV, BERRY, PEACH, BLUE)
    for i in range(18):
        x, y = -.36 + .145 * (i % 6), -.12 + .14 * (i // 6)
        h = .5 + .07 * math.sin(i * 2.6) + .05 * (i // 6)
        k.ball(x, y, h - .08, (.085, .08, .09), rgb(LEAF) * (.95 + .07 * (i % 2)), 7).ball(x, y - .02, h + .02, (.068, .062, .055), tones[i % 7], 9).ball(x, y - .06, h + .045, .02, '#fff3c4', 5)
    return k


def topcat():
    k = Kit(323)
    k.turned(0, 0, 0, [(.2, 0), (.26, .22), (.29, .24), (.29, .3), (.22, .3)], '#ffffff', 18, tint=True)
    g = '#97d183'
    k.ball(0, 0, .5, (.27, .24, .28), g, 18).ball(0, -.02, .92, (.27, .24, .23), g, 18)
    for s_ in (1, -1):
        with k.at(s_ * .155, 0, 1.06, lean=s_ * .32):
            k.turned(0, 0, 0, [(.1, 0), (.075, .08), (.03, .16), (0, .18)], g, 12)
        k.ball(s_ * .11, -.2, .36, (.09, .09, .1), g, 11).ball(s_ * .1, -.235, .94, (.025, .02, .034), '#5c4a50', 8)
        for z in (.86, .89):
            k.rod([(s_ * .13, -.22, z), (s_ * .3, -.2, z + (z - .875) * 2)], .006, WHITE, 4, 0)
    k.ball(0, -.255, .885, (.022, .016, .016), BERRY, 7)
    k.rod([(.08, .12, .38), (.24, .17, .37), (.38, .18, .46), (.41, .16, .62), (.33, .14, .73)], .055, g, 9, 1)
    ring(k, .2, .032, BERRY, .73, 18)
    k.ball(0, -.215, .7, .04, BUTTER, 9, gloss=.4)
    for i in range(12):
        a, z = i * 2.4, .4 + .045 * i
        r = .25 if z < .7 else .24
        k.ball(math.cos(a) * r, math.sin(a) * r * .9, z, .022, '#ffffff', 5) if math.sin(a) > -.55 else None
    return k


def birdbath():
    k = Kit(324)
    k.turned(0, 0, -.03, [(.24, 0), (.22, .06), (.09, .1), (.07, .4), (.1, .46), (.36, .54), (.4, .62), (.36, .62), (.3, .57), (0, .55)], '#ffffff', 24, tint=True)
    k.turned(0, 0, .55, [(.33, 0), (0, .004)], '#8fd3e6', 22, gloss=.85)
    for x, y, t, c, s_ in ((.24, -.18, .6, BLUE, 1.), (-.32, .02, -1.2, BUTTER, .85), (.02, .3, 2.6, PINK, .8)):
        with k.at(x, y, .62, t, s_):
            k.ball(0, 0, .05, (.05, .075, .052), c, 11).ball(0, -.05, .115, .042, c, 11).ball(0, -.095, .11, (.012, .022, .01), '#f6a05c', 6).ball(0, .085, .06, (.022, .055, .012), rgb(c) * .9, 7).ball(0, -.03, .035, (.032, .045, .032), WHITE, 8)
            for g in (1, -1):
                k.ball(g * .028, -.078, .125, .008, '#4a3b42', 5).ball(g * .048, .012, .055, (.012, .05, .03), rgb(c) * .88, 7)
    return k.blooms([(.2 * math.cos(i * .9), .2 * math.sin(i * .9), .05) for i in range(7)], .05)


def tub():
    k = Kit(325)
    k.turned(0, 0, 0, [(.24, 0), (.31, .16), (.31, .22), (.28, .36), (.24, .36)], WOOD, 20).turned(0, 0, .33, [(.26, 0), (0, .02)], '#9a7258', 16)
    ring(k, .288, .018, '#ffffff', .07, 22, tint=True)
    ring(k, .3, .018, '#ffffff', .29, 22, tint=True)
    for i in range(12):
        a, r = i * 2.4, .06 + .018 * i
        h = .56 + .08 * math.sin(i * 1.7) - r * .3
        x, y = math.cos(a) * r, math.sin(a) * r
        k.rod([(x * .7, y * .7, .34), (x, y, h)], .012, '#7fb86d', 5, 0).ball(x * 1.05, y * 1.05, h - .1, (.06, .06, .045), LEAF, 7)
        with k.at(x * 1.1, y * 1.1, h, i, tip=.35):
            petals(k, .075, 6, (PINK, '#ffffff', BUTTER, LAV)[i % 4])
    return k


def hedge():
    k = Kit(326)
    k.box(0, 0, -.12, 1.02, .34, .52, '#8fcd7d', .13, puff=.04, split=3)
    for i in range(16):
        x, y = -.45 + .06 * i, (.17 if i % 2 else -.17)
        z = .12 + .22 * ((i * 7) % 5) / 5
        k.ball(x, y, z, .075, rgb('#8fcd7d') * (.96 + .05 * (i % 3)), 7)
    for i in range(9):
        k.ball(-.44 + .11 * i, .05 * math.sin(i * 2.2), .38, (.1, .12, .06), rgb('#9ad689') * (.98 + .04 * (i % 2)), 8)
    for i in range(10):
        k.ball(-.45 + .1 * i, -.2 - .015 * (i % 2), .14 + .2 * ((i * 3) % 4) / 4, .032, '#ffffff', 6, tint=True)
    return k


def picket():
    k = Kit(327)
    for z in (.12, .3):
        k.box(0, .02, z, 1.02, .025, .05, '#ffffff', .01, tint=True)
    for i in range(6):
        x = -.425 + .17 * i
        with k.at(x, .01, -.1):
            k.plate([(-.055, 0), (.055, 0), (.055, .47), (.03, .53), (0, .55), (-.03, .53), (-.055, .47)], .035, '#ffffff', .012, tint=True)
    return k


def sunflowers():
    k = Kit(328)
    k.ball(0, 0, 0, (.5, .32, .07), '#b98f6c', 20)
    for i, (x, y, h) in enumerate(((-.3, .06, .95), (0, .1, 1.18), (.3, .04, .86), (-.14, -.12, .66), (.17, -.13, .6))):
        k.rod([(x, y, 0), (x + .02 * math.sin(i * 3), y, h * .5), (x, y - .03, h)], .022, '#86c074', 7, 0)
        for j in range(3):
            z, g = h * (.25 + .2 * j), 1 if (i + j) % 2 else -1
            with k.at(x, y, z, lean=-g * .5):
                k.ball(g * .1, 0, 0, (.1, .05, .014), rgb(LEAF) * (.95 + .05 * j), 9)
        with k.at(x, y - .035, h + .02, tip=1.15 + .1 * math.sin(i)):
            for j in range(13):
                a = j * TAU / 13
                with k.at(math.cos(a) * .125, math.sin(a) * .125, 0, a):
                    k.ball(0, 0, 0, (.07, .034, .014), '#ffd257' if j % 2 else '#ffc63f', 6)
            k.ball(0, 0, .012, (.09, .09, .035), '#9a6a4b', 13).ball(0, 0, .03, (.05, .05, .025), '#82573f', 9)
    return k


# ---- for studying
def studydesk():
    k = Kit(331)
    k.box(0, .05, .46, 1.0, .5, .05, PLANK, .02)
    for x in (-.4, .4):
        k.box(x, .05, 0, .16, .42, .47, '#ffffff', .03, tint=True)
        for z in (.08, .27):
            k.box(x, -.168, z, .12, .012, .15, WHITE, .01).ball(x, -.182, z + .075, .014, BUTTER, 6, gloss=.5)
    with k.at(.0, -.04, .51, .06):
        k.box(-.105, 0, 0, .2, .26, .02, '#ffffff', .008).box(.105, 0, 0, .2, .26, .02, '#ffffff', .008).box(0, 0, -.004, .43, .28, .012, BERRY, .005)
        for i in range(8):
            k.box(-.105 + .21 * (i // 4), -.08 + .05 * (i % 4), .02, .14, .008, .003, '#b8aec2', .001)
    for i, (c, w) in enumerate(((LAV, .25), (MINT, .23), (PEACH, .21))):
        book(k, -.36, .16, .51 + .06 * i, w, c, .12 * (i - 1))
    k.turned(.36, .18, .51, [(.075, 0), (.07, .02), (.015, .03)], '#ffffff', 14, tint=True).rod([(.36, .18, .53), (.42, .18, .74), (.32, .12, .88)], .013, '#ffffff', 7, 0, tint=True)
    with k.at(.29, .1, .85, tip=.35, lean=-.3):
        k.turned(0, 0, -.06, [(.095, 0), (.09, .01), (.045, .1), (0, .115)], '#ffffff', 14, tint=True).ball(0, 0, -.055, (.05, .05, .035), '#fff0b8', 9, glow=1.)
    k.turned(.3, -.08, .51, [(.034, 0), (.042, .08), (.035, .078), (0, .06)], BLUE, 12, gloss=.3)
    k.turned(.0, -.42, 0, [(.13, 0), (.04, .03), (.035, .24), (.15, .26), (.165, .3), (.14, .33), (0, .335)], '#ffffff', 16, tint=True)
    return k


def bookcase():
    k = Kit(332)
    k.box(0, .1, 0, .86, .3, .06, '#ffffff', .02, tint=True).box(0, .24, .02, .84, .03, 1.1, WHITE, .01)
    for x in (-.41, .41):
        k.box(x, .1, 0, .05, .3, 1.14, '#ffffff', .02, tint=True)
    for z in (.38, .74):
        k.box(0, .1, z, .8, .28, .035, '#ffffff', .012, tint=True)
    with k.at(0, .1, 1.13):
        k.box(0, 0, 0, .94, .36, .06, '#ffffff', .025, tint=True)
    tones = (BERRY, BLUE, BUTTER, MINT, LAV, PEACH, PINK, '#fffaf0')
    for row, z in enumerate((.06, .415, .775)):
        x, i = -.36, row * 3
        while x < .3 - .16 * (row == 1):
            w = .05 + .022 * ((i * 5) % 3)
            h = .2 + .028 * ((i * 7) % 4)
            with k.at(x + w / 2, .07, z, lean=.12 if i % 6 == 5 else 0):
                k.box(0, 0, 0, w, .17, h, tones[i % 8], .01).box(0, -.088, h * .62, w * .8, .004, .02, WHITE, .001)
            x += w + (.03 if i % 6 == 5 else .006)
            i += 1
    with k.at(.26, .07, .415):
        k.pot(0, 0, BRICK, .055, None).ball(0, 0, .15, (.08, .07, .07), LEAF, 9)
    k.ball(-.2, .1, 1.25, (.1, .1, .07), '#ffffff', 11).ball(-.2, .02, 1.28, .06, '#ffffff', 10)
    for g in (1, -1):
        k.ball(-.2 + g * .035, .02, 1.34, (.018, .014, .035), '#ffffff', 7).ball(-.2 + g * .022, -.035, 1.285, .007, '#4a3b42', 5)
    return book(k, .18, .08, 1.19, .24, BUTTER, .2)


def globe():
    k = Kit(333)
    k.turned(0, 0, 0, [(.26, 0), (.27, .05), (.2, .09), (.06, .13), (.045, .3)], '#ffffff', 20, tint=True)
    land = lambda v: np.where((np.sin(v[:, 0:1] * 9 + 1) + np.sin(v[:, 1:2] * 8 + v[:, 2:3] * 6) + np.cos(v[:, 2:3] * 9 + v[:, 0:1] * 4)) > .55, rgb('#a9dd94'), np.where(np.abs(v[:, 2:3]) > .29, rgb('#ffffff'), rgb('#9ed4ee')))
    with k.at(0, 0, .7, tip=.0, lean=.38):
        k.ball(0, 0, 0, .34, land, 40, gloss=.25)
        a = np.linspace(-PI / 2, PI / 2, 15)
        k.rod(np.stack([np.cos(a) * .395, np.zeros(15), np.sin(a) * .395], 1), .02, BUTTER, 8, 0, gloss=.4)
        for g in (1, -1):
            k.ball(0, 0, g * .385, .035, BUTTER, 9, gloss=.4)
    k.turned(0, 0, .28, [(.05, 0), (.03, .04), (.03, .1)], BUTTER, 10, gloss=.4)
    return book(k, .38, -.2, 0, .26, BERRY, .5)


def easel():
    k = Kit(334)
    for x in (-.3, .3):
        k.rod([(x * 1.25, -.12, -.03), (x * .8, .1, 1.28)], .028, WOOD, 8, 1)
    k.rod([(0, .46, -.03), (0, .1, 1.2)], .026, WOOD, 7, 1)
    with k.at(0, -.02, .42, tip=-.165):
        k.box(0, -.02, 0, .9, .05, .62, '#ffffff', .025, tint=True).box(0, -.045, .045, .8, .02, .53, '#7fae9c', .012)
        k.box(0, -.07, -.03, .9, .1, .03, WOOD, .012).box(-.2, -.085, .0, .07, .02, .02, '#ffffff', .008).box(.0, -.085, 0, .06, .02, .02, PINK, .008)
        with k.at(-.2, -.055, .37):
            k.rod([(a, 0, b) for a, b in heart(.22, 20) + heart(.22, 20)[:1]], .009, '#fff6f0', 5, 0)
        for i, w in enumerate((.3, .36, .24)):
            k.box(.16, -.057, .44 - .1 * i, w, .006, .014, '#fff6f0', .003)
        for i in range(5):
            k.rod([(-.3 + i * .15, -.056, .1), (-.24 + i * .15, -.056, .15)], .007, '#ffe7a0', 4, 0)
    return k


def telescope():
    k = Kit(335)
    for i in range(3):
        a = i * TAU / 3 + .5
        k.rod([(math.cos(a) * .36, math.sin(a) * .36, -.03), (math.cos(a) * .05, math.sin(a) * .05, .78)], .026, WOOD, 8, 1)
    ring(k, .19, .012, BUTTER, .4, 16)
    k.ball(0, 0, .8, .075, BUTTER, 12, gloss=.45)
    with k.at(0, 0, .9, 0, tip=1.05 - PI / 2 - .1):
        with k.at(0, 0, 0, tip=PI / 2):
            k.turned(0, 0, -.42, [(.055, 0), (.065, .02), (.065, .16), (.085, .18), (.085, .5), (.12, .54), (.12, .86), (.135, .88), (.135, .93), (.11, .93)], '#ffffff', 18, tint=True)
            for z, r in ((-.24, .09), (.1, .125), (.44, .14)):
                ring(k, r, .016, BUTTER, z, 18, gloss=.45)
            k.turned(0, 0, .48, [(.115, 0), (0, .012)], '#a9d8ea', 16, gloss=.9)
    return k.blooms([(.3, -.2, .05), (.38, -.12, .05), (-.3, .1, .05)], .05)


# ---- small joys
def mailbox():
    k = Kit(341)
    k.box(0, 0, -.1, .1, .1, .72, WOOD, .02)
    with k.at(0, 0, .6):
        o = [(-.2, 0), (.2, 0), (.2, .17)] + [(math.cos(a) * .2, .17 + math.sin(a) * .2) for a in np.linspace(0, PI, 11)[1:-1]] + [(-.2, .17)]
        with k.at(0, .28, 0):
            k.plate(o, .56, '#ffffff', .03, tint=True)
        with k.at(0, -.28, 0):
            k.plate([(a * .84, .028 + b * .86) for a, b in o], .016, WHITE, .008)
        k.ball(0, -.305, .3, .018, BUTTER, 7, gloss=.5)
        k.box(.215, .02, .16, .02, .03, .22, BERRY, .008).box(.215, -.05, .3, .02, .12, .08, BERRY, .008)
        with k.at(0, -.3, .16):
            k.box(0, 0, -.065, .17, .012, .12, '#ffffff', .004).plate(heart(.07, 16), .012, BERRY, .004)
    k.ball(.0, -.02, 1.0, (.07, .1, .06), BLUE, 10).ball(0, -.1, 1.07, .05, BLUE, 10).ball(0, -.155, 1.065, (.012, .026, .01), '#f6a05c', 6)
    for g in (1, -1):
        k.ball(g * .03, -.135, 1.085, .008, '#4a3b42', 5)
    return k.bush(-.18, .05, .13, flowers=PINK).bush(.16, -.06, .11, flowers='#ffffff')


def signpost():
    k = Kit(342)
    k.turned(0, 0, -.1, [(.055, 0), (.045, 1.3), (0, 1.36)], WOOD, 10)
    for i, (z, g, c, w) in enumerate(((1.05, 1, '#ffffff', .56), (.82, -1, WHITE, .5), (.6, 1, '#ffffff', .46))):
        with k.at(0, -.05, z, g * .12):
            o = [(-.1, -.075), (w - .1, -.075), (w, 0), (w - .1, .075), (-.1, .075)]
            k.plate([(a * g, b) for a, b in o], .04, c, .014, tint=c == '#ffffff')
            for j in range(3):
                k.box(g * (.04 + j * .11), -.046, -.012, .075, .006, .026, '#b79f92', .004)
    k.blooms([(.1 * math.cos(i * 1.2), .1 * math.sin(i * 1.2), .06) for i in range(5)], .055)
    return k.ball(-.18, .06, .03, (.11, .09, .07), STONE, 9)


def pinwheels():
    k = Kit(343)
    for x, y, h, c, r in ((-.28, .05, .78, PINK, .2), (.05, -.05, 1.02, '#ffffff', .24), (.34, .06, .66, BUTTER, .18)):
        k.rod([(x, y, -.08), (x, y, h)], .016, WHITE, 7, 0)
        with k.at(x, y - .045, h, lean=.35 + x):
            for i in range(4):
                with k.at(0, 0, 0, lean=i * PI / 2):
                    k.plate([(0, 0), (r * .98, .02), (r * .8, r * .42), (r * .36, r * .5)], .022, c, .008, tint=c == '#ffffff')
                    k.plate([(.01, .01), (r * .5, r * .1), (r * .34, r * .34)], .034, WHITE, .006)
            k.ball(0, -.035, 0, .03, BERRY, 9)
    return k.blooms([(-.12, .1, .05), (.2, .1, .05), (.2, -.16, .05)], .045)


def balloons():
    k = Kit(344)
    k.box(0, 0, 0, .22, .22, .18, '#ffffff', .03, tint=True).box(0, 0, 0, .05, .226, .183, WHITE, .01).box(0, 0, 0, .226, .05, .183, WHITE, .01)
    for g in (1, -1):
        k.ball(g * .05, 0, .21, (.055, .03, .035), WHITE, 8)
    for x, y, z, c in ((-.24, .02, 1.12, PINK), (.22, .06, 1.2, BLUE), (0, -.12, 1.42, '#ffffff'), (.02, .2, .98, BUTTER), (-.14, .14, 1.62, LAV)):
        t = np.linspace(0, 1, 7)[:, None]
        k.rod((1 - t) ** 2 * A(0, 0, .2) + 2 * t * (1 - t) * A(x * .2, y * .2, z * .6) + t ** 2 * A(x, y, z - .2), .006, '#cdbfca', 4, 0)
        k.turned(x, y, z - .2, [(.02, 0), (.0 + .015, .02), (.1, .1), (.165, .24), (.15, .34), (.085, .4), (0, .42)], c, 18, gloss=.5, tint=c == '#ffffff')
    return k


def sandcastle():
    k = Kit(345)
    s_ = '#f6dfb4'
    k.ball(0, 0, 0, (.62, .52, .09), s_, 22).box(0, .02, .04, .56, .46, .22, s_, .03)
    tower = lambda x, y, r, h: k.turned(x, y, .03, [(r * 1.12, 0), (r, h), (r * 1.18, h + .02), (r * 1.18, h + .08), (0, h + .08)], s_, 14)
    for x, y, r, h in ((-.27, -.18, .12, .3), (.27, -.18, .12, .3), (-.27, .22, .12, .34), (.27, .22, .12, .34), (0, .06, .17, .52)):
        tower(x, y, r, h)
        for i in range(6):
            a = i * TAU / 6
            k.box(x + math.cos(a) * r * 1.02, y + math.sin(a) * r * 1.02, h + .1, .05, .05, .05, s_, .012)
    k.rod([(0, .06, .6), (0, .06, .92)], .01, WOOD, 5, 0)
    with k.at(.005, .066, .9):
        k.plate([(0, 0), (.2, -.06), (0, -.13)], .012, '#ffffff', .004, tint=True)
    with k.at(0, -.215, .04):
        k.plate(Kit.arch(.15, .18), .012, '#d9b983', .004)
    for x, y, c in ((-.42, -.32, PINK), (.4, -.36, '#ffffff'), (.5, .1, LAV)):
        k.ball(x, y, .06, (.06, .055, .03), c, 9)
    with k.at(.56, -.28, .06, .4, tip=-.2):
        k.turned(0, 0, 0, [(.08, 0), (.1, .15), (.09, .15)], '#ffffff', 14, tint=True).rod([(-.1, 0, .14), (0, 0, .25), (.1, 0, .14)], .008, WHITE, 5, 0)
    return k


def rowboat():
    k = Kit(346)
    n, m = 23, 11
    t, u = np.meshgrid(np.linspace(-1, 1, n), np.linspace(-1, 1, m), indexing='ij')
    t, u = t.ravel(), u.ravel()
    w = .36 * np.sqrt(np.clip(1 - np.abs(t) ** 2.6, 0, 1)) + .012
    v = np.stack([t * .86, u * w, .34 - .3 * (1 - np.abs(u) ** 2.4) * np.sqrt(np.clip(1 - t ** 4, 0, 1)) + .1 * t ** 2], 1)
    i, j = np.meshgrid(np.arange(n - 1), np.arange(m - 1), indexing='ij')
    i = (i * m + j).ravel()
    f = np.concatenate([np.stack([i, i + m, i + m + 1], 1), np.stack([i, i + m + 1, i + 1], 1)])
    inward = unit(np.stack([-t * .3, -u, np.full(len(t), .7)], 1))
    k.put(v + A(0, 0, .02), f, inward, rgb(PLANK) * np.ones((len(t), 3))).put(v * A(1.03, 1.08, 1) - A(0, 0, .02), f, unit(np.stack([t * .4, u, np.full(len(t), -.22)], 1)), rgb('#ffffff') * np.ones((len(t), 3)), tint=True)
    for g in (1, -1):
        q = np.linspace(-1, 1, 23)
        k.rod(np.stack([q * .87, g * (.36 * np.sqrt(np.clip(1 - np.abs(q) ** 2.6, 0, 1)) + .012), .36 + .1 * q ** 2], 1), .026, WHITE, 7, 1)
    for x in (-.35, .2):
        k.box(x, 0, .22, .14, .6, .035, PLANK, .012)
    k.rod([(-.1, -.5, .12), (.15, .42, .46)], .02, WOOD, 7, 1).ball(-.13, -.6, .09, (.045, .12, .02), WOOD, 9)
    for i in range(9):
        k.ball(.42 + .1 * (i % 3), -.12 + .12 * (i // 3), .3 + .03 * (i % 2), (.075, .075, .07), LEAF, 7).ball(.42 + .1 * (i % 3), -.13 + .12 * (i // 3), .37 + .03 * (i % 2), .045, (PINK, BUTTER, '#ffffff', LAV)[i % 4], 8)
    return k


def tent():
    k = Kit(347)
    h, w, d = 1.02, .72, .62
    for g in (1, -1):
        q = np.linspace(0, 1, 9)
        for y0, y1 in ((-d, d),):
            n = 9
            v, no, c = [], [], []
            for t in q:
                for e in np.linspace(y0, y1, n):
                    sag = .06 * math.sin(PI * t)
                    v.append((g * (w * t - sag), e * (1 - .06 * math.sin(PI * t)), h * (1 - t) - sag * .4))
                    no.append((g * h, 0, w))
                    c.append(rgb('#ffffff') if int((e - y0) / (y1 - y0) * 7.99) % 2 == 0 else rgb('#e8dce4'))
            i, j = np.meshgrid(np.arange(8), np.arange(n - 1), indexing='ij')
            i = (i * n + j).ravel()
            f = np.concatenate([np.stack([i, i + n, i + n + 1], 1), np.stack([i, i + n + 1, i + 1], 1)])
            k.put(v, f, unit(np.array(no, F)), np.array(c), tint=True).put(np.array(v) - A(g * .015, 0, .012), f, -unit(np.array(no, F)), np.array(c) * .85, tint=True)
        with k.at(0, -d - .005, 0):
            k.rod([(0, 0, h), (g * w * .55, 0, h * .42), (g * w, 0, 0)], .02, WHITE, 6, 0)
            v = [(0, 0, h - .03), (g * w * .97, 0, 0), (g * w * .5, -.02, 0), (g * w * .24, -.03, h * .4)]
            k.put(v, [(0, 1, 2), (0, 2, 3)], [(0, -1, 0)] * 4, WHITE).put(v, [(0, 1, 2), (0, 2, 3)], [(0, 1, 0)] * 4, rgb(WHITE) * .8)
    with k.at(0, d, 0):
        k.plate([(-w * .96, 0), (w * .96, 0), (0, h * .97)], .015, '#ffffff', .004, tint=True)
    k.rod([(0, -d - .06, h), (0, d + .06, h)], .022, WOOD, 7, 1).box(0, 0, -.01, w * 1.7, d * 2, .035, '#fff1df', .012)
    k.ball(-.22, .3, .1, (.2, .14, .09), PINK, 12).ball(.2, .3, .1, (.2, .14, .09), BUTTER, 12).box(0, -.05, .02, .74, .55, .05, BLUE, .024)
    with k.at(.0, -d - .03, h - .12):
        k.ball(0, 0, 0, .05, '#ffe6a8', 9, glow=1.)
    return k.pot(-.86, -.5, bloom=PINK)


def frogpool():
    k = Kit(348)
    k.turned(0, 0, -.05, [(.56, 0), (.6, .1), (.6, .2), (.55, .23), (.5, .2), (.48, .14), (0, .13)], STONE, 28).turned(0, 0, .12, [(.5, 0), (0, .004)], '#8fd6e6', 24, gloss=.85)
    for i in range(14):
        a = i * TAU / 14
        k.ball(math.cos(a) * .58, math.sin(a) * .58, .17, (.09, .075, .055), rgb('#ffffff') * (.95 + .05 * (i % 2)), 9, tint=True)
    k.turned(0, .05, .08, [(.2, 0), (.17, .16), (0, .17)], STONE, 14)
    g = '#a5dc92'
    with k.at(0, .05, .24):
        k.ball(0, 0, .13, (.17, .15, .14), g, 15).ball(0, -.03, .3, (.17, .14, .11), g, 15).ball(0, -.07, .1, (.11, .1, .1), '#f3f8d8', 11)
        for e in (1, -1):
            k.ball(e * .085, -.04, .4, .055, g, 10).ball(e * .085, -.088, .405, (.026, .016, .03), '#453a42', 8).ball(e * .092, -.102, .417, .008, '#ffffff', 5)
            k.ball(e * .13, -.07, .04, (.07, .1, .045), g, 9).ball(e * .115, -.15, .28, (.028, .012, .018), PINK, 7)
        k.rod([(-.05, -.166, .285), (0, -.176, .27), (.05, -.166, .285)], .007, '#5d8a55', 5, 1)
    t = np.linspace(0, 1, 9)
    k.rod(np.stack([np.zeros(9), -.13 - t * .26, .56 + .2 * t - .62 * t ** 2], 1), np.linspace(.014, .022, 9), '#c9eef5', 6, 1, gloss=.8)
    for x, y in ((.28, -.2), (-.3, .1), (.22, .26)):
        k.ball(x, y, .135, (.1, .095, .01), '#9fd58c', 12)
    return k.ball(-.29, .1, .165, (.042, .042, .036), PINK, 9)


def cake():
    k = Kit(349)
    k.turned(0, 0, 0, [(.62, 0), (.66, .04), (.6, .07), (.2, .06)], WHITE, 30)
    for z, r, h, tint in ((.06, .52, .32, True), (.38, .37, .28, False), (.66, .23, .24, True)):
        k.turned(0, 0, z, [(r * .98, 0), (r, .03), (r, h - .03), (r * .96, h), (0, h + .005)], '#ffffff' if tint else '#ffe9d2', 30, tint=tint)
        n = round(r * 26)
        for i in range(n):
            a = i * TAU / n
            k.ball(math.cos(a) * r, math.sin(a) * r, z + h - .01, (.052, .052, .042 + .03 * (i % 2)), WHITE, 7).ball(math.cos(a) * r, math.sin(a) * r, z + .02, .036, WHITE, 6)
    for i in range(6):
        a = i * TAU / 6 + .3
        k.ball(math.cos(a) * .44, math.sin(a) * .44, .43, (.05, .05, .06), BERRY, 9).ball(math.cos(a) * .3, math.sin(a) * .3, .7, .035, '#8fa6e8', 8)
    for i, c in enumerate((PINK, BLUE, BUTTER)):
        x, y = .11 * math.cos(i * TAU / 3), .11 * math.sin(i * TAU / 3)
        k.turned(x, y, .9, [(.02, 0), (.02, .16), (0, .165)], c, 7).ball(x, y, 1.1, (.018, .018, .032), '#ffd97a', 7, glow=1.)
    with k.at(0, -.525, .22):
        k.plate(heart(.2), .02, BERRY, .008)
    return k


def donut():
    k = Kit(350)
    a, b = np.meshgrid(np.linspace(0, TAU, fine(37, 19)), np.linspace(0, TAU, fine(19, 10)), indexing='ij')
    n, m = a.shape
    a, b = a.ravel(), b.ravel()
    v = np.stack([np.cos(a) * (.4 + .2 * np.cos(b)), np.sin(a) * (.4 + .2 * np.cos(b)), .17 + .17 * np.sin(b)], 1)
    nor = unit(np.stack([np.cos(a) * np.cos(b), np.sin(a) * np.cos(b), np.sin(b)], 1))
    ice = np.sin(b) > .12 + .16 * np.sin(a * 7) * np.where(np.cos(b) > 0, 1, .5)
    i, j = np.meshgrid(np.arange(n - 1), np.arange(m - 1), indexing='ij')
    i = (i * m + j).ravel()
    f = np.concatenate([np.stack([i, i + m, i + m + 1], 1), np.stack([i, i + m + 1, i + 1], 1)])
    k.put(v, f, nor, '#eec08c')
    e = np.where(ice, .022, -.012)[:, None]
    k.put(v + nor * e, f, nor, '#ffffff', gloss=.35, tint=True)
    r = np.random.default_rng(4)
    for i in range(30):
        q, w = r.uniform(0, TAU), r.uniform(.75, 2.3)
        p = A(math.cos(q) * (.4 + .2 * math.cos(w)), math.sin(q) * (.4 + .2 * math.cos(w)), .17 + .17 * math.sin(w)) + A(math.cos(q) * math.cos(w), math.sin(q) * math.cos(w), math.sin(w)) * .028
        t = r.uniform(0, TAU)
        d = A(math.cos(t), math.sin(t), 0) * .025
        k.rod([p - d, p + d], .011, (BERRY, BUTTER, BLUE, WHITE, MINT, LAV)[i % 6], 5, 1)
    return k


# ---- to walk on
def tilestone():
    k = Kit(361)
    for i, (x, y, a, b, t) in enumerate(((-.25, .24, .23, .2, .2), (.24, .27, .2, .18, -.3), (.26, -.2, .23, .22, .5), (-.22, -.24, .21, .2, -.2), (.0, .02, .13, .12, 0))):
        with k.at(x, y, 0, t):
            k.ball(0, 0, 0, (a, b, .055), rgb('#ffffff') * (.96 + .03 * (i % 3)), 18, tint=True)
    return k


def tilebrick():
    k = Kit(362)
    for r in range(5):
        for c in range(-1, 3):
            x0, x1 = max(-.5, -.5 + c * .4 + .2 * (r % 2)), min(.5, -.5 + (c + 1) * .4 + .2 * (r % 2))
            if x1 - x0 > .06:
                k.box((x0 + x1) / 2, -.4 + r * .2, -.06, x1 - x0 - .018, .182, .1, rgb('#ffffff') * (1 - .07 * ((r * 3 + c * 5) % 3)), .02, tint=True)
    return k


def tilewood():
    k = Kit(363)
    for i in range(5):
        k.box(-.4 + i * .2, .01 * (i % 2), -.05, .182, 1.0 - .03 * (i % 2), .1, rgb('#ffffff') * (1 - .06 * ((i * 3) % 4) / 2), .018, tint=True)
        for y in (-.38, .38):
            k.ball(-.4 + i * .2, y, .05, (.014, .014, .006), OAK, 5)
    return k


# ---- where the garden grows
def planter():
    k = Kit(371)
    k.box(0, 0, -.06, 1.06, .74, .28, WOOD, .04).box(0, 0, .14, .92, .6, .075, '#94705a', .03)
    for y in (-.36, .36):
        k.box(0, y, .17, 1.12, .07, .07, '#ffffff', .022, tint=True)
    for x in (-.52, .52):
        k.box(x, 0, .17, .07, .74, .07, '#ffffff', .022, tint=True)
    for i in range(12):
        k.ball(-.36 + .24 * (i % 4), -.17 + .17 * (i // 4), .2, (.07, .055, .024), rgb('#94705a') * (.9 + .1 * (i % 3)), 7)
    return k


GOODS = {f.__name__: f for f in (heartseat, swing, hammock, teaset, lounger, campfire, piano, starlamp, moonlamp, garland, jars, toro, glowcaps, bloomarch, bloomcart, topcat, birdbath, tub, hedge, picket, sunflowers,
                                 studydesk, bookcase, globe, easel, telescope, mailbox, signpost, pinwheels, balloons, sandcastle, rowboat, tent, frogpool, cake, donut, tilestone, tilebrick, tilewood, planter)}
