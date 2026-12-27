"""Butterflies that visit after a round, and what the sea leaves on the beach (src/finds.ts).

A butterfly is one shape with its wings open, lying in the plane z = 0 with its head towards +y, and a second one,
`<name>_wing`, of its right wing alone, so the wings can beat in the museum. White takes no colour here: each kind has its own."""
from kit import *

DARK, GOLD, SAND = '#6b4f5c', '#f7cd6b', '#f7e3c4'


def shape(points, n=5):
    """A smooth closed outline through a few points."""
    p = np.array(points, F)
    m, out = len(p), []
    for i in range(m):
        a, b, c, d = p[i - 1], p[i], p[(i + 1) % m], p[(i + 2) % m]
        for t in np.linspace(0, 1, n, endpoint=False):
            out.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    out = np.array(out)
    area = np.sum(out[:, 0] * np.roll(out[:, 1], -1) - np.roll(out[:, 0], -1) * out[:, 1])
    return out if area > 0 else out[::-1]


FORE = [(.02, .02), (.2, .3), (.48, .5), (.68, .47), (.66, .25), (.42, .06), (.2, -.02)]
HIND = [(.02, 0), (.24, .0), (.46, -.08), (.5, -.28), (.36, -.46), (.18, -.4), (.05, -.16)]


def flat(k, outline, c, z, deep=.02, scale=1., about=(0, 0), **o):
    """A soft plate lying flat."""
    p = (np.array(outline) - about) * scale + about
    with k.at(0, 0, z, tip=-PI / 2):
        k.plate([(x, y) for x, y in p], deep, c, min(deep * .45, .012), back=True, **o)
    return k


def spot(k, x, y, r, c, z=.022, **o):
    return k.ball(x, y, z, (r, r, .009), c, 9, **o)


def half(k, name):
    """The right wing of one kind."""
    a, b, rim, more = KINDS[name]
    fore, hind = shape(more.get('fore', FORE)), shape(more.get('hind', HIND))
    mf, mh = fore.mean(0), hind.mean(0)
    flat(k, hind, rim, -.004), flat(k, fore, rim, .006)
    flat(k, hind, b, .006, .016, .84, mh), flat(k, fore, a, .016, .016, .84, mf)
    flat(k, fore, more.get('light', '#fffaf0'), .025, .012, .46, mf - (.07, .05))
    what = more.get('mark', 'dots')
    if what == 'dots':
        for x, y, r in ((.56, .38, .045), (.5, .22, .035), (.36, -.3, .05), (.42, -.16, .03)):
            spot(k, x, y, r, more.get('dot', '#ffffff'), .03, glow=more.get('glow', 0.))
    elif what == 'eyes':
        for x, y, r in ((.5, .34, .085), (.33, -.24, .08)):
            spot(k, x, y, r, rim, .03), spot(k, x, y, r * .68, more.get('dot', '#fff3b8'), .036, glow=more.get('glow', 0.)), spot(k, x + r * .1, y + r * .1, r * .28, DARK, .042)
    elif what == 'hearts':
        for x, y, r in ((.5, .34, .1), (.33, -.24, .1)):
            for g in (1, -1):
                spot(k, x + g * r * .36, y + r * .2, r * .5, more['dot'], .032)
            spot(k, x, y - r * .22, r * .48, more['dot'], .032)
    elif what == 'lines':
        for i in range(4):
            y0, y1 = .1 + i * .085, .15 + i * .1
            k.rod([(.24 + i * .035, y0, .036), (.42 + i * .02, y1, .04), (.6 - .012 * i, y1 + .012, .036)], .008, DARK, 5, 1)
        for i in range(3):
            k.rod([(.2, -.1 - i * .085, .024), (.4 - i * .03, -.12 - i * .09, .026)], .008, DARK, 5, 1)
    elif what == 'flakes':
        for x, y, r in ((.5, .33, .1), (.33, -.24, .09)):
            for i in range(3):
                q = i * PI / 3
                k.rod([(x - math.cos(q) * r, y - math.sin(q) * r, .034), (x + math.cos(q) * r, y + math.sin(q) * r, .034)], .011, '#ffffff', 5, 1)
    elif what == 'drops':
        for x, y, r in ((.54, .36, .05), (.42, .25, .04), (.36, -.3, .05), (.26, -.18, .035)):
            spot(k, x, y, r, more['dot'], .03, gloss=.8), k.rod([(x, y + r * .6, .03), (x, y + r * 1.9, .03)], [r * .7, .003], more['dot'], 7, 0, gloss=.8)
    elif what == 'puffs':
        for x, y, r in ((.6, .43, .1), (.66, .32, .085), (.5, .47, .085), (.36, -.4, .085), (.46, -.26, .08), (.24, -.42, .07)):
            k.ball(x, y, .012, (r, r, .035), '#ffffff', 10)
    return k


def trunk(k, c='#7a5a66', nose='#8d6b78'):
    k.ball(0, -.12, .03, (.038, .2, .036), c, 11).ball(0, .1, .035, (.05, .08, .048), c, 11).ball(0, .22, .045, (.056, .056, .054), nose, 12)
    for g in (1, -1):
        k.ball(g * .032, .245, .078, (.014, .014, .016), '#33262e', 8).ball(g * .027, .25, .088, .005, '#ffffff', 5)
        k.rod([(g * .02, .26, .07), (g * .07, .38, .11), (g * .14, .45, .13)], .009, c, 6, 1).ball(g * .145, .455, .132, .02, nose, 7)
    return k


POINT = [(.02, .02), (.2, .3), (.46, .52), (.74, .56), (.66, .28), (.42, .06), (.2, -.02)]
TAIL = [(.02, 0), (.24, .0), (.46, -.08), (.44, -.28), (.36, -.4), (.3, -.7), (.22, -.44), (.05, -.16)]
ROUND = [(.02, .02), (.16, .3), (.4, .5), (.62, .44), (.64, .2), (.44, .02), (.2, -.03)]
# Upper wing, lower wing, edge, and what makes it this kind.
KINDS = {
    'lemon': ('#ffe08f', '#fff0b8', '#f5b95c', {'mark': 'dots', 'dot': '#f59f55'}),
    'dawn': ('#ffc4b0', '#ffe2bd', '#f29a92', {'mark': 'dots', 'dot': '#fff6df', 'fore': POINT}),
    'meadow': ('#bfe39c', '#e2f2b6', '#7dbb7a', {'mark': 'eyes', 'dot': '#fff3b8'}),
    'dusk': ('#ffa98a', '#c9a4e4', '#a46fae', {'mark': 'eyes', 'dot': '#ffd98a', 'fore': POINT, 'hind': TAIL}),
    'moon': ('#b9b0f5', '#d3ccfb', '#7d73c9', {'mark': 'dots', 'dot': '#fff2ae', 'glow': 1., 'hind': TAIL, 'light': '#dcd6ff'}),
    'cloud': ('#e3ecfb', '#f3f7ff', '#bcd0ee', {'mark': 'puffs', 'fore': ROUND}),
    'rain': ('#a5d2f5', '#cbe8fb', '#5e9fd6', {'mark': 'drops', 'dot': '#4f95d3', 'hind': TAIL}),
    'snow': ('#d9f3ff', '#ecfaff', '#92cdec', {'mark': 'flakes', 'light': '#c6e9fb'}),
    'feast': ('#ffb4cd', '#ffd7a8', '#ee7f9f', {'mark': 'hearts', 'dot': '#e8627f', 'fore': ROUND}),
    'scholar': ('#fbeed3', '#f6dfb6', '#b98a68', {'mark': 'lines', 'fore': ROUND, 'light': '#fffaf0'}),
}


def fly(name, body=True, both=True):
    def make():
        k = Kit(700 + list(KINDS).index(name))
        half(k, name)
        if both:
            n = len(k.parts)
            for v, f, nor, c, u, g in k.parts[:n]:
                k.parts.append((v * (-1, 1, 1), f[:, ::-1], nor * (-1, 1, 1), c, u, g))
        if body:
            trunk(k)
        return k
    return make


# ---- from the sea; each about .6 wide, standing on z = 0 with its best side to the front
def on(k, lean=0.):
    """Leaning back a little, on a small heap of sand."""
    k.ball(0, .02, 0, (.27, .2, .07), SAND, 18)
    return k


def net(k, v, c, m, n, **o):
    """A surface through m rows of n points, seen from outside. `v` is (m, n, 3) and `c` as many colours."""
    du, dv = np.gradient(v, axis=0), np.gradient(v, axis=1)
    nor = unit(np.cross(du, dv).reshape(-1, 3) + 1e-9)
    i, j = np.meshgrid(np.arange(m - 1), np.arange(n - 1), indexing='ij')
    i = (i * n + j).ravel()
    return k.put(v.reshape(-1, 3), np.concatenate([np.stack([i, i + n, i + n + 1], 1), np.stack([i, i + n + 1, i + 1], 1)]), nor, np.asarray(c).reshape(-1, 3), **o)


def snake(k, p, r, tone, sides=14, up=(0, 0, 1), **o):
    """One smooth tube with the colour of each ring from `tone(0..1)`."""
    p, r = np.asarray(p, F), np.asarray(r, F)
    m = len(p)
    t = unit(np.gradient(p, axis=0))
    a = unit(np.cross(t, np.array(up, F)) + 1e-9)
    b = np.cross(a, t)
    q = np.linspace(0, TAU, sides + 1)
    ring_ = p[:, None] + r[:, None, None] * (np.cos(q)[None, :, None] * a[:, None] + np.sin(q)[None, :, None] * b[:, None])
    c = np.repeat(np.array([tone(x) for x in np.linspace(0, 1, m)])[:, None], sides + 1, 1)
    nor = unit((ring_ - p[:, None]).reshape(-1, 3) + 1e-9)
    i, j = np.meshgrid(np.arange(m - 1), np.arange(sides), indexing='ij')
    i = (i * (sides + 1) + j).ravel()
    return k.put(ring_.reshape(-1, 3), np.concatenate([np.stack([i, i + sides + 1, i + sides + 2], 1), np.stack([i, i + sides + 2, i + 1], 1)]), nor, c.reshape(-1, 3), **o)


def fan(k, size, ribs, c1, c2, inner, deep=.16, wide=1.2, **o):
    """Half of a scallop: it opens upwards from the origin, bulging towards -y."""
    m, n = 14, ribs * 6 + 1
    t, a = np.linspace(.04, 1, m)[:, None], np.linspace(-wide, wide, n)[None]
    wave = np.cos(a / wide * ribs * PI)  # +1 on a rib
    far = size * (1 - .16 * (np.abs(a) / wide) ** 2.4) * (t + .035 * wave * t ** 3)
    y = -deep * np.sin(np.clip(t, 0, 1) * PI * .72) ** .8 * (1 - .45 * (np.abs(a) / wide) ** 2) - .022 * wave * t
    v = np.stack([np.sin(a) * far, y, np.cos(a) * far], 2)
    band = .5 + .5 * np.sin(t * 15.)
    c = mix(rgb(c1), rgb(c2), (.62 * (.5 - .5 * wave) + .38 * band * np.ones_like(a))[..., None])
    net(k, v, c, m, n, **o)
    back_ = v[:, ::-1] + A(0, .022, 0)
    net(k, back_, np.broadcast_to(rgb(inner), v.shape), m, n, gloss=.55)
    k.rod(v[-1] + A(0, .011, 0), .016, c2, 7, 1, **o)
    return k


def scallop():
    k = on(Kit(720))
    with k.at(0, .05, .06, tip=.1):
        fan(k, .5, 9, '#ff9fae', '#ffe0d0', '#fff0ea', .19, gloss=.25)
        for g in (1, -1):
            with k.at(g * .07, 0, .015, lean=g * .5):
                k.box(0, 0, 0, .15, .06, .1, '#ffb9b4', .025, gloss=.25)
        for g in (1, -1):
            k.ball(g * .07, -.185, .24, (.019, .011, .025), '#33262e', 8).ball(g * .064, -.195, .25, .006, '#ffffff', 5).ball(g * .125, -.17, .205, (.026, .01, .016), '#ff7f8f', 8)
        k.rod([(-.026, -.192, .2), (0, -.197, .184), (.026, -.192, .2)], .0075, DARK, 5, 1)
    return k


def spire():
    k = on(Kit(721))
    n = 150
    t = np.linspace(0, 1, n)
    a = t * 6 * TAU + 1.2
    big = .165 * (1 - t) ** .92 + .006
    p = np.stack([np.cos(a) * big * .72, np.sin(a) * big * .72, .11 + .5 * (1 - (1 - t) ** 1.25)], 1)
    c1, c2 = rgb('#f3b57c'), rgb('#fff1da')
    with k.at(0, .02, 0, tip=-.1, lean=.1):
        snake(k, p, big * .72 + .004, lambda x: mix(c1, c2, .5 + .5 * math.sin(x * 6 * TAU * 2)), 12, gloss=.3)
        k.ball(*p[0], big[0] * .72, '#fff1da', 14, gloss=.3).ball(0, 0, .13, (.12, .12, .08), '#f3b57c', 14)
        k.ball(p[0][0] * 1.0, p[0][1] - .075, .105, (.07, .03, .05), '#d98f63', 12)
    return k


def cowrie():
    k = on(Kit(722))
    k.ball(0, 0, .2, (.27, .2, .17), '#fff0dc', 44, gloss=.6)
    roll = np.random.default_rng(5)
    k.ball(0, .012, .24, (.238, .178, .15), '#eebb85', 44, gloss=.6)
    for i in range(18):
        a, h = i * 2.4, .3 + .68 * (i / 18)
        x, y = math.cos(a) * math.sqrt(1 - h * h), math.sin(a) * math.sqrt(1 - h * h)
        r = .02 + .014 * roll.random()
        k.ball(x * .234, .012 + y * .175, .24 + h * .147, (r, r, r * .45), '#b3764b', 11, gloss=.6)
    for g in (1, -1):
        k.ball(g * .07, -.187, .19, (.02, .012, .025), '#33262e', 8).ball(g * .064, -.198, .2, .006, '#ffffff', 5).ball(g * .13, -.168, .155, (.028, .01, .018), '#ff9f9f', 8)
    return k.rod([(-.025, -.197, .155), (0, -.2, .14), (.025, -.197, .155)], .007, DARK, 5, 1)


def star():
    k = on(Kit(723))
    with k.at(0, -.02, .3, tip=-.2):
        for i in range(5):
            a = PI / 2 + i * TAU / 5
            c, s = math.cos(a), math.sin(a)
            k.rod([(0, 0, 0), (c * .16, -.01, s * .16), (c * .31, 0, s * .31)], [.115, .085, .042], '#ff9f86', 12, 3)
            for j in range(3):
                q = .11 + .075 * j
                k.ball(c * q, -.108 + .024 * j, s * q, .017 - .003 * j, '#ffe2c4', 7)
        k.ball(0, -.02, 0, (.14, .1, .14), '#ff9f86', 16)
        for g in (1, -1):
            k.ball(g * .05, -.115, .02, (.018, .011, .023), '#33262e', 8).ball(g * .045, -.125, .029, .006, '#ffffff', 5).ball(g * .092, -.1, -.015, (.022, .009, .014), '#ff7f7f', 7)
        k.rod([(-.024, -.12, -.018), (0, -.123, -.034), (.024, -.12, -.018)], .007, '#7a3f3a', 5, 1)
    return k


def dollar():
    k = on(Kit(724))
    with k.at(0, .0, .3, tip=PI / 2 - .22):
        k.turned(0, 0, -.05, [(0, 0), (.2, .0), (.272, .035), (.28, .055), (.26, .078), (.14, .1), (0, .108)], '#f6e9dc', 34)
        for i in range(5):
            a = PI / 2 + i * TAU / 5
            c, s = math.cos(a), math.sin(a)
            with k.at(c * .098, s * .098, .052, a - PI / 2, tip=-.12):
                k.ball(0, 0, 0, (.034, .082, .012), '#dcb8a6', 10)
            k.ball(c * .212, s * .212, .036, (.011, .03, .008), '#c79f90', 7)
        k.ball(0, 0, .058, (.026, .026, .012), '#f7b9b0', 9)
    return k


def coral():
    k = on(Kit(725))
    pink, tip_ = rgb('#ff8f9b'), rgb('#ffd3d2')
    stems = [((0, .02, .02), (.02, .02, .2), (-.03, .02, .36), (.01, .0, .53)), ((-.02, .01, .1), (-.12, .0, .2), (-.17, -.02, .31), (-.16, -.02, .44)), ((-.13, .0, .21), (-.23, .01, .25), (-.27, .02, .34)),
             ((.02, .02, .15), (.12, .02, .23), (.19, .0, .33), (.2, .0, .46)), ((.14, .02, .25), (.24, .0, .28), (.29, .02, .37)), ((0, .02, .3), (.07, .03, .38), (.1, .04, .47)), ((-.01, .0, .2), (-.06, -.06, .28), (-.07, -.09, .37)), ((.06, .0, .18), (.09, -.07, .24), (.1, -.1, .32))]
    for i, q in enumerate(stems):
        q = np.array(q, F)
        m = 14
        x = np.linspace(0, len(q) - 1, m)
        p = np.stack([np.interp(x, np.arange(len(q)), q[:, d]) for d in range(3)], 1)
        for _ in range(3):  # round the bends
            p[1:-1] = (p[:-2] + 2 * p[1:-1] + p[2:]) / 4
        r = np.linspace(.056 if i in (0, 1, 3) else .042, .034, m)
        snake(k, p, r, lambda x: mix(pink, tip_, max(0, x - .45) * 1.7), 12, up=(0, 1, .2), gloss=.1)
        k.ball(*p[-1], r[-1] * 1.12, mix(pink, tip_, .95), 11)
    return k


def glass():
    k = on(Kit(726))
    for x, y, z, w, h, t, c in ((-.12, .02, .05, .17, .3, -.3, '#8fdcc6'), (.1, .05, .05, .16, .38, .18, '#9fd0f2'), (.02, -.1, .04, .19, .2, .05, '#cfe88f'), (.2, -.07, .04, .1, .14, .5, '#f7b9d0')):
        with k.at(x, y, z, t, lean=t * .35, tip=-.12):
            k.box(0, 0, 0, w, .075, h, c, .036, taper=.72, gloss=.85, glow=.12)
            k.ball(-w * .16, -.034, h * .66, (.018, .008, .036), '#ffffff', 7, gloss=.9)
    return k


def conch():
    k = on(Kit(727))
    n = 110
    t = np.linspace(0, 1, n)
    a = t * 4.2 * TAU - .9
    big = .19 * (1 - t) ** 1.05 + .008
    p = np.stack([np.cos(a) * big * .62, np.sin(a) * big * .62, .3 * (1 - (1 - t) ** 1.2)], 1)
    c1, c2 = rgb('#f9c79f'), rgb('#fff0dc')
    with k.at(.05, .05, .2, .1, lean=PI / 2 - .5, tip=.1):
        snake(k, p, big * .76, lambda x: mix(c1, c2, .5 + .5 * math.sin(x * 4.2 * TAU * 1.5)), 14, gloss=.35)
        # A crown of small knobs on the shoulder, only where the winding shows.
        for i in range(9):
            q = 12 + int(i * 5.2)
            e = unit(np.array([[math.cos(a[q]), math.sin(a[q]), .55]]))[0]
            if (k.m[:3, :3] @ e)[2] > -.1:
                k.ball(*(p[q] + e * big[q] * .7), (big[q] * .17,) * 3, '#f7bd94', 11, gloss=.35)
        # The long lip, running out into a beak.
        m = 16
        q = np.stack([np.linspace(.03, .0, m), np.linspace(-.02, -.03, m), np.linspace(.05, -.36, m)], 1)
        snake(k, q, .175 * np.sin(np.linspace(.9, PI - .12, m)) ** .9 + .008, lambda x: mix(c2, c1, x * .8), 16, up=(1, 0, 0), gloss=.35)
    with k.at(-.055, -.105, .16, 0, tip=.1, lean=-.5):
        k.ball(0, 0, 0, (.15, .05, .085), '#ffb3b0', 18, gloss=.55).ball(-.005, -.03, .002, (.112, .035, .054), '#f07f92', 16, gloss=.55)
    return k


def nautilus():
    k = on(Kit(728))
    n = 120
    a = np.linspace(0, 1.75 * TAU, n)
    r = .2 * np.exp(-.118 * a)
    w = .13 * np.exp(-.118 * a)
    p = np.stack([np.cos(a - .45) * r, np.zeros(n), np.sin(a - .45) * r], 1)
    c1, c2 = rgb('#e8956a'), rgb('#fff5e6')

    def tone(x):
        b = a[int(x * (n - 1))]
        e = math.sin(b * 3.4 + 1.2)
        return mix(c2, c1, max(0., min(1., .5 + e * 3)) * (1 if b > 1.1 else max(0, b - .4) / .7))
    with k.at(-.03, .02, .33, tip=-.06):
        snake(k, p, w, tone, 18, up=(0, 1, 0), gloss=.35)
        q = p[0]
        k.ball(q[0] + .012, 0, q[2] - .03, (.115, .117, .09), '#f9c0aa', 16)
        for g in (1, -1):
            k.ball(q[0] + .06, g * .104, q[2] - .005, (.022, .013, .026), '#33262e', 9).ball(q[0] + .066, g * .115, q[2] + .005, .007, '#ffffff', 5)
        for i in range(7):
            b = -.078 + .026 * i
            k.rod([(q[0] + .05, b * .9, q[2] - .08), (q[0] + .11, b, q[2] - .125), (q[0] + .105 + .025 * (i % 2), b * 1.1, q[2] - .185)], [.021, .018, .009], '#ffcdb9', 8, 2)
    return k


def pearl():
    k = on(Kit(729))
    with k.at(0, .16, .1, tip=-.42):
        fan(k, .4, 8, '#cdbff0', '#efe8ff', '#fff2f6', -.12, gloss=.35)
    with k.at(0, .16, .1, tip=1.36):
        fan(k, .4, 8, '#cdbff0', '#efe8ff', '#fff2f6', .1, gloss=.35)
    k.ball(0, .15, .1, (.08, .05, .05), '#b9a8e6', 12, gloss=.35)
    k.ball(0, -.06, .2, .105, '#fffaf4', 26, gloss=.95).ball(-.035, -.145, .245, (.022, .012, .022), '#ffffff', 9, gloss=.95, glow=.35)
    for g in (1, -1):
        k.ball(g * .036, -.158, .2, (.012, .007, .016), '#5b4a58', 7).ball(g * .066, -.146, .178, (.016, .007, .01), '#ffb0bb', 7)
    return k.rod([(-.013, -.163, .18), (0, -.165, .172), (.013, -.163, .18)], .0045, '#5b4a58', 5, 1)


SEA = {f.__name__: f for f in (scallop, spire, cowrie, star, dollar, coral, glass, conch, nautilus, pearl)}
FINDS = {**{f'fly_{n}': fly(n) for n in KINDS}, **{f'fly_{n}_wing': fly(n, False, False) for n in KINDS}, 'fly_body': lambda: trunk(Kit(699)), **{f'sea_{n}': f for n, f in SEA.items()}}
