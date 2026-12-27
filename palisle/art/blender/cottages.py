"""Neighbours' houses, two shapes for each size, and the small places between them."""
from kit import *
from homes import bamboo, chimney, round_window

WALLS = ('#fff3df', '#fdeadb', '#f3f1e2', '#fff0e6')


def mushroom():
    k = Kit(41)
    k.turned(0, 0, -.35, [(1.0, 0), (.95, .4), (0, .41)], STONE, 20)
    k.turned(0, 0, .04, [(.8, 0), (.76, .3), (.7, .7), (.74, .95), (0, .96)], '#fff3df', 24)
    k.dome(0, 0, .86, 1.16, .98, TINT, 5, .26)
    k.turned(0, 0, .8, [(.66, .02), (1.05, .06), (1.17, .1), (1.13, .04), (.7, -.02)], '#f6e2cd', 26)
    for i in range(9):
        a, q = i * 2.4 + .4, .35 + .75 * ((i * .618) % 1)
        k.ball(math.cos(a) * 1.19 * math.sin(q), math.sin(a) * 1.19 * math.sin(q), .86 + 1.01 * math.cos(q), (.11, .11, .09), '#fffaf0', 10)
    with k.at(0, -.76, 0):
        k.door(0, .46, .74, '#c98f6b', CREAM)
    for a in (1.1, -1.1, 2.4, -2.4):
        with k.at(math.sin(a) * .735, -math.cos(a) * .735, 0, a):
            round_window(k, 0, .56, .14, CREAM, -.02)
    return k.bush(.98, -.45, .2, flowers=PINK).pot(-.55, -1.0, bloom=BUTTER).turned(.52, .3, 1.6, [(.1, 0), (.1, .36), (.14, .37), (.14, .42), (0, .42)], BRICK, 10)


def cottage():
    k = Kit(42)
    k.box(0, 0, -.35, 1.95, 1.55, .43, STONE, .07).box(0, 0, .06, 1.7, 1.3, .92, '#fdeadb', .07)
    k.gable(0, 0, .96, 1.75, 1.36, .95, TINT, .2, 5, '#fdeadb', CREAM, .1, .14, .22)
    with k.at(0, -.65, 0):
        k.door(-.38, .46, .76, '#8fbfa6', CREAM)
        k.window(.36, .36, .46, .46, CREAM, '#8fbfa6', True)
    with k.at(-.38, -.72, .88):
        k.skin(lambda u, t: np.stack([(u - .5) * .8, -t * .36 + .1, .18 - t * .24], 1), 2, 4, TINT)
    for g in (1, -1):
        with k.at(g * .85, 0, 0, g * PI / 2):
            k.window(0, .36, .4, .46, CREAM), round_window(k, 0, 1.3, .13)
    with k.at(0, .65, 0, PI):
        k.window(0, .36, .44, .46)
    chimney(k, .52, .28, 1.3, .8, .22)
    k.bush(-1.1, -.4, .2, flowers='#ffffff').bush(1.12, .35, .22).pot(.0, -.95, bloom=PINK)
    return k.fence([(-1.2, -.95), (-.75, -1.15)]).fence([(.35, -1.15), (1.2, -1.0)])


def twostorey():
    """A wide ground floor and a smaller one above, with a balcony."""
    k = Kit(43)
    k.box(0, 0, -.35, 2.15, 1.75, .43, STONE, .07).box(0, 0, .06, 1.9, 1.5, .98, '#fff3df', .07).box(.3, .1, 1.0, 1.24, 1.25, .92, '#fbe0cc', .07)
    k.box(-.62, 0, 1.0, .72, 1.55, .08, CREAM, .03)
    for i in range(8):
        k.box(-.93, -.7 + i * .2, 1.06, .035, .035, .26, '#fffaf0', .01)
    for i in range(4):
        k.box(-.9 + i * .17, -.74, 1.06, .035, .035, .26, '#fffaf0', .01)
    k.box(-.93, 0, 1.31, .05, 1.52, .04, '#fffaf0', .015).box(-.63, -.74, 1.31, .62, .05, .04, '#fffaf0', .015)
    k.gable(.3, .1, 1.92, 1.28, 1.32, .85, TINT, .18, 5, '#fbe0cc', CREAM, .1, .13, .22)
    with k.at(0, -.75, 0):
        k.door(-.5, .48, .8, '#d9939c', CREAM), k.window(.3, .38, .62, .48, CREAM, None, True)
        k.awning(.3, 1.0, .86, .28, .12)
    with k.at(.3, -.525, 0):
        k.window(0, 1.2, .5, .5, CREAM, '#a3c4dc', True), round_window(k, 0, 2.3, .12)
    with k.at(-.32, .1, 0, -PI / 2):
        k.window(0, 1.1, .4, .6, CREAM)
    with k.at(.95, 0, 0, PI / 2):
        k.window(-.35, .38, .4, .48), k.window(.35, .38, .4, .48)
    with k.at(.92, .1, 0, PI / 2):
        k.window(0, 1.2, .42, .5, box=True)
    with k.at(0, .75, 0, PI):
        k.window(-.4, .38, .4, .48), k.window(.4, .38, .4, .48)
    chimney(k, .66, .4, 2.2, .72, .22)
    return k.bush(1.2, -.55, .22, flowers=PINK).bush(-1.18, .3, .24).pot(-.98, -1.02, bloom=LAV)


def teapot():
    """A round house with a spout, a handle and a lid."""
    k = Kit(44)
    k.turned(0, 0, -.35, [(1.05, 0), (1.02, .4), (0, .41)], STONE, 22)
    body = [(.72, 0), (.86, .1), (1.02, .45), (1.05, .75), (.98, 1.1), (.78, 1.42), (.62, 1.52)]
    k.turned(0, 0, .04, body, lambda v: np.where((v[:, 2:3] > .92) & (v[:, 2:3] < 1.06), rgb('#f6b9c3'), rgb('#f7f3ea')), 32, gloss=.12)
    k.cone(0, 0, 1.5, .86, .82, TINT, 4, .24, .1, None).ball(0, 0, 2.36, .13, BUTTER, 12, gloss=.3)
    k.rod([(.86, .12, .55), (1.18, .12, .72), (1.3, .12, 1.12), (1.5, .12, 1.36)], [.2, .16, .12, .1], '#f7f3ea', 12, 0)
    k.turned(1.51, .12, 1.32, [(.08, 0), (.135, .06), (.1, .06), (0, .02)], '#f6b9c3', 12)
    k.rod([(-.86, .12, 1.28), (-1.28, .12, 1.28), (-1.42, .12, .95), (-1.28, .12, .6), (-.92, .12, .5)], .085, '#f6b9c3', 9, 1)
    with k.at(0, -.98, 0):
        k.door(0, .5, .8, '#9cb9d8', CREAM, y=.08)
    for a in (.78, -.78, 2.5, -2.5):
        with k.at(math.sin(a) * 1.02, -math.cos(a) * 1.02, 0, a):
            round_window(k, 0, .72, .19, CREAM, -.02)
    for i in range(3):
        k.ball(1.62 + .05 * i, .12, 1.58 + i * .16, .06 + .03 * i, '#ffffff', 8)
    return k.pot(.52, -1.08, bloom=PINK).bush(-1.05, -.6, .2, flowers=BUTTER)


def manor():
    """An L-shaped house around a corner tower."""
    k = Kit(45)
    k.box(.1, 0, -.35, 2.4, 1.95, .43, STONE, .07).box(.3, .18, .06, 1.75, 1.25, 1.62, '#f3f1e2', .07, split=2).box(.72, -.5, .06, .92, .8, 1.35, '#f3f1e2', .06)
    k.gable(.3, .18, 1.66, 1.8, 1.3, .95, TINT, .18, 5, '#f3f1e2', CREAM, .1, .14, .22)
    with k.at(.72, -.42, 1.4, PI / 2):
        k.gable(0, 0, 0, .98, .95, .68, TINT, .13, 4, '#f3f1e2', CREAM, .06, .1, .2)
    k.turned(-.62, -.42, 0, [(.62, 0), (.6, .1), (.58, 2.0), (.68, 2.1), (.66, 2.16), (0, 2.16)], '#fff3df', 24)
    k.cone(-.62, -.42, 2.14, .84, 1.25, TINT, 6, .22)
    for a, z in ((0, 1.3), (.75, .55), (-.9, .55), (-1.7, 1.3)):
        with k.at(-.62 + math.sin(a) * .58, -.42 - math.cos(a) * .58, 0, a):
            k.window(0, z, .32, .5, CREAM, None, z > 1)
    with k.at(-.62, -1.0, 0):
        k.door(0, .44, .78, '#7faec2', CREAM)
    with k.at(.72, -.9, 0):
        k.window(0, .38, .5, .5, CREAM, '#7faec2', True), k.window(0, 1.14, .34, .42)
    with k.at(1.175, 0, 0, PI / 2):
        k.window(-.0, .4, .42, .5, CREAM, '#7faec2'), k.window(.3, 1.08, .36, .42)
    with k.at(.3, .805, 0, PI):
        k.window(-.45, .4, .4, .5), k.window(.45, .4, .4, .5), k.window(0, 1.1, .4, .42)
    chimney(k, .85, .5, 2.0, .78, .23)
    return k.bush(1.35, -.95, .2, flowers=PINK).bush(-1.28, .35, .24).pot(-.1, -1.12, bloom='#ffffff')


def barn():
    """A round-shouldered barn turned into a home."""
    k = Kit(46)
    red = '#f1a79c'
    k.box(0, 0, -.35, 2.0, 2.0, .43, STONE, .07).box(0, 0, .06, 1.75, 1.8, 1.0, red, .06, split=2)
    for x in np.linspace(-.7, .7, 7):
        k.box(x, -.905, .12, .014, .014, .9, rgb(red) * .86, .004)
    for g in (1, -1):
        k.skin(lambda u, t: np.stack([g * 1.02 * np.sin(np.clip(t, 0, 1.05) * PI / 2) ** .85, (u - .5) * 2.16, 1.04 + 1.14 * np.maximum(np.cos(np.clip(t, 0, 1) * PI / 2), 0) ** .8 - np.maximum(t - 1, 0) * .5], 1), 6, 9, TINT)
    q = np.linspace(-PI / 2, PI / 2, 15)
    o = [(.96 * np.sign(math.sin(a)) * abs(math.sin(a)) ** .85, 1.02 + 1.1 * max(0, math.cos(a)) ** .8) for a in q]
    for t in (0, PI):
        with k.at(0, 0, 0, t):
            with k.at(0, -.88, 0):
                k.plate(o, .03, red, .01)
            k.rod([(a * 1.07, -1.08, 1.02 + (b - 1.02) * 1.06) for a, b in o], .04, CREAM, 7, 0)
    k.rod([(0, -1.1, 2.2), (0, 1.1, 2.2)], .045, CREAM, 8, 1)
    with k.at(0, -.91, 0):
        k.box(0, -.01, .02, .92, .04, .96, CREAM, .02)
        for g in (1, -1):
            k.box(g * .215, -.035, .05, .4, .035, .88, red, .015)
            for s_ in (1, -1):
                k.rod([(g * .215 - .17, -.06, .5 - s_ * .4), (g * .215 + .17, -.06, .5 + s_ * .4)], .018, CREAM, 5, 1)
        k.window(0, 1.32, .5, .5, CREAM, None, True), k.lamp(.6, 0, .82)
    for g in (1, -1):
        with k.at(g * .875, 0, 0, g * PI / 2):
            k.window(-.45, .4, .38, .44), k.window(.45, .4, .38, .44)
    with k.at(0, .91, 0, PI):
        k.window(0, .4, .5, .5), round_window(k, 0, 1.5, .18)
    for i, (x, y) in enumerate(((-1.1, -.85), (-1.22, -.5))):  # milk churns
        k.turned(x, y, 0, [(.1, 0), (.11, .22), (.07, .3), (.085, .33), (0, .33)], '#dfe6ea', 12, gloss=.4)
    k.rod([(1.02, -.62, .16), (1.42, -.62, .16)], .16, '#f3d98c', 12, 1)
    return k.bush(1.2, .5, .22).bush(-1.18, .5, .2, flowers='#ffffff')


def townhouse():
    """Tall, with stepped ends and a bay window."""
    k = Kit(47)
    k.box(0, 0, -.35, 2.0, 1.85, .43, STONE, .07).box(0, 0, .06, 1.65, 1.5, 2.35, '#fff0e6', .06, split=2)
    k.box(0, 0, .06, 1.7, 1.55, .3, '#f1c8b2', .05).box(0, 0, 1.2, 1.72, 1.57, .07, CREAM, .025)
    with k.at(0, 0, 2.4, PI / 2):
        k.gable(0, 0, 0, 1.42, 1.65, 1.05, TINT, .12, 6, '#fff0e6', CREAM, .05, .02, .2)
    for t in (0, PI):  # steps
        with k.at(0, 0, 0, t):
            for i in range(5):
                w = 1.86 - i * .38
                k.box(0, -.77, 2.3 + i * .27, w, .15, .3, '#fff0e6', .03).box(0, -.77, 2.58 + i * .27, w + .05, .19, .05, CREAM, .018)
    k.ball(0, -.77, 3.78, .09, BUTTER, 10).ball(0, .77, 3.78, .09, BUTTER, 10)
    with k.at(0, -.75, 0):
        k.door(-.4, .48, .84, '#7aa7c7', CREAM), k.window(.36, .4, .46, .56, CREAM, None, True)
        k.window(-.42, 1.44, .38, .54, CREAM, '#e8a0a6')
        with k.at(.36, 0, 0):  # the bay
            k.turned(0, 0, 1.22, [(.06, -.22), (.4, .06), (.4, .8), (.43, .86), (0, 1.02)], CREAM, 12)
            for a in (-.8, 0, .8):
                with k.at(math.sin(a) * .39, -math.cos(a) * .39, 0, a):
                    k.window(0, 1.42, .26, .5, CREAM, cross=False)
        round_window(k, 0, 2.75, .2, CREAM, -.12)
    for g in (1, -1):
        with k.at(g * .825, 0, 0, g * PI / 2):
            for z in (.4, 1.44):
                k.window(-.38, z, .36, .54), k.window(.38, z, .36, .54)
    with k.at(0, .75, 0, PI):
        for z in (.4, 1.44):
            k.window(-.38, z, .36, .54), k.window(.38, z, .36, .54)
    chimney(k, .5, .25, 2.75, .85, .22)
    return k.bush(1.08, -.7, .2, flowers=BERRY).pot(-.95, -1.0, bloom=PINK).pot(.02, -1.06, bloom=BUTTER)


def turret():
    """A round tower house with a crooked hat."""
    k = Kit(48)
    k.turned(0, 0, -.35, [(1.12, 0), (1.08, .42), (0, .43)], STONE, 24)
    k.turned(0, 0, .05, [(.92, 0), (.86, .2), (.8, 1.2), (.78, 1.75), (1.0, 1.95), (1.0, 2.55), (0, 2.56)], lambda v: np.where(v[:, 2:3] > 1.8, rgb('#fbe0cc'), rgb('#f3f1e2')), 30)
    for i in range(12):
        a = i * TAU / 12
        k.rod([(math.cos(a) * .8, math.sin(a) * .8, 1.7), (math.cos(a) * .97, math.sin(a) * .97, 1.98)], .035, WOOD, 6, 1).box(math.cos(a) * 1.0, math.sin(a) * 1.0, 2.0, .05, .05, .58, WOOD, .012)
    k.bent(0, 0, 2.58, 1.28, 1.75, TINT, (-.45, .1), 8, .23, .25)
    k.ball(-.46, .1, 4.36, .08, BUTTER, 9)
    with k.at(0, -.88, 0):
        k.door(0, .5, .86, '#b69ad0', CREAM, y=-.02)
    for a, z, y in ((.0, 1.12, .8), (1.0, .6, .83), (-1.0, .6, .83), (2.2, 1.1, .81), (-2.2, 1.1, .81)):
        with k.at(math.sin(a) * y, -math.cos(a) * y, 0, a):
            k.window(0, z, .32, .46, CREAM, None, z > 1)
    for a in (0, 1.05, -1.05, 2.1, -2.1, PI):
        with k.at(math.sin(a) * 1.0, -math.cos(a) * 1.0, 0, a):
            k.window(0, 2.12, .32, .38, CREAM)
    with k.at(.95, .35, 0):  # a small room on the side
        k.turned(0, 0, 0, [(.5, 0), (.48, .85), (0, .86)], '#fff3df', 18).dome(0, 0, .82, .62, .42, TINT, 3, .22)
        with k.at(.3, -.38, 0, .65):
            round_window(k, 0, .5, .12, CREAM, -.0)
    return k.bush(-1.15, .2, .24, flowers=LAV).pot(.55, -1.08, bloom='#ffffff')


COTTAGES = {'cot_1a': mushroom, 'cot_1b': cottage, 'cot_2a': twostorey, 'cot_2b': teapot, 'cot_3a': manor, 'cot_3b': barn, 'cot_4a': townhouse, 'cot_4b': turret}


# ---- between the houses
def well():
    k = Kit(61)
    for i in range(14):
        a = i * TAU / 14
        for j in range(2):
            with k.at(math.cos(a + j * .22) * .5, math.sin(a + j * .22) * .5, j * .2 - .05, a + j * .22 + PI / 2):
                k.box(0, 0, 0, .22, .18, .21, rgb(STONE) * (.94 + .05 * ((i + j) % 3)), .05)
    k.turned(0, 0, .2, [(.42, 0), (0, .001)], '#8fd0e0', 18, gloss=.8)
    for g in (1, -1):
        k.box(g * .5, 0, 0, .09, .09, 1.25, WOOD, .025)
    k.gable(0, 0, 1.2, 1.1, .82, .5, TINT, .08, 3, WOOD, CREAM, .05, .12, .2)
    k.rod([(-.55, 0, 1.0), (.55, 0, 1.0)], .04, OAK, 8, 1).rod([(0, 0, 1.0), (0, 0, .66)], .012, CREAM, 5, 1).turned(0, 0, .46, [(.08, 0), (.11, .18), (.09, .18), (.07, .04)], WOOD, 12)
    k.rod([(.6, 0, 1.0), (.68, 0, .9), (.76, 0, .9)], .02, OAK, 6, 1)
    return k.bush(-.75, .4, .2, flowers=PINK).pot(.62, -.55, bloom=BUTTER).ball(-.45, -.72, .02, (.16, .12, .06), STONE, 9)


def garden():
    k = Kit(62)
    for i, (x, y, c) in enumerate(((-.55, -.4, PINK), (.55, -.4, BUTTER), (-.55, .5, LAV), (.55, .5, '#ffffff'))):
        k.box(x, y, -.04, .82, .62, .16, '#c79a78', .07).box(x, y, .06, .7, .5, .09, '#9a7258', .04)
        k.blooms([(x - .26 + .13 * (j % 5), y - .15 + .15 * (j // 5) , .24 + .05 * ((j * 7) % 3)) for j in range(15)], .062, (c, c, c))
    k.turned(0, .05, 0, [(.2, 0), (.09, .08), (.07, .36), (.3, .44), (.33, .52), (.25, .5), (0, .47)], STONE, 18).turned(0, .05, .49, [(.27, 0), (0, .001)], '#8fd0e0', 16, gloss=.8)
    k.ball(.12, .0, .56, (.05, .035, .035), '#8fb8dc', 8).ball(.165, .0, .59, .026, '#8fb8dc', 7)
    return k


def picnic():
    k = Kit(63)
    n = 10
    for i in range(n):
        for j in range(n):
            k.box(-.7 + 1.4 * (i + .5) / n, -.6 + 1.2 * (j + .5) / n, .0, 1.4 / n + .004, 1.2 / n + .004, .035, (rgb('#fffaf3'), rgb('#f7b6bf'), rgb('#fbd8da'))[0 if (i + j) % 2 and i % 2 else 1 if i % 2 == 0 and j % 2 == 0 else 2], .004)
    with k.at(.3, .22, .03, .4):  # the basket
        k.box(0, 0, 0, .42, .28, .2, '#d9a56c', .05, taper=1.1).box(0, 0, .19, .47, .32, .05, '#e8bd86', .02).rod([(-.18, 0, .2), (-.13, 0, .42), (.13, 0, .42), (.18, 0, .2)], .022, '#c98f56', 6, 1)
        k.box(.06, -.1, .22, .2, .14, .035, '#f7b6bf', .015)
    k.turned(-.3, -.18, .035, [(.17, 0), (.2, .025), (.15, .02), (0, .015)], '#ffffff', 18)
    for i, c in enumerate(('#f08d83', '#f6c667', '#a8d58f')):
        k.ball(-.36 + .11 * i, -.2 + .05 * (i % 2), .1, .058, c, 10)
    k.turned(.1, -.3, .035, [(.05, 0), (.06, .12), (.045, .12)], BLUE, 12, gloss=.3).turned(-.05, .3, .035, [(.1, 0), (.12, .14), (.13, .2), (.06, .24), (.03, .27), (0, .28)], '#f8e3b2', 14)
    k.ball(-.45, .3, .1, (.17, .14, .085), LAV, 12).ball(.52, -.32, .1, (.15, .16, .08), MINT, 12)
    k.rod([(-.78, .78, 0), (-.72, .62, 1.3)], .025, WOOD, 6, 1)
    with k.at(-.72, .62, 1.12, tip=.12):
        k.skin(lambda u, t: np.stack([np.cos(u * TAU) * t * .86, np.sin(u * TAU) * t * .86, .4 * (1 - t ** 1.7)], 1), 4, lambda t: 10, lambda t: rgb('#ffffff'), .25, .012, shade=.03, tint=True)
    return k.bush(.95, .75, .2, flowers=PINK)


def laundry():
    k = Kit(64)
    for g in (1, -1):
        k.rod([(g * .9, 0, 0), (g * .9, 0, 1.0)], .035, WOOD, 7, 1).rod([(g * .9, -.2, .92), (g * .9, .2, .92)], .026, WOOD, 6, 1)
    for y in (-.16, .16):
        k.rod([(x, y, .92 - .1 * math.sin((x + .9) / 1.8 * PI)) for x in np.linspace(-.9, .9, 9)], .01, CREAM, 5, 1)
    for i, (x, w, h, c, y) in enumerate(((-.55, .36, .5, '#ffffff', -.16), (-.12, .3, .3, PINK, -.16), (.26, .3, .42, BLUE, -.16), (.6, .24, .26, BUTTER, -.16), (-.3, .5, .46, LAV, .16), (.35, .42, .36, MINT, .16))):
        top = .91 - .1 * math.sin((x + .9) / 1.8 * PI)
        q = np.linspace(-.5, .5, 7)
        zz = np.linspace(0, 1, 4)
        v = np.array([(x + a * w, y + .035 * math.sin(a * 9 + i) * b, top - h * b) for b in zz for a in q])
        f = [t for r in range(3) for j in range(6) for t in ((r * 7 + j, r * 7 + j + 1, r * 7 + j + 8), (r * 7 + j, r * 7 + j + 8, r * 7 + j + 7))]
        for s_ in (1, -1):
            k.put(v + A(0, s_ * .006, 0), f, np.tile([0., s_, .1], (len(v), 1)), rgb(c))
        for a in (-.4, .4):
            k.box(x + a * w, y, top - .03, .025, .03, .06, WOOD, .008)
    k.turned(.2, -.62, 0, [(.18, 0), (.24, .2), (.21, .2), (.17, .06)], '#e8bd86', 16).ball(.16, -.62, .17, (.14, .13, .09), '#ffffff', 10).ball(.29, -.6, .18, (.09, .1, .07), PINK, 9)
    return k.bush(-.95, .45, .18, flowers='#ffffff')


def vegetables():
    k = Kit(65)
    for r in range(3):
        y = -.55 + r * .5
        k.box(0, y, -.04, 1.7, .36, .15, '#a9785a', .07)
        for i in range(6):
            x = -.7 + i * .28
            if r == 0:
                k.ball(x, y, .12, (.1, .1, .08), '#a8d58f', 10)
                for j in range(5):
                    k.ball(x + .07 * math.cos(j * 1.26), y + .07 * math.sin(j * 1.26), .13, (.065, .065, .05), rgb('#bfe3a0') * (.95 + .05 * (j % 2)), 7)
            elif r == 1:
                k.ball(x, y, .13, (.05, .05, .07), '#f6a05c', 7)
                for j in range(3):
                    k.ball(x + .03 * math.cos(j * 2.1), y + .03 * math.sin(j * 2.1), .25, (.02, .02, .08), LEAF, 6)
            else:
                k.rod([(x, y, .05), (x, y, .62)], .014, WOOD, 5, 1).ball(x, y, .32, (.09, .08, .24), LEAF, 9)
                for j in range(4):
                    k.ball(x + .085 * math.cos(j * 2 + i), y + .085 * math.sin(j * 2 + i), .2 + .1 * j, .04, '#ef7f78', 7)
    with k.at(.62, .78, 0):  # a small scarecrow bear
        k.rod([(0, 0, 0), (0, 0, .62)], .025, WOOD, 6, 1).rod([(-.24, 0, .5), (.24, 0, .5)], .02, WOOD, 6, 1).ball(0, 0, .48, (.14, .1, .15), BLUE, 10).ball(0, 0, .74, (.13, .12, .12), '#f0c792', 12)
        k.turned(0, 0, .8, [(.2, 0), (.2, .02), (.11, .03), (.09, .13), (0, .14)], '#f3d98c', 14)
    return k.fence([(-1.05, -.85), (-1.05, 1.0), (.3, 1.05)], '#fffaf0', .22)


def gazebo():
    k = Kit(66)
    k.turned(0, 0, -.3, [(1.12, 0), (1.1, .36), (1.0, .42), (0, .43)], STONE, 24).turned(0, 0, .12, [(.98, 0), (0, .02)], '#f3d3a4', 24)
    for i in range(6):
        a = -PI / 2 + (i + .5) * TAU / 6
        x, y = math.cos(a) * .86, math.sin(a) * .86
        k.turned(x, y, .12, [(.075, 0), (.05, .06), (.045, .9), (.075, 1.0), (.09, 1.06)], '#fffaf0', 10)
        b = a + TAU / 6
        if i != 5:
            p, q = np.array([x, y]), np.array([math.cos(b) * .86, math.sin(b) * .86])
            k.rod([(*p, .48), (*q, .48)], .022, '#fffaf0', 6, 1)
            for j in range(1, 6):
                m = p + (q - p) * j / 6
                k.box(m[0], m[1], .14, .03, .03, .34, '#fffaf0', .01)
            m = (p + q) / 2 * .86
            with k.at(m[0], m[1], .14, math.atan2(q[1] - p[1], q[0] - p[0])):
                k.box(0, 0, 0, .62, .2, .16, WOOD, .03)
    k.turned(0, 0, 1.14, [(.95, 0), (1.0, .03), (.95, .08)], CREAM, 24)
    k.cone(0, 0, 1.2, 1.2, .8, TINT, 5, .24, .3).turned(0, 0, .14, [(.16, 0), (.04, .03), (.035, .3), (.26, .32), (.26, .35), (0, .35)], '#fffaf0', 16)
    k.turned(.03, 0, .49, [(.05, 0), (.075, .04), (.07, .1), (0, .11)], BLUE, 12, gloss=.4)
    return k.lamp(0, 0, 1.0).pot(.62, -1.05, bloom=PINK).pot(-.62, -1.05, bloom='#ffffff')


def orchard():
    k = Kit(67)
    for i, (x, y, r) in enumerate(((-.55, .35, .5), (.55, .45, .46), (.05, -.45, .44))):
        k.rod([(x, y, -.1), (x + .03, y, .4), (x, y, .75)], [.1, .07, .06], WOOD, 8, 0)
        k.leafy(x, y, 1.02, r, ('#9fd38a', '#a9d98f', '#94cc86')[i])
        ways = [(math.cos(j * 2.4) * math.sin(q), math.sin(j * 2.4) * math.sin(q), math.cos(q)) for j in range(10) for q in [.9 + .9 * ((j * .618) % 1)]]
        for p in k.around((x, y, 1.0), ways, 1.):
            k.ball(*p, .055, '#f27f78', 8)
    k.box(-.75, -.6, 0, .4, .3, .2, WOOD, .03)
    for j in range(6):
        k.ball(-.87 + .12 * (j % 3), -.66 + .13 * (j // 3), .22, .06, '#f27f78', 8)
    with k.at(.72, -.35, 0, .3, tip=-.18):
        for g in (1, -1):
            k.rod([(g * .1, 0, 0), (g * .08, 0, .8)], .018, WOOD, 5, 1)
        for i in range(4):
            k.rod([(-.1, 0, .14 + i * .17), (.1, 0, .14 + i * .17)], .013, WOOD, 5, 1)
    return k


def pen():
    k = Kit(68)
    for i, (x, y, t) in enumerate(((-.35, .2, .5), (.4, .3, -.7), (.05, -.35, 2.6))):
        with k.at(x, y, 0, t, .95):
            for j in range(9):
                a = j * 2.4
                k.ball(.17 * math.cos(a) * (j % 3) / 2, .2 * math.sin(a), .3 + .07 * math.cos(j * 1.9), (.15, .16, .14), '#fffaf3', 9)
            for g in (1, -1):
                for h in (1, -1):
                    k.rod([(g * .1, h * .13, 0), (g * .1, h * .13, .2)], .032, '#8b7680', 6, 1)
                k.ball(g * .13, -.33, .4, (.06, .03, .03), '#f3d9cf', 7)
                k.ball(g * .045, -.435, .42, .014, '#3d3038', 5)
            k.ball(0, -.35, .39, (.095, .1, .1), '#f3d9cf', 10).ball(0, -.33, .48, (.09, .08, .06), '#fffaf3', 8)
    k.fence([(-1.0, -.85), (-1.0, .95), (1.0, .95), (1.0, -.85), (.35, -.85)], WOOD, .34, .22).fence([(-1.0, -.85), (-.3, -.85)], WOOD, .34, .22)
    return k.box(.72, -.58, 0, .3, .5, .16, WOOD, .03).box(.72, -.58, .1, .24, .42, .09, '#f3d98c', .03)


def stall():
    k = Kit(69)
    k.box(0, -.1, 0, 1.4, .55, .5, WOOD, .04).box(0, -.12, .48, 1.55, .68, .06, '#f3d3a4', .02)
    for g in (1, -1):
        for y in (-.36, .32):
            k.box(g * .7, y, 0, .07, .07, 1.35 if y < 0 else 1.55, '#fffaf0', .02)
    with k.at(0, .34, 1.62):
        k.awning(0, 0, 1.62, .95, .32)
    for i, c in enumerate(('#f27f78', '#f6c667', '#a8d58f', '#c7a9e0')):
        x = -.5 + i * .34
        k.box(x, -.2, .54, .3, .4, .1, '#e8bd86', .02)
        for j in range(6):
            k.ball(x - .08 + .08 * (j % 3), -.3 + .15 * (j // 3), .66 + .02 * (j % 2), .056, c, 8)
    with k.at(0, -.38, .22):
        k.plate([(-.3, -.12), (.3, -.12), (.3, .12), (-.3, .12)], .03, '#7f6b62', .01)
        k.paw(0, 0, .09, '#fffaf0', -.035)
    return k.turned(.98, -.15, 0, [(.16, 0), (.21, .3), (.18, .3), (.14, .1)], '#e8bd86', 14).ball(.98, -.15, .28, (.17, .17, .1), '#f6c667', 10).pot(-1.0, -.1, bloom=PINK)


def hives():
    k = Kit(70)
    for x, y, s_ in ((-.5, .15, 1.), (.45, .3, .9), (.05, -.45, .85)):
        with k.at(x, y, 0, 0, s_):
            k.box(0, 0, .16, .52, .48, .05, WOOD, .02)
            for g in (1, -1):
                for h in (1, -1):
                    k.box(g * .2, h * .18, 0, .05, .05, .18, WOOD, .012)
            for j, r in enumerate((.24, .26, .245, .2, .13)):
                k.turned(0, 0, .2 + j * .11, [(r * .86, 0), (r, .035), (r, .075), (r * .86, .115)], rgb('#f8cf77') * (1.02 - .05 * (j % 2)), 18)
            k.ball(0, 0, .76, (.075, .075, .05), '#f8cf77', 9).ball(0, -.245, .3, (.05, .03, .045), '#8a6048', 9)
    for i in range(7):  # bees
        a = i * 2.4
        x, y, z = .75 * math.cos(a), .6 * math.sin(a) - .05, .7 + .3 * math.sin(i * 1.7)
        k.ball(x, y, z, (.036, .026, .026), BUTTER, 7).ball(x + .012, y, z, (.012, .027, .027), '#5b4a52', 6)
        for g in (1, -1):
            k.ball(x, y + g * .025, z + .03, (.017, .022, .008), '#ffffff', 5)
    k.blooms([(.85 * math.cos(i * 1.1 + 2), .75 * math.sin(i * 1.1 + 2), .14) for i in range(9)], .06)
    return k


def ducks():
    k = Kit(71)
    k.turned(0, 0, -.03, [(.98, 0), (.95, .055), (0, .06)], '#9bd9e6', 28, gloss=.85)
    for i in range(16):
        a = i * TAU / 16
        k.ball(math.cos(a) * 1.0, math.sin(a) * .98, .0, (.15 + .03 * math.sin(i * 3), .12, .09), rgb(STONE) * (.95 + .04 * (i % 3)), 9)
    for i, (x, y, t, s_) in enumerate(((-.2, .1, .4, 1.), (.32, -.12, .7, .62), (.5, .22, 1.1, .58), (.08, -.42, .2, .6))):
        with k.at(x, y, .02, t, s_):
            c = '#fffaf0' if i == 0 else '#fbe08a'
            k.ball(0, 0, .08, (.13, .2, .11), c, 12).ball(0, .18, .14, (.06, .08, .05), c, 8).ball(0, -.15, .25, .095, c, 12).ball(0, -.25, .235, (.045, .05, .02), '#f6a05c', 8)
            for g in (1, -1):
                k.ball(g * .055, -.22, .275, .013, '#3d3038', 5).ball(g * .12, .02, .1, (.03, .12, .07), rgb(c) * .95, 8)
    for i in range(5):
        a = 1.2 + i * .35
        k.rod([(math.cos(a) * .86, math.sin(a) * .86, 0), (math.cos(a) * .88, math.sin(a) * .88, .5 + .06 * (i % 2))], .013, LEAF, 5, 1).ball(math.cos(a) * .88, math.sin(a) * .88, .52 + .06 * (i % 2), (.026, .026, .08), '#b98657', 7)
    for x, y in ((-.55, -.4), (-.6, .42), (.1, .6)):
        k.ball(x, y, .008, (.14, .13, .012), '#a8d99a', 12).ball(x, y, .04, (.05, .05, .045), PINK, 8)
    return k


def bench():
    k = Kit(72)
    k.rod([(.1, .4, -.1), (.13, .4, .6), (.08, .4, 1.05)], [.16, .11, .09], WOOD, 9, 0).leafy(.08, .4, 1.5, .72, '#ffffff', 8)
    # The crown takes the colour of the place, so its blossom differs from one to the next.
    parts = k.parts[-10:]
    for i, (v, f, n, c, u, g) in enumerate(parts):
        k.parts[len(k.parts) - 10 + i] = (v, f, n, c, u + .502, g)
    with k.at(0, -.35, 0):
        for i in range(3):
            k.box(0, -.1 + i * .1, .24, 1.1, .085, .035, '#f3d3a4', .015)
        for i in range(2):
            k.box(0, .17, .36 + i * .12, 1.1, .035, .09, '#f3d3a4', .015)
        for g in (1, -1):
            k.box(g * .45, 0, 0, .06, .3, .25, '#fffaf0', .02).box(g * .45, .18, .1, .05, .05, .48, '#fffaf0', .018)
        k.box(.3, -.02, .28, .14, .1, .03, BERRY, .008).box(.3, -.02, .31, .13, .1, .028, BLUE, .008)
    for i in range(8):
        k.ball(.75 * math.cos(i * 2.4), .2 + .55 * math.sin(i * 2.4), .012, (.05, .035, .012), TINT, 6, tint=True)
    return k.ball(-.75, .1, .05, (.16, .13, .1), STONE, 10)


NOOKS = {f'nook_{i:02d}': f for i, f in enumerate((well, garden, picnic, laundry, vegetables, gazebo, orchard, pen, stall, hives, ducks, bench))}
