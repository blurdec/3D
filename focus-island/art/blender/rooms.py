"""The insides of the buildings: two walls and a floor, open towards you and to the right.

The floor is z = 0, the back wall stands at y = +D/2 and the left one at x = -W/2. Furniture from the shops is used again (goods.py).
"""
from kit import *
import goods
import toy

WHITE, PLANK, CHOC = '#fffaf0', '#f3d3a4', '#a9704f'
W, D, H = 4.2, 3.6, 2.5
BACK, LEFT = D / 2 - .06, -W / 2 + .06


def into(k, make, x, y, z=0., turn=0., size=1., dye=None):
    """Something from the shops, standing here in this colour."""
    with k.at(x, y, z, turn, size):
        for v, f, n, c, u, g in make().parts:
            own = np.asarray(u) > .5
            c = np.where(own[:, None], c * rgb(dye or '#ffffff'), c)
            r = k.m[:3, :3]
            k.parts.append((v @ r.T + k.m[:3, 3], f, unit(n @ r.T), c, np.where(own, u - .502, u), g))
    return k


def back(k, x=0., z=0.):
    """On the back wall, facing you."""
    return k.at(x, BACK - .005, z)


def left(k, y=0., z=0.):
    """On the left wall. Inside, x runs from the front (-) to the back (+)."""
    return k.at(LEFT + .005, y, z, PI / 2)


def floor(k, c=PLANK, kind='wood', edge='#e9c9a0', other=WHITE):
    k.box(0, 0, -.2, W + .1, D + .1, .17, edge, .05, split=8)
    if kind == 'wood':
        n = 9
        for i in range(n):
            y = -D / 2 + D * (i + .5) / n
            cut = -.7 + 1.4 * ((i * 5) % 3) / 2
            for x0, x1 in ((-W / 2, cut), (cut, W / 2)):
                k.box((x0 + x1) / 2, y, -.05, x1 - x0 - .012, D / n - .012, .05, rgb(c) * (1 - .05 * ((i * 7 + (x0 > -2)) % 3) / 2), .01, split=4)
    else:
        n, m = 9, 8
        for i in range(n):
            for j in range(m):
                k.box(-W / 2 + W * (i + .5) / n, -D / 2 + D * (j + .5) / m, -.05, W / n - .014, D / m - .014, .05, c if (i + j) % 2 else other, .012, split=1)
    return k


def walls(k, c=CREAM, low=None, trim=WHITE, stripe=None, h=H, rail=.86, tint=False):
    """`low` is the colour of the panelling below the rail, `stripe` of every other strip above it."""
    for x, y, w, d in ((0, D / 2, W + .12, .12), (-W / 2, 0, .12, D + .12)):
        k.box(x, y, 0, w, d, h, c, .03, split=12, tint=tint)
    n = 14
    for i in range(n):
        if stripe and i % 2:
            with back(k, -W / 2 + W * (i + .5) / n):
                k.box(0, 0, .02, W / n, .012, h - .1, stripe, .003, split=5)
            with left(k, -D / 2 + D * (i + .5) / n):
                k.box(0, 0, .02, D / n, .012, h - .1, stripe, .003, split=5)
    for place, long in ((back(k), W), (left(k), D)):
        with place:
            if low:
                k.box(0, -.01, 0, long, .03, rail, low, .008, split=8)
                m = round(long / .3)
                for i in range(m):
                    k.box(-long / 2 + long * (i + .5) / m, -.028, .16, long / m - .05, .014, rail - .28, rgb(low) * 1.03, .007)
                k.box(0, -.03, rail, long, .06, .05, trim, .02, split=8)
            k.box(0, -.025, 0, long, .05, .12, trim, .016, split=8)
            k.box(0, 0, h - .07, long, .05, .07, trim, .02, split=8)
    return k


def shelf(k, x, z, w, c=WOOD, deep=.24):
    """A board on two brackets, on the wall one stands before."""
    k.box(x, -deep / 2, z, w, deep, .04, c, .014)
    for g in (1, -1):
        k.rod([(x + g * w * .38, -.01, z - .14), (x + g * w * .38, -deep * .35, z - .1), (x + g * w * .38, -deep * .8, z)], .014, rgb(c) * .85, 6, 1)
    return k


def hanging(k, x, y, z, c, r=.17, top=H + .35):
    """A lamp on a cord."""
    k.rod([(x, y, top), (x, y, z + .2)], .01, '#8d6f5e', 5, 0)
    k.turned(x, y, z, [(r, 0), (r * .96, .015), (r * .62, .13), (.05, .2), (0, .21)], c, 18).turned(x, y, z + .012, [(0, .06), (r * .9, .0)], '#fff3cf', 16)
    return k.ball(x, y, z + .01, (.06, .06, .055), '#fff0b8', 10, glow=1.)


def rug(k, x, y, r, c, rim=WHITE, inner=None, squash=1.):
    k.turned(x, y, 0, [(r, .0), (r, .016), (r * .97, .026), (r * .86, .028)], rim, 40)
    k.turned(x, y, 0, [(r * .88, .026), (r * .86, .031), (0, .031)], c, 40)
    return k.turned(x, y, 0, [(r * .5, .029), (r * .48, .035), (0, .035)], inner, 36) if inner else k


def cupboard(k, x, y, w, d, h, c, top=PLANK, doors=2):
    k.box(x, y, .04, w, d, h - .04, c, .03, split=3).box(x, y, h, w + .06, d + .06, .05, top, .02, split=4).box(x, y, 0, w - .06, d - .06, .06, rgb(c) * .8, .01)
    for i in range(doors):
        q = x - w / 2 + w * (i + .5) / doors
        k.box(q, y - d / 2 - .004, .11, w / doors - .07, .02, h - .19, rgb(c) * 1.05, .012).ball(q + w / doors * .3, y - d / 2 - .026, h * .62, .018, BUTTER, 7, gloss=.5)
    return k


def cup_(k, x, y, z, c='#ffffff', full=CHOC, s=1.):
    k.turned(x, y, z, [(.07 * s, 0), (.075 * s, .008), (.03 * s, .012)], c, 14, gloss=.25).turned(x, y, z + .01, [(.028 * s, 0), (.045 * s, .03 * s), (.05 * s, .07 * s), (.044 * s, .066 * s), (.03 * s, .05 * s)], c, 14, gloss=.25)
    return k.turned(x, y, z + .01, [(.043 * s, .056 * s), (0, .057 * s)], full, 12).rod([(x + .046 * s, y, z + .066 * s), (x + .076 * s, y, z + .055 * s), (x + .044 * s, y, z + .03 * s)], .008 * s, c, 6, 1)


def seat(k, x, y, turn, c, h=.3):
    """A round stool with a cushion."""
    with k.at(x, y, 0, turn):
        for i in range(4):
            a = i * PI / 2 + PI / 4
            k.rod([(math.cos(a) * .17, math.sin(a) * .17, 0), (math.cos(a) * .12, math.sin(a) * .12, h - .04)], .022, WOOD, 7, 1)
        k.turned(0, 0, h - .05, [(.17, 0), (.19, .02), (.19, .04), (.0, .045)], WOOD, 20).turned(0, 0, h - .01, [(.16, 0), (.19, .03), (.17, .065), (.08, .08), (0, .08)], c, 20)
    return k


def books(k, x0, x1, z, deep=.17, y=0., tones=(BERRY, BLUE, BUTTER, MINT, LAV, PEACH, PINK, '#fffaf0'), seed=0, high=.24, gap=None):
    """A row of books, standing."""
    x, i = x0, seed
    while x < x1 - .06:
        w, h = .045 + .02 * ((i * 5) % 3), high * (.8 + .1 * ((i * 7) % 3))
        if gap and gap[0] < x < gap[1]:
            x = gap[1]
            continue
        tip = i % 7 == 6
        with k.at(x + w / 2 + .012 * tip, y, z, lean=.13 if tip else 0):
            k.box(0, 0, 0, w, deep, h, tones[i % len(tones)], .009).box(0, -deep / 2 - .002, h * .66, w * .8, .004, .02, WHITE, .001)
        x += w + (.03 if tip else .005)
        i += 1
    return k


def frame(k, x, z, w, h, c=WOOD, inside=None):
    """A picture on the wall. `inside(k, w, h)` paints on it."""
    with k.at(x, 0, z):
        k.box(0, -.012, 0, w, .025, h, c, .01).box(0, -.027, .03, w - .06, .008, h - .06, '#fffdf6', .003)
        if inside:
            with k.at(0, -.034, h / 2):
                inside(k, w - .08, h - .08)
    return k


def sea(k, w, h):
    k.box(0, .003, -h / 2, w, .006, h, '#bfe3f4', .002).box(0, 0, -h / 2, w, .008, h * .42, '#7fc4e2', .002).ball(w * .22, -.004, h * .2, (h * .13, .006, h * .13), '#fff0b0', 12)
    k.ball(-w * .16, -.004, -h * .08, (w * .2, .006, h * .1), '#a9d483', 12).box(-w * .15, -.012, -h * .02, .03, .006, h * .2, WHITE, .002).ball(-w * .15, -.012, h * .2, (.022, .006, .022), BERRY, 7)


def heart(k, w, h):
    k.plate([(math.sin(t) ** 3 * w * .32, (13 * math.cos(t) - 5 * math.cos(2 * t) - 2 * math.cos(3 * t) - math.cos(4 * t)) / 17 * w * .32) for t in np.linspace(0, TAU, 27)[:-1]], .01, BERRY, .004)


def plant(k, x, y, c=BRICK, r=.15, tall=.5, leaf=LEAF, n=9):
    """A tall house plant with broad leaves."""
    k.turned(x, y, 0, [(r * .7, 0), (r, r * 1.5), (r * 1.12, r * 1.55), (r * 1.12, r * 1.85), (r * .9, r * 1.8), (0, r * 1.7)], c, 18)
    for i in range(n):
        a, up = i * 2.4, tall * (.55 + .45 * ((i * 4) % n) / n)
        top = (x + math.cos(a) * (.12 + .1 * (i % 3)), y + math.sin(a) * (.12 + .1 * (i % 3)), r * 1.7 + up)
        k.rod([(x, y, r * 1.6), ((x * 2 + top[0]) / 3, (y * 2 + top[1]) / 3, r * 1.7 + up * .6), top], .011, '#7db56a', 5, 1)
        with k.at(*top, a, tip=0, lean=.7):
            k.ball(.08, 0, 0, (.13, .085, .016), rgb(leaf) * (.92 + .05 * (i % 4)), 10)
    return k


def finish(k, name, rays=40):
    """Shade it without a ground below: the floor is part of the room."""
    v, f, n, c, u, g = k.shade(rays, 1.1, False)
    return toy.mesh(name, v, f, c, n, u, g)


# ---- the café
def cafe():
    k = Kit(401)
    floor(k, '#f7d9bd', 'tile', '#e2bd97')
    walls(k, '#fff1dc', '#bfe3cf', WHITE)
    # The counter along the back.
    cupboard(k, -.55, 1.18, 2.5, .5, .72, '#fffaf0', '#c98f63', 5)
    with k.at(-1.25, 1.2, .77):  # the coffee machine
        k.box(0, 0, 0, .56, .34, .1, '#e8879a', .03).box(0, .1, .08, .56, .16, .34, '#f39aab', .04).box(0, 0, .36, .6, .36, .11, '#f39aab', .04)
        for g in (-.14, .14):
            k.turned(g, -.08, .28, [(.045, 0), (.05, .08)], '#d7d9e4', 12, gloss=.6).rod([(g, -.1, .3), (g, -.26, .29)], .016, CHOC, 6, 1)
            cup_(k, g, -.09, .1)
        for i in range(4):
            k.turned(-.2 + i * .13, .02, .47, [(.035, 0), (.045, .06), (.04, .058), (.03, .01)], (WHITE, PINK, MINT, BUTTER)[i], 10, gloss=.2)
        k.ball(.0, -.06, .42, .026, '#fff0b8', 8, glow=.9)
    with k.at(-.5, 1.16, .77):  # cakes under glass
        k.turned(0, 0, 0, [(.1, 0), (.03, .02), (.03, .09), (.2, .1), (.2, .12), (0, .12)], WHITE, 22, gloss=.2)
        for i in range(5):
            a = i * TAU / 5
            k.turned(math.cos(a) * .11, math.sin(a) * .11, .12, [(.045, 0), (.05, .05), (.03, .07), (0, .08)], (PINK, BUTTER, CHOC, MINT, LAV)[i], 10).ball(math.cos(a) * .11, math.sin(a) * .11, .205, .018, BERRY, 6)
    with k.at(.15, 1.14, .77):
        for i in range(3):
            k.turned(-.1 + i * .16, .06, 0, [(.055, 0), (.06, .02), (.06, .16), (.045, .19), (.05, .2), (.05, .225), (0, .23)], ('#e9c79c', '#c98f63', '#f3d9b0')[i], 14, gloss=.2)
        cup_(k, .02, -.12, 0, PINK)
    # Menu, shelf and cups.
    with back(k, -.45, 1.28):
        k.box(0, -.015, 0, 1.3, .03, .82, WOOD, .015).box(0, -.032, .05, 1.2, .012, .72, '#5d7f74', .004)
        for i in range(4):
            k.box(-.33, -.041, .58 - i * .14, .34, .004, .022, '#fdf6e6', .001).box(.02, -.041, .58 - i * .14, .1, .004, .022, BUTTER, .001)
        with k.at(.36, -.045, .36, size=1.9):
            cup(k)
    with back(k, 1.35):
        shelf(k, 0, 1.2, 1.05), shelf(k, 0, 1.66, 1.05)
        for i in range(5):
            k.turned(-.4 + i * .2, -.12, 1.24, [(.045, 0), (.06, .06), (.055, .09), (.045, .085), (.03, .02)], (PINK, WHITE, BLUE, BUTTER, MINT)[i], 12, gloss=.2)
        k.pot(-.34, -.12, WHITE, .001, None)
        with k.at(-.3, -.12, 1.7):
            k.pot(0, 0, PEACH, .06, None)
        with k.at(.02, -.12, 1.7):
            k.turned(0, 0, 0, [(.06, 0), (.075, .05), (.06, .13), (.02, .16), (.025, .19)], LAV, 14, gloss=.2).rod([(.06, 0, .12), (.13, 0, .1), (.065, 0, .04)], .012, LAV, 6, 1)
        with k.at(.32, -.12, 1.7):
            k.pot(0, 0, MINT, .06, PINK)
    # The window over the street.
    with left(k, .1, .95):
        k.window(0, 0, 1.7, 1.15, WHITE, box=True, arch=False)
        k.awning(0, 1.32, 1.9, .3, .16, '#f7a9b8')
    # Two tables. One is the companion's.
    for x, y, c in ((-1.15, -.35, PINK), (1.15, .1, MINT)):
        k.turned(x, y, 0, [(.24, 0), (.22, .03), (.045, .05), (.04, .42)], WHITE, 22).turned(x, y, .42, [(.36, 0), (.38, .02), (.36, .05), (0, .052)], '#d9a273', 32)
        cup_(k, x + .1, y - .12, .47, c)
        k.pot(x, y, WHITE, .001, None)
        with k.at(x - .1, y + .14, .47):
            k.turned(0, 0, 0, [(.03, 0), (.04, .05), (.022, .1), (.028, .12)], BLUE, 12, gloss=.3).rod([(0, 0, .08), (.01, 0, .19)], .007, '#7db56a', 5, 1)
            k.blooms([(.01, 0, .21)], .045, (BERRY,))
    seat(k, -1.55, -.55, .3, PINK), seat(k, 1.52, .3, .3, MINT), seat(k, .85, -.25, .1, MINT)
    hanging(k, -1.15, -.35, 1.72, '#f7a9b8'), hanging(k, 1.15, .1, 1.72, '#a5dcc0'), hanging(k, 0, .95, 1.98, '#f8d383', .15)
    plant(k, 1.78, 1.42, PEACH, .16, .62)
    return k


# ---- the bakery
def loaf(k, x, y, z, s=1., turn=0., c='#d99a5b'):
    with k.at(x, y, z, turn, s):
        k.ball(0, 0, .06, (.15, .075, .07), c, 14)
        for i in (-1, 0, 1):
            k.rod([(i * .07 - .03, -.045, .115), (i * .07, 0, .136), (i * .07 + .03, .045, .115)], .012, '#f8ddb0', 6, 1)
    return k


def bun(k, x, y, z, c='#e3a86a', top=None, r=.07):
    k.ball(x, y, z + r * .55, (r, r, r * .7), c, 12)
    return k.ball(x, y, z + r * 1.1, (r * .55, r * .55, r * .25), top, 9) if top else k


def bakery():
    k = Kit(402)
    floor(k, '#f0c99a', 'wood', '#dcae7c')
    walls(k, '#ffe3df', None, WHITE, '#fff2ec')
    # The brick oven.
    with k.at(-1.2, 1.28, 0):
        k.box(0, 0, 0, 1.3, .86, .5, '#f0b59d', .06, split=3).box(0, 0, .5, 1.4, .92, .07, '#f9dcc6', .025, split=3)
        k.ball(0, .05, .55, (.66, .42, .8), '#f3bda5', 26)
        for r in range(5):
            for i in range(-3, 4):
                a = i * .32 + .16 * (r % 2)
                e, z = math.cos(r * .27), .6 + math.sin(r * .3) * .72
                if abs(a) > .52 or r > 2:
                    k.ball(math.sin(a) * .655 * e, .05 - math.cos(a) * .415 * e, z, (.085, .03, .05), rgb(BRICK) * (1 + .05 * ((r + i) % 3)), 8)
        with k.at(0, 0, .57):
            k.plate(k.arch(.62, .52), .47, '#8a5a4a', .02).plate(k.arch(.5, .44), .478, '#ffb566', .004, glow=.95)
        o = np.array([(a, -.47, b + .57) for a, b in k.arch(.62, .52)[1:] + [(-.31, 0)]])
        k.rod(o, .05, '#f9dcc6', 8, 1)
        for i, c in enumerate(('#ffd27a', '#ff9d5c', '#ffd27a')):
            k.ball(-.12 + .12 * i, -.45, .66 + .05 * (i == 1), (.05, .02, .09 + .04 * (i == 1)), c, 9, glow=1.)
        k.turned(0, .1, 1.3, [(.2, 0), (.2, 1.1), (.24, 1.12), (.24, 1.2)], '#f0b59d', 18)
        for i in range(3):
            loaf(k, -.4 + .4 * i, -.33, .57, .8) if i != 1 else None
    # The long table where dough is rolled.
    with k.at(.65, .05, 0):
        for x in (-.72, .72):
            for y in (-.24, .24):
                k.box(x, y, 0, .09, .09, .5, WOOD, .025)
        k.box(0, 0, .5, 1.7, .72, .07, PLANK, .025, split=5).box(0, 0, .12, 1.5, .5, .04, WOOD, .012)
        k.ball(-.35, -.05, .575, (.3, .2, .012), '#fffdf6', 18).ball(-.38, -.06, .6, (.17, .13, .06), '#fff0d2', 16)
        with k.at(-.02, -.16, .61, .5):
            k.rod([(-.2, 0, 0), (.2, 0, 0)], .038, '#e2b684', 12, 2).rod([(-.3, 0, 0), (.3, 0, 0)], .016, '#c98f63', 8, 2)
        k.turned(.35, .1, .57, [(.1, 0), (.17, .07), (.19, .13), (.175, .125), (.13, .05), (0, .04)], BLUE, 22, gloss=.25).ball(.35, .1, .67, (.15, .15, .05), '#fff3d9', 14)
        for i in range(6):
            bun(k, .45 + .13 * (i % 3), -.2 + .13 * (i // 3), .575, '#f2c48e', (PINK, BERRY, '#fff3d9')[i % 3], .05)
        for i, c in enumerate((WHITE, '#f3e2c4')):  # sacks of flour below
            k.ball(-.35 + .5 * i, 0, .33, (.2, .18, .2), c, 14).turned(-.35 + .5 * i, 0, .48, [(.06, 0), (.1, .06), (.07, .05)], c, 12)
    # Shelves full of bread.
    with back(k, .95):
        k.box(0, -.16, .02, 1.7, .32, .06, WOOD, .02)
        for x in (-.85, .85):
            k.box(x, -.16, 0, .06, .34, 2.0, WOOD, .02, split=4)
        for r, z in enumerate((.42, .86, 1.3, 1.74)):
            k.box(0, -.16, z, 1.68, .3, .04, WOOD, .012, split=4)
        k.box(0, -.16, 1.98, 1.84, .36, .06, WHITE, .02)
        for i in range(4):
            loaf(k, -.6 + .4 * i, -.17, .46, 1.05, 0, ('#d99a5b', '#c98a55')[i % 2])
        for i in range(6):
            bun(k, -.66 + .265 * i, -.14, .9, ('#e3a86a', '#f0c48c')[i % 2], (PINK, None, '#8a5a4a', None, BUTTER, None)[i], .095)
        with k.at(-.5, -.16, 1.34):
            k.turned(0, 0, 0, [(.13, 0), (.17, .16), (.16, .165), (.12, .02)], '#c98f63', 16)
            for i in range(5):
                a = i * 1.3
                k.rod([(math.cos(a) * .05, math.sin(a) * .05, .04), (math.cos(a) * .13, math.sin(a) * .06, .36)], .035, '#e0a566', 8, 2)
        with k.at(.0, -.16, 1.34):
            k.turned(0, 0, 0, [(.12, 0), (.025, .015), (.025, .08), (.19, .09), (.19, .105), (0, .105)], WHITE, 20, gloss=.2).turned(0, 0, .105, [(.15, 0), (.155, .02), (.155, .13), (.14, .145), (0, .15)], '#fbd2da', 22)
            for i in range(8):
                k.ball(math.cos(i * TAU / 8) * .12, math.sin(i * TAU / 8) * .12, .26, (.028, .028, .032), WHITE if i % 2 else BERRY, 7)
        with k.at(.5, -.16, 1.34):
            for i in range(3):
                k.turned(-.16 + .16 * i, 0, 0, [(.05, 0), (.07, .06), (.05, .1), (0, .12)], ('#f3d9b0', PINK, '#c98f63')[i], 12).ball(-.16 + .16 * i, 0, .125, .022, BERRY, 6)
    # The counter with a glass front and the window.
    with left(k, -.45, .95):
        k.window(0, 0, 1.3, 1.15, WHITE, box=True)
    with left(k, -.45, 2.2):
        k.box(0, -.02, 0, 1.5, .03, .03, WOOD, .01)
        for i in range(9):
            with k.at(-.66 + .165 * i, -.03, -.02):
                k.plate([(-.07, 0), (.07, 0), (0, -.13)], .01, (PINK, BUTTER, MINT)[i % 3], .003, back=True)
    with back(k, -.12, 1.5):  # ladles on a rail
        k.rod([(-.05, -.05, .3), (.18, -.05, .3)], .012, CHOC, 6, 1)
    rug(k, -.55, -.75, .62, '#fbd2da', WHITE, '#ffe9e4')
    hanging(k, .65, .05, 1.8, '#f8d383'), hanging(k, -.75, -.7, 1.9, '#f7a9b8', .15)
    plant(k, 1.8, -1.35, MINT, .13, .42)
    return k


# ---- the library
def library():
    k = Kit(403)
    floor(k, '#e6b98a', 'wood', '#cf9f70')
    walls(k, '#efe3f7', None, WHITE)

    def case(k, w, h, rows, seed):
        k.box(0, -.17, 0, w, .34, .1, '#c99266', .02).box(0, -.01, 0, w, .02, h, '#e9c79c', .005, split=6).box(0, -.17, h, w + .08, .4, .08, '#c99266', .025, split=4)
        for g in (1, -1):
            k.box(g * (w / 2 - .03), -.17, 0, .06, .34, h, '#d79f70', .018, split=6)
        for r in range(rows):
            z = .1 + (h - .1) * r / rows
            if r:
                k.box(0, -.17, z - .04, w - .06, .32, .04, '#d79f70', .01, split=4)
            hole = (w * (-.25 + .2 * ((r * 2 + seed) % 3)), w * (-.25 + .2 * ((r * 2 + seed) % 3)) + .26)
            books(k, -w / 2 + .08, w / 2 - .08, z, .2, -.16, seed=r * 5 + seed * 3, high=(h - .1) / rows - .1, gap=hole)
            m = (hole[0] + hole[1]) / 2 + .02
            what = (r + seed) % 4
            with k.at(m, -.17, z):
                if what == 0:
                    k.pot(0, 0, PEACH, .055, None)
                elif what == 1:
                    k.turned(0, 0, 0, [(.06, 0), (.02, .02), (.02, .05)], WOOD, 12).ball(0, 0, .12, .07, '#8fc7e2', 14, gloss=.2).ball(-.03, -.045, .14, (.035, .02, .03), LEAF, 8)
                elif what == 2:
                    k.ball(0, 0, .055, (.065, .055, .055), WHITE, 12).ball(0, -.02, .13, .045, WHITE, 11)
                    for g in (1, -1):
                        k.ball(g * .026, -.015, .19, (.012, .01, .034), WHITE, 7).ball(g * .017, -.062, .135, .006, '#4a3b42', 5)
                else:
                    k.box(0, 0, 0, .1, .1, .03, WOOD, .01).ball(0, 0, .09, (.04, .04, .055), '#fff0b8', 10, glow=.9).turned(0, 0, .03, [(.045, 0), (.05, .02)], BUTTER, 10)
    with back(k, -.55):
        case(k, 2.7, 2.2, 5, 1)
    with left(k, .2):
        case(k, 2.4, 2.2, 5, 2)
    # A ladder that rolls along.
    with k.at(.35, BACK - .5, 0, tip=-.16):
        for g in (1, -1):
            k.rod([(g * .17, 0, .02), (g * .17, 0, 2.15)], .026, '#f3d3a4', 8, 1)
        for i in range(7):
            k.rod([(-.17, 0, .28 + i * .27), (.17, 0, .28 + i * .27)], .02, '#f3d3a4', 7, 0)
    # The window with a seat below.
    with back(k, 1.45, .95):
        k.window(0, 0, .95, 1.25, WHITE)
        for g in (1, -1):
            k.ball(g * .6, -.06, .62, (.1, .06, .72), '#c8b6f0', 14).box(g * .6, -.07, .42, .2, .1, .05, BUTTER, .02)
        k.rod([(-.72, -.06, 1.36), (.72, -.06, 1.36)], .022, WOOD, 7, 2)
    k.box(1.45, 1.42, 0, 1.1, .6, .36, '#fffaf0', .04, split=3).box(1.45, 1.42, .36, 1.06, .58, .12, '#c8b6f0', .05, split=3).ball(1.1, 1.52, .6, (.17, .1, .15), PINK, 14).ball(1.4, 1.58, .58, (.15, .09, .13), BUTTER, 14)
    into(k, goods.studydesk, .95, -.1, 0, 0, 1.12, '#f3d3a4')
    into(k, goods.globe, -1.45, -1.25, 0, .3, .9, LAV)
    rug(k, -.35, -.55, .82, '#d8caf3', WHITE, '#efe6fb')
    for i, (c, w) in enumerate(((BERRY, .32), (BUTTER, .3), (MINT, .27), (LAV, .24))):
        goods.book(k, -1.05, .05, .0 + .07 * i, w, c, .15 * (i - 1), .07)
    for i, (c, w) in enumerate(((BLUE, .3), (PINK, .28))):
        goods.book(k, 1.75, -1.2, .07 * i, w, c, .3 - .25 * i, .07)
    hanging(k, .3, .3, 1.95, '#f8d383', .2)
    return k


# ---- the flower shop
def bucket(k, x, y, c, tones, r=.13, n=9, tall=.34, seed=0):
    """A pail of cut flowers."""
    k.turned(x, y, 0, [(r * .75, 0), (r, r * 1.7), (r * 1.08, r * 1.75), (r * 1.08, r * 1.95), (r * .85, r * 1.9), (0, r * 1.6)], c, 18, gloss=.2)
    for i in range(n):
        a, e = i * 2.4 + seed, r * (.25 + .8 * math.sqrt(i / n))
        z = r * 1.9 + tall * (.8 - .35 * i / n)
        k.rod([(x + math.cos(a) * e * .3, y + math.sin(a) * e * .3, r * 1.5), (x + math.cos(a) * e, y + math.sin(a) * e, z)], .009, '#7db56a', 5, 0)
        flower(k, x + math.cos(a) * e, y + math.sin(a) * e, z, .055, tones[i % len(tones)])
        if i % 2:
            k.ball(x + math.cos(a + .5) * e, y + math.sin(a + .5) * e, z - .1, (.05, .03, .02), LEAF, 7)
    return k


def flower(k, x, y, z, r, c, heart_='#fff0b8'):
    for i in range(5):
        a = i * TAU / 5
        k.ball(x + math.cos(a) * r * .62, y + math.sin(a) * r * .62, z, (r * .55, r * .55, r * .3), c, 8)
    return k.ball(x, y, z + r * .16, (r * .38, r * .38, r * .24), heart_, 7)


def florist():
    k = Kit(404)
    floor(k, '#eadfd2', 'tile', '#d3c4b2', '#f7efe5')
    walls(k, '#f4fbef', '#cfe8c4', WHITE)
    # A wall of glass, as in a greenhouse.
    with back(k, -.2, .92):
        k.window(0, 0, 2.5, 1.4, WHITE, arch=False, cross=False)
        for i in range(1, 5):
            k.box(-1.25 + 2.5 * i / 5, -.018, 0, .03, .02, 1.4, WHITE, .006)
        k.box(0, -.018, .68, 2.5, .02, .03, WHITE, .006)
    for i, (x, t) in enumerate(((-1.1, PINK), (-.2, LAV), (.7, BUTTER))):
        k.rod([(x, 1.42, H - .1), (x, 1.42, 2.0)], .008, OAK, 5, 0).turned(x, 1.42, 1.84, [(.06, 0), (.13, .07), (.15, .15), (0, .15)], WOOD, 16)
        for j in range(9):
            a = j * 2.4
            k.ball(x + math.cos(a) * .12, 1.42 + math.sin(a) * .12, 1.98 - .12 * (j % 3 == 0), (.085, .085, .07), rgb(LEAF) * (.94 + .06 * (j % 3)), 9)
            if j % 2:
                flower(k, x + math.cos(a) * .15, 1.42 + math.sin(a) * .15 - .03, 2.04 - .1 * (j % 3 == 0), .05, t)
        for j in range(3):
            k.rod([(x + .1 * (j - 1), 1.3, 1.9), (x + .12 * (j - 1), 1.27, 1.72), (x + .1 * (j - 1), 1.28, 1.58 - .05 * j)], .014, LEAF, 5, 1)
    # Steps full of pots below it.
    for r, (y, z) in enumerate(((1.45, .62), (1.16, .34))):
        k.box(-.2, y, 0, 2.7, .3, z, WHITE, .03, split=4).box(-.2, y, z, 2.76, .34, .04, PLANK, .014, split=4)
        for i in range(6):
            with k.at(-1.36 + .465 * i, y, z + .04):
                k.pot(0, 0, (PEACH, WHITE, BLUE, BRICK, MINT, BUTTER)[(i + r * 2) % 6], .08, None)
                for j in range(5):
                    a = j * TAU / 5 + r
                    flower(k, math.cos(a) * .075, math.sin(a) * .075, .26 + .02 * (j % 2), .045, (PINK, LAV, WHITE, BERRY, BUTTER, BLUE)[(i * 5 + r) % 6])
                flower(k, 0, 0, .3, .05, (PINK, LAV, WHITE, BERRY, BUTTER, BLUE)[(i * 5 + r) % 6])
    # Pails to choose from.
    for i, (x, y, c, t) in enumerate(((-1.72, .3, BLUE, (BERRY, PINK)), (-1.7, -.25, WHITE, (BUTTER, WHITE)), (-1.68, -.8, PINK, (LAV, '#a9b8f0')), (-1.3, -.02, MINT, (WHITE, PINK)), (-1.3, -.56, PEACH, (BERRY, BUTTER)))):
        bucket(k, x, y, c, t, seed=i)
    # The table where bunches are tied.
    cupboard(k, 1.05, .1, 1.5, .62, .56, '#cfe8c4', PLANK, 3)
    with k.at(.8, .02, .62, .35):
        k.ball(0, 0, .03, (.2, .13, .03), '#fff3ea', 14)
        for i in range(7):
            k.rod([(-.2, .0, .05), (.12, -.1 + .035 * i, .06)], .008, '#7db56a', 5, 0)
            flower(k, .16 + .03 * (i % 2), -.11 + .037 * i, .08, .05, (BERRY, PINK, WHITE)[i % 3])
        k.ball(-.08, 0, .07, (.03, .07, .035), PINK, 9)
    for i, c in enumerate((PINK, BUTTER, LAV, MINT)):
        with k.at(1.45 + .0 * i, .2, .66 + .062 * i):
            k.turned(0, 0, -.03, [(.075, 0), (.075, .055), (.03, .057), (0, .057)], c, 16)
    with k.at(1.35, -.08, .62, .5):
        k.rod([(-.1, 0, .01), (.05, .01, .012), (.12, .05, .012)], .012, '#c9ccd8', 6, 1, gloss=.5).rod([(-.1, .03, .01), (.05, .02, .012), (.12, -.02, .012)], .012, '#c9ccd8', 6, 1, gloss=.5)
        k.ball(-.13, .035, .012, (.045, .03, .012), BERRY, 9).ball(-.13, -.005, .012, (.045, .03, .012), BERRY, 9)
    with left(k, .75, 1.0):
        k.window(0, 0, .8, 1.05, WHITE)
    with left(k, -.55, 1.5):
        shelf(k, 0, 0, 1.3), shelf(k, 0, .42, 1.3)
        for i in range(5):
            with k.at(-.5 + .25 * i, -.12, .04 if i % 2 else .46):
                k.pot(0, 0, (PINK, WHITE, BLUE, PEACH, MINT)[i], .065, (None, BERRY, None, LAV, None)[i])
        for i in range(3):
            k.turned(-.36 + .34 * i, -.12, .46 if i % 2 == 0 else .04, [(.05, 0), (.075, .06), (.04, .13), (.05, .17)], (BLUE, LAV, PINK)[i], 14, gloss=.3)
    into(k, goods.tub, 1.72, -1.3, 0, 0, .85, '#f7a9b8')
    with k.at(.35, -1.0, 0, 2.5):  # a watering can
        k.turned(0, 0, 0, [(.13, 0), (.15, .02), (.13, .2), (.09, .22), (0, .2)], '#8fd3b4', 18, gloss=.25).rod([(.1, 0, .05), (.24, 0, .14), (.3, 0, .27)], [.035, .026, .02], '#8fd3b4', 9)
        k.rod([(-.12, 0, .18), (-.23, 0, .15), (-.2, 0, .04), (-.13, 0, .04)], .017, '#8fd3b4', 7, 1).turned(.3, 0, .26, [(.02, 0), (.05, .03), (0, .035)], '#79bfa0', 12)
    return k


# ---- the light of the lighthouse
def lighthouse():
    k = Kit(405)
    k.box(0, 0, -.2, W + .1, D + .1, .17, '#c9d6e6', .05, split=8)
    for i in range(9):
        y = -D / 2 + D * (i + .5) / 9
        k.box(0, y, -.05, W, D / 9 - .012, .05, rgb('#cfe0ee') * (1 - .04 * (i % 3)), .01, split=10)
    # Low walls, and glass above them all the way.
    for place, long in ((back(k), W), (left(k), D)):
        with place:
            k.box(0, .05, 0, long + .12, .12, .8, WHITE, .03, split=8).box(0, .04, .8, long + .16, .24, .07, BERRY, .025, split=8).box(0, .05, H - .16, long + .12, .14, .16, BERRY, .03, split=8)
            k.box(0, .06, .84, long, .02, H - 1, '#bfe3f4', .004, split=6, gloss=.8, glow=.46)
            k.box(0, .045, .84, long, .012, .52, '#86c6e2', .003, split=6, gloss=.6)
            n = round(long / .7)
            for i in range(n + 1):
                k.box(-long / 2 + long * i / n, .04, .84, .06, .1, H - .98, WHITE, .02, split=3)
            k.box(0, .04, 1.58, long, .06, .035, WHITE, .01)
    for x, y, z, s in ((-1.2, BACK + .03, 2.02, .2), (1.05, BACK + .03, 1.86, .15)):  # clouds behind the glass
        for g in (-1, 0, 1):
            k.ball(x + g * s, y, z + (g == 0) * s * .35, (s * .75, .02, s * .5), '#ffffff', 12)
    with k.at(.35, BACK - .012, 1.36):  # a boat far out
        k.plate([(-.09, 0), (.09, 0), (.06, -.04), (-.06, -.04)], .01, BERRY, .002).plate([(-.005, .01), (-.005, .15), (-.07, .02)], .01, WHITE, .002).plate([(.01, .01), (.01, .12), (.06, .02)], .01, BUTTER, .002)
    # The great lamp.
    k.turned(-.75, .35, 0, [(.62, 0), (.6, .07), (.46, .09), (.42, .44), (.5, .48), (.52, .55), (0, .56)], '#e98c94', 34).turned(-.75, .35, .13, [(.445, 0), (.47, .03), (.435, .07)], BUTTER, 34)
    for i in range(7):  # rings of glass
        z, r = .66 + .13 * i, .36 * math.sin(PI * (i + 1.6) / 9.2) + .06
        k.turned(-.75, .35, z - .05, [(r * .9, 0), (r + .03, .05), (r * .9, .1)], mix(rgb('#fff6cf'), rgb('#cfeaf6'), abs(i - 3) / 3.4), 30, gloss=.7, glow=.5)
    k.ball(-.75, .35, 1.07, (.2, .2, .36), '#ffe88f', 16, glow=1.).turned(-.75, .35, 1.55, [(.36, 0), (.33, .05), (.12, .2), (.03, .24)], '#e98c94', 28).ball(-.75, .35, 1.83, .05, BUTTER, 10, gloss=.5)
    for i in range(6):
        a = i * TAU / 6 + .2
        k.rod([(-.75 + math.cos(a) * .4, .35 + math.sin(a) * .4, .55), (-.75 + math.cos(a) * .42, .35 + math.sin(a) * .42, 1.05), (-.75 + math.cos(a) * .34, .35 + math.sin(a) * .34, 1.56)], .018, BUTTER, 6, 0, gloss=.4)
    into(k, goods.telescope, 1.35, .95, 0, -.5, 1.2, BLUE)
    # A desk with the log book.
    cupboard(k, 1.35, -.62, 1.0, .5, .5, '#a9c9ee', PLANK, 2)
    with k.at(1.25, -.68, .56, .08):
        k.box(-.1, 0, 0, .19, .25, .02, WHITE, .008).box(.1, 0, 0, .19, .25, .02, WHITE, .008).box(0, 0, -.004, .41, .27, .012, '#6f9fcf', .005)
        for i in range(8):
            k.box(-.1 + .2 * (i // 4), -.08 + .05 * (i % 4), .02, .13, .008, .003, '#b8aec2', .001)
    k.turned(1.66, -.5, .55, [(.07, 0), (.07, .02), (.02, .03)], OAK, 14).ball(1.66, -.5, .66, (.05, .05, .07), '#fff0b8', 10, glow=1.).turned(1.66, -.5, .73, [(.05, 0), (.01, .05)], OAK, 12)
    seat(k, 1.2, -1.12, .2, BERRY)
    with left(k, -1.1, .42):  # a ring to throw
        k.rod([(math.cos(a) * .25, -.05, math.sin(a) * .25) for a in np.linspace(0, TAU, 33)], .065, WHITE, 10, 0)
        for i in range(4):
            a0 = i * PI / 2 + .5
            k.rod([(math.cos(a0 + e) * .25, -.05, math.sin(a0 + e) * .25) for e in np.linspace(0, .6, 6)], .069, BERRY, 10, 1)
    for i in range(5):  # a coil of rope
        k.rod([(-1.55 + math.cos(a) * (.24 - .008 * i), -1.2 + math.sin(a) * (.24 - .008 * i), .035 + .06 * i) for a in np.linspace(0, TAU, 25)], .036, '#e9cf9f', 8, 0)
    rug(k, .3, -.95, .55, '#a9c9ee', WHITE, '#dcebf9')
    return k


# ---- the town hall
def hall():
    k = Kit(406)
    floor(k, '#eed2ac', 'wood', '#d8b387')
    walls(k, '#eaf3fb', '#a9c9ee', WHITE)
    # The island, small enough for a table.
    k.turned(.1, -.15, 0, [(.5, 0), (.46, .06), (.12, .1), (.11, .42), (.4, .47)], '#f3d3a4', 26).turned(.1, -.15, .46, [(.95, 0), (1.0, .03), (1.0, .08), (.96, .11), (.93, .07), (0, .07)], '#f3d3a4', 44)
    k.turned(.1, -.15, .53, [(.93, 0), (.93, .02), (0, .025)], '#8ed0e8', 40, gloss=.4)
    k.ball(.02, -.12, .54, (.68, .52, .07), '#f6e3b6', 24).ball(.02, -.1, .56, (.6, .45, .1), '#b4de8a', 24).ball(-.22, .08, .6, (.26, .22, .12), '#a5d47c', 16)
    for i, (x, y, c) in enumerate(((-.3, .06, BERRY), (.05, .1, BLUE), (.3, .0, PINK), (-.05, -.28, BUTTER), (.38, -.22, LAV), (-.42, -.18, MINT))):
        z = .7 if i == 0 else .64 if i < 3 else .62
        k.box(x, y, z - .02, .1, .09, .08, WHITE, .012)
        with k.at(x, y, z + .06):
            k.turned(0, 0, 0, [(.08, 0), (.045, .04), (0, .085)], c, 12)
    for x, y in ((-.15, -.08), (.18, .16), (.18, -.14), (-.5, .02), (.5, -.05), (-.25, -.33)):
        k.rod([(x, y, .6), (x, y, .68)], .01, OAK, 5, 0).ball(x, y, .71, (.045, .045, .05), rgb(LEAF) * (.95 + .1 * (x > 0)), 9)
    k.turned(.68, .22, .56, [(.035, 0), (.026, .16), (.034, .165), (.03, .2), (0, .22)], WHITE, 12).turned(.68, .22, .6, [(.034, 0), (.031, .04)], BERRY, 12).ball(.68, .22, .76, .02, '#fff0b8', 8, glow=1.)
    # The board with the news.
    with back(k, -.75, 1.05):
        k.box(0, -.03, 0, 1.6, .05, 1.0, WOOD, .02).box(0, -.055, .07, 1.46, .01, .86, '#e7bf8e', .004, split=4)
        for i, (x, z, w, h, c, t) in enumerate(((-.5, .5, .34, .3, WHITE, .06), (-.08, .56, .3, .26, PINK, -.05), (.4, .46, .42, .36, '#fff6d8', .03), (-.52, .13, .36, .26, MINT, -.04), (-.06, .15, .32, .3, WHITE, .05), (.42, .12, .3, .24, LAV, -.06))):
            with k.at(x, -.062, z, lean=t):
                k.box(0, 0, 0, w, .008, h, c, .003)
                for j in range(3):
                    k.box(-w * .08, -.006, h * .62 - j * h * .18, w * (.62 - .12 * (j == 2)), .003, .014, '#9d8f98', .001)
                k.ball(0, -.012, h - .03, .018, (BERRY, BLUE, BUTTER)[i % 3], 8, gloss=.4)
        k.awning(0, 1.16, 1.75, .2, .1, '#a9c9ee')
    # A tall clock and two flags.
    with k.at(.62, 1.5, 0):
        k.box(0, 0, 0, .44, .34, .16, '#c98f63', .03).box(0, 0, .14, .34, .27, 1.1, '#d79f70', .03, split=3).box(0, 0, 1.2, .48, .36, .5, '#c98f63', .05).ball(0, 0, 1.74, (.2, .15, .13), '#d79f70', 14).ball(0, 0, 1.9, .04, BUTTER, 9, gloss=.5)
        with k.at(0, -.185, 1.45):
            k.plate([(math.cos(q) * .17, math.sin(q) * .17) for q in np.linspace(0, TAU, 25)[:-1]], .012, WHITE, .004).rod([(0, -.02, 0), (0, -.02, .12)], .01, '#6b5a55', 5, 1).rod([(0, -.02, 0), (.07, -.02, .04)], .012, '#6b5a55', 5, 1).ball(0, -.022, 0, .02, BERRY, 7)
        k.box(0, -.135, .32, .2, .02, .74, '#fff6e6', .01).rod([(0, -.155, 1.0), (.03, -.155, .5)], .008, BUTTER, 5, 0).ball(.03, -.16, .47, (.055, .014, .055), BUTTER, 12, gloss=.5)
    for x, c in ((1.25, PINK), (1.72, BLUE)):
        k.turned(x, 1.45, 0, [(.13, 0), (.11, .04), (.025, .06)], OAK, 16).rod([(x, 1.45, .04), (x, 1.45, 1.95)], .02, OAK, 7, 1).ball(x, 1.45, 1.98, .045, BUTTER, 10, gloss=.5)
        q, t = np.meshgrid(np.linspace(0, 1, 7), np.linspace(0, 1, 6), indexing='ij')
        v = np.stack([x + .03 + q.ravel() * .38, 1.42 - .05 * np.sin(q.ravel() * 6), 1.88 - t.ravel() * .62 - q.ravel() * .14], 1)
        i, j = np.meshgrid(np.arange(6), np.arange(5), indexing='ij')
        i = (i * 6 + j).ravel()
        f = np.concatenate([np.stack([i, i + 6, i + 7], 1), np.stack([i, i + 7, i + 1], 1)])
        nor = unit(np.stack([.3 * np.cos(q.ravel() * 6), -np.ones(42), np.zeros(42)], 1))
        k.put(v, f, nor, c), k.put(v + A(0, .006, 0), f, -nor, c)
        with k.at(x + .2, 1.36, 1.5, size=.5):
            heart(k, .5, .5)
    with left(k, -.9, .95):
        k.window(0, 0, .85, 1.2, WHITE)
    with left(k, .45, .95):
        k.window(0, 0, .85, 1.2, WHITE)
    # A desk with a stamp.
    cupboard(k, -1.45, .55, .5, 1.0, .52, '#fffaf0', '#c98f63', 1)
    with k.at(-1.45, .4, .58):
        k.box(0, 0, 0, .3, .22, .025, WHITE, .008).box(.0, .0, .025, .18, .1, .004, PINK, .002).turned(.02, .32, 0, [(.05, 0), (.05, .03), (.02, .05), (.03, .1), (0, .12)], BERRY, 14)
    seat(k, 1.35, -.75, .4, BLUE), seat(k, -.95, -.95, .1, PINK)
    plant(k, 1.75, -1.35, WHITE, .14, .5)
    return k


# ---- the boutique
def gown(k, x, y, z, c, trim=WHITE, s=1., long=.42):
    """A little dress on a hanger."""
    with k.at(x, y, z, size=s):
        k.rod([(-.12, 0, -.04), (0, 0, .02), (.12, 0, -.04)], .009, OAK, 5, 1).rod([(0, 0, .02), (0, 0, .07), (.02, 0, .09), (0, 0, .11)], .007, '#c9ccd8', 5, 1)
        k.turned(0, 0, -.04 - long, [(.2, 0), (.205, .015), (.09, long * .55), (.105, long * .9), (.05, long)], c, 18).turned(0, 0, -.045 - long, [(.17, 0), (.212, .004), (.21, .025), (.18, .03)], trim, 18)
        k.turned(0, 0, -.06 - long * .45, [(.098, 0), (.104, .015), (.098, .035)], trim, 16)
        for g in (1, -1):
            k.ball(g * .11, 0, -.08, (.05, .055, .045), c, 9)
    return k


def boutique():
    k = Kit(407)
    floor(k, '#f3d8c4', 'wood', '#dfbba3')
    walls(k, '#ffeef1', '#f9ccd5', WHITE, '#ffe3e8')
    # Two rails of clothes.
    with back(k, -.95):
        k.rod([(-.95, -.3, 1.62), (.95, -.3, 1.62)], .022, BUTTER, 8, 2, gloss=.5)
        for g in (1, -1):
            k.rod([(g * .8, -.01, 1.66), (g * .8, -.3, 1.62)], .018, BUTTER, 7, 1, gloss=.5)
        for i, (c, t) in enumerate(((LAV, WHITE), (PINK, BERRY), (BUTTER, WHITE), (MINT, WHITE), (BLUE, WHITE), (BERRY, WHITE))):
            gown(k, -.76 + .3 * i, -.3, 1.52, c, t, 1.12, .42 - .05 * (i % 2))
        shelf(k, 0, 1.92, 1.9)
        for i in range(4):
            with k.at(-.66 + .44 * i, -.13, 1.96):
                if i % 2:
                    k.turned(0, 0, 0, [(.16, 0), (.165, .012), (.1, .02), (.09, .1), (0, .13)], (PINK, '#f0dcae')[i // 2], 20).turned(0, 0, .02, [(.102, 0), (.098, .03)], BERRY, 20)
                else:
                    k.box(0, 0, 0, .24, .2, .14, (LAV, MINT)[i // 2], .02).box(0, 0, .13, .26, .22, .04, WHITE, .012).box(0, -.112, 0, .04, .008, .16, BERRY, .003).ball(.03, 0, .19, (.04, .025, .025), BERRY, 8).ball(-.03, 0, .19, (.04, .025, .025), BERRY, 8)
    k.box(-.95, 1.5, 0, 2.0, .42, .14, WHITE, .04, split=4)
    for i in range(5):  # shoes in a row
        for g in (1, -1):
            k.ball(-1.7 + .38 * i + g * .06, 1.42, .18, (.045, .075, .04), (BERRY, BLUE, BUTTER, PINK, MINT)[i], 9)
    # The mirror.
    with k.at(.72, 1.42, 0, -.2):
        o = [(math.cos(a) * .4, 1.02 + math.sin(a) * .72) for a in np.linspace(0, TAU, 33)]
        k.plate(o[:-1], .03, lambda v: mix(rgb('#cfe8f2') * np.ones_like(v), rgb('#f3fbfd'), step(.4, 1.6, v[:, 2])), .006, gloss=.9).rod([(a, -.02, b) for a, b in o], .045, '#f3c56b', 9, 0, gloss=.35)
        for g in (1, -1):
            k.rod([(g * .4, .02, 1.0), (g * .44, .02, .04)], .03, '#f3c56b', 8, 2, gloss=.35).rod([(g * .44, -.2, .03), (g * .44, .24, .03)], .032, '#f3c56b', 8, 2, gloss=.35)
        with k.at(0, -.06, 1.76, size=.45):
            heart(k, .5, .5)
    # A corner with a curtain.
    for i in range(9):
        a = i / 8 * PI / 2
        k.rod([(1.95 - math.cos(a) * .0 - .85 * math.sin(a), 1.68 - .85 * math.cos(a), z) for z in (.05, .8, 2.05)], [.085, .07, .06], (PINK, '#fbd0d9')[i % 2], 9, 1)
    k.rod([(1.95 - .85 * math.sin(a), 1.68 - .85 * math.cos(a), 2.08) for a in np.linspace(0, PI / 2, 10)], .025, BUTTER, 7, 1, gloss=.4)
    with left(k, .1, .95):
        k.window(0, 0, 1.5, 1.2, WHITE, arch=False)
        k.awning(0, 1.34, 1.7, .28, .15, '#c8b6f0')
    into(k, goods.heartseat, -1.45, -.55, 0, PI / 2, 1.05, '#f7a9b8')
    rug(k, .35, -.45, .85, '#f9ccd5', WHITE, '#fff0f3')
    # The counter with ribbons.
    cupboard(k, 1.5, -.85, .7, .9, .56, WHITE, '#f3c5a0', 2)
    for i, c in enumerate((BERRY, BLUE, BUTTER)):
        k.turned(1.32 + .18 * i, -.65, .62, [(.07, 0), (.07, .07), (.025, .072), (0, .072)], c, 16)
    with k.at(1.45, -1.05, .62, .3):
        k.box(0, 0, 0, .3, .2, .13, MINT, .02).box(0, 0, 0, .05, .206, .134, WHITE, .008)
    hanging(k, .35, -.45, 2.0, '#f7a9b8', .2)
    return k


# ---- the furniture shop
def furniture():
    k = Kit(408)
    floor(k, '#e9c598', 'wood', '#cfa474')
    walls(k, '#fff4d9', None, WHITE, '#fff9ea')
    # On a low stage: a corner to live in.
    k.box(-.75, .95, 0, 2.55, 1.5, .1, WHITE, .04, split=5).box(-.75, .95, .1, 2.45, 1.4, .02, '#d8efe2', .008, split=4)
    with k.at(-1.15, 1.2, .12):  # a sofa
        k.box(0, 0, .06, 1.2, .55, .2, '#8fd3b4', .07, split=3).box(0, .2, .1, 1.2, .2, .5, '#a5dcc0', .09, split=3)
        for g in (1, -1):
            k.box(g * .58, -.02, .06, .2, .56, .36, '#a5dcc0', .09).box(g * .27, -.05, .25, .5, .42, .12, '#b9e8d0', .055)
            k.ball(g * .5, -.2, .04, .035, OAK, 7)
        k.ball(-.34, .04, .46, (.16, .08, .15), PINK, 14).ball(.36, .04, .44, (.15, .08, .14), BUTTER, 14)
    with k.at(-.02, 1.3, .12):  # a lamp
        k.turned(0, 0, 0, [(.15, 0), (.13, .03), (.022, .05), (.02, 1.0)], WOOD, 18).turned(0, 0, .95, [(.24, 0), (.14, .26), (.0, .27)], '#fbd9a8', 22, glow=.55).ball(0, 0, 1.0, .06, '#fff0b8', 9, glow=1.)
    k.turned(-.95, .62, .12, [(.05, 0), (.04, .22), (.3, .24), (.3, .28), (0, .285)], '#d9a273', 26)
    with k.at(-.95, .62, .405):
        k.turned(0, 0, 0, [(.04, 0), (.06, .05), (.035, .11), (.04, .13)], LAV, 12, gloss=.3)
        k.blooms([(0, 0, .2), (.06, .02, .17), (-.05, .01, .18)], .045, (PINK, WHITE, BUTTER))
    # Chairs that hang on the wall.
    with left(k, 0, 1.3):
        for i, c in enumerate((PINK, BLUE, BUTTER, LAV)):
            with k.at(-1.2 + .75 * i, -.08, 0):
                k.rod([(0, .06, .62), (0, -.03, .62)], .02, OAK, 6, 1).turned(0, -.1, .14, [(.19, 0), (.2, .025), (0, .04)], c, 18)
                for g in (1, -1):
                    k.rod([(g * .14, .0, .16), (g * .16, .0, .62)], .02, WOOD, 6, 1).rod([(g * .13, -.02, .14), (g * .16, -.02, -.14)], .018, WOOD, 6, 1).rod([(g * .13, -.2, .14), (g * .16, -.22, -.14)], .018, WOOD, 6, 1)
                k.box(0, .0, .5, .34, .035, .13, c, .02)
    # Lamps overhead, no two alike.
    for i, (x, y, c, r) in enumerate(((-1.4, -.5, '#f7a9b8', .2), (-.75, -.35, '#a5dcc0', .15), (.3, .55, '#a9c9ee', .2), (1.0, .2, '#f8d383', .16), (1.55, .75, '#c8b6f0', .2))):
        hanging(k, x, y, 1.75 + .14 * (i % 3), c, r)
    into(k, goods.bookcase, 1.15, 1.45, 0, 0, 1.25, '#f3a0a0')
    into(k, goods.piano, -1.42, -.72, 0, PI / 2 + .1, .92, '#c8b6f0')
    # Boxes ready to go home, and a price tag.
    for i, (x, y, z, w, c) in enumerate(((1.55, -.35, 0, .55, '#e3b98a'), (1.5, -.35, .42, .42, '#eec79b'), (1.72, .35, 0, .4, '#e3b98a'))):
        with k.at(x, y, z, .12 * (i - 1)):
            k.box(0, 0, 0, w, w * .9, w * .75, c, .02).box(0, 0, w * .74, w * .16, w * .91, .012, '#fff3d9', .004).box(0, -w * .452, w * .4, w * .16, .008, w * .35, '#fff3d9', .003)
    with k.at(.75, -.95, 0, .25):
        for g in (1, -1):
            k.rod([(g * .2, -.1, 0), (g * .16, 0, .72)], .018, WOOD, 6, 1).rod([(g * .2, .14, 0), (g * .16, .02, .72)], .018, WOOD, 6, 1)
        k.box(0, -.05, .18, .46, .02, .5, WHITE, .02)
        with k.at(0, -.066, .46, size=.7):
            heart(k, .5, .5)
        k.box(0, -.064, .27, .26, .006, .03, '#b8aec2', .003)
    rug(k, -.25, -.55, .62, '#f8d99a', WHITE, '#fff0cf')
    return k


# ---- the post office
def letter(k, x, y, z, w=.18, c=WHITE, seal=BERRY, turn=0., lean=0.):
    with k.at(x, y, z, turn, lean=lean):
        k.box(0, 0, 0, w, .012, w * .66, c, .004).rod([(-w * .46, -.008, w * .62), (0, -.009, w * .3), (w * .46, -.008, w * .62)], .004, '#d9c6bd', 4, 0).ball(0, -.01, w * .32, (w * .1, .006, w * .1), seal, 8)
    return k


def post():
    k = Kit(409)
    floor(k, '#efd3ad', 'wood', '#d9b588')
    walls(k, '#fff3e2', '#f3a0a0', WHITE)
    # Pigeonholes along the back.
    with back(k, -.6, .95):
        cols, rows, w, h = 7, 4, 2.45, 1.32
        k.box(0, -.12, 0, w + .1, .24, .05, '#c98f63', .015, split=4).box(0, -.12, h, w + .16, .28, .06, '#c98f63', .02, split=4).box(0, -.012, 0, w, .02, h, '#f3dcb8', .004, split=6)
        for i in range(cols + 1):
            k.box(-w / 2 + w * i / cols, -.12, 0, .035, .23, h, '#d79f70', .01, split=3)
        for j in range(1, rows):
            k.box(0, -.12, h * j / rows, w, .22, .03, '#d79f70', .008, split=4)
        for i in range(cols):
            for j in range(rows):
                q = (i * 5 + j * 3) % 7
                for e in range(0 if q == 3 else 1 + q % 3):
                    letter(k, -w / 2 + w * (i + .5) / cols + .02 * (e - 1), -.12 - .035 * e, .05 + h * j / rows, .22, (WHITE, PINK, '#fff6d8', BLUE, MINT)[(q + e) % 5], (BERRY, BLUE, BUTTER)[(q + e) % 3], 0, .1 * (e - .5))
    # The counter.
    cupboard(k, -.6, .55, 2.5, .55, .66, '#fffaf0', '#c98f63', 5)
    with k.at(-1.35, .55, .72):  # scales
        k.box(0, 0, 0, .3, .26, .08, BERRY, .03).turned(0, 0, .08, [(.03, 0), (.03, .07), (.17, .09), (.18, .12), (.16, .11), (0, .1)], '#e6e9f2', 20, gloss=.4)
        with k.at(0, -.135, .04):
            k.plate([(math.cos(q) * .032, math.sin(q) * .032) for q in np.linspace(0, TAU, 13)[:-1]], .006, WHITE, .002)
        k.box(0, 0, .2, .2, .15, .12, '#e3b98a', .012).box(0, 0, .2, .03, .154, .124, '#fff3d9', .004)
    with k.at(-.45, .5, .72):
        for i in range(5):
            with k.at(.0, .02, .014 * i, .16 * ((i * 3) % 4 - 1.5)):
                k.box(0, 0, 0, .24, .16, .012, (WHITE, PINK, BLUE, '#fff6d8', WHITE)[i], .004)
        k.turned(.3, .04, 0, [(.055, 0), (.055, .035), (.022, .05), (.032, .11), (0, .13)], '#8a5a44', 14).box(.3, -.16, 0, .2, .13, .03, '#6f7fb0', .01).box(.3, -.16, .028, .16, .09, .006, '#4e5a86', .003)
    k.ball(.2, .5, .77, (.05, .05, .045), BUTTER, 12, gloss=.6).ball(.2, .5, .82, .014, BUTTER, 6, gloss=.6)
    # Sacks and parcels.
    for i, (x, y, r) in enumerate(((1.25, 1.35, .3), (1.72, 1.25, .26), (1.5, .85, .24))):
        k.ball(x, y, r * .85, (r, r * .95, r * .95), ('#f0dcb8', '#e9cfa4', '#f3e2c4')[i], 18).turned(x, y, r * 1.6, [(r * .3, 0), (r * .5, r * .3), (r * .35, r * .25)], '#f3e2c4', 14).rod([(x + math.cos(a) * r * .34, y + math.sin(a) * r * .34, r * 1.66) for a in np.linspace(0, TAU, 15)], .018, BERRY, 6, 0)
        with k.at(x, y - r * .93, r * .8, size=r * 1.5):
            heart(k, .8, .8)
        if i < 2:
            for e in range(3):
                letter(k, x - .1 + .1 * e, y, r * 1.82, .18, (WHITE, PINK, BLUE)[e], BERRY, .4 * e, .25 * (e - 1))
    for i, (x, y, z, w, d, h, c, t) in enumerate(((1.55, -.35, 0, .6, .5, .36, '#e3b98a', .1), (1.5, -.33, .36, .44, .36, .26, '#f9c3cd', -.12), (1.62, -.36, .62, .26, .24, .18, '#bfe3cf', .25), (1.7, -1.15, 0, .42, .42, .3, '#cfc0ee', .3))):
        with k.at(x, y, z, t):
            k.box(0, 0, 0, w, d, h, c, .02).box(0, 0, 0, .05, d + .008, h + .006, WHITE, .006).box(0, 0, 0, w + .008, .05, h + .006, WHITE, .006).ball(.045, 0, h + .02, (.05, .03, .025), BERRY, 8).ball(-.045, 0, h + .02, (.05, .03, .025), BERRY, 8)
    into(k, goods.mailbox, -1.55, -1.15, 0, .5, 1.15, '#f3a0a0')
    with left(k, .55, 1.0):
        k.window(0, 0, .9, 1.15, WHITE)
    with left(k, -.7, 1.15):  # large stamps
        for i, (x, z, c, t) in enumerate(((-.3, .5, BLUE, PINK), (.3, .52, BUTTER, BERRY), (-.28, -.02, PINK, WHITE), (.3, 0, MINT, BUTTER))):
            with k.at(x, 0, z, lean=.04 * (i % 2 * 2 - 1)):
                k.box(0, -.01, 0, .44, .012, .46, WHITE, .003).box(0, -.018, .04, .36, .01, .38, c, .003)
                for j in range(6):
                    for g in (1, -1):
                        k.ball(-.2 + .08 * j, -.01, .23 + g * .23, (.022, .006, .022), WHITE, 6).ball(g * .22, -.01, .03 + .08 * j, (.022, .006, .022), WHITE, 6)
                with k.at(0, -.03, .23, size=.42 if i % 2 else 1.5):
                    heart(k, .7, .7) if i % 2 else bloom(k, t)
    with back(k, 1.42, 1.15):
        frame(k, 0, 0, .8, .6, '#c98f63', sea)
    rug(k, .1, -.7, .7, '#f9c9c4', WHITE, '#fff0ea')
    hanging(k, -.6, .5, 1.85, '#f3a0a0', .2)
    return k


# ---- the photo studio
def studio():
    k = Kit(410)
    floor(k, '#ecd0b0', 'wood', '#d3b08a')
    walls(k, '#f0e9fb', None, WHITE)
    # A long sheet that rolls down from the wall and over the floor.
    q = np.concatenate([np.stack([np.zeros(9), np.linspace(2.1, .55, 9)], 1), [(-.55 + .55 * math.cos(a), .56 - .55 * math.sin(a)) for a in np.linspace(.15, PI / 2, 9)], np.stack([np.linspace(-.6, -1.75, 6), np.full(6, .01)], 1)])
    m, w = len(q), 9
    xs = np.linspace(-1.05, 1.05, w)
    v = np.array([(x - .45, 1.5 + a, b) for a, b in q for x in xs])
    t = unit(np.gradient(q, axis=0))
    nor = np.repeat(np.stack([np.zeros(m), t[:, 1], -t[:, 0]], 1), w, 0)
    i, j = np.meshgrid(np.arange(m - 1), np.arange(w - 1), indexing='ij')
    i = (i * w + j).ravel()
    f = np.concatenate([np.stack([i, i + w, i + w + 1], 1), np.stack([i, i + w + 1, i + 1], 1)])
    nor = np.where((nor @ A(0, -1, 1.))[:, None] < 0, -nor, nor)
    k.put(v, f, nor, lambda_sky(v)), k.put(v - nor * .008, f, -nor, '#e8c9d2')
    k.rod([(-1.62, 1.52, 2.12), (.72, 1.52, 2.12)], .07, WHITE, 12, 2)
    for g in (-1.68, .78):
        k.turned(g, 1.52, 0, [(.13, 0), (.11, .03), (.022, .05), (.022, 2.14)], OAK, 12).ball(g, 1.52, 2.16, .04, BUTTER, 8)
    # Clouds and stars that hang before it.
    for x, y, z, s in ((-1.1, 1.05, 1.62, .13), (.2, 1.1, 1.78, .11)):
        k.rod([(x, y, H + .3), (x, y, z)], .005, '#cbbdd6', 4, 0)
        for g in (-1, 0, 1):
            k.ball(x + g * s, y, z + (g == 0) * s * .4, (s * .8, s * .55, s * .62), '#ffffff', 12)
    for x, y, z, r in ((-.65, 1.15, 1.95, .1), (-.2, 1.0, 1.5, .08), (.52, 1.2, 1.45, .08)):
        k.rod([(x, y, H + .3), (x, y, z)], .005, '#cbbdd6', 4, 0)
        with k.at(x, y, z):
            k.plate([(math.sin(a) * r * (1 if e % 2 == 0 else .48), math.cos(a) * r * (1 if e % 2 == 0 else .48)) for e, a in enumerate(np.linspace(0, TAU, 11)[:-1])], .04, '#f8d383', .014, back=True, glow=.6)
    # A crescent to sit on.
    with k.at(.22, .72, 0):
        a = np.linspace(.6, TAU - .95, 26)
        k.rod(np.stack([.05 + np.cos(a) * .4, np.zeros(26), .5 + np.sin(a) * .4], 1), .03 + .125 * np.sin(np.linspace(.12, PI - .12, 26)) ** .8, '#fbe09a', 14, 2)
        k.ball(-.2, -.1, .66, (.022, .014, .028), '#6b5a55', 7).rod([(-.13, -.12, .5), (-.09, -.13, .47), (-.04, -.11, .48)], .008, '#6b5a55', 5, 1).ball(-.2, -.115, .54, (.035, .01, .022), PINK, 8)
    # The camera on three legs.
    with k.at(.75, -1.05, 0, 2.75):
        for a in (.4, 2.5, 4.6):
            k.rod([(math.cos(a) * .3, math.sin(a) * .3, 0), (0, 0, .62)], .02, OAK, 7, 1)
        k.box(0, 0, .62, .1, .1, .06, '#6b5a75', .015).box(0, 0, .68, .34, .2, .24, '#8d7aa8', .04).box(.02, 0, .9, .14, .12, .06, '#6b5a75', .02)
        k.box(0, -.11, .7, .3, .012, .2, '#a695c2', .01)
        with k.at(0, -.1, .8, tip=PI / 2):
            k.turned(0, 0, 0, [(.085, 0), (.085, .06), (.095, .08), (.095, .14), (.075, .145), (.06, .11), (0, .11)], '#5c4c66', 20, gloss=.3).ball(0, 0, .1, (.06, .06, .02), '#9fd0ec', 12, gloss=.9)
        k.ball(.12, -.105, .885, .016, BERRY, 7, glow=.8)
    # Two soft lights.
    for x, y, a in ((1.35, .55, -.75), (-1.62, -.3, .85)):
        k.turned(x, y, 0, [(.17, 0), (.15, .03), (.02, .05), (.018, 1.5)], '#8d7aa8', 14)
        with k.at(x, y, 1.62, a, tip=.18):
            k.box(0, 0, -.26, .62, .16, .52, '#8d7aa8', .05).box(0, -.085, -.22, .54, .02, .44, '#fff8e0', .01, glow=.75)
    # What is worn for a picture, and pictures on the wall.
    with k.at(1.62, 1.25, 0):
        k.box(0, 0, 0, .7, .55, .3, '#f7a9b8', .04).box(0, 0, .3, .74, .59, .07, '#fbd0d9', .025).ball(-.1, 0, .43, (.16, .12, .07), LAV, 12).ball(.16, -.05, .42, (.12, .1, .06), MINT, 12)
        for i, c in enumerate((BERRY, BLUE, BUTTER)):
            x, z = -.25 + .24 * i, 1.35 + .16 * (i % 2)
            k.rod([(x * .3, 0, .4), (x, .05, z - .14)], .005, '#cbbdd6', 4, 0).ball(x, .05, z, (.13, .13, .155), c, 14, gloss=.35)
    with left(k, .75, .95):
        k.window(0, 0, .8, 1.2, WHITE)
    with left(k, -.65):
        for i, (x, z, w, h, c, what) in enumerate(((-.42, 1.45, .5, .4, BUTTER, sea), (.18, 1.5, .4, .36, PINK, heart), (-.36, .98, .42, .36, MINT, heart), (.2, 1.02, .5, .38, WHITE, sea))):
            frame(k, x, z, w, h, c, what)
    seat(k, 1.55, -.55, .2, LAV, .34)
    return k


def lambda_sky(v):
    """Pink above, cream below, as the sky early in the morning."""
    return mix(rgb('#ffeccf') * np.ones_like(v), rgb('#f7b9cb'), np.clip((v[:, 2] - .1) / 1.8, 0, 1))


# ---- the stationery shop
def cover(k, w, h, c, motif, ink=WHITE):
    """A notebook seen from the front, standing on z=0, with something on its cover."""
    k.box(0, 0, 0, w, .035, h, c, .018).box(-w * .42, -.004, 0, w * .1, .035, h, rgb(c) * .84, .014)
    with k.at(w * .05, -.02, h * .52):
        if motif == 'heart':
            heart(k, w * .85, w * .85)
        elif motif == 'dots':
            for i in range(3):
                for j in range(4):
                    k.ball((i - 1) * w * .24, 0, (j - 1.5) * h * .21, (w * .055, .006, w * .055), ink, 8)
        elif motif == 'star':
            k.plate([((.2 if i % 2 else .42) * w * .8 * math.sin(i * PI / 5), (.2 if i % 2 else .42) * w * .8 * math.cos(i * PI / 5)) for i in range(10)][::-1], .01, ink, .003)
        elif motif == 'cloud':
            for a, b, r in ((-.16, -.03, .11), (0, .03, .15), (.17, -.03, .11), (0, -.06, .12)):
                k.ball(a * w * 1.3, 0, b * w * 1.3, (r * w * 1.2, .008, r * w * 1.2), ink, 12)
        elif motif == 'label':
            k.box(0, 0, -.02, w * .6, .012, h * .3, ink, .006)
        else:
            for i in range(3):
                k.box(0, 0, (i - 1.3) * h * .22, w * .82, .008, h * .08, ink, .003)
    return k


def pencil(k, x, y, z, long, c, r=.02, lean=0., tip=0.):
    with k.at(x, y, z, lean=lean, tip=tip):
        k.turned(0, 0, 0, [(r, 0), (r, long * .1)], PINK, 8).turned(0, 0, long * .1, [(r * 1.04, 0), (r * 1.04, long * .06)], '#d9dde6', 8, gloss=.5).turned(0, 0, long * .16, [(r, 0), (r, long * .66)], c, 7)
        k.turned(0, 0, long * .82, [(r, 0), (r * .36, long * .13)], '#f3d3a4', 8).turned(0, 0, long * .95, [(r * .36, 0), (0, long * .05)], '#5b4a48', 7)
    return k


def stationer():
    k = Kit(411)
    floor(k, '#fff6e4', 'tile', '#e7cfae', '#cdeedd')
    walls(k, '#eaf6ef', '#a9dcc3', WHITE, '#f5fbf7')
    # Notebooks with their faces to the front, four steps of them.
    with back(k, -.72):
        w = 2.2
        tones = ('#f7a9b8', '#a9c9ee', '#f8d383', '#c8b6f0', '#f9bb94', '#a5dcc0', '#f3a0a0')
        looks = ('dots', 'cloud', 'stripes', 'heart', 'star', 'label', 'dots', 'heart')
        for g in (1, -1):
            k.box(g * (w / 2 + .03), -.2, 0, .07, .4, 2.02, '#e9c08e', .025, split=5)
        k.box(0, -.02, 0, w, .03, 2.0, '#f7e0bd', .006, split=6).box(0, -.2, 2.0, w + .16, .44, .07, '#d9a273', .025, split=4)
        for r in range(4):
            z, deep = .16 + r * .47, .4 - .05 * r
            k.box(0, -deep / 2, z - .05, w, deep, .05, '#e9c08e', .014, split=4).box(0, -deep, z - .03, w, .02, .09, WHITE, .008, split=4)
            for i in range(6):
                with k.at(-w / 2 + .2 + .36 * i, -deep + .09, z, tip=-.13):
                    cover(k, .27, .35, tones[(i * 3 + r * 2) % 7], looks[(i + r * 3) % 8], (WHITE, '#fff3cf')[(i + r) % 2])
    # A window over a bar of tape rolls, no two alike.
    with left(k, .75, .98):
        k.window(0, 0, .95, 1.15, WHITE)
    with left(k, -.55, 1.02):
        k.box(0, -.01, -.1, 1.36, .03, 1.18, '#fffaf0', .02, split=4)
        for r in range(3):
            k.rod([(-.6, -.1, .12 + .34 * r), (.6, -.1, .12 + .34 * r)], .016, OAK, 7, 1)
            for g in (1, -1):
                k.rod([(g * .58, 0, .12 + .34 * r), (g * .58, -.1, .12 + .34 * r)], .016, OAK, 7, 1)
            for i in range(7):
                c = tones[(i * 2 + r * 3) % 7]
                with k.at(-.47 + .157 * i, -.1, .12 + .34 * r, PI / 2, tip=PI / 2):
                    k.turned(0, 0, -.05, [(.06, 0), (.125, 0), (.13, .012), (.13, .088), (.125, .1), (.06, .1), (.06, 0)], c, 20).turned(0, 0, -.052, [(.045, 0), (.062, 0), (.062, .104), (.045, .104), (.045, 0)], '#f3dcb8', 14)
    # A low chest of small drawers, with jars of pencils on top.
    with left(k, -.55):
        k.box(0, -.2, 0, 1.5, .38, .82, '#fffaf0', .03, split=4).box(0, -.2, .82, 1.58, .44, .05, '#e9c08e', .02, split=4)
        for i in range(5):
            for j in range(3):
                k.box(-.58 + .29 * i, -.395, .08 + .245 * j, .26, .02, .215, ('#cdeedd', '#fbd0da', '#fdeaa9', '#d5e6f8', '#e2d6fb')[(i + j * 2) % 5], .012).ball(-.58 + .29 * i, -.415, .19 + .245 * j, .018, OAK, 7)
        for i, c in enumerate(('#a9c9ee', '#f7a9b8', '#f8d383')):
            x = -.5 + .5 * i
            k.turned(x, -.2, .87, [(.09, 0), (.1, .02), (.1, .19), (.085, .19), (.08, .03), (0, .03)], c, 18)
            for j in range(7):
                a = j * TAU / 7
                pencil(k, x + math.cos(a) * .045, -.2 + math.sin(a) * .045, .9, .3 + .03 * (j % 3), tones[(j + i) % 7], .0165, math.cos(a) * .2, math.sin(a) * .2)
    # A pencil as tall as the door, and an eraser to sit on.
    pencil(k, 1.72, 1.42, 0, 2.25, '#f8d383', .13)
    k.box(1.62, .72, 0, .62, .42, .32, WHITE, .06, split=2).box(1.72, .72, -.003, .44, .43, .327, '#a9c9ee', .05, split=2)
    # The table in the middle: sheets of stickers, stacks of paper, a cup of brushes.
    with k.at(.92, -.28, 0):
        k.turned(0, 0, 0, [(.3, 0), (.26, .04), (.08, .07), (.07, .5), (.2, .55)], '#d9a273', 22).turned(0, 0, .55, [(.66, 0), (.7, .02), (.7, .05), (.66, .07), (0, .07)], '#f3d3a4', 36)
        for i, (x, y, t, c) in enumerate(((-.3, -.22, .2, PINK), (.02, -.4, -.12, '#d5e6f8'), (.33, -.2, .3, '#fdeaa9'))):
            with k.at(x, y, .622, t):
                k.box(0, 0, 0, .25, .33, .008, WHITE, .003)
                for a in range(2):
                    for b in range(3):
                        k.ball(-.055 + .11 * a, -.1 + .1 * b, .01, (.034, .034, .008), (c, tones[(a + b * 2 + i) % 7])[(a + b) % 2], 9)
        for i in range(6):
            with k.at(-.28, .22, .62 + .026 * i, .09 * ((i * 3) % 4 - 1.5)):
                k.box(0, 0, 0, .3, .24, .024, tones[(i * 2) % 7], .008).box(.008, -.004, .004, .295, .24, .015, WHITE, .004)
        k.turned(.24, .25, .62, [(.075, 0), (.085, .02), (.085, .17), (.07, .17), (.068, .03), (0, .03)], '#c8b6f0', 18)
        for j in range(6):
            a = j * TAU / 6
            pencil(k, .24 + math.cos(a) * .035, .25 + math.sin(a) * .035, .65, .27, tones[(j + 2) % 7], .0145, math.cos(a) * .2, math.sin(a) * .2)
        with k.at(.02, .12, .62, .25, size=.55):  # a globe-shaped sharpener
            k.ball(0, 0, .16, .15, '#f9bb94', 16, gloss=.2).box(0, 0, 0, .2, .2, .05, OAK, .02)
    # The counter by the door.
    cupboard(k, 1.62, -1.25, .6, .62, .56, '#a5dcc0', '#f3d3a4', 2)
    with k.at(1.55, -1.2, .62, .2):
        k.box(0, 0, 0, .28, .24, .12, '#f7a9b8', .03).box(0, .05, .11, .28, .12, .13, '#fbd0da', .03).box(0, -.012, .15, .18, .01, .06, '#fffdf6', .004)
    k.ball(1.78, -1.38, .67, (.045, .045, .04), BUTTER, 12, gloss=.6).ball(1.78, -1.38, .715, .013, BUTTER, 6, gloss=.6)
    rug(k, -.42, -.72, .74, '#fbd0da', WHITE, '#fff0f3')
    hanging(k, .92, -.28, 1.95, '#f8d383', .21)
    hanging(k, -.72, .55, 2.05, '#a5dcc0', .17)
    return k


# ---- the bookshop
def bookshop():
    k = Kit(412)
    floor(k, '#dcae80', 'wood', '#bf8d62')
    walls(k, '#fdeee0', '#8fbfae', WHITE)
    tones = (BERRY, BLUE, BUTTER, MINT, LAV, PEACH, PINK, '#fffaf0')
    # One arch of shelves around a window with a bench.
    with back(k, -.35):
        for g in (1, -1):
            with k.at(g * 1.12, 0, 0):
                k.box(0, -.16, 0, .86, .32, .1, '#c98f63', .02).box(0, -.012, 0, .86, .02, 2.05, '#f0d2aa', .005, split=5)
                for e in (1, -1):
                    k.box(e * .41, -.16, 0, .05, .32, 2.05, '#d9a273', .016, split=5)
                for r in range(5):
                    z = .1 + .39 * r
                    if r:
                        k.box(0, -.16, z - .04, .8, .3, .04, '#d9a273', .01, split=3)
                    books(k, -.37, .37 if r % 2 else .1, z, .19, -.15, tones, r * 3 + (g > 0) * 4, .29)
                    if not r % 2:
                        with k.at(.24, -.2, z, tip=-.12):
                            cover(k, .2, .27, tones[(r + (g > 0) * 3) % 7], ('star', 'heart', 'cloud')[r // 2], WHITE)
        k.box(0, -.16, 2.05, 3.16, .4, .09, '#c98f63', .03, split=6)
        with k.at(0, 0, .78):
            k.window(0, 0, 1.02, 1.18, WHITE)
        k.box(0, -.3, 0, 1.36, .58, .36, WHITE, .035, split=3).box(0, -.3, .36, 1.3, .54, .12, '#f7c3cb', .05, split=3)
        k.ball(-.42, -.2, .6, (.17, .1, .16), '#fdeaa9', 14).ball(.44, -.2, .58, (.16, .1, .14), '#bfe3cf', 14)
        for i in range(3):
            goods.book(k, .1, -.34, .485 + .05 * i, .24 - .02 * i, tones[(i * 3 + 1) % 7], .2 * (i - 1), .05)
    # The left wall: a slanted stand of new arrivals below a board.
    with left(k, -.35):
        for r in range(3):
            z, deep = .1 + .3 * r, .5 - .13 * r
            k.box(0, -deep / 2, z - .1, 1.9, deep, .1, ('#8fbfae', '#a9d3c4', '#c3e2d6')[r], .02, split=4).box(0, -deep, z - .02, 1.9, .02, .07, WHITE, .006, split=4)
            for i in range(6):
                with k.at(-.78 + .312 * i, -deep + .085, z, tip=-.16):
                    cover(k, .23, .29, tones[(i * 2 + r * 3) % 7], ('label', 'dots', 'star', 'heart', 'cloud', 'stripes')[(i + r * 2) % 6], (WHITE, '#fff3cf')[i % 2])
        with k.at(0, 0, 1.28):
            k.box(0, -.015, 0, 1.3, .035, .62, '#d9a273', .02, split=3).box(0, -.035, .05, 1.18, .01, .52, '#54766b', .004)
            with k.at(-.3, -.044, .3):  # an open book in chalk
                for g in (1, -1):
                    k.rod([(0, 0, -.1), (g * .09, 0, -.07), (g * .2, 0, -.1), (g * .2, 0, .1), (g * .09, 0, .13), (0, 0, .1)], .008, '#fffaf0', 5, 1)
                k.rod([(0, 0, -.1), (0, 0, .1)], .008, '#fffaf0', 5, 1)
            for i in range(3):
                k.rod([(.08, -.044, .43 - .13 * i), (.5 - .1 * (i % 2), -.044, .43 - .13 * i)], .009, ('#fdeaa9', '#fffaf0', '#fbd0da')[i], 5, 1)
    # An armchair to try the first page in, with a lamp over its shoulder.
    with k.at(1.28, 1.02, 0, -.55):
        k.box(0, 0, .1, .82, .72, .22, '#c8b6f0', .08, split=3).box(0, .27, .14, .82, .22, .78, '#d6c8f6', .1, split=3).box(0, -.06, .3, .54, .54, .14, '#e6dcfb', .06, split=2)
        for g in (1, -1):
            k.box(g * .37, -.04, .12, .18, .66, .44, '#d6c8f6', .085, split=2)
            for e in (1, -1):
                k.turned(g * .3, e * .26, 0, [(.03, 0), (.04, .12)], OAK, 10)
        k.ball(.06, .1, .56, (.16, .09, .15), '#f8d383', 14)
    with k.at(1.82, 1.5, 0):
        k.turned(0, 0, 0, [(.16, 0), (.14, .03), (.022, .05), (.02, 1.55)], '#b98657', 18).turned(0, 0, 1.45, [(.23, 0), (.13, .26), (0, .27)], '#fbd9a8', 22, glow=.5).ball(0, 0, 1.5, .06, '#fff0b8', 9, glow=1.)
    # Piles on the floor that nobody has found a shelf for.
    for x, y, n, s in ((1.86, .1, 7, 0), (1.55, -.02, 4, 3), (-.35, .82, 5, 5)):
        z = 0
        for i in range(n):
            w = .34 - .018 * i
            goods.book(k, x, y, z, w, tones[(i * 3 + s) % 7], .22 * ((i * 5 + s) % 4 - 1.5), .065)
            z += .068
    with k.at(1.55, -.02, .285):  # a cup left on the lower one
        cup_(k, 0, 0, 0, '#ffffff', CHOC, 1.1)
    # The counter: a bell, paper bags and a ribbon.
    cupboard(k, 1.52, -1.12, .82, .66, .58, '#8fbfae', '#f3d3a4', 2)
    with k.at(1.38, -1.1, .635, .15):
        for i in range(3):
            goods.book(k, 0, 0, .055 * i, .3 - .03 * i, tones[(i * 2 + 4) % 7], .12 * (i - 1), .052)
        for a in (0, PI / 2):
            with k.at(0, 0, 0, a):
                k.box(0, 0, .155, .32, .03, .012, BERRY, .004)
        for g in (1, -1):
            k.ball(g * .045, 0, .19, (.05, .028, .028), BERRY, 9)
    k.box(1.76, -1.05, .635, .17, .1, .24, '#f0d2aa', .012).box(1.76, -1.104, .7, .08, .006, .08, WHITE, .002).ball(1.72, -1.32, .68, (.045, .045, .04), BUTTER, 12, gloss=.6).ball(1.72, -1.32, .725, .013, BUTTER, 6, gloss=.6)
    rug(k, -.1, -.62, .84, '#bfe0d3', WHITE, '#e8f6f0')
    plant(k, -1.72, 1.42, '#f9bb94', .15, .62)
    hanging(k, -.1, -.4, 1.98, '#f3a0a0', .2)
    hanging(k, .8, .3, 2.12, '#f8d383', .16)
    return k


# ---- home: the walls and the floor take a colour of their own
def home():
    k = Kit(411)
    with left(k, .35, .95):
        k.window(0, 0, 1.15, 1.2, WHITE, box=True)
        for g in (1, -1):
            k.ball(g * .7, -.06, .58, (.1, .06, .74), '#fff6e6', 14).box(g * .7, -.07, .4, .2, .1, .05, BUTTER, .02)
        k.rod([(-.86, -.06, 1.34), (.86, -.06, 1.34)], .022, WOOD, 7, 2)
    for place, long in ((back(k), W), (left(k), D)):
        with place:
            k.box(0, -.025, 0, long, .05, .12, WHITE, .016, split=8).box(0, 0, H - .07, long, .05, .07, WHITE, .02, split=8)
    return k


def home_wall():
    k = Kit(412)
    for x, y, w, d in ((0, D / 2, W + .12, .12), (-W / 2, 0, .12, D + .12)):
        k.box(x, y, 0, w, d, H, '#ffffff', .03, split=12, tint=True)
    for place, long in ((back(k), W), (left(k), D)):
        with place:
            for i in range(round(long / .3)):
                k.box(-long / 2 + .3 * (i + .5), 0, .02, .15, .012, H - .1, rgb('#ffffff') * .95, .003, split=5, tint=True)
    return k


def home_floor():
    k = Kit(413)
    k.box(0, 0, -.2, W + .1, D + .1, .17, rgb('#ffffff') * .86, .05, split=8, tint=True)
    for i in range(9):
        y, cut = -D / 2 + D * (i + .5) / 9, -.7 + 1.4 * ((i * 5) % 3) / 2
        for x0, x1 in ((-W / 2, cut), (cut, W / 2)):
            k.box((x0 + x1) / 2, y, -.05, x1 - x0 - .012, D / 9 - .012, .05, rgb('#ffffff') * (1 - .05 * ((i * 7 + (x0 > -2)) % 3) / 2), .01, split=4, tint=True)
    return k


def museum():
    """Empty on purpose: the shelves, the cage and the three stands fill up with what someone has really found (src/world/inside.ts).

    Shelves: two rows of five on the left wall. Cage: at (-1.12, 1.0). Stands: at x = .1, .86 and 1.62, y = 1.18."""
    k = Kit(413)
    floor(k, '#fff3e6', 'tile', '#dcc6e6', '#e6dcf7')
    walls(k, '#f3ecfb', '#c9b8ec', WHITE, '#f8f3fd')
    # A cabinet with ten round niches.
    with left(k, -.02, .98):
        w, h = 2.62, 1.12
        k.box(0, -.03, -.04, w, .06, h + .08, '#fff6ea', .025, split=6)
        for z in (-.04, h / 2 - .02, h + .02):
            k.box(0, -.15, z - .02, w + .06, .32, .05, '#d79f70' if z < h else '#c98f63', .018, split=6)
        for g in (1, -1):
            k.box(g * (w / 2 + .01), -.15, -.04, .05, .32, h + .08, '#c98f63', .018, split=3)
        for i in range(5):
            for j in range(2):
                x, z = (i - 2) * .515, .03 + j * h / 2
                with k.at(x, -.062, z + .235):
                    a = np.linspace(0, TAU, 25)
                    k.rod(np.stack([np.cos(a) * .215, 0 * a, np.sin(a) * .215], 1), .016, ('#f7b9c6', '#a9d8ee', '#f8d995', '#b9e3c8', '#cdbdf2')[(i + j) % 5], 7, 0)
                k.box(x, -.29, z - .045, .17, .012, .035, WHITE, .004)
        k.plate([(-.5, h + .06), (.5, h + .06), (.34, h + .24), (0, h + .3), (-.34, h + .24)], .05, '#c98f63', .014)
        with k.at(0, -.035, h + .16):
            for i in range(5):
                a = -.9 + 1.8 * i / 4
                k.rod([(0, 0, -.05), (math.sin(a) * .11, -.01, -.05 + math.cos(a) * .12)], [.012, .026], '#ffc9b8', 8, 2)
    # The butterfly house: a cage of white wire over a bed of flowers.
    with k.at(-1.12, 1.0, 0):
        k.turned(0, 0, 0, [(.6, 0), (.6, .06), (.54, .09), (.54, .36), (.6, .39), (.6, .45), (0, .45)], WHITE, 40).turned(0, 0, .16, [(.548, 0), (.556, .02), (.556, .12), (.548, .14)], '#c9b8ec', 40).turned(0, 0, .44, [(.54, 0), (.5, .035), (0, .06)], '#a8d98e', 34)
        for i in range(14):
            a = i * TAU / 14
            c, n = math.cos(a), math.sin(a)
            k.rod([(c * .55, n * .55, .45), (c * .56, n * .56, .95), *[(c * .56 * math.cos(e), n * .56 * math.cos(e), 1.2 + math.sin(e) * .52) for e in np.linspace(0, 1.45, 8)]], .0105, '#fffdf8', 6, 0)
        for z, r in ((.82, .562), (1.2, .562), (1.52, .44)):
            a = np.linspace(0, TAU, 41)
            k.rod(np.stack([np.cos(a) * r, np.sin(a) * r, 0 * a + z], 1), .012, '#fffdf8', 6, 0)
        k.turned(0, 0, 1.7, [(.08, 0), (.05, .05), (.03, .06), (.05, .1), (.03, .14), (0, .16)], BUTTER, 14, gloss=.5)
        roll = np.random.default_rng(12)
        for i in range(17):
            a, r = i * 2.4, .11 + .36 * math.sqrt(i / 17)
            x, y, z = math.cos(a) * r, math.sin(a) * r, .48
            up = .1 + .13 * roll.random()
            k.rod([(x, y, z), (x * 1.03, y * 1.03, z + up)], .008, '#7fbf77', 5, 0)
            k.blooms([(x * 1.03, y * 1.03, z + up)], .043, ((PINK, BUTTER, LAV, WHITE, '#ffb08f')[i % 5],))
    # Three stands for favourites, the middle one higher, before a curtain.
    with back(k, .86, .1):
        for i in range(15):
            x = -1.16 + 2.32 * i / 14
            k.rod([(x, -.045, 2.1), (x + .01 * (i % 2), -.055, 1.0), (x, -.045, .0)], [.075, .088, .098], mix(rgb('#fbc6d0'), rgb('#f3acbc'), .6 * (i % 2)), 9, 1)
        k.box(0, -.08, 2.04, 2.5, .13, .16, '#f3a6b8', .05, split=5).rod([(-1.28, -.09, 2.24), (1.28, -.09, 2.24)], .03, BUTTER, 9, 2, gloss=.5)
        for g in (1, -1):
            k.ball(g * 1.3, -.09, 2.24, .055, BUTTER, 11, gloss=.5)
        for i in range(5):  # a scalloped edge with tassels
            x = -1.0 + .5 * i
            q = np.linspace(0, PI, 9)
            k.rod([(x - .25 * math.cos(e), -.15, 2.06 - .11 * math.sin(e)) for e in q], .018, BUTTER, 7, 0, gloss=.4).ball(x + .25, -.15, 2.02, .03, BUTTER, 8, gloss=.4)
    for x, h, c in ((.1, .5, '#a9d8ee'), (.86, .68, '#f8d995'), (1.62, .5, '#b9e3c8')):
        k.turned(x, 1.18, 0, [(.29, 0), (.29, .05), (.24, .08), (.22, .12), (.21, h - .1), (.25, h - .06), (.31, h - .03), (.31, h), (0, h)], WHITE, 30)
        k.turned(x, 1.18, h - .004, [(.29, 0), (.275, .035), (.15, .045), (0, .045)], c, 28)
        k.box(x, .955, h * .46, .22, .02, .1, BUTTER, .01, gloss=.4)
    # A rope before the stands.
    posts = [(-.36, .62), (.46, .5), (1.28, .5), (1.98, .66)]
    for x, y in posts:
        k.turned(x, y, 0, [(.085, 0), (.08, .02), (.02, .035), (.017, .47), (.034, .48), (.034, .52), (0, .55)], BUTTER, 14, gloss=.5)
    for (x0, y0), (x1, y1) in zip(posts, posts[1:]):
        k.rod([(x0 + (x1 - x0) * u, y0 + (y1 - y0) * u, .47 - .13 * math.sin(u * PI)) for u in np.linspace(0, 1, 11)], .02, '#e07f98', 8, 0)
    # A small friendly dinosaur, all bones.
    with k.at(1.18, -.78, 0, .5, 1.22):
        bone = '#fff6e0'
        k.box(0, 0, 0, 1.3, .62, .09, '#c98f63', .03, split=4).box(0, 0, .09, 1.2, .52, .03, '#a9b98a', .012, split=4)
        spine = [(.52, 0, .34), (.34, 0, .42), (.12, 0, .56), (-.1, 0, .6), (-.28, 0, .72), (-.36, 0, .9)]
        k.rod(spine, [.014, .026, .036, .036, .03, .028], bone, 9, 2)
        for i in range(8):
            u = i / 7 * 4.6
            q, e = int(u), u - int(u)
            p, r = np.array(spine[q]), np.array(spine[min(q + 1, 5)])
            k.ball(*(p + (r - p) * e), (.03 + .014 * min(i, 4) / 4,) * 3, bone, 9)
        for i in range(4):
            x, r = .12 - .085 * i, .13 - .016 * abs(i - 1.5)
            for g in (1, -1):
                k.rod([(x, g * .02, .57), (x - .01, g * r, .5), (x - .02, g * r * .95, .38), (x - .02, g * .03, .31)], .0125, bone, 6, 1)
        for x, far in ((.14, .11), (-.12, .1)):
            for g in (1, -1):
                k.rod([(x, g * .06, .48), (x + (.05 if x > 0 else -.03), g * far, .3), (x - .01, g * far, .15)], [.026, .021, .024], bone, 8, 2).ball(x - .035, g * far, .142, (.055, .034, .024), bone, 9)
        with k.at(-.43, 0, .98, 0, tip=0, lean=.12):
            k.ball(0, 0, 0, (.17, .125, .115), bone, 18).ball(-.12, 0, -.045, (.09, .085, .062), bone, 14).ball(.09, 0, .06, (.09, .1, .08), bone, 12)
            for g in (1, -1):
                k.ball(-.035, g * .108, .022, (.036, .02, .04), '#6b5a70', 11).ball(-.05, g * .122, .038, .009, '#ffffff', 6).ball(-.19, g * .034, -.025, (.012, .012, .012), '#6b5a70', 7).ball(-.09, g * .1, -.045, (.026, .012, .017), '#ffb9c0', 8)
            k.rod([(-.14, -.09, -.068), (-.2, 0, -.076), (-.14, .09, -.068)], .008, '#6b5a70', 6, 1)
        k.box(.36, -.3, .0, .26, .03, .14, WHITE, .012)
    # Pictures, a window and light from above.
    with left(k, -1.52, 1.25):
        k.window(0, 0, .42, .9, WHITE)
    with back(k, -1.12, 1.9):
        frame(k, 0, 0, .72, .42, BUTTER, sea)
    rug(k, -.55, -.75, .62, '#c9b8ec', WHITE, '#efe6fb')
    # Tickets.
    with k.at(-1.62, -1.3, 0, .45):
        k.box(0, 0, 0, .5, .36, .52, '#f7b9c6', .05).box(0, 0, .52, .58, .44, .05, WHITE, .02).box(0, -.19, .14, .34, .02, .22, WHITE, .02)
        for i, c in enumerate((BUTTER, MINT, PINK)):
            k.box(-.12 + .12 * i, -.04 + .03 * (i % 2), .57 + .001 * i, .13, .08, .012, c, .004)
    for x, y in ((-.6, -.2), (1.0, .2)):
        hanging(k, x, y, 1.95, '#c9b8ec' if x < 0 else '#f8d995', .17)
    return k


# ---- the island behind the mist
def secret():
    """An island shaped like a new moon, around a quiet bay. Level ground is z = 0, the sea lies at -.12."""
    import finds
    import nature
    k = Kit(577)
    r_, a_ = np.meshgrid(np.concatenate([np.linspace(0, 1.95, 84), [2.0, 2.05]]), np.linspace(0, TAU, 201), indexing='ij')
    x, y = r_ * np.cos(a_), r_ * np.sin(a_)
    over = lambda a, b, t: a + (b - a) * t
    smooth = lambda t: np.clip(t, 0, 1) ** 2 * (3 - 2 * np.clip(t, 0, 1))
    way = np.cos(a_ - math.radians(150))
    wide = .3 + .5 * (.5 + .5 * way) + .022 * np.sin(a_ * 7) + .015 * np.sin(a_ * 11 + 1)
    land = 1 - np.abs(r_ - 1.2) / wide
    # Open towards you, where the boat comes in.
    land = land * smooth((np.abs((a_ - math.radians(-38) + PI) % TAU - PI) - .34) / .5) - .001
    h = -.2 + .2 * smooth(land * 2.4)
    hill = np.exp(-(((x + 1.12) / .56) ** 2 + ((y - 1.02) / .52) ** 2) * 1.25)
    pool = np.hypot(x + .82, (y - .16) * 1.08)
    h = np.where(land > 0, h + .92 * hill * smooth(land * 3), h)
    h = np.where(pool < .44, np.minimum(h, -.1 + .1 * smooth((pool - .3) / .14)), h)
    sea = h < -.118
    deep = smooth((-.118 - h) / .08)
    foam = np.exp(-(((h + .13) / .013) ** 2))
    c = over(rgb('#f6dfb4'), rgb('#b9df95'), smooth((land - .52) / .2)[..., None])
    c = over(c, rgb('#96cf8d'), smooth((h - .14) / .5)[..., None])
    c = np.where((pool < .43)[..., None], rgb('#fbe3c0'), c)
    water = over(rgb('#b9ecec'), rgb('#79c4e4'), deep[..., None])
    water = over(water, rgb('#ffffff'), (.85 * foam)[..., None])
    c = np.where(sea[..., None], water, c)
    z = np.where(sea, -.12, h)
    edge = smooth((r_ - 1.93) / .12)
    z = z - .1 * edge ** 2
    v = np.stack([x, y, z], -1)
    n = unit(np.cross(np.gradient(v, axis=0), np.gradient(v, axis=1)) + A(0, 0, 1e-9))
    n = np.where((r_ < 1e-6)[..., None], A(0, 0, 1), n)
    rows, m = v.shape[:2]
    i, j = np.meshgrid(np.arange(rows - 1), np.arange(m - 1), indexing='ij')
    i = (i * m + j).ravel()
    f = np.concatenate([np.stack([i, i + m, i + m + 1], 1), np.stack([i, i + m + 1, i + 1], 1)])
    k.put(v.reshape(-1, 3), f, n.reshape(-1, 3), c.reshape(-1, 3), gloss=np.where(sea, .55, 0).ravel())
    k.turned(0, 0, 0, [(0, -.42), (1.5, -.42), (1.86, -.38), (2.03, -.3), (2.05, -.22)], '#79c4e4', 64, gloss=.4)
    # Tiny lights in the bay.
    for q in range(26):
        t, e = q * 2.4, .1 + .95 * math.sqrt(q / 26)
        px, py = .42 + math.cos(t) * e * .7, -.36 + math.sin(t) * e * .6
        if np.hypot(px, py) < 1.5:
            k.ball(px, py, -.112, (.02 + .008 * (q % 3),) * 2 + (.008,), ('#d9fff4', '#fff3c4', '#e7dcff')[q % 3], 7, glow=1.)
    # A warm spring under the hill, with a small fall running into it.
    k.turned(-.82, .16, -.06, [(.4, 0), (.39, .012), (.2, .014), (0, .014)], '#a5e8df', 34, gloss=.7)
    for q in range(3):
        t = np.linspace(0, TAU, 25)
        k.rod(np.stack([-.82 + np.cos(t) * (.1 + .09 * q), .28 + np.sin(t) * (.05 + .055 * q), 0 * t - .046], 1), .006, '#e9fffa', 5, 0)
    for q in range(17):
        t = q * TAU / 17
        s = .075 + .03 * ((q * 7) % 4) / 3
        px, py = -.82 + math.cos(t) * .46, .16 + math.sin(t) * .43
        k.ball(px, py, .0 + .012 * (q % 2) + (.05 if py > .4 else 0), (s * 1.15, s, s * .8), ('#e9e0ee', '#d8d0e4', '#f3e9e4')[q % 3], 10)
    w = np.linspace(0, 1, 15)
    p = np.stack([-.98 + .1 * w, .86 - .34 * w ** .8, .68 - .72 * w ** 1.7], 1)
    side = A(1, .32, 0) / math.hypot(1, .32)
    for u, tone, r in ((0, '#c4f1ee', .062), (.6, '#ffffff', .03), (-.6, '#e9fffa', .034), (.2, '#a5e3e6', .034)):
        k.rod(p + side * u * .085 + A(.0, -.012 * abs(u), .01), r, tone, 9, 2, gloss=.6)
    for q in range(6):
        k.ball(-.88 + .075 * (q - 2.5), .5 + .018 * (q % 2), -.03, (.05, .045, .035), '#ffffff', 8)
    for px, py, pz, s in ((-1.13, .84, .6, .13), (-.82, .82, .56, .12), (-1.17, .62, .28, .12), (-.72, .66, .22, .1)):
        k.ball(px, py, pz, (s * 1.1, s, s * .85), '#ded6e8', 11)
    # The moon came down to rest on the hill.
    with k.at(-1.2, 1.1, .83, -.5):
        k.ball(0, 0, .06, (.28, .19, .1), WHITE, 14).ball(-.22, .02, .04, (.14, .12, .08), WHITE, 11).ball(.22, -.02, .05, (.15, .12, .09), WHITE, 11)
        t = np.linspace(-2.35, .95, 27)
        q = np.linspace(0, 1, 27)
        k.rod(np.stack([.06 + np.cos(t) * .34, 0 * t, .53 + np.sin(t) * .34], 1), .012 + .098 * np.sin(q * PI) ** .8, '#ffe39a', 14, 2, glow=.85)
        k.plate(finds.shape([(math.cos(i * PI / 5 + PI / 2) * (.1 if i % 2 == 0 else .05), .61 + math.sin(i * PI / 5 + PI / 2) * (.1 if i % 2 == 0 else .05)) for i in range(10)], 3), .04, '#fff0b8', .012, glow=.9)
    # Somebody's house, in a shell that was once a sea snail's.
    with k.at(.42, 1.3, -.02, -.3, 1.0):
        n_ = 150
        t = np.linspace(0, 1, n_)
        a = t * 5 * TAU + 1.0
        big = .4 * (1 - t) ** .9 + .012
        path = np.stack([np.cos(a) * big * .62, np.sin(a) * big * .62, .27 + .98 * (1 - (1 - t) ** 1.2)], 1)
        c1, c2 = rgb('#f9b9c4'), rgb('#fff3e8')
        with k.at(0, 0, 0, lean=.1):
            finds.snake(k, path, big * .72 + .008, lambda e: mix(c1, c2, .5 + .5 * math.sin(e * 5 * TAU * 2)), 16, gloss=.25)
            k.ball(0, 0, .26, (.5, .5, .3), '#fff0e2', 24)
            k.ball(*path[-1], .05, BUTTER, 12, glow=.7).ball(*path[0], .3, '#fbd2d6', 18)
        with k.at(0, -.44, 0, tip=-.08):
            k.door(0, .27, .42, '#a88ad8', WHITE)
        for g in (1, -1):
            with k.at(g * .37, -.4, .33, g * .74, tip=-.12):
                t = np.linspace(0, TAU, 21)
                k.ball(0, .0, 0, (.085, .03, .085), '#ffe7a8', 14, glow=.45).rod(np.stack([np.cos(t) * .088, 0 * t - .02, np.sin(t) * .088], 1), .017, WHITE, 7, 0).rod([(-.08, -.03, 0), (.08, -.03, 0)], .008, WHITE, 5, 0).rod([(0, -.03, -.08), (0, -.03, .08)], .008, WHITE, 5, 0)
        for q in range(4):
            k.ball(.02 * (q % 2), -.62 - .17 * q, .012, (.12 - .008 * q, .075, .018), ('#fbe3d8', '#e9e0f6')[q % 2], 11)
    # Mushrooms that shine, crystals, a leaning palm with a hammock, and a chest.
    into(k, goods.glowcaps, -1.42, .1, 0, .3, .86, '#cdb9f6')
    into(k, goods.glowcaps, 1.28, .92, -.01, -.6, .52, '#f9b3c6')
    for px, py, tall, t, tone in ((-.5, 1.42, .52, .16, '#cbb8f6'), (-.36, 1.52, .38, .34, '#a9dcf2'), (-.62, 1.54, .4, -.24, '#f7bfd6'), (-.44, 1.32, .24, .5, '#e3d8ff')):
        with k.at(px, py, -.03, .4, lean=t):
            k.turned(0, 0, 0, [(.058, 0), (.078, .1), (.074, tall * .78), (.0, tall)], tone, 6, gloss=.75, glow=.32)
    into(k, nature.palm, -1.66, -.42, 0, -.75, .92, '#9ed38c')
    into(k, goods.hammock, 1.2, .42, -.01, 2.0, .62, '#f7c3a8')
    with k.at(-.1, -1.2, -.01, .5, .72):
        k.box(0, 0, 0, .5, .34, .22, '#c98f63', .03, split=4)
        for g in (-.19, 0, .19):
            k.box(g, -.005, -.004, .035, .36, .235, BUTTER, .01, gloss=.45)
        with k.at(0, .17, .22, tip=-1.05):

            k.box(0, -.17, 0, .5, .34, .1, '#c98f63', .045, split=4)
            for g in (-.19, 0, .19):
                k.box(g, -.17, .004, .035, .35, .105, BUTTER, .01, gloss=.45)
        for q in range(15):
            k.ball(-.17 + .085 * (q % 5), -.09 + .09 * (q // 5), .225 + .02 * ((q * 3) % 4), .045, ('#fff6ea', '#ffe39a', '#fbd3e0')[q % 3], 10, gloss=.7, glow=.2 * (q % 3 == 1))
    into(k, goods.rowboat, .5, -.62, -.16, 2.3, .6)
    # Flowers, small shells and a string of stars between the palm and the shell house.
    roll = np.random.default_rng(5)
    for px, py in ((-1.55, .62), (-1.3, -.32), (-1.62, .42), (.02, 1.6), (.96, 1.24), (-.12, 1.02), (-1.36, .4), (.98, .5)):
        for q in range(3):
            fx, fy = px + (roll.random() - .5) * .3, py + (roll.random() - .5) * .3
            k.rod([(fx, fy, -.02), (fx + .01, fy, .1)], .008, '#7fbf77', 5, 0).blooms([(fx + .01, fy, .1)], .042, ((PINK, WHITE, LAV)[q],))
    for px, py, tone in ((-.98, -1.2, '#fbd3da'), (-.36, -1.36, '#fff3e0'), (1.36, -.34, '#dfd3fa'), (.42, -1.5, '#fde2a6')):
        k.ball(px, py, -.005, (.05, .04, .022), tone, 9)
    q = np.linspace(0, 1, 25)
    a0, a1 = A(-1.32, -.62, 1.52), A(.44, 1.26, 1.29)
    line = a0 + (a1 - a0) * q[:, None] - A(0, 0, 1) * (.34 * np.sin(q * PI))[:, None]
    k.rod(line, .0075, WHITE, 5, 1)
    for e in range(2, 24, 3):
        with k.at(*(line[e] - A(0, 0, .09)), .75):
            k.plate(finds.shape([(math.cos(i * PI / 5 + PI / 2) * (.075 if i % 2 == 0 else .036), math.sin(i * PI / 5 + PI / 2) * (.075 if i % 2 == 0 else .036)) for i in range(10)], 3), .025, ('#ffe39a', '#ffc7d5', '#cdbdf6')[(e // 3) % 3], .008, glow=.8)
    return k


ROOMS = {f.__name__: f for f in (cafe, bakery, library, florist, lighthouse, hall, boutique, furniture, post, studio, stationer, bookshop, museum, secret, home)}
HOME = {f.__name__: f for f in (home_wall, home_floor)}
