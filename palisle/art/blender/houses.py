"""Buildings from the shop. Each one has a room behind its door (rooms.py) and looks like what is done there. About 2.4 wide."""
from kit import *
from rooms import gown, heart, letter

WHITE, PLANK = '#fffaf0', '#f3d3a4'


def base(k, w, d, c=STONE):
    return k.box(0, 0, -.3, w + .24, d + .24, .345, c, .05, split=3).box(0, -d / 2 - .22, -.2, .9, .3, .2, c, .04)


def townhall():
    k = Kit(501)
    base(k, 2.3, 1.7)
    k.box(0, .05, .05, 2.3, 1.6, 1.25, '#fff6e6', .05, split=4).box(0, .05, 1.26, 2.42, 1.72, .08, WHITE, .025, split=3)
    k.gable(0, .05, 1.32, 2.34, 1.62, .78, TINT, rows=5, wall='#fff6e6')
    # The porch.
    for x in (-.52, -.2, .2, .52):
        k.turned(x, -1.0, .04, [(.085, 0), (.085, .04), (.06, .07), (.055, .84), (.085, .9), (.085, .94)], WHITE, 14)
    k.box(0, -.95, .97, 1.36, .42, .09, WHITE, .025)
    with k.at(0, -1.13, 1.06):
        k.plate([(-.68, 0), (.68, 0), (0, .34)], .05, '#fff6e6', .012).rod([(-.7, -.03, .01), (0, -.03, .36), (.7, -.03, .01)], .034, WHITE, 7, 1)
        with k.at(0, -.06, .13, size=.36):
            heart(k, .6, .6)
    k.skin(lambda u, t: np.stack([(u - .5) * 1.4, np.where(t < 9, -1.16 + t * .5, 0), 1.41 - np.abs(u - .5) * .68 + 0 * t], 1), 2, 8, TINT, .3, .012)
    with k.at(0, -.76, 0):
        k.door(0, .56, .82, '#7fa8d8', WHITE, lamp=False)
    for x in (-.86, .86):
        with k.at(0, -.755, 0):
            k.window(x, .42, .34, .56, WHITE, box=True)
    for g in (1, -1):
        with k.at(g * 1.155, .05, 0, g * PI / 2):
            k.window(-.38, .4, .34, .58, WHITE), k.window(.38, .4, .34, .58, WHITE)
    with k.at(0, .855, 0, PI):
        k.window(-.6, .4, .36, .58, WHITE), k.window(.6, .4, .36, .58, WHITE)
    # The tower with its clock.
    k.box(0, .05, 1.7, .74, .74, .92, '#fff6e6', .05, split=3).box(0, .05, 2.6, .86, .86, .07, WHITE, .025)
    for a in range(4):
        with k.at(0, .05, 2.22, a * PI / 2):
            with k.at(0, -.372, 0):
                q = np.linspace(0, TAU, 25)
                k.plate([(math.cos(e) * .22, math.sin(e) * .22) for e in q[:-1]], .02, WHITE, .006, glow=.5).rod([(math.cos(e) * .23, -.012, math.sin(e) * .23) for e in q], .026, BUTTER, 7, 0, gloss=.4)
                k.rod([(0, -.03, 0), (0, -.03, .15)], .012, '#6b5a55', 5, 1).rod([(0, -.03, 0), (.09, -.03, .05)], .014, '#6b5a55', 5, 1).ball(0, -.032, 0, .024, BERRY, 7)
    k.pillow(0, .05, 2.66, 1.0, 1.0, .5, TINT, 4)
    k.rod([(0, .05, 3.1), (0, .05, 3.62)], .016, OAK, 6, 1).ball(0, .05, 3.64, .035, BUTTER, 8, gloss=.5)
    with k.at(.01, .05, 3.34):
        k.plate([(0, .24), (.34, .2), (.3, .12), (.34, .02), (0, .04)], .014, BERRY, .004, back=True)
    k.bush(-1.12, -.98, .17, LEAF, flowers=PINK).bush(1.12, -.98, .17, LEAF, flowers=PINK)
    return k


def dresser():
    k = Kit(502)
    base(k, 1.9, 1.6)
    k.box(0, .05, .05, 1.9, 1.5, 1.3, '#ffe6ea', .1, split=5, puff=.03)
    k.pillow(0, .05, 1.36, 2.3, 1.9, .62, TINT, 5)
    # The bow on top.
    with k.at(0, -.1, 1.98, tip=.12):
        for g in (1, -1):
            for w, c, y in ((1., BERRY, 0), (.62, '#d96f80', -.09)):
                k.ball(g * .34, y, .04, (.32 * w, .14, .23 * w), c, 16)
            k.rod([(g * .08, -.03, -.02), (g * .24, -.12, -.24), (g * .3, -.1, -.4)], [.05, .09, .1], BERRY, 9, 1)
        k.ball(0, -.06, .02, (.12, .13, .13), '#f4a3ad', 12)
    # A dress in the window.
    with k.at(0, -.735, 0):
        with k.at(.36, 0, .3):
            o = k.arch(.86, .86)
            k.plate(o, .012, '#fff7ee', .003, glow=.4).rod([(a, -.02, b) for a, b in o + [o[0]]], .034, WHITE, 8, 0).box(0, -.1, -.06, 1.0, .2, .06, WHITE, .02)
            gown(k, 0, -.1, .66, LAV, WHITE, 1.15, .46)
            k.turned(-.26, -.1, 0, [(.07, 0), (.1, .012), (.06, .02), (.055, .07), (0, .09)], BUTTER, 14).ball(.27, -.1, .06, (.07, .04, .06), PINK, 9)
        k.awning(.36, 1.32, 1.1, .32, .15)
        k.door(-.52, .46, .84, '#f08fa0', WHITE)
        k.sign(-.9, -.02, 1.34, lambda s: gown(s, 0, 0, .06, BERRY, WHITE, .36, .3), r=.13)
    for g in (1, -1):
        with k.at(g * .965, .05, 0, g * PI / 2):
            k.window(0, .42, .5, .6, WHITE, box=True)
    with k.at(0, .815, 0, PI):
        k.window(0, .42, .5, .6, WHITE)
    k.pot(-.98, -.98, WHITE, .09, BERRY).pot(1.02, -.98, WHITE, .09, LAV)
    return k


def joiner():
    k = Kit(503)
    base(k, 2.2, 1.6, '#e9d8bd')
    k.box(0, .05, .05, 2.2, 1.5, 1.05, '#f6ddb4', .04, split=4)
    for i in range(12):
        k.box(-1.01 + 2.02 * i / 11, -.705, .08, .15, .02, 1.0, rgb('#f3d3a4') * (1 - .04 * (i % 3)), .006)
    k.gable(0, .05, 1.1, 2.26, 1.56, .66, TINT, rows=5, wall='#f6ddb4', trim=WOOD)
    # An armchair on the roof.
    with k.at(0, -.1, 1.62, size=1.1):
        k.box(0, .02, 0, .1, .1, .2, OAK, .02).box(0, 0, .14, .72, .56, .2, '#8fd3b4', .08, split=2).box(0, .24, .16, .72, .2, .62, '#a5dcc0', .1, split=2)
        for g in (1, -1):
            k.box(g * .37, -.02, .16, .2, .58, .36, '#a5dcc0', .09).ball(g * .37, -.3, .42, (.08, .03, .08), '#b9e8d0', 12)
        k.box(0, -.06, .32, .52, .44, .12, '#c5edd8', .055).ball(0, .08, .54, (.17, .09, .15), BUTTER, 14)
    with k.at(0, -.725, 0):
        k.door(0, .74, .84, '#c98f63', WHITE, lamp=False)
        k.lamp(.52, -.03, .78), k.lamp(-.52, -.03, .78)
        k.window(.82, .34, .42, .52, WHITE, box=True), k.window(-.82, .34, .42, .52, WHITE, box=True)
        k.awning(0, 1.08, .98, .28, .13)

        def chair(s):
            s.box(0, 0, -.02, .1, .03, .02, OAK, .006).box(-.04, 0, 0, .02, .03, .1, OAK, .006)
            for g in (1, -1):
                s.box(g * .04, 0, -.08, .016, .026, .07, OAK, .004)
        k.sign(1.12, 0, 1.12, chair, r=.12)
    for g in (1, -1):
        with k.at(g * 1.105, .05, 0, g * PI / 2):
            k.window(0, .36, .5, .56, WHITE)
    with k.at(0, .805, 0, PI):
        k.window(-.5, .36, .42, .54, WHITE), k.window(.5, .36, .42, .54, WHITE)
    # Timber and a stool outside.
    for i, (x, z) in enumerate(((0, .07), (.15, .07), (.075, .2))):
        with k.at(1.16 + x * .0, -.95 - x, z):
            k.rod([(-.28, 0, 0), (.28, 0, 0)], .07, '#c99a6c', 10, 2)
            for g in (1, -1):
                with k.at(g * .283, 0, 0):
                    k.ball(0, 0, 0, (.004, .05, .05), '#f3d9b0', 10)
    k.turned(-1.1, -1.0, 0, [(.13, 0), (.04, .03), (.035, .2), (.14, .22), (.15, .26), (0, .28)], '#ffffff', 16, tint=True)
    return k


def mailhouse():
    """A post office in the shape of a letter box."""
    k = Kit(504)
    base(k, 1.7, 1.8)
    w, h, n = .86, .92, 24
    a = np.linspace(0, PI, n + 1)
    o = [(w, .05), *[(math.cos(q) * w, h + math.sin(q) * w * .92) for q in a], (-w, .05)]
    ys = np.linspace(-.8, .85, 9)
    p = np.array(o)
    d = unit(np.gradient(p, axis=0))
    out = np.stack([d[:, 1], -d[:, 0]], 1)
    v = np.array([(x, y, z) for x, z in o for y in ys])
    m = np.repeat(np.stack([out[:, 0], np.zeros(len(o)), out[:, 1]], 1), 9, 0)
    i, j = np.meshgrid(np.arange(len(o) - 1), np.arange(8), indexing='ij')
    i = (i * 9 + j).ravel()
    k.put(v, np.concatenate([np.stack([i, i + 9, i + 10], 1), np.stack([i, i + 10, i + 1], 1)]), m, '#ffffff', tint=True)
    with k.at(0, -.79, 0):
        k.plate(o, .05, '#fff6ea', .015)
        k.rod([(x, -.03, z) for x, z in o], .06, '#ffffff', 9, 1, tint=True)
        with k.at(0, -.045, 1.24):  # the slot, and a letter half in it
            k.box(0, 0, 0, .92, .05, .13, '#6b5a75', .03)
            with k.at(.06, -.06, .02, lean=-.1):
                letter(k, 0, 0, 0, .56, WHITE, BERRY)
            k.box(0, -.03, -.05, 1.02, .1, .07, BUTTER, .025, gloss=.35)
        with k.at(0, -.04, 0):
            k.door(0, .54, .86, '#d9727f', WHITE)
            k.window(-.57, .4, .28, .46, WHITE, box=True), k.window(.57, .4, .28, .46, WHITE, box=True)
    with k.at(0, .845, 0, PI):
        k.plate(o, .02, '#fff6ea', .008), k.window(0, .5, .5, .66, WHITE)
    for g in (1, -1):
        with k.at(g * .865, .05, 0, g * PI / 2):
            k.window(0, .36, .46, .54, WHITE)
    # The flag that is up when there is mail.
    k.ball(.88, -.1, 1.2, (.06, .09, .09), BUTTER, 12, gloss=.4).rod([(.93, -.1, 1.2), (.95, -.1, 2.0)], .028, BUTTER, 8, 1, gloss=.4)
    with k.at(.95, -.1, 1.66, PI / 2):
        k.plate([(0, 0), (.36, 0), (.28, .15), (.36, .3), (0, .3)], .03, BERRY, .008, back=True)
    for x, y, c in ((-.95, -.98, '#e3b98a'), (-1.0, -.98, '#f9c3cd')):
        z = 0 if c == '#e3b98a' else .24
        k.box(x, y, z, .34 - z * .4, .3 - z * .4, .24 - z * .2, c, .02).box(x, y, z, .04, .304 - z * .4, .244 - z * .2, WHITE, .004)
    k.pot(1.0, -.98, WHITE, .09, BERRY)
    return k


def camerahouse():
    """A photo studio in the shape of a camera."""
    k = Kit(505)
    base(k, 2.2, 1.4)
    k.box(0, .05, .05, 2.2, 1.3, 1.36, '#ffffff', .16, split=5, tint=True).box(0, .05, .4, 2.24, 1.34, .52, '#fff6ea', .08, split=5)
    k.box(0, .05, 1.4, 1.0, .9, .3, '#ffffff', .1, split=3, tint=True)
    k.turned(.78, .05, 1.4, [(.17, 0), (.17, .1), (.14, .13), (0, .13)], BERRY, 20, gloss=.3)
    k.box(-.74, .05, 1.39, .36, .3, .1, '#6b5a75', .03)
    with k.at(0, -.41, 1.44):
        k.box(0, 0, 0, .56, .04, .2, '#fff3c4', .02, glow=.7)
    # The lens is a round window.
    with k.at(.42, -.6, .78):
        with k.at(0, 0, 0, tip=PI / 2):
            k.turned(0, 0, 0, [(.52, 0), (.52, .1), (.48, .13), (.45, .13), (.45, .22), (.41, .25), (.36, .23), (.33, .1), (0, .1)], '#8d7aa8', 34, gloss=.25).turned(0, 0, .1, [(.34, 0), (.3, .045), (.16, .085), (0, .1)], '#9fd4ee', 28, gloss=.9, glow=.45)
        k.ball(-.12, -.2, .13, (.07, .02, .05), '#ffffff', 9, gloss=.9)
    with k.at(0, -.625, 0):
        k.door(-.62, .5, .88, '#8d7aa8', WHITE)
        for i, c in enumerate((BERRY, BUTTER, MINT, BLUE)):
            k.box(-.98 + .24 * i, -.0, 1.08, .24, .03, .1, c, .01)
    for g in (1, -1):
        with k.at(g * 1.125, .05, 0, g * PI / 2):
            k.window(0, .44, .42, .5, WHITE)
    with k.at(0, .73, 0, PI):
        k.window(-.5, .44, .42, .5, WHITE), k.window(.5, .44, .42, .5, WHITE)
    k.rod([(-1.02, .05, 1.36), (-1.05, .05, 1.8), (-.6, .05, 2.12), (0, .05, 2.2), (.6, .05, 2.12), (1.05, .05, 1.8), (1.02, .05, 1.36)], .035, OAK, 8, 1)
    for i in range(3):
        x = -.45 + .45 * i
        with k.at(x, .05, 2.02 - .05 * (i == 1) * -1, size=1):
            k.box(0, 0, -.18, .2, .012, .2, WHITE, .006).box(0, -.008, -.14, .15, .008, .13, (PINK, BLUE, BUTTER)[i], .003)
    k.bush(-1.12, -.86, .15, LEAF, flowers=LAV).bush(1.14, -.86, .15, LEAF, flowers=LAV)
    return k


def museumhouse():
    """A museum: steps, four columns, a round hall with a dome, and a butterfly over the door."""
    k = Kit(506)
    k.box(0, .05, -.3, 2.62, 1.95, .345, STONE, .05, split=3)
    for i in range(3):
        k.box(0, -1.0 - .13 * i, -.2, 1.25 + .16 * i, .2, .235 - .07 * i, WHITE, .025, split=2)
    # Two wings and the hall between them.
    for g in (1, -1):
        k.box(g * .92, .12, .05, .74, 1.36, .98, '#fff6ea', .05, split=3).box(g * .92, .12, 1.02, .84, 1.46, .09, WHITE, .025, split=3)
        k.box(g * .92, .12, 1.1, .7, 1.32, .09, TINT, .03, split=3, tint=True)
        with k.at(0, -.56, 0):
            k.window(g * .92, .34, .36, .5, WHITE, box=True)
        with k.at(g * 1.29, .12, 0, g * PI / 2):
            k.window(-.32, .34, .32, .5, WHITE), k.window(.32, .34, .32, .5, WHITE)
        # A vase on each roof.
        k.turned(g * .92, -.3, 1.19, [(.06, 0), (.045, .03), (.1, .1), (.11, .17), (.08, .19)], WHITE, 14)
        k.blooms([(g * .92 + math.cos(a) * .055, -.3 + math.sin(a) * .055, 1.42 + .02 * (i % 2)) for i, a in enumerate(np.linspace(0, TAU, 6)[:-1])], .042, (PINK, BUTTER, LAV))
    k.box(0, .16, .05, 1.16, 1.5, 1.2, '#fff6ea', .05, split=3).box(0, .16, 1.24, 1.26, 1.6, .09, WHITE, .025, split=3)
    # The drum with little windows that glow, and the dome.
    k.turned(0, .2, 1.32, [(.62, 0), (.62, .03), (.57, .05), (.57, .3), (.62, .32), (.62, .37), (0, .37)], WHITE, 36)
    for i in range(12):
        a = i * TAU / 12
        with k.at(math.cos(a) * .572, .2 + math.sin(a) * .572, 1.39, a + PI / 2):
            k.box(0, 0, 0, .13, .02, .2, '#ffe9a8', .01, glow=.8)
    q = np.linspace(0, PI / 2, 13)
    k.turned(0, .2, 1.68, [(math.cos(a) * .59, math.sin(a) * .6) for a in q], '#ffffff', 40, tint=True)
    for i in range(12):
        a = i * TAU / 12
        k.rod([(math.cos(a) * math.cos(e) * .595, .2 + math.sin(a) * math.cos(e) * .595, 1.68 + math.sin(e) * .605) for e in np.linspace(0, 1.42, 9)], .016, '#fffaf0', 6, 1)
    k.turned(0, .2, 2.24, [(.13, 0), (.13, .03), (.09, .05), (.09, .17), (.13, .19), (.1, .24), (0, .33)], BUTTER, 18, gloss=.4).ball(0, .2, 2.62, .05, BUTTER, 10, gloss=.5)
    # The porch.
    for x in (-.5, -.19, .19, .5):
        k.turned(x, -.86, .04, [(.085, 0), (.085, .04), (.06, .07), (.054, .9), (.085, .96), (.085, 1.0)], WHITE, 16)
    k.box(0, -.72, 1.03, 1.3, .52, .1, WHITE, .025, split=2)
    with k.at(0, -.965, 1.13):
        k.plate([(-.64, 0), (.64, 0), (0, .4)], .06, '#fff6ea', .014).rod([(-.67, -.03, .01), (0, -.03, .43), (.67, -.03, .01)], .036, '#ffffff', 8, 1, tint=True).rod([(-.67, -.03, .01), (.67, -.03, .01)], .03, '#ffffff', 8, 1, tint=True)
        with k.at(0, -.06, .15):  # the butterfly
            for g in (1, -1):
                with k.at(g * .015, 0, 0, lean=-g * .1):
                    k.ball(g * .1, 0, .045, (.1, .014, .075), PINK, 12).ball(g * .075, 0, -.05, (.07, .013, .052), LAV, 12).ball(g * .11, -.012, .055, (.042, .008, .03), '#fffaf0', 9)
            k.ball(0, -.012, 0, (.018, .016, .085), '#7a5a66', 8)
    k.skin(lambda u, t: np.stack([(u - .5) * 1.36, np.where(t < 9, -1.02 + t * .56, 0), 1.555 - np.abs(u - .5) * .82 + 0 * t], 1), 2, 8, TINT, .3, .012)
    with k.at(0, -.6, 0):
        k.door(0, .56, .9, '#ffffff', WHITE, lamp=False)
    # Banners between the columns say what is inside.
    for g, c, d in ((1, BLUE, 'shell'), (-1, MINT, 'leaf')):
        with k.at(g * .92, -.585, 0):
            k.rod([(-.17, -.02, .99), (.17, -.02, .99)], .013, OAK, 6, 1)
    for g in (1, -1):
        k.bush(g * 1.16, -.86, .16, LEAF, flowers=PINK if g > 0 else LAV).turned(g * .72, -1.12, .0, [(.05, 0), (.04, .02), (.02, .04), (.018, .5)], '#8d7aa8', 10).ball(g * .72, -1.12, .56, .055, '#fff0b8', 10, glow=1.)
    with k.at(0, 1.0, 0, PI):
        k.window(0, .4, .44, .6, WHITE)
        for g in (1, -1):
            with k.at(0, -.18, 0):
                k.window(g * .92, .34, .36, .5, WHITE)
    return k


HOUSES = {f.__name__: f for f in (townhall, dresser, joiner, mailhouse, camerahouse, museumhouse)}
