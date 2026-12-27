"""The large things the island earns, each at the size and place the plan of the land gives it (src/world/layout.ts)."""
from kit import *
from homes import chimney, round_window

RED, TILE, SLATE, TEAL = '#f29b95', '#f6b08c', '#a9c3e6', '#9fd6c9'


# ---- by the first island
def bridge():
    """From the main shore to the rock with the lighthouse. x runs along it; heights are above the sea."""
    k = Kit(81)
    L, y0, y1, W = math.hypot(6.7, 2.85), .52, 1.24, 1.0
    z = lambda t: y0 + (y1 - y0) * t + math.sin(PI * t) * 1.0
    n = 40
    for i in range(n):
        t = (i + .5) / n
        with k.at(t * L, 0, z(t), lean=-math.atan2(z(t + .01) - z(t - .01), L * .02)):
            k.box(0, 0, -.05, L / n * .86, W + .05 * (i % 2), .06, rgb(('#e9c193', '#e2b684', '#efcb9f')[i % 3]), .016)
    q = np.linspace(-.015, 1.015, 25)
    for g in (1, -1):
        k.rod([(t * L, g * W * .4, z(t) - .1) for t in q], .075, OAK, 8, 1)
        k.rod([(t * L, g * W * .54, z(t) + .5) for t in q], .042, '#fff6e6', 8, 1).rod([(t * L, g * W * .54, z(t) + .27) for t in q], .026, '#fff6e6', 7, 1)
        for i in range(12):
            t = i / 11
            k.box(t * L, g * W * .54, z(t) - .12, .085, .085, .72, '#fff6e6', .025).ball(t * L, g * W * .54, z(t) + .64, .062, (PINK, BUTTER, BLUE)[i % 3], 9)
        for t in (0, .5, 1):
            k.lamp(t * L, g * W * .54 + .03, z(t) + .69, 1.35)
        for t in (.3, .7):
            k.rod([(t * L, g * W * .42, -2.5), (t * L, g * W * .42, z(t) - .05)], .095, OAK, 9, 0)
        for i in range(7):  # flowers on the rail
            t = .04 + i * .153
            k.box(t * L, g * W * .54 + g * .07, z(t) + .3, .3, .11, .1, WOOD, .03).blooms([(t * L - .1 + .1 * j, g * W * .54 + g * .09, z(t) + .45) for j in range(3)], .05)
    # An arch of stone under it.
    for t in (.3, .7):
        k.box(t * L, 0, -2.5, .42, 1.2, 2.5 + .28, STONE, .1)
    return k


def lighthouse():
    k = Kit(82)
    H = 5.2
    r = lambda h: 1.0 - .42 * (h / H) ** .8
    k.turned(0, 0, -.6, [(1.75, 0), (1.62, .55), (1.35, .72), (1.3, .86), (0, .87)], STONE, 32)
    k.turned(0, 0, .2, [(r(h), h) for h in np.linspace(0, H, fine(56, 14))], lambda v: np.where((np.floor(v[:, 2:3] / H * 6.999) % 2) == 0, rgb('#fffaf0'), rgb(RED)), 34)
    t = H + .2
    k.turned(0, 0, t - .18, [(.56, 0), (.86, .16), (.9, .2), (.9, .27), (0, .28)], CREAM, 30)
    for i in range(16):
        a = i * TAU / 16
        k.box(math.cos(a) * .83, math.sin(a) * .83, t + .08, .035, .035, .27, '#fffaf0', .012)
    k.rod([(math.cos(a) * .83, math.sin(a) * .83, t + .36) for a in np.linspace(0, TAU, 33)], .026, '#fffaf0', 7, 0)
    k.turned(0, 0, t + .08, [(.5, 0), (.5, .15), (.53, .17)], RED, 24).turned(0, 0, t + .25, [(.46, 0), (.46, .6)], '#ffeab0', 16, gloss=.6, glow=1.)
    for i in range(8):
        a = i * TAU / 8
        k.rod([(math.cos(a) * .48, math.sin(a) * .48, t + .22), (math.cos(a) * .48, math.sin(a) * .48, t + .9)], .022, '#fffaf0', 6, 0)
    k.cone(0, 0, t + .84, .72, .72, RED, 4, .2, .2)
    for a, z in ((0, 1.5), (1.4, 2.6), (-1.5, 3.3), (.2, 4.0)):
        with k.at(math.sin(a) * r(z), -math.cos(a) * r(z), 0, a):
            k.window(0, z + .1, .26, .42, CREAM, None, z < 2)
    # The keeper's hut.
    with k.at(-.2, -1.42, 0, .15):
        k.box(0, 0, -.5, 1.5, 1.1, .62, STONE, .06).box(0, 0, .08, 1.35, .95, .74, '#fff3df', .06).gable(0, 0, .82, 1.4, 1.0, .7, SLATE, .15, 4, '#fff3df', CREAM, .08, .1, .2)
        with k.at(0, -.475, 0):
            k.door(-.3, .38, .64, '#7faec2', CREAM), k.window(.32, .3, .38, .4, CREAM, '#7faec2', True)
        with k.at(.675, 0, 0, PI / 2):
            k.window(0, .3, .36, .4)
        with k.at(-.675, 0, 0, -PI / 2):
            k.window(0, .3, .36, .4)
    k.turned(1.45, -.75, -.1, [(.15, 0), (.19, .16), (.15, .34), (0, .34)], WOOD, 14).turned(1.7, -.4, -.1, [(.13, 0), (.16, .13), (.13, .28), (0, .28)], '#cf9668', 14)
    k.rod([(1.08 + .02 * math.sin(q), -1.02 + .16 * math.cos(q), .42 + .16 * math.sin(q)) for q in np.linspace(0, TAU, 17)], .045, '#fffaf0', 8, 0)
    return k.bush(-1.5, -.5, .26, flowers=PINK).bush(1.35, .8, .24)


def pier():
    """x runs out to sea; the deck is .62 above it."""
    k = Kit(83)
    L, z = 8.4, .62
    for i in range(int(L / .17)):
        k.box(i * .17, 0, z - .05, .148, 1.2 + .04 * (i % 2), .06, rgb(('#e9c193', '#e2b684', '#efcb9f')[i % 3]), .015)
    for i in range(16):
        k.box(L - 1.3 + i * .17, -1.25, z - .05, .148, 1.4, .06, rgb(('#e9c193', '#e2b684', '#efcb9f')[(i + 1) % 3]), .015)
    for x in np.arange(.5, L + .9, 1.45):
        for g in (1, -1):
            k.rod([(x, g * .56, -3.2), (x, g * .56, z + .42)], .085, OAK, 9, 1).ball(x, g * .56, z + .44, (.1, .1, .07), '#fffaf0', 10)
            if x < L - 1.6 or g > 0:
                k.rod([(x + 1.45 * q, g * .56, z + .36 - .14 * math.sin(PI * q)) for q in np.linspace(0, 1 if x + 1.45 < L + .9 else 0.01, 7)], .02, CREAM, 6, 1)
    for x, y in ((L - 1.25, -1.9), (L + 1.2, -1.9), (L + 1.2, -.6)):
        k.rod([(x, y, -3.2), (x, y, z + .42)], .085, OAK, 9, 1).ball(x, y, z + .44, (.1, .1, .07), '#fffaf0', 10)
    for x, y in ((.4, -.5), (4.4, -.5), (L + 1.1, .45)):
        k.rod([(x, y, z), (x, y, z + 1.15)], .035, '#fffaf0', 7, 1).lamp(x, y + .03, z + 1.14, 1.5)
    # A little ticket hut with a striped roof.
    with k.at(L + .35, -1.35, z):
        k.box(0, 0, 0, .95, .8, .82, '#fff3df', .05).cone(0, 0, .82, .82, .55, PINK, 4, .2, .12)
        with k.at(0, -.4, 0):
            k.window(0, .32, .5, .38, CREAM, cross=False), k.awning(0, .78, .74, .22, .1, '#9fd0ee')
        with k.at(-.475, 0, 0, -PI / 2):
            k.door(0, .36, .62, '#9fd0ee', CREAM, z=.02, lamp=False)
    for i, (x, y) in enumerate(((6.4, .32), (6.62, .3), (2.2, .34))):
        k.box(x, y, z, .24, .24, .2 + .05 * i, ('#e8bd86', '#d9a56c')[i % 2], .03)
    k.rod([(3.2 + .13 * math.cos(q), .3 + .13 * math.sin(q), z + .04 + .02 * q / TAU) for q in np.linspace(0, TAU * 2.6, 30)], .024, CREAM, 6, 1)
    return k


def hull(k, long, wide, side, deck, stripe='#ffffff'):
    """A plump little boat with its bow towards +x."""
    n, m = fine(18, 9), fine(9, 6)
    q = np.linspace(-1, 1, n)
    w = wide * np.clip(1 - np.abs(q) ** (2.6 - .7 * (q > 0)), 0, 1) ** .55
    top = .26 + .2 * np.clip(q, 0, 1) ** 2 + .07 * np.clip(-q, 0, 1) ** 2
    a = np.linspace(-PI / 2, PI / 2, m)
    v, nor = [], []
    for i in range(n):
        for b in a:
            v.append((q[i] * long / 2, math.sin(b) * w[i], top[i] - (top[i] + .16) * math.cos(b) ** .7))
            nor.append((q[i] ** 3 * .8, math.sin(b), -math.cos(b) * .8 + .1))
    f = [t for i in range(n - 1) for j in range(m - 1) for t in ((i * m + j, i * m + m + j, i * m + m + j + 1), (i * m + j, i * m + m + j + 1, i * m + j + 1))]
    v = np.array(v)
    k.put(v, f, unit(np.array(nor)), np.where(v[:, 2:3] > .14, rgb(stripe), rgb(side)))
    v, f = [], []
    for i in range(n):
        v += [(q[i] * long / 2 * .97, -w[i] * .92, top[i] - .09), (q[i] * long / 2 * .97, w[i] * .92, top[i] - .09)]
    f = [t for i in range(n - 1) for t in ((2 * i, 2 * i + 2, 2 * i + 3), (2 * i, 2 * i + 3, 2 * i + 1))]
    k.put(v, f, np.tile([0, 0, 1.], (len(v), 1)), rgb(deck))
    for g in (1, -1):
        k.rod([(q[i] * long / 2, g * w[i], top[i]) for i in range(n)], .03, WOOD, 7, 0)
    return k


def cloth(k, a, b, c, col, belly=.16):
    """A three-cornered sail with some wind in it."""
    a, b, c = A(*a), A(*b), A(*c)
    n = fine(9, 5)
    v, at = [], {}
    for i in range(n):
        for j in range(n - i):
            p, q = i / (n - 1), j / (n - 1)
            at[i, j] = len(v)
            v.append(a + (b - a) * p + (c - a) * q + A(0, belly * 4 * (p * (1 - p - q) + q * (1 - p - q) + p * q) / 1.4, 0))
    f = []
    for i in range(n - 1):
        for j in range(n - 1 - i):
            f.append((at[i, j], at[i + 1, j], at[i, j + 1]))
            if j < n - 2 - i:
                f.append((at[i + 1, j], at[i + 1, j + 1], at[i, j + 1]))
    v = np.array(v)
    for s_ in (1, -1):
        k.put(v + A(0, s_ * .006, 0), f, np.tile([0, s_ * 1., .12], (len(v), 1)), rgb(col) if isinstance(col, str) else col, tint=col == TINT)
    return k


def sailboat():
    k = Kit(84)
    hull(k, 2.5, .5, '#9fd0ee', '#efcb9f')
    k.rod([(.18, 0, .1), (.18, 0, 3.1)], .035, '#fffaf0', 8, 1).rod([(.18, 0, .72), (-1.05, 0, .7)], .025, '#fffaf0', 7, 1)
    cloth(k, (.13, 0, .8), (-1.0, 0, .78), (.15, 0, 2.95), TINT), cloth(k, (1.12, 0, .52), (.26, 0, .72), (.22, 0, 2.6), '#fffaf0', .1)
    k.plate([(.18, 3.05), (.18, 3.3), (-.16, 3.18)], .02, BERRY, .005).ball(.18, 0, 3.12, .045, BUTTER, 8)
    return k.box(-.55, 0, .16, .4, .56, .09, CREAM, .03)


def longtail():
    k = Kit(85)
    hull(k, 2.9, .38, '#d99a6c', '#efcb9f', '#f7c98f')
    for x in (-.75, .55):
        for g in (1, -1):
            k.rod([(x, g * .28, .2), (x, g * .28, .86)], .02, '#fffaf0', 6, 1)
    for i in range(6):
        x = -.85 + i * .3
        q = np.linspace(-1, 1, 7)
        v = np.array([(x + d, b * .38, .86 + .13 * (1 - b * b)) for d in (0, .3) for b in q])
        f = [t for j in range(6) for t in ((j, j + 1, j + 8), (j, j + 8, j + 7))]
        for s_ in (1, -1):
            k.put(v + A(0, 0, s_ * .008), f, np.tile([0, 0, s_ * 1.], (14, 1)), rgb(('#9fd6c9', '#fffaf0')[i % 2]))
    k.rod([(1.36, 0, .36), (1.56, 0, .72)], .045, WOOD, 7, 1)
    for i, c in enumerate((PINK, BUTTER, BERRY, '#ffffff')):  # ribbons on the bow
        k.ball(1.47, 0, .52 + .055 * i, (.075, .075, .035), c, 9)
    k.rod([(-1.3, 0, .36), (-2.0, .1, -.02)], .02, OAK, 6, 1).box(-1.3, 0, .28, .26, .18, .16, SLATE, .05)
    return k.box(-.35, 0, .16, .3, .5, .08, CREAM, .03).box(.25, 0, .16, .3, .5, .08, CREAM, .03)


# ---- in the village
def clock():
    k = Kit(86)
    H, W = 4.3, 1.45
    k.box(0, 0, -.6, W + .75, W + .75, .82, STONE, .1).box(0, 0, .2, W + .4, W + .4, .16, STONE, .06)
    k.box(0, 0, .34, W, W, H - .34, '#fff0dc', .1, split=2).box(0, 0, .34, W + .08, W + .08, .4, '#f3c9b0', .06)
    k.box(0, 0, H - .06, W + .26, W + .26, .16, CREAM, .06).box(0, 0, H + .08, W + .06, W + .06, 1.4, '#fbe0cc', .12, split=2).box(0, 0, H + 1.42, W + .3, W + .3, .16, CREAM, .06)
    for x in (1, -1):
        for y in (1, -1):
            for i in range(9):
                k.box(x * (W / 2 - .06), y * (W / 2 - .06), .8 + i * .38, .3 if i % 2 else .22, .22 if i % 2 else .3, .19, '#fffaf0', .04)
    for i in range(4):
        with k.at(0, 0, 0, i * PI / 2):
            with k.at(0, -W / 2 - .03, H + .78):
                o = [(math.cos(q) * .56, math.sin(q) * .56) for q in np.linspace(0, TAU, 33)[:-1]]
                k.plate(o, .06, '#fff6dc', .015, glow=.5).rod([(a, -.06, b) for a, b in o + [o[0]]], .06, BUTTER, 9, 0)
                for h in range(12):
                    a = h * TAU / 12
                    k.ball(math.sin(a) * .43, -.066, math.cos(a) * .43, (.032, .015, .032) if h % 3 else (.05, .018, .05), '#8a6a7a' if h % 3 else BERRY, 8)
            with k.at(0, -W / 2, 0):
                if i:
                    k.window(0, .95, .36, .62, CREAM)
                k.window(0, 2.55, .4, .7, CREAM, None, True)
    with k.at(0, -W / 2, 0):
        k.door(0, .6, 1.06, '#8fb4d6', CREAM, z=.06)
        k.awning(0, 1.36, .9, .3, .12, BERRY)
    k.pillow(0, 0, H + 1.6, W + .55, W + .55, 1.55, TEAL, 7, .22, 3., .95)
    k.turned(0, 0, H + 3.05, [(.16, 0), (.1, .1), (.1, .2)], CREAM, 12).ball(0, 0, H + 3.36, .13, BUTTER, 12, gloss=.4)
    for g in (1, -1):  # a bird on each side of the ledge
        k.ball(g * .5, -W / 2 - .02, H + .2, (.07, .1, .07), '#ffffff', 9).ball(g * .5, -W / 2 - .1, H + .29, .05, '#ffffff', 8).ball(g * .5, -W / 2 - .155, H + .285, (.012, .025, .01), '#f6a05c', 6)
    return k.bush(-1.3, -.8, .28, flowers=PINK).bush(1.32, -.7, .26, flowers='#ffffff').bush(1.25, .9, .26).pot(-.62, -1.28, bloom=BUTTER).pot(.62, -1.28, bloom=PINK)


def clock_hand(long, wide):
    def make():
        k = Kit(1)
        k.box(0, 0, 0, wide, .025, long, '#8a6a7a', .01).ball(0, 0, long, (wide * .9, .014, wide * 1.1), '#8a6a7a', 8).ball(0, 0, 0, (.05, .02, .05), BERRY, 10)
        return k
    return make


def library():
    k = Kit(87)
    L, D = 3.5, 1.75
    k.box(0, 0, -.7, L + .4, D + .5, .82, STONE, .1).box(0, 0, .1, L, D, 1.6, '#fbead2', .1, split=3).box(0, 0, .1, L + .07, D + .07, .28, '#eec3a5', .05).box(0, 0, 1.6, L + .14, D + .14, .12, CREAM, .04)
    k.gable(0, 0, 1.7, L + .1, D + .1, 1.35, '#c9b4ea', .2, 6, '#fbead2', CREAM, .12, .16, .24)
    for x in (-1.32, -.72, .72, 1.32):
        for t in (0, PI):
            with k.at(0, 0, 0, t):
                k.window(x, .5, .4, .9, CREAM, y=-D / 2)
    # The reading room.
    X = -L / 2 - .28
    k.turned(X, 0, -.7, [(1.0, 0), (.95, .8), (.84, .84), (.8, 2.9), (.96, 3.0), (.96, 3.12), (0, 3.13)], lambda v: np.where(v[:, 2:3] > 2.95, rgb(CREAM), np.where(v[:, 2:3] < .8, rgb(STONE), rgb('#fff3df'))), 32)
    k.dome(X, 0, 2.42, .98, .92, '#c9b4ea', 5, .22).turned(X, 0, 3.3, [(.12, 0), (.07, .1), (.05, .22)], CREAM, 10).ball(X, 0, 3.58, .1, BUTTER, 10, gloss=.4)
    for a in (0, -.9, -1.8, -2.7, .55):
        with k.at(X + math.sin(a) * .81, -math.cos(a) * .81, 0, a):
            k.window(0, .45, .34, .8, CREAM)
            if abs(a) < 2:
                round_window(k, 0, 1.78, .16, CREAM, -.01)
    # A porch with a paw over the door, and books on either side.
    with k.at(0, -D / 2 - .3, 0):
        for g in (1, -1):
            k.turned(g * .52, 0, -.1, [(.13, 0), (.09, .08), (.075, 1.1), (.12, 1.22), (.13, 1.28)], '#fffaf0', 14)
        k.box(0, .12, 1.16, 1.36, .66, .12, CREAM, .04)
        with k.at(0, .1, 1.28, PI / 2):
            k.gable(0, 0, 0, .62, 1.3, .6, '#c9b4ea', .06, 3, '#fff3df', CREAM, .04, .05, .2)
        k.paw(0, 1.5, .16, BERRY, -.24)
        for i in range(3):
            k.box(0, -.16 - i * .15, -.12 - i * .1, 1.25 + i * .12, .24, .16, STONE, .04)
        for g in (1, -1):
            for i, c in enumerate((BERRY, BLUE, BUTTER, MINT)):
                with k.at(g * 1.0, -.1, i * .11 - .04, .25 * math.sin(i * 2.2 + g)):
                    k.box(0, 0, 0, .36, .26, .1, c, .02).box(.015, 0, .018, .35, .24, .064, '#fffaf0', .008)
    with k.at(0, -D / 2, 0):
        k.door(0, .62, 1.06, '#d9939c', CREAM)
    with k.at(L / 2, 0, 0, PI / 2):
        k.window(0, .5, .5, .9, CREAM, '#a3c4dc', True), round_window(k, 0, 2.05, .2)
    chimney(k, 1.25, .42, 2.3, .85, .26)
    return k.bush(1.95, -.95, .28, flowers=PINK).bush(-1.35, -1.12, .22, flowers=BUTTER).bush(1.4, -1.2, .22, flowers=LAV).bush(-2.85, .7, .28)


def pond():
    k = Kit(88)
    R = 3.1
    shore = lambda a: R * (1 + .1 * math.sin(2 * a + 1) + .07 * math.sin(3 * a + .4))
    at = lambda a, d: (math.cos(a) * d, -math.sin(a) * d)  # the plan counts the other way round
    for i in range(64):
        a = i * TAU / 64 + .03 * math.sin(i * 7)
        x, y = at(a, shore(a) + .04 + .07 * math.sin(i * 3))
        e = .15 + (i % 5) * .025
        k.ball(x, y, -.06, (e, e * .9, e * .62), rgb(STONE) * (.93 + .05 * (i % 3)), 9)
    for i in range(16):
        a, d = i * 2.4, .7 + math.sqrt(i / 16) * 1.75
        x, y = at(a, d)
        if x > .9 and -1.2 < y < .8:
            continue
        k.ball(x, y, -.135, (.22, .2, .016), rgb('#a8d99a') * (.94 + .06 * (i % 3)), 14)
        if i % 3 == 0:
            for ring, (n, r, z) in enumerate(((6, .07, 0.), (5, .04, .04))):
                for j in range(n):
                    b = j * TAU / n + ring * .5
                    with k.at(x + math.cos(b) * r, y + math.sin(b) * r, -.07 + z, b - PI / 2, tip=.7):
                        k.ball(0, 0, 0, (.035, .065, .018), (PINK, '#ffffff', LAV)[i % 9 // 3], 7)
            k.ball(x, y, -.05, (.03, .03, .035), BUTTER, 7)
    for i in range(22):
        a = 1.9 + i * .15
        x, y = at(a, shore(a) - .22 + .12 * math.sin(i * 5))
        h = .5 + .1 * (i % 4)
        k.rod([(x, y, -.25), (x + .03 * math.sin(i), y, h)], .014, LEAF, 5, 1).ball(x + .03 * math.sin(i), y, h, (.034, .034, .1), '#b98657', 8)
        k.ball(x + .06, y, .05, (.02, .03, .24), GRASS, 6)
    # A jetty with a lantern, a rowing boat, and stepping stones across a corner.
    s0 = shore(.1)
    for i in range(11):
        k.box(s0 + .2 - i * .17, -.3, -.02, .148, .72, .055, rgb(('#e9c193', '#efcb9f')[i % 2]), .015)
    for x in (s0 - 1.5, s0 - .7, s0 + .1):
        for g in (1, -1):
            k.rod([(x, -.3 + g * .34, -.6), (x, -.3 + g * .34, .2)], .045, OAK, 8, 1).ball(x, -.3 + g * .34, .22, .055, '#fffaf0', 8)
    k.rod([(s0 - 1.5, -.64, .2), (s0 - 1.5, -.64, .85)], .025, '#fffaf0', 6, 1).lamp(s0 - 1.5, -.61, .84, 1.3)
    with k.at(1.25, -1.3, -.1, .5, .52):
        hull(k, 2.1, .46, PINK, '#efcb9f'), k.box(.1, 0, .16, .2, .72, .06, CREAM, .02).rod([(-.3, -.5, .34), (.5, .75, .5)], .03, WOOD, 6, 1)
    for i, (x, y, t, s_) in enumerate(((-.7, .5, .4, 1.1), (-.25, .85, .9, .7), (.1, 1.05, 1.2, .65))):  # a duck family
        with k.at(x, y, -.13, t, s_ * 1.3):
            c = '#fffaf0' if i == 0 else '#fbe08a'
            k.ball(0, 0, .08, (.13, .2, .11), c, 12).ball(0, .18, .14, (.06, .08, .05), c, 8).ball(0, -.15, .25, .095, c, 12).ball(0, -.25, .235, (.045, .05, .02), '#f6a05c', 8)
            for g in (1, -1):
                k.ball(g * .055, -.22, .275, .013, '#3d3038', 5)
    for x, y, r, c in ((-2.9, 2.6, .85, '#a9d98f'), (3.15, 2.25, .7, PINK)):
        k.rod([(x, y, -.1), (x + .04, y, .7), (x, y, 1.2)], [.16, .11, .09], WOOD, 9, 0).leafy(x, y, 1.75, r, c, 7)
    return k


def windmill():
    k = Kit(89)
    H = 3.5
    k.turned(0, 0, -.7, [(1.55, 0), (1.45, .82), (1.3, .86), (0, .87)], STONE, 30)
    k.turned(0, 0, .1, [(1.22, 0), (1.16, .5), (1.0, 1.7), (.88, 2.7), (.84, H - .1)], '#fff3df', 34)
    k.turned(0, 0, H - .05, [(.86, 0), (1.02, .08), (1.02, .18), (0, .19)], CREAM, 30)
    k.dome(0, 0, H + .1, 1.06, 1.1, RED, 5, .22).ball(0, 0, H + 1.26, .1, BUTTER, 10, gloss=.4)
    k.turned(0, 0, 1.4, [(1.06, 0), (1.5, .1), (1.52, .16), (1.0, .17)], WOOD, 30)
    for i in range(16):
        a = i * TAU / 16
        k.box(math.cos(a) * 1.45, math.sin(a) * 1.45, 1.55, .045, .045, .3, '#fffaf0', .014)
    k.rod([(math.cos(a) * 1.45, math.sin(a) * 1.45, 1.87) for a in np.linspace(0, TAU, 33)], .028, '#fffaf0', 7, 0)
    for a, z, rr in ((1.1, .5, 1.16), (-1.1, .5, 1.16), (0, 2.1, .95), (1.7, 2.3, .93), (-1.7, 2.3, .93), (PI, .6, 1.15), (PI, 2.2, .94)):
        with k.at(math.sin(a) * rr, -math.cos(a) * rr, 0, a):
            k.window(0, z, .32, .48, CREAM, None, z < 1)
    with k.at(0, -1.2, 0):
        k.door(0, .56, .96, '#8fc9b4', CREAM, y=-.02)
    k.rod([(0, -.7, H + .5), (0, -1.5, H + .5)], .1, OAK, 10, 1)
    for i, (x, y, r) in enumerate(((1.2, -1.1, .2), (1.5, -.85, .17), (1.32, -1.0, .15))):
        k.ball(x, y, r * .8 + (.28 if i == 2 else 0), (r, r * .85, r * .95), '#f3dfb8', 12).ball(x, y, r * 1.75 + (.28 if i == 2 else 0), (r * .4, r * .35, r * .25), '#e8cf9f', 8)
    return k.bush(-1.4, -.65, .3, flowers=BUTTER).bush(1.35, .8, .3).blooms([(1.75 * math.cos(i * .7 + 2.2), 1.7 * math.sin(i * .7 + 2.2), .16) for i in range(6)], .07, ('#f8d27e', '#f6b765'))


def sails():
    """Four sails around y; the hub is the origin."""
    k = Kit(90)
    k.ball(0, 0, 0, (.17, .13, .17), BUTTER, 14)
    for i in range(4):
        with k.at(0, 0, 0, lean=i * PI / 2 + .3):
            k.box(0, 0, .1, .075, .06, 2.15, WOOD, .02)
            v = lambda v: np.where((np.floor((v[:, 2:3]) * 3.4) % 2) == 0, rgb('#fffaf0'), rgb((PINK, BLUE, BUTTER, MINT)[i]))
            k.box(.27, .02, .5, .46, .025, 1.72, v, .01, split=fine(12, 4))
            for z in np.linspace(.5, 2.2, 6):
                k.box(.27, -.005, z, .5, .035, .03, WOOD, .008)
            k.box(.51, -.005, .48, .03, .035, 1.76, WOOD, .008)
    return k


def watermill():
    k = Kit(91)
    k.box(.2, 0, -.8, 2.05, 1.9, .92, STONE, .09).box(.2, 0, .1, 1.75, 1.6, 1.0, '#e9e2d6', .09, split=2).box(.2, 0, 1.06, 1.85, 1.7, .74, '#fdeadb', .07)
    for x in (-.68, 1.08):
        for y in (-.82, .82):
            k.box(x, y, 1.02, .1, .1, .8, WOOD, .03)
    k.gable(.2, 0, 1.8, 1.85, 1.7, 1.15, SLATE, .2, 6, '#fdeadb', CREAM, .1, .14, .22)
    with k.at(.2, -.8, 0):
        k.door(.15, .5, .86, '#f0b765', CREAM), k.window(-.48, .42, .34, .46), k.window(.66, .42, .34, .46)
    with k.at(.2, -.85, 0):
        for x in (-.5, 0, .5):
            k.window(x, 1.2, .32, .42, CREAM, None, x == 0)
    with k.at(1.125, 0, 0, PI / 2):
        k.window(0, 1.2, .4, .42, CREAM), round_window(k, 0, 2.15, .15)
    with k.at(1.075, 0, 0, PI / 2):
        k.window(-.35, .42, .36, .48), k.window(.35, .42, .36, .48)
    with k.at(.2, .85, 0, PI):
        k.window(-.4, 1.2, .34, .42), k.window(.4, 1.2, .34, .42)
    for y in (1.05, -1.05):
        k.box(-1.3, y, -.9, .28, .3, 1.5, STONE, .07)
    k.rod([(-1.45, 0, .5), (-.6, 0, .5)], .07, OAK, 9, 1)
    k.rod([(-1.02, 1.6, 1.62), (-1.0, .3, 1.48)], .09, WOOD, 8, 1)
    for i, (x, y) in enumerate(((1.35, -.95), (1.5, -.65))):
        k.ball(x, y, .13, (.17, .15, .16), '#f3dfb8', 11).ball(x, y, .29, (.07, .06, .045), '#e8cf9f', 8)
    chimney(k, .72, .4, 2.15, .8, .23)
    return k.bush(1.4, .5, .26, flowers='#ffffff').pot(-.1, -1.15, bloom=PINK)


def wheel():
    """Turns around x; the axle is the origin."""
    k = Kit(92)
    R = .86
    for x in (-.17, .17):
        k.rod([(x, math.cos(a) * R, math.sin(a) * R) for a in np.linspace(0, TAU, fine(29, 13))], .05, WOOD, 8, 0)
        for i in range(6):
            a = i * TAU / 6
            k.rod([(x, 0, 0), (x, math.cos(a) * R, math.sin(a) * R)], .03, OAK, 6, 0)
    for i in range(12):
        a = i * TAU / 12
        with k.at(0, 0, 0, tip=a):
            k.box(0, R - .02, -.015, .36, .22, .035, '#f3d3a4', .012)
    k.rod([(-.26, 0, 0), (.26, 0, 0)], .11, BUTTER, 10, 1)
    return k


def fountain():
    k = Kit(93)
    k.turned(0, 0, -.15, [(1.2, 0), (1.18, .24), (1.24, .3), (1.24, .42), (1.08, .43), (1.02, .3), (0, .29)], STONE, 34)
    k.turned(0, 0, .2, [(1.04, 0), (0, .002)], '#9bd9e6', 28, gloss=.85)
    k.turned(0, 0, .15, [(.2, 0), (.12, .12), (.1, .45), (.52, .62), (.56, .7), (.47, .69), (0, .64)], '#fffaf0', 26).turned(0, 0, .83, [(.46, 0), (0, .002)], '#b5e6ee', 22, gloss=.85)
    k.turned(0, 0, .8, [(.09, 0), (.06, .2), (.22, .3), (.25, .36), (0, .34)], '#fffaf0', 18).ball(0, 0, 1.24, (.13, .13, .13), PINK, 12)
    for g in (1, -1):
        with k.at(g * .06, 0, 1.36, lean=g * .3):
            k.ball(0, 0, 0, (.035, .03, .06), PINK, 8)
    for i in range(8):  # falling water
        a = i * TAU / 8
        k.rod([(math.cos(a) * d, math.sin(a) * d, z) for d, z in ((.5, .84), (.62, .82), (.72, .62), (.76, .24))], [.02, .026, .03, .036], '#d9f3f7', 7, 0, gloss=.6)
    for i in range(10):
        a = i * TAU / 10 + .2
        k.blooms([(math.cos(a) * 1.38, math.sin(a) * 1.38, .13)], .075, ((PINK, '#ffffff', BUTTER, LAV)[i % 4],))
    return k


# ---- the castle, part by part. The middle of the hill is the origin and the gate looks towards -y.
WALL, CAPS = '#fff1e2', '#f7a9b8'


def tower(k, x, y, r, h, roof=1.7, z=0., c=CAPS, flag=False):
    k.turned(x, y, z - (.6 if z == 0 else 0), [(r * 1.08, 0), (r * 1.02, .75 if z == 0 else .1), (r, 1.0), (r * .97, h - .25), (r * 1.18, h), (r * 1.18, h + .32), (0, h + .33)], lambda v: np.where(v[:, 2:3] > h - .1, rgb(CREAM), rgb(WALL)), 26)
    t = z - (.6 if z == 0 else 0) + h + .3
    k.cone(x, y, t, r * 1.36, roof, c, max(4, round(roof * 3)), .22, .15)
    for i, a in enumerate((0, 2.1, -2.1)):
        with k.at(x + math.sin(a) * r * .975, y - math.cos(a) * r * .975, 0, a):
            k.window(0, z + h * .62 - (.4 if z == 0 else 0), min(.3, r * .5), min(.52, r * .9), CREAM)
    if flag:
        k.rod([(x, y, t + roof), (x, y, t + roof + .62)], .02, '#fffaf0', 6, 1)
        with k.at(x, y, 0):
            k.plate([(0, t + roof + .6), (0, t + roof + .32), (.42, t + roof + .46)], .015, BUTTER, .004)
    return k


def wall(k, x, y, long, turn, h=1.75):
    with k.at(x, y, 0, turn):
        k.box(0, 0, -.6, long, .5, .75, STONE, .08).box(0, 0, 0, long, .4, h, WALL, .07, split=2).box(0, 0, h - .07, long, .52, .13, CREAM, .04)
        n = max(2, round(long / .42))
        for i in range(n):
            k.box(-long / 2 + long * (i + .5) / n, -.16, h + .04, long / n * .56, .13, .24, WALL, .04)
        for i in range(max(1, round(long / 1.5))):
            with k.at(-long / 2 + long * (i + .5) / max(1, round(long / 1.5)), -.2, 0):
                k.plate([(q, .55 + .42 * math.sqrt(max(0, 1 - (q / .2) ** 2)) if abs(q) < .2 else .55) for q in np.linspace(-.2, .2, 9)] + [(.2, .25), (-.2, .25)], .02, '#f3d5c5', .008)
                k.blooms([(-.14 + .14 * j, -.05, .28) for j in range(3)], .06)
    return k


def castle_gate():
    k = Kit(101)
    for g in (1, -1):
        tower(k, g * 1.1, -4.1, .62, 3.3, 1.5)
    k.box(0, -4.1, 1.35, 1.6, .95, 1.35, WALL, .08).box(0, -4.1, 2.62, 1.75, 1.1, .13, CREAM, .04)
    for i in range(4):
        k.box(-.6 + i * .4, -4.56, 2.72, .24, .14, .24, WALL, .04)
    for g in (1, -1):
        k.box(g * .62, -4.1, -.6, .28, .95, 2.1, WALL, .05)
    with k.at(0, -4.5, 0):
        k.rod([(math.cos(q) * .55, -.02, .78 + math.sin(q) * .55) for q in np.linspace(0, PI, 15)], .075, CREAM, 8, 0)
        for g in (1, -1):  # doors, standing open
            k.rod([(g * .55, -.02, -.05), (g * .55, -.02, .8)], .075, CREAM, 8, 0)
            with k.at(g * .5, -.05, 0, g * -1.15):
                k.box(-g * .24, 0, 0, .46, .05, 1.1, '#d99a9f', .02)
        with k.at(0, -.08, 1.86):  # a crown
            k.plate([(-.24, -.1), (.24, -.1), (.28, .16), (.13, .05), (0, .22), (-.13, .05), (-.28, .16)], .05, BUTTER, .012, gloss=.4)
    for g in (1, -1):
        k.lamp(g * .74, -4.6, 1.0, 1.5)
        with k.at(g * 1.1, -4.72, 1.35):
            k.plate([(-.15, .7), (.15, .7), (.15, .12), (0, 0), (-.15, .12)], .02, BERRY if g > 0 else BLUE, .006).paw(0, .42, .08, '#fffaf0', -.024)
    return k.bush(-1.95, -4.75, .36, flowers=PINK).bush(1.95, -4.75, .34, flowers='#ffffff')


def castle_sw():
    return wall(tower(Kit(102), -4, -3.4, .88, 3.9, 2.0), -2.45, -3.85, 2.3, .12)


def castle_se():
    return wall(tower(Kit(103), 4, -3.4, .88, 3.7, 1.9, c=SLATE), 2.45, -3.85, 2.3, -.12)


def castle_w():
    return wall(tower(Kit(104), -4.2, 3.2, .92, 4.2, 2.1, c=SLATE), -4.4, -.1, 5.0, -PI / 2 - .03)


def castle_e():
    return wall(tower(Kit(105), 4.2, 3.2, .92, 4.5, 2.2, flag=True), 4.4, -.1, 5.0, PI / 2 + .03)


def castle_n():
    return wall(Kit(106), 0, 3.8, 6.8, PI)


def castle_hall():
    k = Kit(107)
    k.box(-2.35, -.4, -.5, 2.2, 3.3, .7, STONE, .08).box(-2.35, -.4, .1, 2.05, 3.15, 1.75, '#fff6ea', .08, split=2)
    with k.at(-2.35, -.4, 1.8, PI / 2):
        k.gable(0, 0, 0, 3.2, 2.1, 1.45, SLATE, .18, 6, '#fff6ea', CREAM, .1, .1, .24)
    with k.at(-1.325, -.4, 0, PI / 2):
        for x in (-1.1, -.37, .37, 1.1):
            k.window(x, .5, .36, .9, CREAM)
    with k.at(-2.35, -1.975, 0):
        k.door(0, .56, .98, '#d9939c', CREAM), round_window(k, 0, 1.9, .26)
        for g in (1, -1):
            k.window(g * .66, .55, .32, .66)
    chimney(k, -3.0, .7, 2.4, 1.0, .28)
    return k


def castle_chapel():
    k = Kit(108)
    k.box(2.6, -1.5, -.5, 1.65, 2.0, .7, STONE, .07).box(2.6, -1.5, .1, 1.5, 1.85, 1.35, '#fff6ea', .08)
    with k.at(2.6, -1.5, 1.42, PI / 2):
        k.gable(0, 0, 0, 1.9, 1.55, 1.15, CAPS, .15, 5, '#fff6ea', CREAM, .08, .08, .22)
    k.box(2.6, -2.2, 2.1, .52, .52, .85, '#fff6ea', .06).cone(2.6, -2.2, 2.92, .46, .85, CAPS, 4, .18)
    k.ball(2.6, -2.47, 2.52, (.1, .05, .12), BUTTER, 10, gloss=.4)
    with k.at(2.6, -2.425, 0):
        k.door(0, .46, .8, '#a3c4dc', CREAM), round_window(k, 0, 1.45, .2)
    with k.at(1.85, -1.5, 0, -PI / 2):
        k.window(-.4, .45, .28, .66), k.window(.4, .45, .28, .66)
    for i in range(12):
        k.blooms([(.35 + (i % 4) * .36, -1.75 - (i // 4) * .38, .17)], .08)
    k.rod([(3.3, .9, -.1), (3.32, .9, .9)], [.13, .09], WOOD, 8, 0).leafy(3.3, .9, 1.45, .66, PINK, 7)
    return k


KX, KY = 1.0, 1.5


def castle_keep1():
    k = Kit(109)
    k.box(KX, KY, -.6, 3.2, 3.0, .95, STONE, .1).box(KX, KY, .2, 2.9, 2.7, 3.5, WALL, .12, split=4).box(KX, KY, 3.6, 3.1, 2.9, .2, CREAM, .06)
    keep_windows(k, .75, 2.2)
    with k.at(KX, KY - 1.35, 0):
        k.door(0, .72, 1.2, '#d9939c', CREAM), k.awning(0, 1.52, 1.1, .36, .14, BUTTER)
    return k


def keep_windows(k, a, b, half=(1.35, 1.45)):
    for i in range(4):
        with k.at(KX, KY, 0, i * PI / 2):
            for x in (-.78, .78):
                for z in (a, b):
                    k.window(x, z, .38, .72, CREAM, None, z == b, y=-half[i % 2])


def castle_keep2():
    k = Kit(110)
    k.box(KX, KY, 3.75, 2.65, 2.45, 2.85, WALL, .12, split=3).box(KX, KY, 6.5, 2.95, 2.75, .2, CREAM, .06)
    keep_windows(k, 4.1, 5.3, (1.225, 1.325))
    with k.at(KX, KY - 1.225, 0):  # a rose window
        round_window(k, 0, 5.05, .36)
        for j in range(8):
            k.ball(math.cos(j * TAU / 8) * .47, -.03, 5.05 + math.sin(j * TAU / 8) * .47, (.08, .04, .08), CAPS, 8)
    return k


def castle_keep3():
    k = Kit(111)
    for x in (-1, 1):
        for y in (-1, 1):
            tower(k, KX + x * 1.38, KY + y * 1.28, .42, 2.3, 1.45, 5.4, CAPS if x * y > 0 else SLATE, flag=x < 0 and y < 0)
    for i in range(4):
        with k.at(KX, KY, 0, i * PI / 2):
            for j in range(4):
                k.box(-.63 + j * .42, -(1.33 if i % 2 == 0 else 1.43), 6.66, .24, .14, .26, WALL, .04)
    return k


def castle_crown():
    k = Kit(112)
    k.box(KX, KY, 6.6, 1.75, 1.65, 1.75, '#fff6ea', .1, split=2).box(KX, KY, 8.28, 2.0, 1.9, .16, CREAM, .05)
    for i in range(4):
        with k.at(KX, KY, 0, i * PI / 2):
            k.window(0, 7.1, .5, .95, CREAM, None, True, y=-(.825 if i % 2 == 0 else .875))
    k.pillow(KX, KY, 8.45, 2.25, 2.15, 1.0, CAPS, 4, .22, 3.)
    k.cone(KX, KY, 9.2, .85, 2.4, CAPS, 8, .2, .25)
    k.ball(KX, KY, 11.75, .16, BUTTER, 12, gloss=.5)
    for i in range(5):  # a star
        with k.at(KX, KY, 12.1, lean=i * TAU / 5):
            k.ball(0, 0, .12, (.06, .05, .16), BUTTER, 9, gloss=.4, glow=1.)
    return k


def scaffold():
    k = Kit(113)
    for i in range(4):
        with k.at(KX, KY, 0, i * PI / 2):
            for x in (-1.75, -.6, .6, 1.75):
                k.rod([(x, -1.78, -.2), (x, -1.78, 7.6)], .04, WOOD, 7, 1)
            for z in (1.7, 3.4, 5.1, 6.8):
                k.box(0, -1.72, z, 3.6, .38, .05, '#f3d3a4', .015).rod([(-1.8, -1.8, z + .42), (1.8, -1.8, z + .42)], .025, WOOD, 6, 1)
            k.rod([(-1.75, -1.82, 0), (1.75, -1.82, 3.4)], .026, WOOD, 6, 1)
    return k


CASTLE = {f'castle_{i:02d}': f for i, f in enumerate((castle_gate, castle_sw, castle_se, castle_w, castle_e, castle_n, castle_hall, castle_chapel, castle_keep1, castle_keep2, castle_keep3, castle_crown))}
SHORE = {'bridge': bridge, 'lighthouse': lighthouse, 'pier': pier, 'sailboat': sailboat, 'longtail': longtail}
MARKS = {'clock': clock, 'clock_long': clock_hand(.42, .05), 'clock_short': clock_hand(.27, .065), 'library': library, 'pond': pond, 'windmill': windmill, 'sails': sails, 'watermill': watermill, 'wheel': wheel, 'fountain': fountain}


def castle_whole():
    k = Kit(1)
    for f in CASTLE.values():
        k.parts += f().parts
    return k


WHOLE = {'castle': castle_whole}
