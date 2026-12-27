"""The shops of the high street. Each one looks like what it sells."""
from kit import *
from homes import round_window, chimney


def table(k, x, y, c=PINK, top=.34):
    k.turned(x, y, 0, [(.12, 0), (.03, .03), (.025, top), (.19, top + .01), (.19, top + .04), (0, top + .04)], '#fffaf0', 14)
    for g in (1, -1):
        k.turned(x + g * .28, y + .02, 0, [(.075, 0), (.05, .18), (.1, .2), (.1, .24), (0, .25)], c, 10)
    return k


def cafe():
    """A round corner shop that carries its own cup."""
    k = Kit(21)
    k.turned(0, .1, -.3, [(1.2, 0), (1.18, .34), (1.05, .36)], STONE, 28)
    k.turned(0, .1, .04, [(1.02, 0), (1.02, .3), (1.0, .32), (1.0, 1.12), (1.1, 1.18), (1.14, 1.3), (1.0, 1.34), (0, 1.34)], lambda v: np.where(v[:, 2:3] < .31, rgb('#c99a7c'), np.where(v[:, 2:3] > 1.15, rgb(CREAM), rgb('#fff0dc'))), 30)
    k.turned(0, .1, 1.36, [(.86, 0), (.95, .05), (.86, .1), (.5, .13)], TINT, 28, tint=True)
    # The cup, steaming.
    k.turned(0, .1, 1.44, [(.34, 0), (.4, .05), (.56, .24), (.63, .5), (.65, .56), (.6, .57), (.57, .48), (0, .47)], '#fffdf8', 28, gloss=.25)
    k.turned(0, .1, 1.44, [(.57, .5), (0, .505)], '#a9704f', 24).ball(.1, .05, 1.95, (.2, .16, .03), '#f7e2c8', 12)
    k.rod([(.6, .1, 1.88), (.86, .1, 1.86), (.88, .1, 1.66), (.54, .1, 1.62)], .055, '#fffdf8', 9, 1)
    for i in (-1, 1):
        k.rod([(i * .15 + .06 * math.sin(q * 5), .1, 2.05 + q * .42) for q in np.linspace(0, 1, 7)], [.02, .03, .034, .032, .028, .02, .012], '#ffffff', 7, 1)
    for a in (-.88, .88, 1.85, -1.85, PI):
        with k.at(math.sin(a) * 1.0, .1 - math.cos(a) * 1.0, 0, a):
            k.window(0, .42, .46, .58, CREAM, None, abs(a) < 1)
    with k.at(0, -.9, 0):
        k.door(0, .52, .9, '#a9704f', CREAM)
        k.awning(0, 1.14, .84, .32, .13, y=-.02)
        k.sign(.62, -.02, 1.3, cup, r=.12)
    table(k, -1.0, -.98, PINK).rod([(-1.0, -.98, .3), (-1.0, -.98, .95)], .015, WOOD, 5, 1)
    with k.at(-1.0, -.98, .82):
        k.skin(lambda u, t: np.stack([np.cos(u * TAU) * t * .42, np.sin(u * TAU) * t * .42, .2 * (1 - np.maximum(t, 0) ** 1.4)], 1), 3, 9, TINT, .3, .012)
    k.pot(.95, -.95, bloom=PINK).pot(1.15, -.72, bloom='#ffffff')
    return k


def bakery():
    """A shop under a warm loaf."""
    k = Kit(22)
    crust = lambda v: mix(rgb('#f3c88c') * np.ones_like(v), rgb('#d68f52'), step(.0, .55, v[:, 2]) * .9)
    k.box(0, .1, -.3, 2.3, 1.75, .4, STONE, .07).box(0, .1, .08, 2.05, 1.5, 1.12, '#fff3de', .09, split=2)
    k.box(0, .1, .1, 2.09, 1.54, .3, '#f2c9a0', .06)
    # The loaf.
    n = 13
    o = [(-.98, 0), (.98, 0), (1.05, .1)] + [(math.cos(q) * 1.12, .28 + math.sin(q) ** .7 * .42) for q in np.linspace(.0, PI, n)] + [(-1.05, .1)]
    for g in (0, 1):
        with k.at(0, .1, 1.2, g * PI):
            k.plate(o, .92, '#fbe6c2', .16)
    for x in np.linspace(-.92, .92, 5):
        k.ball(x, .1, 1.72, (.27, .93, .34), crust, 18)
    k.ball(0, .1, 1.62, (1.2, .96, .36), crust, 26)
    for x in (-.5, 0, .5):
        with k.at(x, .1, 2.06 - abs(x) * .06, .5):
            k.ball(0, 0, -.015, (.055, .46, .035), '#fdebc9', 10)
    with k.at(0, -.65, 0):
        k.door(-.58, .5, .88, TINT, CREAM)
        k.box(.36, -.02, .4, .98, .06, .06, CREAM, .02)
        k.window(.36, .44, .9, .56, CREAM, cross=False)
        for i, c in enumerate(('#d99a5b', '#f0c98c', '#c98652')):  # what is fresh today
            k.ball(.08 + i * .28, -.07, .52, (.11, .05, .065), c, 10)
        k.awning(.34, 1.14, 1.2, .36, .15, y=-.0)
        k.sign(-1.0, -.0, 1.12, bread, r=.13)
    k.box(.35, -.98, 0, .95, .24, .24, WOOD, .04)
    for i in range(5):
        k.rod([(.0 + i * .17, -1.0, .2), (.02 + i * .17, -1.0, .46)], .032, '#d99a5b' if i % 2 else '#e8b878', 7, 1)
    with k.at(1.03, .2, 0, PI / 2):
        k.window(-.3, .44, .4, .52), k.window(.36, .44, .4, .52)
    with k.at(-1.03, .2, 0, -PI / 2):
        k.window(0, .44, .44, .52, box=True)
    with k.at(0, .86, 0, PI):
        k.window(-.4, .44, .4, .52), k.window(.4, .44, .4, .52)
    chimney(k, .72, .62, 1.3, 1.25, .28)
    return k.bush(-1.25, -.55, .22, flowers=BUTTER).pot(-1.2, -.95, bloom=PINK)


def florist():
    """A six-sided glass room under a great flower."""
    k = Kit(23)
    k.turned(0, .1, -.3, [(1.18, 0), (1.15, .36), (0, .37)], STONE, 24)
    for i in range(6):
        a = -PI / 2 + i * TAU / 6
        with k.at(math.cos(a) * .84, .1 + math.sin(a) * .84, .06, a + PI / 2):
            if i == 0:
                k.door(0, .52, .94, TINT, CREAM)
            else:
                k.box(0, .02, 0, .92, .08, .36, '#cfe9d3', .03).plate([(-.42, .36), (.42, .36), (.42, 1.1), (-.42, 1.1)], .015, lambda v: mix(rgb('#a5d8e6') * np.ones_like(v), rgb('#dcf3f2'), step(.3, 1.1, v[:, 2] + v[:, 0] * .4)), .004, gloss=.8, glow=.5)
                k.box(0, -.02, .7, .86, .03, .03, CREAM, .008).box(0, -.02, .36, .03, .03, .74, CREAM, .008).box(0, -.1, .3, .84, .16, .1, WOOD, .03)
                k.blooms([(-.36 + j * .12, -.12 - .03 * (j % 2), .43) for j in range(7)], .055)
            k.box(-.485, .0, 0, .1, .1, 1.18, CREAM, .03)
    k.turned(0, .1, 1.2, [(1.02, 0), (1.12, .04), (1.06, .1), (0, .12)], CREAM, 24)
    # Petals.
    for ring, (n, r, tip, z, q) in enumerate(((8, .74, .3, 1.34, 1.), (8, .5, .62, 1.5, .82))):
        for i in range(n):
            a = TAU * (i + ring * .5) / n
            with k.at(math.cos(a) * r, .1 + math.sin(a) * r, z + .1, a - PI / 2, tip=tip):
                k.ball(0, 0, 0, (.32 * q, .44 * q, .1), rgb('#ffffff') * (1 - .04 * ring), 14, tint=True)
    k.ball(0, .1, 1.72, (.33, .33, .22), BUTTER, 18)
    for i in range(12):
        k.ball(math.cos(i * 2.4) * .2 * (i / 12) ** .5 * 1.3, .1 + math.sin(i * 2.4) * .2 * (i / 12) ** .5 * 1.3, 1.92 - .05 * i / 12, .03, '#f0b765', 6)
    for i, (x, y, c) in enumerate(((-.62, -1.08, PINK), (-.92, -.82, BUTTER), (.62, -1.08, LAV), (.95, -.85, '#ffffff'), (-.9, -1.18, BERRY))):  # buckets
        k.turned(x, y, 0, [(.085, 0), (.12, .2), (.13, .21), (.11, .21), (.1, .16)], ('#c8dbe4', '#f3d9c0')[i % 2], 12)
        k.blooms([(x + .07 * math.cos(j * 1.3), y + .07 * math.sin(j * 1.3), .3 + .04 * (j % 3)) for j in range(6)], .05, (c, c, '#ffffff'))
    with k.at(.44, -.8, 0):
        k.sign(0, 0, 1.24, bloom, r=.12)
    return k


def stationer():
    """A tall thin house with a pencil for a tower."""
    k = Kit(24)
    k.box(0, .1, -.3, 2.15, 1.7, .4, STONE, .07).box(-.2, .1, .08, 1.55, 1.42, 1.95, '#e9f3f7', .07, split=2)
    for i in range(8):  # ruled like a notebook
        k.box(-.2, -.612, .3 + i * .21, 1.5, .012, .014, '#bcd9ea', .004)
    k.box(-.86, -.612, .12, .014, .014, 1.86, '#f3aab4', .005)
    k.gable(-.2, .1, 2.02, 1.55, 1.42, .85, TINT, .16, 5, '#e9f3f7', CREAM, .06, .1, .2)
    # The pencil.
    k.turned(.86, -.22, -.1, [(.33, 0), (.33, .3)], PINK, 12).turned(.86, -.22, .2, [(.345, 0), (.36, .03), (.345, .06), (.36, .09), (.345, .12)], '#dfe6ea', 18, gloss=.4)
    for i in range(6):
        a = i * TAU / 6 + .3
        with k.at(.86 + math.cos(a) * .285, -.22 + math.sin(a) * .285, .32, a + PI / 2):
            k.box(0, 0, 0, .335, .06, 2.0, rgb(BUTTER) * (.94 + .09 * (i % 2)), .02)
    k.turned(.86, -.22, 2.3, [(.345, 0), (.2, .38), (.115, .6)], '#f6deb8', 18).turned(.86, -.22, 2.9, [(.115, 0), (.05, .18), (.0, .26)], '#6d6272', 14)
    with k.at(.86, -.22 - .3, 0):
        round_window(k, 0, 1.55, .13, CREAM, -.02), round_window(k, 0, .95, .13, CREAM, -.02)
    with k.at(-.2, -.612, 0):
        k.door(-.34, .5, .9, '#7fb7d6', CREAM)
        k.window(.3, .4, .5, .54, CREAM, None, True)
        k.window(-.34, 1.24, .38, .5), k.window(.3, 1.24, .38, .5)
        k.awning(-.02, 1.12, 1.4, .3, .12, y=-.0)
        k.sign(-.88, 0, 1.42, pencil, r=.13)
    with k.at(-.975, .1, 0, -PI / 2):
        k.window(-.3, .4, .38, .5), k.window(.3, .4, .38, .5), k.window(0, 1.24, .38, .5)
    with k.at(-.2, .81, 0, PI):
        k.window(-.35, .4, .38, .5), k.window(.35, .4, .38, .5), k.window(0, 1.24, .38, .5)
    for i, c in enumerate((LAV, '#fffaf0', MINT, PINK)):  # a stack of notebooks to sit on
        with k.at(-1.05, -.98, i * .075, .3 * math.sin(i * 2)):
            k.box(0, 0, 0, .4, .3, .07, c, .015)
    return k.bush(1.18, .55, .24).pot(.32, -1.02, bloom=LAV)


def bookshop():
    """An open book for a roof, and shelves on the street."""
    k = Kit(25)
    k.box(0, .1, -.3, 2.4, 1.75, .4, STONE, .07).box(0, .1, .08, 2.1, 1.45, 1.35, '#f7e3cb', .07, split=2)
    # Books hold up both corners.
    for g in (1, -1):
        for i, c in enumerate((BERRY, '#8fb8dc', BUTTER, '#9cc9a4', LAV, PEACH, '#c98f7a')):
            with k.at(g * .98, -.66, .08 + i * .19, .1 * math.sin(i * 2.3 + g)):
                k.box(0, 0, 0, .36, .3, .18, c, .025).box(0, .015, .025, .34, .3, .13, '#fffaf0', .01)
    fold = lambda x: .52 * np.exp(-((np.abs(x) - .62) / .55) ** 2) + .1
    for g in (1, -1):
        for layer, (c, up, w) in enumerate(((TINT, 0, 1.36), ('#fffaf0', .07, 1.28), ('#fff6e6', .13, 1.27), ('#fffdf6', .19, 1.25))):
            x = np.linspace(0, w, fine(13, 6))
            zz = fold(x) + up
            v = np.concatenate([np.stack([g * x, np.full_like(x, y), zz + d], 1) for y in (-.82 + layer * .02, 1.02 - layer * .02) for d in (0, -.075)])
            n = len(x)
            slope_ = np.gradient(zz, x)
            up_ = unit(np.stack([-slope_ * g, np.zeros(n), np.ones(n)], 1))
            f, vs, ns = [], [], []
            for (r0, r1, nor) in ((0, 2, up_), (1, 3, -up_), (0, 1, np.tile([0, -1., 0], (n, 1))), (2, 3, np.tile([0, 1., 0], (n, 1)))):
                b = len(vs) * 2 * n
                vs.append(np.concatenate([v[r0 * n:(r0 + 1) * n], v[r1 * n:(r1 + 1) * n]]))
                ns.append(np.concatenate([nor, nor]))
                f += [t for i in range(n - 1) for t in ((b + i, b + i + 1, b + n + i + 1), (b + i, b + n + i + 1, b + n + i))]
            with k.at(0, 0, 1.42):
                k.put(np.concatenate(vs), f, np.concatenate(ns), rgb(c), tint=c == TINT)
                k.box(g * w, .1, float(zz[-1]) - .075, .03, 1.8 - layer * .04, .075, c, .012, tint=c == TINT)
    for i in range(6):  # lines of text
        for g in (1, -1):
            x = .3 + i * .15
            with k.at(g * x, .1, 1.42 + float(fold(np.array([x]))[0]) + .195, lean=g * math.atan(float(np.gradient(fold(np.array([x - .01, x, x + .01])), .01)[1]))  * -1):
                k.box(0, 0, 0, .03, 1.3 - .25 * (i % 3), .012, '#cdbfb4', .004)
    k.rod([(0, -.84, 1.62), (0, -.92, 1.5), (.02, -.93, 1.15)], .045, BERRY, 7, 1)
    with k.at(0, -.625, 0):
        k.door(0, .54, .96, '#8fae94', CREAM)
        for g in (1, -1):
            k.window(g * .56, .44, .4, .62, CREAM)
        k.sign(.44, 0, 1.36, tome, r=.13)
    for g, t in ((1, PI / 2), (-1, -PI / 2)):
        with k.at(g * 1.05, .1, 0, t):
            k.window(-.32, .44, .4, .6), k.window(.32, .44, .4, .6)
    with k.at(0, .825, 0, PI):
        k.window(-.5, .44, .4, .6), k.window(.5, .44, .4, .6)
    with k.at(.62, -1.06, 0):  # the bargain shelf
        k.box(0, 0, 0, .62, .24, .06, WOOD, .02).box(0, .1, 0, .62, .04, .5, WOOD, .015)
        for i in range(8):
            k.box(-.25 + i * .07, -.0, .06, .055, .16, .2 + .05 * math.sin(i * 2.1), (BERRY, BLUE, BUTTER, MINT, LAV)[i % 5], .012)
    return k.pot(-.68, -1.02, bloom='#ffffff').bush(-1.3, .1, .22, flowers=PINK)


def parlour():
    """A waffle cone that landed upside down, with a scoop on top."""
    k = Kit(26)
    k.turned(0, .1, -.3, [(1.15, 0), (1.12, .36), (0, .37)], STONE, 24)
    waffle = lambda v: mix(rgb('#f5cf98') * np.ones_like(v), rgb('#dea867'), ((np.abs(np.sin(np.arctan2(v[:, 1], v[:, 0]) * 8 + v[:, 2] * 5)) < .16) | (np.abs(np.sin(np.arctan2(v[:, 1], v[:, 0]) * 8 - v[:, 2] * 5)) < .16)) * 1.)
    k.turned(0, .1, .05, [(1.0, 0)] + [(1.0 - .1 * z, z) for z in np.linspace(.02, 1.1, fine(24, 5))], waffle, 72)
    k.turned(0, .1, 1.12, [(.9, 0), (1.02, .02), (1.05, .1), (.98, .16), (0, .17)], '#fff3dc', 28)
    for i in range(12):  # what drips over the edge
        a = i * TAU / 12
        k.ball(math.cos(a) * .92, .1 + math.sin(a) * .92, 1.24, (.27, .27, .15 + .1 * (.5 + .5 * math.sin(i * 2.7))), TINT, 12, tint=True)
    k.ball(0, .1, 1.35, (.98, .98, .72), TINT, 28, tint=True).ball(.1, .05, 1.92, (.6, .6, .46), '#fff4e0', 22)
    for i in range(16):  # sprinkles
        a, q = i * 2.4, .35 + .55 * ((i * .618) % 1)
        with k.at(math.cos(a) * .98 * math.sin(q * 1.3), .1 + math.sin(a) * .98 * math.sin(q * 1.3), 1.35 + .72 * math.cos(q * 1.3), a, lean=1.2):
            k.ball(0, 0, 0, (.07, .024, .024), (BERRY, BLUE, BUTTER, '#ffffff', MINT)[i % 5], 6)
    k.ball(.1, .05, 2.48, .14, '#e8697a', 14, gloss=.6).rod([(.1, .05, 2.58), (.16, .02, 2.78), (.27, 0, 2.86)], .014, '#7a9a5a', 5, 1)
    with k.at(-.4, .1, 2.1, lean=-.35):  # a wafer
        k.rod([(0, 0, 0), (0, 0, .7)], .075, '#e3b173', 10, 1)
    with k.at(0, -.9, 0):
        k.box(0, .05, .0, 1.0, .2, 1.05, '#fffaf0', .09)
        with k.at(0, -.05, .42):
            k.window(0, 0, .76, .5, CREAM, cross=False)
            k.box(0, -.1, -.07, .92, .26, .06, WOOD, .02)
            for i, c in enumerate((PINK, '#fff4e0', MINT)):
                with k.at(-.24 + i * .24, -.12, .1):
                    k.turned(0, 0, -.1, [(.01, 0), (.045, .11)], '#e8b878', 8).ball(0, 0, .04, .055, c, 9)
        k.awning(0, 1.08, 1.06, .36, .14, y=-.05)
        k.sign(.68, .05, 1.12, scoop, r=.12)
    for a in (1.5, -1.5, PI):
        with k.at(math.sin(a) * .95, .1 - math.cos(a) * .95, 0, a, tip=0):
            k.window(0, .42, .4, .5)
    k.box(-.95, -.98, 0, .56, .2, .05, '#ffffff', .02)
    with k.at(-.95, -.98, 0):
        k.box(0, 0, .14, .56, .2, .05, PINK, .02)
        for g in (1, -1):
            k.box(g * .2, 0, 0, .06, .18, .16, '#ffffff', .02)
    return k.pot(.92, -1.0, bloom=BERRY)


def greenhouse():
    """A glass arch full of green."""
    k = Kit(27)
    L, R = 1.12, .8
    k.box(0, .1, -.3, 2.5, 1.85, .4, STONE, .07).box(0, .1, .08, 2.24, 1.62, .3, BRICK, .04)
    sky = lambda v: mix(rgb('#b9e2e4') * np.ones_like(v), rgb('#e6f6ee'), step(.3, 1.2, v[:, 2]))
    ribs = np.linspace(-L, L, 6)
    arc = [(-R * math.cos(q), .36 + .3 + R * .95 * math.sin(q)) for q in np.linspace(0, PI, 15)]
    prof = [(-R, .36)] + arc + [(R, .36)]
    pts = np.array([np.array(prof)[0]] + [np.array(prof)[j] + (np.array(prof)[j + 1] - np.array(prof)[j]) * q for j in range(len(prof) - 1) for q in (.5, 1.)])
    t = unit(np.gradient(pts, axis=0))
    xs = np.linspace(-L, L, fine(31, 11))
    v = np.stack([np.repeat(xs, len(pts)), np.tile(pts[:, 0] + .1, len(xs)), np.tile(pts[:, 1], len(xs))], 1)
    nor = np.tile(np.stack([np.zeros(len(pts)), -t[:, 1], t[:, 0]], 1), (len(xs), 1))
    m = len(pts)
    f = [q for i in range(len(xs) - 1) for j in range(m - 1) for q in ((i * m + j, i * m + j + 1, i * m + m + j + 1), (i * m + j, i * m + m + j + 1, i * m + m + j))]

    def through(v):  # what grows inside, seen through the glass
        x, y, z = v.T
        tall = .72 + .2 * np.sin(x * 5.1 + 1) + .14 * np.sin(x * 11.3) + .1 * np.sin(y * 9)
        c = mix(sky(v), rgb('#9fd09a') * (1 + .12 * np.sin(x * 17 + z * 13))[:, None], step(.08, -.08, z - tall) * .85)
        dots = (np.sin(x * 16.7 + 2) * np.sin(z * 15.1 + x * 4) > .72) & (z < tall)
        return np.where(dots[:, None], rgb('#f8c3cd'), c)
    k.put(v, f, nor, through(v), gloss=.85, glow=.45)
    for g in (1, -1):
        with k.at(g * L, .1, 0, g * PI / 2):
            o = [(a * -g * -1, b) for a, b in prof]
            k.plate(o, .02, lambda v: through(np.stack([v[:, 0] + g * 3, v[:, 1], v[:, 2]], 1)), .004, gloss=.85, glow=.45)
    for x in ribs:
        k.rod([(x, a + .1, b) for a, b in prof], .035, '#fffdf6', 7, 0)
    for j in (2, 5, 8, 11, 14):
        k.rod([(-L, prof[j][0] + .1, prof[j][1]), (L, prof[j][0] + .1, prof[j][1])], .022, '#fffdf6', 6, 0)
    k.rod([(-L - .04, .1, 1.44), (L + .04, .1, 1.44)], .055, TINT, 8, 1, tint=True)
    for x in np.linspace(-1, 1, 7):
        k.ball(x, .1, 1.53, .04, TINT, 7, tint=True)
    for g, t in ((1, PI / 2), (-1, -PI / 2)):
        with k.at(g * L, .1, 0, t):
            for q in (-.42, .42):
                k.box(q, 0, .36, .03, .03, .82, '#fffdf6', .01)
            k.box(0, 0, .72, 1.5, .03, .03, '#fffdf6', .01)
    with k.at(0, -.72, 0):
        k.box(0, -.1, 0, .82, .28, 1.05, '#fffdf6', .05)
        with k.at(0, -.24, 0):
            k.door(0, .5, .86, TINT, CREAM)
        with k.at(0, .08, 1.02):
            k.ball(0, -.14, .0, (.46, .22, .22), TINT, 16, tint=True)
        k.sign(.5, 0, .98, leafy_icon, r=.12)
    for i, x in enumerate((-1.0, -.72, .8, 1.08)):
        k.pot(x, -1.02 - .05 * (i % 2), (BRICK, '#f6d9c0')[i % 2], .085, (PINK, '#ffffff', BUTTER, LAV)[i])
    return k.bush(1.38, .5, .2).bush(-1.38, .4, .22, flowers='#ffffff')


SHOPS = {'cafe': cafe, 'bakery': bakery, 'florist': florist, 'stationer': stationer, 'bookshop': bookshop, 'parlour': parlour, 'greenhouse': greenhouse}
