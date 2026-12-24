"""Where each animal lives. Six houses that have nothing in common but the same soft hands."""
from kit import *


def round_window(k, x, z, r, c=CREAM, y=0.):
    with k.at(x, y, z):
        o = [(math.cos(q) * r, math.sin(q) * r) for q in np.linspace(0, TAU, fine(17, 9))[:-1]]
        k.plate(o, .012, lambda v: mix(rgb('#8fc7e2') * np.ones_like(v), rgb('#d9f1f6'), step(-.6, .9, v[:, 2] / r)), .003, gloss=.8, glow=float(k.roll.uniform(.2, .9)))
        k.rod([(a, -.015, b) for a, b in o + [o[0]]], .026, c, 6, 0)
        if FINE[0]:
            k.box(0, -.014, -r, .018, .014, 2 * r, c, .005).box(0, -.014, -.009, 2 * r, .014, .018, c, .005)
    return k


def walk(k, y0, y1, n, x=0., c=STONE):
    """Flat stones from the door to the lane."""
    for i in range(n):
        y = y0 + (y1 - y0) * i / max(1, n - 1)
        k.ball(x + .06 * math.sin(i * 2.6), y, -.005, (.19 + .02 * math.sin(i * 5), .14, .04), rgb(c) * (.95 + .05 * (i % 2)), 10)
    return k


def chimney(k, x, y, z, h, w=.26, c=BRICK, cap=CREAM):
    k.box(x, y, z, w, w, h, c, .03).box(x, y, z + h - .02, w + .09, w + .09, .09, cap, .03)
    for i in range(3):
        k.box(x + (.05 if i % 2 else -.04), y - w / 2, z + h * (.2 + .27 * i), .1, .02, .06, rgb(c) * .85, .012)
    return k.turned(x, y, z + h + .06, [(.075, 0), (.065, .12), (.045, .12), (.045, .05)], OAK, 10)


def home_cat():
    """A plump cushion of a house, with two ears."""
    k = Kit(3)
    k.box(0, .1, -.4, 2.75, 2.2, .52, STONE, .08).box(0, .1, .08, 2.5, 1.95, 1.42, '#fff1dc', .16, split=2)
    k.box(0, .1, .1, 2.56, 2.01, .2, '#ffd9b8', .08)
    pink = '#f8b0bc'
    k.pillow(0, .1, 1.44, 2.95, 2.4, 1.15, pink, 7, .23)
    for g in (1, -1):
        with k.at(g * .82, .05, 2.22, 0, lean=g * .2):
            k.bent(0, 0, 0, .43, .72, pink, (g * .05, 0), 4, .2, .05)
            k.ball(0, -.27, .2, (.17, .1, .24), '#ffe0dd', 12)
    with k.at(0, -.88, 0):
        k.door(0, .72, 1.12, '#8fc9b4', CREAM)
        k.paw(0, .92, .085, '#fff7ea', -.05)
        for g in (1, -1):
            k.window(g * .86, .52, .46, .56, CREAM, '#8fc9b4', True)
        k.awning(0, 1.42, 1.02, .34, .14, '#f7b0bb')
    # The round window on the roof, like a nose.
    with k.at(0, -.72, 1.86, tip=-.32):
        k.ball(0, .12, 0, (.33, .3, .33), pink, 14)
        round_window(k, 0, 0, .23, CREAM, -.2)
    with k.at(1.25, .1, 0, PI / 2):
        k.window(.35, .5, .42, .52, CREAM, '#8fc9b4'), k.window(-.38, .5, .42, .52, CREAM, '#8fc9b4')
    with k.at(-1.25, .1, 0, -PI / 2):
        k.window(0, .5, .5, .56, CREAM, '#8fc9b4', True)
    with k.at(0, 1.07, 0, PI):
        k.window(.6, .5, .42, .52), k.window(-.6, .5, .42, .52)
    chimney(k, .75, .78, 1.9, .95, .27, '#f3c7a5')
    # A sunny cushion, yarn, and a fish on a sign.
    k.ball(1.52, -1.22, .1, (.36, .3, .11), LAV, 14).ball(1.52, -1.22, .16, (.25, .2, .08), '#efe7ff', 12)
    for x, y, r, c in ((-1.4, -1.35, .15, BUTTER), (-1.13, -1.5, .11, BLUE)):
        k.ball(x, y, r, r, c, 12)
        for i in range(3):
            k.rod([(x + r * 1.0 * math.cos(q) * math.cos(i), y + r * 1.0 * math.cos(q) * math.sin(i), r + r * 1.0 * math.sin(q)) for q in np.linspace(-.6, 2.6, 7)], .012, rgb(c) * .86, 4, 1)
    k.rod([(-.72, -1.55, 0), (-.72, -1.55, .62)], .028, WOOD, 6, 1)
    with k.at(-.72, -1.57, .6):
        k.ball(0, 0, 0, (.19, .035, .1), '#9fd0ea', 12).plate([(.14, 0), (.28, .09), (.28, -.09)], .03, '#9fd0ea', .008).ball(-.09, -.035, .025, .014, '#5b4a52', 6)
    k.bush(-1.72, -.75, .3, flowers=PINK).bush(1.68, .2, .28, flowers='#ffffff').bush(-1.62, .9, .26)
    k.fence([(-1.95, -1.0), (-1.9, -1.85), (-.55, -2.0)]).fence([(.55, -2.0), (1.95, -1.8), (2.0, -.7)])
    walk(k, -1.35, -2.1, 3)
    k.pot(.62, -1.12, '#f3c7a5', .085, BUTTER)
    return k


def home_dog():
    """A kennel that grew up: one great roof, one great door, and a bone."""
    k = Kit(4)
    sky, red = '#9fd0ee', '#f49a90'
    k.box(0, .1, -.4, 2.5, 2.35, .52, STONE, .08).box(0, .1, .08, 2.25, 2.1, 1.02, '#fff3dd', .09, split=3)
    for i in range(9):  # boards
        k.box(-1.0 + i * .25, -.955, .12, .012, .02, .95, '#eedbbd', .004)
    with k.at(0, .1, 1.08, PI / 2):
        k.gable(0, 0, 0, 2.1, 2.25, 1.62, sky, .3, 7, '#fff3dd', CREAM, .12, .22, .22)
    with k.at(0, -.955, 0):
        k.door(0, .86, 1.24, red, CREAM)
        for g in (1, -1):
            k.window(g * .83, .5, .34, .46, CREAM, None, True)
        with k.at(0, -.03, 1.66):  # the bone
            k.box(0, 0, -.055, .5, .07, .11, '#fffdf6', .04)
            for g in (1, -1):
                k.ball(g * .27, 0, .06, (.085, .055, .085), '#fffdf6', 10).ball(g * .27, 0, -.06, (.085, .055, .085), '#fffdf6', 10)
        round_window(k, 0, 2.12, .19)
    for g, t in ((1, PI / 2), (-1, -PI / 2)):
        with k.at(g * 1.125, .1, 0, t):
            k.window(-.45, .4, .4, .5, CREAM, red), k.window(.45, .4, .4, .5, CREAM, red)
    with k.at(0, 1.15, 0, PI):
        k.window(0, .42, .5, .56, CREAM, red), k.window(0, 1.5, .34, .4)
    # A lean-to for muddy boots.
    k.box(1.5, .45, -.3, .8, 1.15, 1.12, '#fbe3bf', .06)
    with k.at(1.12, .45, 1.22):
        k.skin(lambda u, t: np.stack([t * .98, (u - .5) * 1.42, .0 - t * .42 + .06 * t ** 3], 1), 4, 6, sky)
    with k.at(1.5, -.13, 0):
        k.door(0, .42, .72, '#8a6a55', CREAM, lamp=False, pane=False)
    chimney(k, -.55, .6, 1.7, 1.05, .27)
    # A post box with ears, a ball and a bowl.
    k.rod([(-1.1, -1.72, 0), (-1.1, -1.72, .5)], .035, WOOD, 7, 1).box(-1.1, -1.72, .5, .26, .36, .22, red, .08)
    for g in (1, -1):
        k.ball(-1.1 + g * .13, -1.72, .66, (.05, .08, .11), '#c96a60', 8)
    k.ball(.78, -1.6, .15, .15, BUTTER, 14).rod([(.78 + .152 * math.cos(q), -1.6 + .05 * math.sin(q), .15 + .152 * math.sin(q)) for q in np.linspace(0, TAU, 13)], .014, '#ffffff', 5, 0)
    k.turned(1.18, -1.42, 0, [(.16, 0), (.19, .02), (.15, .1), (.12, .1), (.1, .05), (.0, .05)], '#8ec5e8', 14).ball(1.18, -1.42, .07, (.1, .1, .05), '#a87350', 8)
    k.bush(-1.55, -.55, .3, flowers=BUTTER).bush(-1.5, .7, .28).bush(1.75, -.85, .24, flowers='#ffffff')
    k.fence([(-1.9, -.5), (-1.85, -1.9), (-.6, -2.02)], '#fbe3bf').fence([(.6, -2.02), (1.95, -1.85), (2.05, -.6)], '#fbe3bf')
    return walk(k, -1.42, -2.1, 3)


def home_rabbit():
    """A burrow in a soft green hill, with two tall ears of hedge."""
    k = Kit(5)

    def turf(v):
        return mix(mix(rgb('#8fcf86') * np.ones_like(v), rgb('#b7e2a0'), step(.2, 1., v[:, 2] / 1.9)), rgb('#c9ecb0'), .35 * (np.sin(v[:, 0] * 5 + 1) * np.sin(v[:, 1] * 6) > .2))
    k.ball(0, .35, -.25, (2.05, 1.72, 2.05), turf, 34)
    k.ball(-1.35, .5, -.2, (.95, .95, .95), turf, 18).ball(1.4, .55, -.25, (.85, .95, .9), turf, 18)
    # The front of the house comes out of the hill.
    with k.at(0, -1.12, 0):
        k.plate([(-.98, -.3), (.98, -.3)] + [(math.cos(q) * .98, .72 + math.sin(q) * .92) for q in np.linspace(0, PI, 15)], .16, '#fff4ea', .06)
        k.rod([(math.cos(q) * 1.02, -.1, .72 + math.sin(q) * .97) for q in np.linspace(-.12, PI + .12, 19)], .09, '#f6b8c4', 9, 1)
        with k.at(0, -.16, .56):  # a round door
            r = .5
            o = [(math.cos(q) * r, math.sin(q) * r) for q in np.linspace(0, TAU, 25)[:-1]]
            k.plate(o, .05, lambda v: rgb('#f49aac') * (1 - .1 * (np.abs((v[:, 0:1] + 9.09) % .18 - .09) < .008)) * np.ones_like(v), .02)
            k.rod([(a * 1.08, -.03, b * 1.08) for a, b in o + [o[0]]], .05, CREAM, 8, 0)
            round_window(k, 0, .14, .15, CREAM, -.05)
            k.ball(.32, -.075, -.05, .03, BUTTER, 8, gloss=.6)
        k.box(0, -.32, -.06, .85, .34, .1, STONE, .04)
        for g in (1, -1):
            round_window(k, g * .74, .8, .15, CREAM, -.155)
            k.lamp(g * .7, -.17, .42)
        k.ball(0, -.19, 1.36, (.12, .04, .1), '#ffffff', 9)
        for g in (1, -1):
            k.ball(g * .045, -.19, 1.5, (.03, .025, .085), '#ffffff', 8)
    for g in (1, -1):  # ears
        with k.at(g * .42, .3, 1.68, lean=g * .16):
            k.ball(0, 0, .42, (.2, .16, .62), '#7fc47d', 16).ball(0, -.075, .44, (.115, .1, .46), '#f7c3cb', 12)
    chimney(k, 1.05, .75, 1.05, .8, .24, '#f6d9c0')
    ways = [(math.cos(i * 2.4) * math.sin(q), math.sin(i * 2.4) * math.sin(q), math.cos(q)) for i in range(34) for q in [.35 + 1.0 * ((i * .618) % 1)]]
    for i, (x, y, z) in enumerate(k.around((0, .35, 0), ways)):
        if y > -.75 and z < 1.75:
            k.blooms([(x, y, z + .02)], .055, ((PINK, '#ffffff', BUTTER, LAV)[i % 4],))
    # The carrot bed.
    k.box(1.35, -1.45, -.02, .95, .6, .12, '#a9785a', .05)
    for i in range(6):
        x, y = 1.05 + .3 * (i % 3), -1.6 + .3 * (i // 3)
        k.ball(x, y, .12, (.055, .055, .08), '#f6a05c', 8)
        for j in range(3):
            k.ball(x + .035 * math.cos(j * 2.1), y + .035 * math.sin(j * 2.1), .25, (.022, .022, .085), '#7fc47d', 6)
    k.bush(-1.75, -.95, .26, flowers='#ffffff')
    k.fence([(-2.0, -.9), (-1.75, -1.75), (-.6, -2.0)], '#ffeef0').fence([(.6, -2.02), (1.9, -1.95), (2.08, -1.0)], '#ffeef0')
    return walk(k, -1.72, -2.12, 2)


def home_bear():
    """A log cabin with a deep honey roof."""
    k = Kit(6)
    log, end, honey = '#e0ad78', '#f5d8ac', '#f8d27e'
    k.box(0, .1, -.4, 2.9, 2.3, .5, STONE, .09).box(0, .1, .05, 2.4, 1.75, 1.3, '#c8925f', .04)
    for i in range(6):
        z = .2 + i * .2
        for y in (-.78, .98):
            k.rod([(-1.42, y, z), (1.42, y, z)], .112, rgb(log) * (.94 + .05 * (i % 3)), 10, 1)
            for g in (1, -1):
                k.ball(g * 1.42, y, z, (.02, .095, .095), end, 10)
        for x in (-1.22, 1.22):
            k.rod([(x, -.98, z + .1), (x, 1.18, z + .1)], .112, rgb(log) * (.98 - .04 * (i % 2)), 10, 1)
            for g in (-.98, 1.18):
                k.ball(x, g, z + .1, (.095, .02, .095), end, 10)
    k.gable(0, .1, 1.42, 2.6, 2.0, 1.25, honey, .42, 6, '#f7dcae', '#fff1d2', .2, .32, .26)
    # Round ears on the roof.
    for g in (1, -1):
        k.ball(g * .98, .1, 2.68, (.27, .2, .27), '#d99b63', 16).ball(g * .98, -.06, 2.68, (.16, .1, .16), '#fbe3bf', 12)
    with k.at(0, -.9, 0):
        k.door(0, .78, 1.14, '#7fb59b', '#fff1d2')
        for g in (1, -1):
            k.window(g * .82, .5, .46, .5, '#fff1d2', None, True)
    with k.at(0, -1.02, 1.72):  # a dormer
        k.box(0, .35, -.12, .66, .8, .5, '#f7dcae', .05).window(0, -.02, .34, .38, '#fff1d2', y=-.055)
        with k.at(0, .32, .36, PI / 2):
            k.gable(0, 0, 0, .8, .66, .38, honey, .1, 3, '#f7dcae', '#fff1d2', .04, .06, .2)
    k.box(0, -1.3, -.12, 2.3, .72, .16, WOOD, .04)
    for g in (1, -1):
        k.rod([(g * 1.05, -1.55, 0), (g * 1.05, -1.55, 1.18)], .06, log, 9, 1)
    for x in (-.85, -.6, .62, .88):
        k.box(x, -1.58, .05, .05, .05, .3, '#fff1d2', .015)
    for g in (1, -1):
        k.box(g * .74, -1.58, .34, .62, .07, .05, '#fff1d2', .02)
    chimney(k, .8, .75, 1.7, 1.25, .36, '#d9cfc2', STONE)
    for x, y, r in ((-1.72, -.95, .2), (-1.42, -1.25, .15)):  # honey pots
        k.turned(x, y, 0, [(r * .6, 0), (r, r * .5), (r * 1.05, r * 1.1), (r * .82, r * 1.7), (r * .9, r * 1.85), (r * .74, r * 1.85), (0, r * 1.7)], '#f7b765', 14)
        k.ball(x, y, r * 1.72, (r * .78, r * .78, r * .22), '#ffd873', 12, gloss=.7).ball(x + r * .4, y - r * .85, r * 1.25, (r * .16, r * .12, r * .42), '#ffd873', 8, gloss=.7)
    for i in range(3):  # a pile of logs
        for j in range(3 - i):
            x, z = 1.62 + (j + i * .5) * .2 - .1, .1 + i * .17
            k.rod([(x, -.1, z), (x, .75, z)], .098, log, 9, 1).ball(x, -.1, z, (.08, .015, .08), end, 9)
    k.bush(-1.8, .4, .32).bush(1.8, -1.15, .27, flowers=BUTTER).bush(-1.72, 1.1, .26)
    return walk(k, -1.8, -2.15, 2)


def home_fox():
    """A house in an old stump, under a roof that looks like a tail."""
    k = Kit(7)
    bark = lambda v: rgb('#cf9668') * (1 + .09 * np.sin(np.arctan2(v[:, 1], v[:, 0]) * 11 + v[:, 2] * 1.5)[:, None])
    k.turned(0, .1, -.4, [(1.62, 0), (1.42, .35), (1.18, .62), (1.05, 1.1), (1.02, 1.7), (1.1, 2.1), (1.2, 2.26), (.4, 2.28)], bark, 36)
    for i in range(7):  # roots
        a = -PI / 2 + .62 + i * (TAU - 1.24) / 6
        p = [(math.cos(a) * q, .1 + math.sin(a) * q, z) for q, z in ((1.0, .55), (1.4, .2), (1.75, .03), (2.0, -.12))]
        k.rod(p, [.22, .2, .15, .08], '#c78e60', 9, 1)
    tail = lambda t: rgb('#fff1df') if t < .3 else rgb('#f9a86f') if t > .4 else rgb('#fdd0aa')
    k.bent(0, .1, 1.84, 1.52, 2.35, tail, (.85, -.1), 10, .25, .25)
    with k.at(0, -1.0, 0):
        k.box(0, .12, 0, .98, .34, 1.32, '#cf9668', .12)
        k.door(0, .7, 1.12, '#7a8f6a', '#ffe9cc', y=-.05)
    k.awning(0, 1.36, .98, .34, .13, '#f79a5e', y=-1.03)
    for a, z in ((-.95, .8), (.95, .8), (1.9, 1.0), (-1.9, 1.0), (PI, .8)):
        with k.at(math.sin(a) * 1.05, .1 - math.cos(a) * 1.05, 0, a):
            round_window(k, 0, z, .21, '#ffe9cc', -.03)
    # A lookout on the side, with a ladder.
    with k.at(1.0, -.42, 1.06):
        k.turned(.35, 0, 0, [(.1, -.42), (.5, -.03), (.52, .04), (0, .04)], WOOD, 18)
        for i in range(9):
            a = -2.0 + i * .5
            k.box(.35 + math.cos(a) * .46, math.sin(a) * .46, .02, .045, .045, .26, '#ffe9cc', .014)
        k.rod([(.35 + math.cos(a) * .46, math.sin(a) * .46, .29) for a in np.linspace(-2.0, 2.0, 12)], .024, '#ffe9cc', 6, 1)
    for g in (1, -1):
        k.rod([(1.78 + g * .12, -1.02, 0), (1.5 + g * .12, -.72, 1.12)], .025, WOOD, 6, 1)
    for i in range(5):
        t = .12 + i * .18
        k.rod([(1.66 - .28 * t, -1.02 + .3 * t, 1.12 * t), (1.9 - .28 * t, -1.02 + .3 * t, 1.12 * t)], .02, WOOD, 5, 1)
    # Lanterns on a string, mushrooms, an acorn, and a spyglass.
    k.rod([(-1.15, -.75, 1.42), (-1.5, -1.15, 1.18), (-1.9, -1.45, 1.22)], .012, OAK, 5, 1).rod([(-1.9, -1.45, 0), (-1.9, -1.45, 1.26)], .035, WOOD, 7, 1)
    k.lamp(-1.4, -1.0, 1.08).lamp(-1.68, -1.28, 1.05)
    for x, y, r in ((-1.45, -.95, .17), (-1.2, -1.22, .11), (1.35, 1.15, .16)):
        k.turned(x, y, 0, [(r * .5, 0), (r * .36, r * .8), (r * .4, r * 1.2)], '#fff1df', 10).ball(x, y, r * 1.2, (r * 1.15, r * 1.15, r * .75), '#f08d83', 14)
        for i in range(5):
            k.ball(x + math.cos(i * 1.3) * r * .7, y + math.sin(i * 1.3) * r * .7, r * 1.72, r * .16, '#ffffff', 6)
    k.ball(.72, -1.6, .13, (.12, .12, .15), '#d99a5b', 12).ball(.72, -1.6, .23, (.145, .145, .08), '#9a6a48', 12).rod([(.72, -1.6, .29), (.74, -1.6, .37)], .015, '#9a6a48', 5, 1)
    chimney(k, -.72, .62, 1.9, .95, .24, '#e9ab93')
    k.bush(1.6, .55, .3, flowers='#ffd0a8').bush(-1.55, .75, .3).leafy(-1.0, -.35, 2.02, .2, LEAF, 4)
    return walk(k, -1.45, -2.1, 3)


def bamboo(k, x, y, h, r=.055, lean=0., c='#9ccf7e', leaf=True):
    n = max(2, round(h / .34))
    for i in range(n):
        z0, z1 = h * i / n, h * (i + 1) / n
        q = lambda z: x + lean * (z / h) ** 2
        k.rod([(q(z0), y, z0), (q((z0 + z1) / 2), y, (z0 + z1) / 2), (q(z1), y, z1)], [r, r * .9, r], rgb(c) * (.95 + .07 * (i % 2)), 8, 1)
        k.ball(q(z1), y, z1, (r * 1.18, r * 1.18, r * .3), rgb(c) * .86, 8)
    if leaf:
        for i in range(7):
            a, z = i * 2.4, h * (.62 + .36 * ((i * .618) % 1))
            with k.at(x + lean * (z / h) ** 2, y, z, a, tip=-.5 + .1 * (i % 3)):
                k.ball(0, -.2, .02, (.045, .19, .014), rgb('#8fc87a') * (.95 + .06 * (i % 3)), 8)
    return k


def home_panda():
    """A quiet house of bamboo with a moon door and two soft roofs."""
    k = Kit(8)
    mint, ink = '#a5dcc2', '#6b5c6e'
    k.box(0, .1, -.4, 2.95, 2.5, .52, STONE, .1).box(0, .1, .1, 2.3, 1.85, 1.2, '#fff6e6', .07, split=3)
    for x in np.linspace(-1.12, 1.12, 9):
        for y in (-.84, 1.04):
            if y < 0 and abs(x) < .6:
                continue
            bamboo(k, x, y, 1.32, .055, leaf=False)
    for y in np.linspace(-.6, .8, 6):
        for x in (-1.16, 1.16):
            bamboo(k, x, y, 1.32, .055, leaf=False)

    def swoop(w, d, h, up):
        def fn(u, t):
            a = u * TAU
            r = (np.abs(np.cos(a)) ** 4 + np.abs(np.sin(a)) ** 4) ** -.25
            corner = np.clip(r - 1, 0, 1) / .19
            m = .1 + .9 * t
            return np.stack([np.cos(a) * r * m * w / 2, np.sin(a) * r * m * d / 2, h * np.maximum(1 - t, 0) ** 1.45 - np.maximum(t - 1, 0) * .3 + up * corner * t ** 3], 1)
        return fn
    k.skin(lambda u, t: swoop(3.35, 2.9, .8, .2)(u, t) + A(0, .1, 1.3), 6, lambda t: round(9 + 34 * t), mint)
    k.box(0, .1, 1.24, 2.7, 2.25, .1, '#fff0d8', .04).box(0, .1, 1.8, 1.25, 1.0, .55, '#fff6e6', .06)
    k.skin(lambda u, t: swoop(2.05, 1.78, .7, .14)(u, t) + A(0, .1, 2.32), 5, lambda t: round(7 + 20 * t), mint)
    for g in (1, -1):
        k.ball(g * .4, .08, 2.98, (.21, .17, .21), ink, 16)
    k.ball(0, .1, 3.0, (.13, .13, .1), mint, 12)
    with k.at(0, -.4, 0):
        for x in (-.3, .3):
            round_window(k, x, 2.08, .13, CREAM)
    # The moon door.
    with k.at(0, -.84, .72):
        o = [(math.cos(q) * .56, math.sin(q) * .56) for q in np.linspace(0, TAU, 29)[:-1]]
        k.plate(o, .03, '#fff0c9', .005, glow=.4)
        k.rod([(a * 1.06, -.04, b * 1.06) for a, b in o + [o[0]]], .075, WOOD, 9, 0)
        with k.at(-.3, -.05, 0):
            k.plate([(p * .5 + .02, q) for p, q in [(0, -.5), (.6, -.5), (.6, .5), (0, .5)]], .03, '#b9a6d9', .01)
        with k.at(.0, -.05, 0):
            k.plate([(p * .5 + .02, q) for p, q in [(0, -.5), (.6, -.5), (.6, .5), (0, .5)]], .03, '#c8b7e6', .01)
        k.ball(-.03, -.095, 0, .025, BUTTER, 7).ball(.06, -.095, 0, .025, BUTTER, 7)
        k.box(0, -.3, -.78, .95, .42, .14, STONE, .04)
    for g in (1, -1):  # paper lanterns
        with k.at(g * .86, -1.18, 1.02):
            k.ball(0, 0, 0, (.115, .115, .14), '#ffd9a0', 12, glow=1.).box(0, 0, .13, .1, .1, .03, ink, .01).box(0, 0, -.16, .1, .1, .03, ink, .01).rod([(0, 0, .14), (0, 0, .32)], .01, ink, 5, 1)
    # Bamboo beside the house, and a hammock.
    for x, y, h, q in ((-1.72, .75, 2.5, -.2), (-1.55, 1.05, 2.9, -.1), (-1.88, 1.08, 2.1, -.3), (1.75, 1.0, 2.6, .2), (1.6, 1.25, 2.2, .1)):
        bamboo(k, x, y, h, .058, q)
    for x in (1.12, 2.0):
        k.rod([(x, -1.72, 0), (x, -1.72, .72)], .045, '#9ccf7e', 7, 1)
    q = np.linspace(0, 1, 9)
    for j in range(5):
        y = -1.72 + (j - 2) * .075
        k.rod([(1.12 + .88 * t, -1.72 + (y + 1.72) * math.sin(PI * t) ** .5, .62 - .36 * math.sin(PI * t) + .02 * abs(j - 2)) for t in q], .036, (PINK, '#ffffff')[j % 2], 6, 1)
    k.ball(-1.35, -1.35, .06, (.26, .2, .16), '#d9d3cc', 12).ball(-1.05, -1.55, .03, (.15, .13, .1), '#c9c2ba', 10)
    k.bush(-1.75, -.55, .26).bush(1.72, -.35, .24, flowers='#ffffff')
    return walk(k, -1.55, -2.12, 3)


HOMES = {f'home_{n}': f for n, f in (('cat', home_cat), ('dog', home_dog), ('rabbit', home_rabbit), ('bear', home_bear), ('fox', home_fox), ('panda', home_panda))}
