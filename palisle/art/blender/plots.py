"""What comes with the land that can be bought: a beach, a flower hill and a tiny island. Everything stands on z = 0 and looks at -y."""
import math
import numpy as np
from finds import net
from kit import BUTTER, CREAM, GRASS, LAV, LEAF, OAK, PEACH, PI, PINK, STONE, TAU, TINT, WOOD, Kit
import kit
from toy import A, mix, rgb, unit

SAND, WHITE = '#f6e4c4', '#fffaf0'
fine = kit.fine


def shell(k, size, ribs, c1, c2, inner, deep, wide=1.15, m=9, each=4, thick=.022, **o):
    """Half of a scallop: it opens upwards from the origin and bulges towards -y."""
    m, n = fine(m, 4), ribs * fine(each, 2) + 1
    t, a = np.linspace(.04, 1, m)[:, None], np.linspace(-wide, wide, n)[None]
    wave = np.cos(a / wide * ribs * PI)
    far = size * (1 - .16 * (np.abs(a) / wide) ** 2.4) * (t + .04 * wave * t ** 3)
    y = -deep * np.sin(t * PI * .72) ** .8 * (1 - .45 * (np.abs(a) / wide) ** 2) - .045 * size * wave * t
    v = np.stack([np.sin(a) * far, y, np.cos(a) * far], 2)
    c = mix(rgb(c1), rgb(c2), (.6 * (.5 - .5 * wave) + .4 * (.5 + .5 * np.sin(t * 15.)) * np.ones_like(a))[..., None])
    net(k, v, c, m, n, gloss=.2, **o)
    net(k, v[:, ::-1] + A(0, thick, 0), np.broadcast_to(rgb(inner), v.shape), m, n, gloss=.55)
    return k.rod(v[-1] + A(0, thick / 2, 0), thick * .72, c2, 6, 1, **o)


def scallop():
    """A shell on the sand, as it was washed up."""
    k = Kit(801)
    with k.at(0, .09, .03, tip=-1.24):
        shell(k, .2, 6, '#dadada', '#ffffff', '#fff3ea', .07, m=6, each=4, thick=.012, tint=True)
        for g in (1, -1):
            k.ball(g * .032, .0, .005, (.034, .016, .022), rgb('#ececec'), 6, tint=True)
    return k


def seastar():
    k = Kit(802)
    for i in range(5):
        a = PI / 2 + i * TAU / 5
        c, s = math.cos(a), math.sin(a)
        k.rod([(0, 0, .03), (c * .1, s * .1, .032), (c * .2, s * .2, .014)], [.066, .05, .02], rgb('#ffffff') * .96, 8, 2, tint=True)
        if kit.FINE[0]:
            for j in range(3):
                q = .05 + .05 * j
                k.ball(c * q, s * q, .087 - .017 * j, .011 - .002 * j, '#fff6e6', 5)
    return k


def driftwood():
    """A log the sea has made smooth."""
    k, c = Kit(803), '#d9c4b0'
    q = np.linspace(0, 1, fine(12, 6))
    k.rod(np.stack([-.72 + 1.44 * q, .07 * np.sin(q * 5.), .1 + .035 * np.sin(q * 4. + .6)], 1), .125 - .05 * q + .012 * np.sin(q * 19.), c, 12, 2)
    k.rod([(-.2, -.02, .15), (-.27, -.12, .33), (-.4, -.16, .46)], [.055, .042, .022], rgb(c) * 1.03, 8, 2).rod([(.22, .02, .13), (.34, .16, .24), (.4, .3, .27)], [.05, .036, .018], rgb(c) * .97, 8, 2)
    if kit.FINE[0]:
        k.ball(-.722, 0, .12, (.012, .085, .085), '#f1e3d2', 12).ball(-.732, 0, .12, (.008, .045, .045), '#c9ad95', 10)
        for i in range(4):  # lines in the wood
            z, y = .17 + .012 * (i % 2), -.075 + .045 * i
            k.rod([(-.5 + .1 * i, y - .02, z + .03), (-.1 + .1 * i, y, z + .036), (.3 + .06 * i, y + .02, z)], .006, '#bfa68f', 4, 1)
    k.ball(-.1, -.16, 0, (.3, .12, .05), SAND, 12).ball(.45, .12, 0, (.28, .13, .045), SAND, 12)
    return k


def plume():
    """Tall grass with soft tops, at the edge of the sand."""
    k = Kit(804)
    n = fine(11, 6)
    for i in range(n):
        a, h, out = i * 2.4, .34 + .16 * ((i * 7) % 5) / 5, .2 + .05 * (i % 3)
        c, s = math.cos(a), math.sin(a)
        q = np.linspace(0, 1, fine(6, 4))
        p = np.stack([c * (.03 + out * q ** 1.7), s * (.03 + out * q ** 1.7), h * np.sin(q * 1.9) / math.sin(1.57)], 1)
        side = A(-s, c, 0) * (.022 * (1 - q) ** .7 + .002)[:, None]
        v, m = np.concatenate([p - side, p + side]), len(q)
        f = [t for j in range(m - 1) for t in ((j, j + 1, m + j + 1), (j, m + j + 1, m + j))]
        up = unit(np.tile([c * -.4, s * -.4, 1.], (2 * m, 1)))
        tone = np.tile(rgb('#a9c98c') * (1 - q[:, None]) + rgb('#dfe3a8') * q[:, None], (2, 1))
        k.put(v, f, up, tone).put(v - A(0, 0, .003), f, -up, tone * .86)
    for i in range(3):
        a, h = i * TAU / 3 + .7, .72 + .09 * i
        c, s = math.cos(a), math.sin(a)
        k.rod([(c * .02, s * .02, 0), (c * .06, s * .06, h * .55), (c * .13, s * .13, h * .8)], .009, '#c9c78a', 5, 1)
        q = np.linspace(0, 1, fine(8, 5))
        k.rod(np.stack([c * (.13 + .1 * q * q), s * (.13 + .1 * q * q), h * (.76 + .3 * np.sin(q * 1.5))], 1), .012 + .05 * np.sin(np.clip(q * .9 + .08, 0, 1) * PI) ** .8, TINT, 9, 2, tint=True)
    return k


def bigshell():
    """A shell as large as a bed. Its pearl is the lamp of the beach."""
    k = Kit(805)
    k.ball(0, .02, -.02, (1.02, .8, .17), SAND, 30)
    with k.at(0, .42, .14, tip=-.36):
        shell(k, 1.06, 9, '#ffb3bd', '#ffe3d8', '#fff1f0', -.34, m=16, each=6, thick=.05)
    with k.at(0, .42, .12, tip=1.36):
        shell(k, .98, 9, '#ffb3bd', '#ffe3d8', '#fff1f0', .24, m=16, each=6, thick=.05)
    k.ball(0, .42, .13, (.26, .13, .13), '#ff9dac', 16, gloss=.3)
    for g in (1, -1):
        k.ball(g * .27, .42, .13, (.13, .1, .1), '#ffb3bd', 12, gloss=.3)
    k.ball(0, -.1, .2, (.42, .34, .1), '#ffd3da', 24).ball(0, -.1, .45, .235, '#fff6e6', 28, gloss=.9, glow=1.).ball(-.08, -.28, .55, (.05, .03, .05), '#ffffff', 10, gloss=.95, glow=1.)
    for x, y, r, c in ((-.86, -.3, .12, '#efe3dd'), (-.7, -.46, .08, '#f6d9d0'), (.84, -.24, .1, '#e3dbe6'), (.92, .1, .14, '#efe3dd')):
        k.ball(x, y, .06, (r, r * .85, r * .62), c, 10)
    with k.at(.62, -.5, .1, .5, tip=-.2):
        for i in range(5):
            a = PI / 2 + i * TAU / 5
            k.rod([(0, 0, 0), (math.cos(a) * .09, math.sin(a) * .09, 0), (math.cos(a) * .17, math.sin(a) * .17, -.02)], [.058, .042, .018], '#ffb07f', 8, 2)
    return k


def sundial():
    """A clock that only counts the sunny hours, in a ring of flowers."""
    k = Kit(806)
    k.turned(0, 0, -.12, [(.72, 0), (.72, .14), (.68, .19), (.0, .2)], '#efe6da', 30)
    k.turned(0, 0, .06, [(.34, 0), (.33, .05), (.23, .1), (.17, .2), (.15, .38), (.18, .5), (.3, .57), (.31, .62)], WHITE, 26)
    k.turned(0, 0, .66, [(.44, 0), (.5, .03), (.5, .08), (.46, .105), (0, .11)], '#fff1d2', 36)
    k.turned(0, 0, .766, [(.4, 0), (.415, .008), (.4, .014), (.385, .008)], '#f2c36b', 36)
    for i in range(12):
        a = i * TAU / 12
        big = i % 3 == 0
        k.ball(math.cos(a) * .335, math.sin(a) * .335, .772, (.034, .034, .016) if big else (.019, .019, .012), '#f39aa8' if big else '#f2c36b', 9 if big else 7)
    with k.at(0, .14, .765, PI / 2):  # the hand that throws the shadow
        k.plate([(-.3, 0), (.12, 0), (.12, .05), (.07, .3), (.045, .315), (-.02, .24)], .035, '#f2b04f', .012, back=True, gloss=.4)
    n = 22
    for i in range(n):
        a = i * TAU / n
        c, s, r = math.cos(a), math.sin(a), .8 + .05 * math.sin(i * 2.6)
        k.ball(c * r, s * r, .03, (.13, .13, .11 + .02 * (i % 2)), rgb(LEAF) * (.95 + .05 * (i % 3)), 8)
    k.blooms([(math.cos(i * TAU / 26) * (.84 + .06 * math.sin(i * 1.9)), math.sin(i * TAU / 26) * (.84 + .06 * math.sin(i * 1.9)), .145 + .02 * (i % 2)) for i in range(26)], .062)
    # A vine up the foot.
    q = np.linspace(0, 1, 16)
    k.rod(np.stack([np.cos(q * 8 - 1.6) * (.27 - .06 * np.sin(q * 3)), np.sin(q * 8 - 1.6) * (.27 - .06 * np.sin(q * 3)), .1 + .46 * q], 1), .014, '#7fb86f', 5, 1)
    for i in range(1, 15, 2):
        a, z = q[i] * 8 - 1.6, .1 + .46 * q[i]
        k.ball(math.cos(a) * .27, math.sin(a) * .27, z, (.045, .045, .03), LEAF, 7)
        if i % 4 == 1:
            k.blooms([(math.cos(a) * .3, math.sin(a) * .3, z + .03)], .034, (PINK,))
    return k


def moonpost():
    """A stone lamp with a moon in it, for whoever comes over the stones."""
    k = Kit(807)
    for i in range(7):
        a, r = i * TAU / 7 + .3, .17 + .05 * ((i * 3) % 4) / 4
        k.ball(math.cos(a) * .4, math.sin(a) * .4, .02, (r, r * .9, r * .72), ('#e9e2de', '#f3e6da', '#e2dbe8')[i % 3], 12)
    k.turned(0, 0, 0, [(.33, 0), (.32, .12), (.2, .2), (.13, .32), (.11, .62), (.13, .84), (.25, .92), (.27, .98), (.25, 1.02), (0, 1.03)], '#eee5dc', 22)
    # The room of the lamp: four posts and the moon between them.
    for i in range(4):
        a = i * TAU / 4
        k.rod([(math.cos(a) * .22, math.sin(a) * .22, 1.0), (math.cos(a) * .27, math.sin(a) * .27, 1.3), (math.cos(a) * .24, math.sin(a) * .24, 1.6)], .022, '#e6dbd0', 7, 1)
    m = 21
    o = np.linspace(.62, TAU - .62, m) + .75
    e = np.linspace(.9, TAU - .9, m) + .75
    out, inn = np.stack([np.cos(o), np.sin(o)], 1) * .23, np.stack([np.cos(e), np.sin(e)], 1) * .175 + .092 * np.array([math.cos(.75), math.sin(.75)])
    mid = (out + inn) / 2
    k.rod(np.stack([mid[:, 0], np.zeros(m), mid[:, 1] + 1.3], 1), np.linalg.norm(out - inn, axis=1) / 2 + .012, '#ffe9a6', 10, 2, glow=1.)
    k.ball(.11, 0, 1.38, .042, '#fff3c4', 8, glow=1.)
    k.dome(0, 0, 1.6, .4, .24, '#b9aee8', 4, .17)
    k.turned(0, 0, 1.58, [(.1, 0), (.36, .0), (.41, .02), (.38, .05)], '#d9cff2', 22)
    k.ball(0, 0, 1.86, .055, BUTTER, 10, gloss=.5)
    # Moss, and flowers that open at night.
    k.ball(-.16, -.24, .15, (.13, .09, .05), GRASS, 9).ball(.2, .12, .19, (.1, .08, .04), GRASS, 9)
    return k.blooms([(-.44, -.34, .12), (-.33, -.46, .1), (.43, -.36, .13), (.52, -.2, .1), (.1, -.52, .1)], .06, (LAV, WHITE, BUTTER))


PLOTS = {f.__name__: f for f in (scallop, seastar, driftwood, plume, bigshell, sundial, moonpost)}
