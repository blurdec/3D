"""What the stationery shop sells: python art/blender/stationery.py outdir [samples] [names]

Covers have the patterns of src/paper.ts, pens the colours of its inks. The small things become stickers (art/stickers.py).
"""
import math
import os
import sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
import numpy as np
import toy
from icons import alarm, circle, heart, soft, star
from kit import BERRY, BLUE, BUTTER, CREAM, Kit, LAV, LEAF, MINT, OAK, PEACH, PINK, STONE, TAU, WOOD
from toy import rgb

GOLD, INK = '#f7cb62', '#6b5a55'


def smile(k, x, y, z, s=1., c='#7a5147', cheeks='#f6a4a0'):
    """Two eyes and a small mouth, on something that faces you."""
    for g in (1, -1):
        k.ball(x + g * .1 * s, y, z + .02 * s, (.026 * s, .012, .032 * s), c, 12, gloss=.3).ball(x + g * .1 * s + .009 * s, y - .011, z + .034 * s, .009 * s, '#ffffff', 6)
        k.ball(x + g * .185 * s, y + .004, z - .035 * s, (.036 * s, .008, .024 * s), cheeks, 10)
    return k.rod([(x - .038 * s, y - .002, z - .028 * s), (x - .018 * s, y - .004, z - .048 * s), (x + .018 * s, y - .004, z - .048 * s), (x + .038 * s, y - .002, z - .028 * s)], .0095 * s, c, 6, 1)


def love(r, x=0., z=0.):
    """A heart without a sharp point, so its soft edge has room."""
    o = np.array(heart(r, x, z, 400))
    far = np.concatenate([[0], np.cumsum(np.linalg.norm(np.roll(o, -1, 0) - o, axis=1))])
    q, o = np.linspace(0, far[-1], 97)[:-1], np.concatenate([o, o[:1]])
    o = np.stack([np.interp(q, far, o[:, i]) for i in (0, 1)], 1)
    w = np.hanning(19)[1:-1]
    return [tuple(p) for p in sum(np.roll(o, i - 8, 0) * w[i] for i in range(17)) / w.sum()]


# ---- the first sheet
def star_(k):
    k.plate(star(.5, 0, .5, deep=.6), .2, GOLD, soft=.045)
    smile(k, 0, -.205, .49, 1.05)


def heart_(k):
    k.plate(love(.54, 0, .5), .2, '#f08b9c', soft=.045)
    k.ball(-.25, -.2, .69, (.07, .012, .045), '#fbd0d6', 12)
    smile(k, 0, -.205, .52, 1.05, '#7a3f4c', '#fbc4c6')


def sun(k):
    for i in range(12):
        a = i / 12 * TAU
        r, w = (.44, .06) if i % 2 else (.47, .075)
        k.ball(math.cos(a) * r, .02, .5 + math.sin(a) * r, (w, .06, w), '#f9b04f', 12)
    k.plate(circle(.36, 40, 0, .5), .2, '#fbd15f', soft=.09)
    smile(k, 0, -.205, .5, 1.05)


def cloud(k):
    for x, z, r in ((-.3, .4, .2), (-.08, .58, .26), (.2, .5, .23), (.36, .36, .16), (.03, .36, .22), (-.18, .34, .18), (.2, .33, .17)):
        k.ball(x, 0, z, (r, .17, r), '#f4f9ff', 22)
    smile(k, .02, -.17, .44, 1.05, '#5b6f96', '#f9bfca')


def moon(k):
    n, a = 48, np.radians(np.linspace(52, 308, 48))
    k.rod([(.02 + .3 * math.cos(q), 0, .5 + .34 * math.sin(q)) for q in a], [.018 + .165 * math.sin(i / (n - 1) * math.pi) ** .8 for i in range(n)], '#fbe08c', 26, 2)
    for g in (-.345, -.215):
        k.rod([(g + .032 * math.cos(q), -.168, .525 + .024 * math.sin(q)) for q in np.linspace(math.pi, TAU, 9)], .0085, '#7a5147', 7, 2).ball(g + (-.045 if g < -.3 else .045), -.156, .475, (.027, .008, .018), '#f6a4a0', 9)
    k.rod([(-.28 + .022 * math.cos(q), -.17, .478 + .018 * math.sin(q)) for q in np.linspace(math.pi, TAU, 9)], .008, '#7a5147', 7, 2)
    k.plate(star(.12, .16, .57), .08, '#ffffff', soft=.02).plate(star(.075, .33, .4), .07, '#fff3cf', soft=.015)


def bloom(k):
    for i in range(6):
        a = i / 6 * TAU + TAU / 12
        k.ball(math.cos(a) * .28, .02, .5 + math.sin(a) * .28, (.19, .09, .19), '#f7b1c6' if i % 2 else '#fac3d3', 20)
    k.plate(circle(.19, 32, 0, .5), .2, '#fbd669', soft=.08)
    smile(k, 0, -.205, .5, .8)


# ---- a day of reading
def pencil(k):
    with k.at(-.3, 0, .16, lean=.62):
        k.turned(0, 0, 0, [(0, -.04), (.07, -.035), (.095, 0), (.095, .1)], '#f49aa9', 20).turned(0, 0, .1, [(.1, 0), (.1, .09)], '#dfe3ea', 20, gloss=.4)
        k.turned(0, 0, .19, [(.095, 0), (.095, .56)], GOLD, 6).turned(0, 0, .75, [(.095, 0), (.04, .15)], '#f6dcb0', 18).turned(0, 0, .9, [(.04, 0), (.0, .07)], INK, 14)


def pile(k):
    for i, (w, c, t) in enumerate((('#', '#7fa9d6', .1), ('#', '#f08b9c', -.16), ('#', '#8fcbaa', .06))):
        z, w = .16 + .2 * i, .84 - .06 * i
        with k.at(0, 0, z, t):
            k.box(0, 0, 0, w, .5, .17, c, .05).box(.03, -.012, .03, w - .03, .5, .11, '#fffaf0', .015)
            k.box(-w * .2, -.02, -.002, .08, .49, .174, '#fff3cf', .03)
    k.plate(love(.13, .06, .87), .09, BERRY, soft=.02)


def cocoa(k):
    k.turned(0, 0, .1, [(.32, 0), (.36, .03), (.12, .05)], '#fffaf0', 36, gloss=.25)
    k.turned(0, 0, .14, [(.2, 0), (.27, .06), (.3, .36), (.28, .38), (.26, .34)], '#a9c9ee', 34, gloss=.25).turned(0, 0, .14, [(.265, .33), (0, .335)], '#8a5a44', 30)
    k.rod([(.27 + .13 * math.cos(q), 0, .345 + .1 * math.sin(q)) for q in np.linspace(-1.75, 1.75, 22)], .03, '#a9c9ee', 14, 1, gloss=.25)
    for x, y in ((-.09, -.06), (.07, .05), (.05, -.13)):
        k.box(x, y, .47, .1, .1, .07, '#ffffff', .03)
    with k.at(0, -.292, .3):
        k.plate(love(.1), .04, '#ffffff', soft=.012)
    for g in (-1, 1):
        k.rod([(g * .09 + .035 * math.sin(i / 14 * TAU), 0, .6 + .02 * i) for i in range(15)], .02, '#ffffff', 10, 2)


def bulb(k):
    k.ball(0, 0, .6, (.33, .3, .33), '#fde38c', 32, glow=.35).turned(0, 0, .2, [(.12, 0), (.14, .06), (.2, .16)], '#fde38c', 28, glow=.3)
    for i in range(3):
        k.turned(0, 0, .1 + .045 * i, [(.12, 0), (.135, .02), (.12, .042)], '#cfd5e0', 26, gloss=.4)
    k.ball(0, 0, .1, (.075, .075, .05), '#8d93a3', 16, gloss=.3)
    smile(k, 0, -.3, .58, 1.05)
    for a in (35, 90, 145):
        q = math.radians(a)
        k.rod([(math.cos(q) * .42, 0, .6 + math.sin(q) * .42), (math.cos(q) * .52, 0, .6 + math.sin(q) * .52)], .024, '#f9b04f', 9, 2)


def tick(k):
    k.plate(circle(.44, 44, 0, .5), .18, '#8fcbaa', soft=.08)
    k.rod([(-.2, -.2, .5), (-.05, -.2, .35), (.23, -.2, .66)], .058, '#ffffff', 14, 2)


# ---- pens and covers
def pen(c):
    def make(k):
        k.box(-.17, .06, .05, .44, .36, .34, '#e6eef6', .07, gloss=.5).box(-.17, .06, .07, .4, .33, .24, c, .05, gloss=.4)
        k.turned(-.17, .06, .39, [(.11, 0), (.12, .02), (.12, .05), (.1, .06)], '#e6eef6', 24, gloss=.4).turned(-.17, .06, .44, [(.13, 0), (.14, .02), (.14, .11), (.12, .13), (0, .135)], '#4e4a5c', 26, gloss=.35)
        with k.at(-.17, -.125, .2):
            k.plate(soft(.25, .15, .035), .02, '#fffaf0', soft=.006)
            k.plate(love(.05), .035, c, soft=.006)
        with k.at(.21, -.08, .1, lean=.36):
            k.turned(0, 0, 0, [(0, 0), (.022, .05), (.045, .13)], GOLD, 14, gloss=.5).turned(0, 0, .13, [(.05, 0), (.058, .1), (.06, .13)], '#4e4a5c', 18, gloss=.35)
            k.turned(0, 0, .26, [(.07, 0), (.074, .02), (.074, .4), (.05, .46), (0, .47)], c, 24, gloss=.35).turned(0, 0, .27, [(.077, 0), (.078, .03)], GOLD, 22, gloss=.5)
            k.rod([(0, -.075, .68), (0, -.098, .62), (0, -.09, .46)], .014, GOLD, 9, 1, gloss=.5)
        k.rod([(-.06 + .34 * i / 30, -.31 + .035 * math.sin(i / 30 * TAU * 1.6), .012) for i in range(31)], .016, c, 8, 2)
    return make


def book(k, c):
    """A notebook, a little open to the light. The pattern goes on the front, 0.66 wide from x=-0.27 and 0.92 high."""
    k.box(0, 0, .04, .76, .15, .96, c, .05).box(.035, -.002, .075, .72, .1, .89, '#fffaf0', .02)
    k.box(-.345, -.004, .04, .07, .155, .96, rgb(c) * .86, .03)
    k.box(.03, .072, .05, .7, .012, .94, rgb(c) * .94, .01)
    k.rod([(.27, -.03, .06), (.275, -.05, -.02), (.25, -.06, -.07)], .016, BERRY, 7, 1)


def daisy(k):
    book(k, '#bfe0c4')
    for i, (x, z, r) in enumerate(((-.15, .82, .1), (.18, .7, .115), (-.1, .5, .12), (.24, .36, .09), (-.16, .2, .1), (.12, .14, .07), (.05, .92, .055))):
        for j in range(5):
            a = j / 5 * TAU + i
            k.ball(x + math.cos(a) * r * .56, -.078, z + math.sin(a) * r * .56, (r * .44, .012, r * .44), '#ffffff', 12)
        k.ball(x, -.086, z, (r * .32, .018, r * .32), '#f6c94f', 12)


def gingham(k):
    book(k, '#fce1e6')
    for i in range(4):
        k.box(-.215 + .165 * i, -.076, .055, .083, .008, .93, '#f7bfca', .003)
    for i in range(6):
        k.box(.035, -.079, .11 + .165 * i, .67, .008, .083, '#f7bfca', .003)
    for i in range(4):
        for j in range(6):
            k.box(-.215 + .165 * i, -.082, .11 + .165 * j, .083, .009, .083, '#f190a4', .003)


def clouds(k):
    book(k, '#bcdcf3')
    for x, z, s in ((-.1, .78, 1.), (.2, .56, .8), (-.14, .36, .9), (.17, .17, 1.)):
        for a, b, r in ((-.075, 0, .055), (0, .028, .078), (.085, 0, .058), (.02, -.018, .06), (-.04, -.02, .05)):
            k.ball(x + a * s, -.078, z + b * s, (r * s, .016, r * s), '#ffffff', 14)


def berries(k):
    book(k, '#ffe7e2')
    for i, (x, z) in enumerate(((-.14, .8), (.17, .85), (.02, .58), (.27, .5), (-.2, .4), (.1, .27), (-.1, .13), (.27, .13))):
        with k.at(x, -.076, z, lean=.3 * ((i % 3) - 1)):
            k.ball(0, 0, 0, (.062, .022, .056), '#e8717f', 14).ball(0, 0, -.035, (.04, .02, .045), '#e8717f', 12)
            for g in (-1, 0, 1):
                k.ball(g * .03, -.006, .05, (.022, .016, .016), '#7fb56a', 9)
            for a, b in ((-.025, .01), (.025, .01), (0, -.03)):
                k.ball(a, -.021, b, (.006, .004, .009), '#ffe9a8', 6)


def night(k):
    book(k, '#565f97')
    for i, (x, z, r) in enumerate(((-.12, .82, .085), (.2, .66, .1), (-.06, .5, .06), (-.18, .28, .09), (.16, .32, .07), (.08, .13, .055))):
        with k.at(x, -.076, z, lean=.2 * (i % 3 - 1)):
            k.plate(star(r), .025, '#fbe19a', soft=.008)
    for x, z in ((.05, .72), (.3, .86), (-.22, .64), (.3, .48), (.0, .24), (.3, .2), (-.22, .1), (.07, .93)):
        k.ball(x, -.077, z, (.013, .006, .013), '#ffffff', 7)


def sea(k):
    book(k, '#b5e2df')
    for j in range(6):
        k.rod([(-.29 + .65 * i / 60, -.077, .15 + .15 * j + .024 * math.sin(i / 60 * TAU * 2.5 + j * 1.3)) for i in range(61)], .014, '#ffffff', 8, 1)


THINGS = {'basic0': star_, 'basic1': heart_, 'basic2': sun, 'basic3': cloud, 'basic4': moon, 'basic5': bloom, 'study0': pencil, 'study1': pile, 'study2': cocoa, 'study3': alarm, 'study4': bulb, 'study5': tick,
          'cover_daisy': daisy, 'cover_gingham': gingham, 'cover_cloud': clouds, 'cover_berry': berries, 'cover_night': night, 'cover_sea': sea,
          'ink_sky': pen('#2a6796'), 'ink_rose': pen('#b03a55'), 'ink_leaf': pen('#37704a'), 'ink_plum': pen('#74499b'), 'ink_cocoa': pen('#7b4a2b'), 'ink_sunset': pen('#c25a1c')}

if __name__ == '__main__':
    out, samples = sys.argv[1], int(sys.argv[2]) if len(sys.argv) > 2 else 40
    only = sys.argv[3].split(',') if len(sys.argv) > 3 else list(THINGS)
    os.makedirs(out, exist_ok=True)
    px = int(os.environ.get('PX', 256))
    for name in only:
        toy.reset()
        k = Kit(3)
        THINGS[name](k)
        o = toy.add(name, k.build(name, 24))
        flat = name.startswith(('basic', 'study'))
        o.rotation_euler = (0, 0, math.radians(-6 if flat else -20))
        toy.studio(px, px, samples)
        for l in ('Key', 'Fill', 'Rim'):
            bpy.data.objects[l].data.energy *= .7
        bpy.context.scene.world.node_tree.nodes['Background'].inputs[1].default_value = .86
        toy.shoot(os.path.join(out, f'{name}.png'), (0, -8, 1.6 if flat else 3.), (0, 0, .5), ortho=1.32 if flat else 1.36)
    print('stationery', len(only))
