"""Little things that stand for a page of the bag: python art/blender/icons.py outdir [samples] [names]

Each one is a toy about one unit tall, facing -y, made of the same blocks as the town.
"""
import math
import os
import sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
import numpy as np
import toy
from kit import BERRY, BLUE, BUTTER, CREAM, Kit, LAV, LEAF, MINT, OAK, PEACH, PINK, STONE, TAU, WOOD

INK = '#6b5a55'
GOLD = '#f5c95c'
circle = lambda r, n=28, x=0, z=0: [(x + r * math.cos(i / n * TAU), z + r * math.sin(i / n * TAU)) for i in range(n)]


def soft(w, h, r=.08, n=6, x=0, z=0):
    out = []
    for cx, cz, a in ((w / 2 - r, h / 2 - r, 0), (-w / 2 + r, h / 2 - r, 1), (-w / 2 + r, -h / 2 + r, 2), (w / 2 - r, -h / 2 + r, 3)):
        out += [(x + cx + r * math.cos((a + i / n) * TAU / 4), z + cz + r * math.sin((a + i / n) * TAU / 4)) for i in range(n + 1)]
    return out


def heart(r, x=0, z=0, n=36):
    t = (np.arange(n) + .5) / n * TAU  # never on the two sharp points, where the edge has no direction
    return [(x + r * 16 * math.sin(a) ** 3 / 17, z + r * (13 * math.cos(a) - 5 * math.cos(2 * a) - 2 * math.cos(3 * a) - math.cos(4 * a)) / 17) for a in t]


def star(r, x=0, z=0, n=5, deep=.55):
    out = []
    for i in range(n * 8):
        a = i / (n * 8) * TAU + TAU / 4
        w = .5 + .5 * math.cos(n * (a - TAU / 4))
        out.append((x + r * (deep + (1 - deep) * w ** 1.4) * math.cos(a), z + r * (deep + (1 - deep) * w ** 1.4) * math.sin(a)))
    return out


def mail(k):
    k.box(0, 0, .16, .98, .16, .68, CREAM, r=.07)
    k.rod([(-.42, -.1, .78), (-.02, -.11, .47), (.02, -.11, .47), (.42, -.1, .78)], .018, PEACH, ends=1)
    with k.at(0, -.08):
        k.plate(heart(.17, 0, .5), .06, BERRY, soft=.012)


def camera(k):
    k.box(0, 0, .12, .98, .34, .62, PINK, r=.1)
    k.box(0, 0, .12, .985, .345, .2, CREAM, r=.09)
    k.box(-.26, 0, .7, .26, .2, .12, CREAM, r=.04)
    k.box(.28, 0, .72, .16, .16, .07, BERRY, r=.03)
    with k.at(0, -.17, .45, tip=TAU / 4):
        k.turned(0, 0, 0, [(.27, 0), (.27, .1), (.25, .13), (.2, .13), (.19, .08), (0, .08)], CREAM, seg=28)
        k.turned(0, 0, 0, [(.185, .085), (.16, .11), (.09, .125), (0, .13)], '#5d7fa8', seg=24, gloss=.9)
    k.ball(-.06, -.31, .52, .028, '#ffffff')


def gear(k):
    n = 8
    o = []
    for i in range(n * 10):
        a = i / (n * 10) * TAU
        w = 1 / (1 + math.exp(-9 * (math.cos(n * a) - .05)))
        o.append(((.36 + .12 * w) * math.cos(a), .5 + (.36 + .12 * w) * math.sin(a)))
    with k.at(0, .09):
        k.plate(o, .2, LAV, soft=.05)
    with k.at(0, -.1):
        k.plate(circle(.22, x=0, z=.5), .05, CREAM, soft=.03)
        k.plate(heart(.12, 0, .5), .08, BERRY, soft=.01)


def alarm(k):
    for s in (1, -1):
        k.ball(s * .27, 0, .86, (.17, .13, .13), BUTTER)
        k.rod([(s * .22, 0, .18), (s * .32, 0, .02)], .045, OAK)
    with k.at(0, .14, .48, tip=TAU / 4):
        k.turned(0, 0, 0, [(0, 0), (.36, 0), (.42, .05), (.42, .2), (.4, .26), (.35, .27), (0, .27)], MINT, seg=36)
        k.turned(0, 0, 0, [(.345, .272), (.33, .285), (0, .287)], '#fffdf6', seg=32)
    k.rod([(0, -.17, .48), (0, -.17, .7)], .025, INK)
    k.rod([(0, -.17, .48), (.14, -.17, .4)], .025, INK)
    k.ball(0, -.17, .48, .04, BERRY)


def radio(k):
    k.box(0, 0, .08, 1., .34, .66, PEACH, r=.12)
    with k.at(0, -.17):
        k.plate(circle(.21, x=-.22, z=.4), .04, CREAM, soft=.02)
        k.plate(soft(.32, .16, .05, x=.24, z=.52), .03, '#fffaf0', soft=.01)
        for i in range(3):
            k.ball(.12 + i * .12, -.01, .27, .042, (BERRY, BUTTER, MINT)[i])
    for i in range(5):
        for j in range(5):
            if (i - 2) ** 2 + (j - 2) ** 2 < 6:
                k.ball(-.22 + (i - 2) * .065, -.21, .4 + (j - 2) * .065, .015, INK, seg=8)
    k.rod([(.2, -.205, .47), (.2, -.205, .57)], .012, BERRY)
    k.rod([(.34, .04, .7), (.5, .04, 1.04)], .016, STONE)
    k.ball(.5, .04, 1.05, .035, BERRY)


def idcard(k):
    k.box(0, 0, .12, 1.02, .07, .7, '#ffd9e2', r=.034)
    with k.at(0, -.035):
        k.plate(soft(.96, .13, .05, z=.72), .02, BERRY, soft=.008)
        k.plate(soft(.3, .36, .07, x=-.27, z=.42), .025, BLUE, soft=.01)
        k.plate(circle(.095, x=-.27, z=.42), .05, '#f7b27a', soft=.03)
        k.plate([(-.36, .47), (-.33, .56), (-.28, .5)], .05, '#f7b27a', soft=.01)
        k.plate([(-.18, .47), (-.21, .56), (-.26, .5)], .05, '#f7b27a', soft=.01)
        for i, w in enumerate((.42, .34, .38)):
            k.plate(soft(w, .055, .025, x=-.03 + w / 2, z=.53 - i * .12), .02, INK if i == 0 else '#e9b2c0', soft=.006)


def shell(k):
    n = 9
    for i in range(n):
        a = (i / (n - 1) - .5) * 2.35
        r = .74 - .06 * abs(i - 4) / 4
        x, z = math.sin(a), math.cos(a)
        k.rod([(x * r * t, -.05 * math.sin(math.pi * t) - .03, .16 + z * r * t) for t in np.linspace(0, 1, 9)], [.025 + .1 * t for t in np.linspace(0, 1, 9)], ('#fcc3b2', '#fbd9c0')[i % 2], sides=10, ends=2)
    k.box(0, -.02, .06, .36, .16, .14, '#f7a99a', r=.06)
    k.ball(.0, -.17, .16, .085, '#fffaf2', gloss=.8)


def stall(k):
    k.box(0, .02, .04, .9, .4, .34, '#fffaf0', r=.05)
    k.box(0, .02, .36, .98, .46, .07, WOOD, r=.03)
    for s in (1, -1):
        k.rod([(s * .42, -.1, .4), (s * .42, -.1, .82)], .028, WOOD)
        k.rod([(s * .42, .16, .4), (s * .42, .16, .98)], .028, WOOD)
    k.awning(0, .82, 1.06, out=.5, drop=.2, c=BERRY, y=.22)
    for i, c in enumerate((BUTTER, PINK, MINT)):
        k.ball(-.26 + i * .26, -.06, .49, .085, c)


def shovel(k):
    k.turned(.2, .05, .02, [(0, 0), (.17, 0), (.22, .24), (.25, .26), (.25, .32), (.2, .32), (.19, .28), (0, .28)], '#ee9b7d', seg=24)
    k.ball(.2, .05, .29, (.19, .19, .05), '#9a6b4f')
    k.rod([(.2, .05, .3), (.2, .04, .56)], .025, LEAF)
    for s in (1, -1):
        k.ball(.2 + s * .11, .02, .5 + s * .03, (.12, .05, .07), LEAF)
    for i in range(6):
        a = i / 6 * TAU
        k.ball(.2 + math.cos(a) * .1, 0, .68 + math.sin(a) * .1, (.075, .05, .075), PINK)
    k.ball(.2, -.04, .68, .06, BUTTER)
    with k.at(-.24, -.06, .02, lean=-.2):
        k.plate([(0, 0), (.12, .1), (.14, .3), (.1, .36), (-.1, .36), (-.14, .3), (-.12, .1)], .06, '#c7d6e2', soft=.025)
        k.rod([(0, -.03, .34), (0, -.03, .62)], .03, STONE)
        k.rod([(0, -.03, .58), (0, -.03, .88)], .055, BERRY)


def can(k):
    k.turned(.06, 0, .02, [(0, 0), (.27, 0), (.3, .04), (.27, .4), (.25, .44), (.22, .44), (.22, .4), (0, .4)], MINT, seg=30)
    k.ball(.06, 0, .4, (.22, .22, .02), '#9ad4ee')
    k.rod([(-.16, 0, .12), (-.32, 0, .3), (-.46, 0, .56)], [.07, .055, .05], MINT)
    with k.at(-.48, 0, .6, lean=-.55):
        k.turned(0, 0, -.03, [(.05, 0), (.12, .06), (.12, .09), (0, .1)], '#8fd3b4', seg=20)
    k.rod([(.3, 0, .1), (.52, 0, .16), (.5, 0, .4), (.28, 0, .4)], .038, '#8fd3b4').rod([(-.12, 0, .44), (-.04, 0, .68), (.18, 0, .7), (.26, 0, .44)], .036, '#8fd3b4')
    with k.at(.08, -.29, .22):
        for i in range(6):
            a = i / 6 * TAU
            k.ball(math.cos(a) * .075, 0, math.sin(a) * .075, (.056, .03, .056), PINK)
        k.ball(0, -.015, 0, (.045, .035, .045), BUTTER)
    for x, z in ((-.52, .46), (-.6, .34), (-.5, .26)):
        k.ball(x, 0, z, (.03, .03, .045), '#8ecbf0')


def hanger(k):
    """A little dress on a hanger."""
    k.rod([(-.4, 0, .5), (-.2, 0, .6), (0, 0, .68), (.2, 0, .6), (.4, 0, .5)], .032, '#d79c62')
    k.rod([(0, 0, .68), (0, 0, .76), (.07, 0, .8), (.075, 0, .88), (0, 0, .92), (-.06, 0, .88)], .026, '#f0c15f')
    k.turned(0, 0, -.02, [(0, 0), (.44, 0), (.45, .025), (.36, .2), (.23, .38), (.21, .42), (.24, .58), (.17, .64), (0, .64)], LAV, seg=30)
    k.turned(0, 0, -.03, [(.38, 0), (.455, 0), (.462, .035), (.38, .05)], CREAM, seg=30).turned(0, 0, .37, [(.18, 0), (.25, 0), (.25, .05), (.18, .05)], CREAM, seg=26)
    for s in (1, -1):
        k.ball(s * .25, -.02, .53, (.11, .1, .085), LAV)
        k.ball(s * .07, -.26, .395, (.072, .035, .05), PINK)
    k.ball(0, -.275, .395, (.03, .03, .03), BERRY)


def basket(k):
    k.turned(0, 0, .04, [(0, 0), (.3, 0), (.36, .1), (.42, .36), (.46, .4), (.44, .45), (.38, .42), (.3, .34), (0, .34)], WOOD, seg=30)
    for z, r in ((.14, .365), (.24, .395), (.34, .42)):
        k.rod([(math.cos(i / 32 * TAU) * r, math.sin(i / 32 * TAU) * r, z) for i in range(33)], .018, OAK, ends=1)
    k.rod([(.42 * math.cos(a), 0, .46 + .46 * math.sin(a)) for a in np.linspace(0, math.pi, 17)], .035, OAK)
    for x, y, z, r, c in ((-.18, -.1, .5, .15, BERRY), (.14, -.14, .48, .13, BUTTER), (.02, .12, .55, .15, PEACH), (.24, .08, .5, .11, MINT)):
        k.ball(x, y, z, r, c)
    k.ball(-.15, -.12, .66, (.06, .03, .04), LEAF)


def book(k, cover, mark):
    k.box(0, 0, .06, .74, .2, .92, cover, r=.045)
    k.box(.04, 0, .09, .7, .15, .86, '#fffaf0', r=.02)
    k.box(-.35, 0, .06, .08, .215, .92, mark, r=.035)


def notebook(k):
    book(k, MINT, '#7fc3a6')
    with k.at(.03, -.1):
        k.plate(soft(.5, .6, .05, z=.54), .02, '#fffaf0', soft=.008)
        for i in range(3):
            z = .7 - i * .17
            k.plate(soft(.1, .1, .025, x=-.13, z=z), .035, (BERRY, BUTTER, '#e9e2d6')[i], soft=.01)
            k.plate(soft(.22, .04, .018, x=.09, z=z), .03, '#cbbfb2', soft=.006)


def scrapbook(k):
    """The collection book: a butterfly and a shell taped to its cover."""
    book(k, '#cbb8f0', '#a88fdc')
    with k.at(.03, -.1):
        k.plate(soft(.54, .7, .05, z=.53), .02, '#fffaf0', soft=.008)
        for g in (1, -1):
            k.plate([(g * x, z) for x, z in ((.015, .6), (.1, .73), (.19, .76), (.215, .69), (.16, .6), (.05, .57))], .045, PINK, soft=.012)
            k.plate([(g * x, z) for x, z in ((.015, .575), (.1, .57), (.15, .52), (.12, .45), (.06, .45), (.015, .52))], .04, BUTTER, soft=.012)
        k.ball(0, -.03, .6, (.018, .018, .1), '#6b5a70')
        k.plate([(math.sin(a) * (.12 if i % 2 else .135), .235 + math.cos(a) * (.12 if i % 2 else .135)) for i, a in enumerate([-1.25 + 2.5 * j / 12 for j in range(13)])] + [(.035, .22), (-.035, .22)], .045, PEACH, soft=.012)
        k.plate(soft(.17, .05, .01, x=-.2, z=.84), .035, '#a8dcc4', soft=.004)
        k.plate(soft(.17, .05, .01, x=.2, z=.22), .035, '#f7b9c6', soft=.004)


def diary(k):
    book(k, LAV, '#b5a2e3')
    with k.at(.03, -.1):
        k.plate(heart(.21, 0, .55), .06, BERRY, soft=.012)


def passport(k):
    k.box(0, 0, .06, .7, .11, .94, '#7fa9d6', r=.045)
    k.box(.03, .0, .09, .68, .08, .88, '#fffaf0', r=.02)
    with k.at(0, -.055):
        k.plate(circle(.2, x=0, z=.62), .025, GOLD, soft=.01)
        k.plate(star(.14, 0, .62), .045, '#fff3cf', soft=.012)
        k.plate(soft(.4, .055, .025, z=.3), .025, GOLD, soft=.008)
        k.plate(soft(.26, .045, .02, z=.2), .025, GOLD, soft=.008)


def calendar(k):
    k.box(0, 0, .08, .9, .16, .82, '#fffaf0', r=.06)
    k.box(0, -.01, .68, .905, .17, .23, BERRY, r=.06)
    for x in (-.24, .24):
        k.rod([(x, -.04, .84), (x, -.04, 1.)], .035, STONE)
    with k.at(0, -.08):
        for i in range(4):
            for j in range(3):
                on = (i, j) in ((1, 0), (2, 0), (0, 1), (2, 1))
                k.plate(soft(.13, .11, .035, x=-.27 + i * .18, z=.56 - j * .16), .03, PINK if on else '#efe7db', soft=.01)
        k.plate(heart(.09, .27, .24), .05, BERRY, soft=.006)


def postcard(k):
    with k.at(0, .05, 0, lean=.1):
        k.box(0, .03, .16, .96, .05, .68, '#fffaf0', r=.024)
        with k.at(0, .005):
            k.plate(soft(.86, .58, .04, z=.5), .02, BLUE, soft=.008)
            k.plate([(-.43, .21), (.43, .21), (.43, .36), (.2, .4), (0, .33), (-.22, .38), (-.43, .33)], .03, '#a9dfd2', soft=.008)
            k.plate([(-.2, .34), (.3, .34), (.24, .42), (.05, .47), (-.12, .42)], .04, '#a9d483', soft=.012)
            k.plate(circle(.075, x=-.24, z=.62), .035, BUTTER, soft=.02)
        k.rod([(.06, -.04, .44), (.09, -.04, .62)], .02, OAK)
        for a in (-.9, -.2, .5, 1.2):
            k.ball(.09 + math.sin(a) * .08, -.05, .63 + math.cos(a) * .03, (.075, .025, .03), LEAF)


def paper(k):
    k.box(0, 0, .06, .84, .12, .94, '#fdf6e6', r=.04)
    with k.at(0, -.06):
        k.plate(soft(.7, .12, .03, z=.88), .02, INK, soft=.006)
        k.plate(soft(.34, .28, .04, x=-.18, z=.62), .02, MINT, soft=.008)
        k.plate(circle(.085, x=-.18, z=.6), .04, '#f7b27a', soft=.03)
        for i in range(3):
            k.plate(soft(.28, .04, .018, x=.2, z=.72 - i * .1), .02, '#c9bcae', soft=.006)
        for i in range(4):
            k.plate(soft(.66, .04, .018, z=.4 - i * .09), .02, '#d8ccbe', soft=.006)


def jar(k):
    k.turned(0, 0, .03, [(0, 0), (.3, 0), (.36, .06), (.37, .3), (.36, .56), (.28, .68), (.27, .72), (0, .72)], '#cfeaf4', seg=30, gloss=.95)
    k.turned(0, 0, .73, [(0, 0), (.29, 0), (.3, .04), (.3, .14), (.26, .18), (0, .18)], WOOD, seg=28)
    k.rod([(math.cos(i / 24 * TAU) * .3, math.sin(i / 24 * TAU) * .3, .71) for i in range(25)], .028, BERRY, ends=1)
    with k.at(0, -.36):
        k.plate(soft(.36, .28, .05, z=.38), .03, '#fffaf0', soft=.01)
        k.plate(star(.1, 0, .38), .05, GOLD, soft=.015)


def album(k):
    book(k, PEACH, '#f3a985')
    with k.at(.03, -.1):
        k.plate(soft(.46, .42, .03, z=.56), .025, '#fffdf6', soft=.008)
        k.plate(soft(.38, .29, .02, z=.59), .035, BLUE, soft=.006)
        k.plate([(-.16, .46), (.19, .46), (.19, .53), (.05, .62), (-.06, .54), (-.16, .58)], .045, LEAF, soft=.008)
        k.plate(circle(.04, x=.1, z=.67), .045, BUTTER, soft=.01)


def screen(k):
    k.box(0, 0, .22, 1.04, .1, .7, '#8fb9dc', r=.05)
    with k.at(0, -.05):
        k.plate(soft(.92, .58, .05, z=.57), .015, '#dff1fb', soft=.006)
        for sx in (1, -1):
            for sz in (1, -1):
                x, z = sx * .33, .57 + sz * .18
                k.rod([(x - sx * .12, -.03, z), (x, -.03, z), (x, -.03, z - sz * .12)], .028, BERRY, ends=1)
    k.box(0, .02, .02, .44, .24, .05, STONE, r=.02)
    k.box(0, .03, .05, .12, .08, .2, STONE, r=.02)


def saver(k):
    k.box(0, 0, .06, .92, .5, .5, WOOD, r=.05)
    k.box(0, 0, .52, .98, .55, .26, OAK, r=.12)
    for x in (-.32, .32):
        k.box(x, -.01, .05, .08, .56, .72, GOLD, r=.03)
    with k.at(0, -.27):
        k.plate(soft(.22, .24, .06, z=.52), .05, GOLD, soft=.02)
        k.plate(circle(.045, x=0, z=.54), .07, INK, soft=.01)


def present(k):
    from festive import bow
    k.box(0, 0, .04, .8, .7, .56, PINK, r=.06)
    k.box(0, 0, .52, .9, .8, .2, '#f58fa6', r=.05)
    k.box(0, 0, .03, .15, .725, .6, BUTTER, r=.02)
    k.box(0, 0, .03, .825, .15, .6, BUTTER, r=.02)
    k.box(0, 0, .515, .16, .83, .22, BUTTER, r=.02)
    k.box(0, 0, .515, .93, .16, .22, BUTTER, r=.02)
    bow(k, 0, 0, .8, .62, BUTTER)


def years(k):
    # The same little island three times: a sprout, a tree, a house.
    for x, top, r in ((-.4, .12, .24), (-.02, .24, .25), (.39, .36, .27)):
        k.turned(x, 0, 0, [(0, 0), (r * .8, 0), (r * .96, .05), (r, top - .05), (r * .97, top), (0, top)], '#f3dcae', seg=30)
        k.turned(x, 0, top - .012, [(0, 0), (r * .9, 0), (r * .9, .022), (r * .8, .04), (0, .045)], '#a9d98a', seg=30)
    k.rod([(-.4, 0, .14), (-.405, 0, .22), (-.4, 0, .29)], .017, '#7fbf5f', ends=1)
    for s in (-1, 1):
        k.ball(-.4 + s * .055, 0, .31, .055, '#8fd06d')
    k.rod([(-.02, 0, .26), (-.02, 0, .46)], .036, '#b98a5e', ends=1)
    for x, z, r in ((-.02, .6, .155), (-.12, .52, .1), (.085, .52, .105), (-.01, .7, .1)):
        k.ball(x, 0, z, r, '#7fcf8b')
    k.box(.39, 0, .385, .27, .24, .2, '#fff6e6', r=.03)
    with k.at(.39, 0, .57):
        k.turned(0, 0, 0, [(0, 0), (.215, 0), (.22, .03), (.12, .17), (.03, .27), (0, .28)], '#f58f86', seg=30)
    with k.at(.39, -.13):
        k.plate(soft(.085, .13, .04, z=.46), .02, '#b98a5e', soft=.008)


def friends(k):
    """A cat and a bear, cheek to cheek, and a heart above them."""
    def head(x, y, tone, snout, ear):
        with k.at(x, y, 0):
            k.ball(0, 0, .33, (.31, .27, .28), tone, seg=22)
            for s in (-1, 1):
                if ear == 'cat':
                    with k.at(s * .17, .02, .5, lean=s * .28):
                        k.turned(0, 0, 0, [(.115, 0), (.1, .08), (.06, .16), (.02, .205), (0, .21)], tone, seg=16)
                else:
                    k.ball(s * .22, .02, .55, (.1, .07, .1), tone, seg=14)
                    k.ball(s * .22, -.045, .55, (.055, .03, .055), snout, seg=12)
                k.ball(s * .115, -.25, .355, (.033, .02, .04), INK, seg=12, gloss=.6)
                k.ball(s * .2, -.215, .27, (.05, .02, .032), PINK, seg=12)
            k.ball(0, -.235, .265, (.1, .055, .07), snout, seg=16)
            k.ball(0, -.29, .3, (.03, .018, .021), INK if ear == 'bear' else BERRY, seg=10)
    head(-.25, 0, '#f6c48d', '#fff4e4', 'cat')
    head(.27, .06, '#b98a68', '#f1dcc4', 'bear')
    with k.at(.02, -.05):
        k.plate(heart(.15, 0, .86), .09, BERRY, soft=.03)


def postbox(k):
    """The town's letter box: a round pillar with a hat, a slot, and a letter on its way in."""
    k.turned(0, 0, 0, [(0, 0), (.33, 0), (.35, .03), (.35, .08), (.3, .11), (.285, .12), (.285, .66), (.3, .67), (.34, .69), (.35, .74), (.32, .8), (.2, .9), (.07, .95), (0, .955)], BERRY, seg=36)
    k.turned(0, 0, 0, [(.288, .2), (.297, .21), (.297, .25), (.288, .26)], CREAM, seg=36)
    with k.at(0, -.27, .55):
        k.plate(soft(.36, .1, .045), .05, CREAM, soft=.02)
        k.plate(soft(.28, .035, .016), .062, INK, soft=.005)
    with k.at(0, -.33, .545, tip=.32):
        k.box(0, 0, 0, .3, .02, .25, '#fffdf6', r=.012)
        k.rod([(-.13, -.012, .235), (0, -.014, .11), (.13, -.012, .235)], .009, PEACH)
        with k.at(0, -.01):
            k.plate(heart(.045, 0, .115), .02, BERRY, soft=.006)
    with k.at(0, -.28):
        k.plate(heart(.1, 0, .37), .05, CREAM, soft=.01)


def kiosk(k):
    """Where visitors ask: a little round hut with a striped roof, a counter and a question on its board."""
    k.turned(0, 0, 0, [(0, 0), (.36, 0), (.38, .03), (.38, .3), (.36, .33), (0, .33)], CREAM, seg=36)
    k.turned(0, 0, 0, [(.36, .32), (.43, .33), (.44, .36), (.43, .39), (0, .39)], WOOD, seg=36)
    for a in (.7, 2.44, 3.84, 5.58):
        k.rod([(.32 * math.cos(a), .32 * math.sin(a), .36), (.32 * math.cos(a), .32 * math.sin(a), .72)], .028, WOOD)
    for i in range(12):
        a, b = i / 12 * TAU, (i + 1) / 12 * TAU
        k.rod([(.06 * math.cos((a + b) / 2), .06 * math.sin((a + b) / 2), .97), (.3 * math.cos((a + b) / 2), .3 * math.sin((a + b) / 2), .84), (.46 * math.cos((a + b) / 2), .46 * math.sin((a + b) / 2), .71)], [.03, .085, .12], MINT if i % 2 else '#fffaf0')
    k.ball(0, 0, 1., .055, BUTTER)
    with k.at(0, -.36, .03):
        k.plate(circle(.13, x=0, z=.14), .06, MINT, soft=.025)
        k.rod([(-.05, -.066, .18), (-.032, -.066, .222), (.01, -.066, .23), (.048, -.066, .2), (.036, -.066, .158), (0, -.066, .138), (0, -.066, .112)], .019, '#fffdf6')
        k.ball(0, -.066, .072, .022, '#fffdf6')
    k.ball(-.17, -.24, .44, (.07, .05, .03), PINK)
    k.ball(.12, -.2, .45, .06, BUTTER)


def flag(k):
    """The tour: a guide's flag with a paw on it, on a mound of grass."""
    k.ball(0, 0, .04, (.4, .32, .13), LEAF, seg=22)
    k.rod([(-.2, 0, .1), (-.2, 0, .98)], .026, WOOD)
    k.ball(-.2, 0, 1., .045, BUTTER)
    n = 14
    top = [(-.19 + i / n * .62, .93 + .025 * math.sin(i / n * TAU)) for i in range(n + 1)]
    with k.at(0, 0, 0):
        k.plate(top + [(x, z - .4) for x, z in reversed(top)], .04, BERRY, soft=.012)
    k.paw(.12, .72, .12, CREAM, y=-.055)
    for x, y, c in ((.16, -.22, PINK), (.3, -.1, BUTTER), (-.05, -.27, '#ffffff')):
        k.ball(x, y, .15, .042, c)


def board(k):
    # The notice board of the village: a little roof over cork, and what people pinned to it.
    for x in (-.46, .46):
        k.box(x, .02, 0, .09, .1, .8, WOOD, r=.03)
    k.box(0, 0, .24, .96, .09, .56, WOOD, r=.03)
    k.box(0, -.035, .29, .84, .05, .46, '#dcae76', r=.02)
    k.gable(0, .01, .78, 1.02, .24, .2, c=PINK, over=.05, rows=3, wall=OAK, trim=CREAM, size=.17)
    for x, z, w, h, c, turn in ((-.25, .54, .25, .3, '#fffaf0', .07), (.05, .57, .24, .24, '#d8eee0', -.05), (.28, .5, .21, .28, '#fde1e6', .06)):
        with k.at(x, -.065, z, lean=turn):
            k.plate(soft(w, h, .02), .014, c, soft=.004)
            k.ball(0, -.02, h / 2 - .035, .024, BERRY)
    with k.at(-.25, -.08):
        k.plate(heart(.075, 0, .52), .02, BERRY, soft=.006)
    with k.at(.05, -.08):
        k.rod([(0, 0, .5), (0, 0, .56)], .012, LEAF, ends=1)
        k.ball(-.035, 0, .575, .03, LEAF)
        k.ball(.035, 0, .585, .034, LEAF)
    with k.at(.28, -.08):
        k.plate(star(.07, 0, .49), .02, GOLD, soft=.006)
    k.bush(-.42, -.08, .12, LEAF, n=4, flowers=PINK)
    k.bush(.44, -.06, .1, LEAF, n=3, flowers='#ffffff')


def doorbell(k):
    # A brass bell on a bracket by the front door, with a ribbon to pull.
    k.box(-.36, .06, .06, .16, .1, .86, OAK, r=.04)
    k.rod([(-.34, 0, .84), (-.1, 0, .9), (.1, 0, .88), (.14, 0, .82)], .04, WOOD, ends=1)
    k.rod([(-.34, 0, .6), (-.2, 0, .74), (-.1, 0, .88)], .028, WOOD, ends=1)
    k.turned(.14, 0, .3, [(.3, 0), (.31, .03), (.27, .07), (.21, .2), (.19, .32), (.12, .42), (.05, .46), (0, .47)], GOLD, seg=32, gloss=.5)
    k.turned(.14, 0, .33, [(0, 0), (.26, 0), (.27, .02)], '#a8792f', seg=28)
    k.ball(.14, -.01, .27, .062, '#c98f3a', gloss=.4)
    k.ball(.14, 0, .79, .045, GOLD, gloss=.5)
    k.rod([(.14, -.01, .22), (.16, -.02, .12), (.13, -.03, .03)], .02, BERRY, ends=1)
    with k.at(.14, -.24):
        k.plate(heart(.1, 0, .47), .03, BERRY, soft=.01)


def lamp_idea(k):
    """A light bulb with a leaf growing in it."""
    k.turned(0, 0, 0, [(0, 0), (.09, 0), (.13, .03), (.14, .08), (.14, .12), (.15, .13), (.15, .17), (.14, .18), (.15, .19), (.15, .23), (.14, .25), (0, .25)], OAK, seg=28)
    k.turned(0, 0, .25, [(.13, 0), (.15, .06), (.25, .2), (.32, .36), (.31, .5), (.22, .64), (.1, .7), (0, .71)], '#ffe48f', seg=36, glow=.25)
    k.rod([(-.03, -.27, .42), (0, -.33, .56), (0, -.33, .7)], .02, LEAF)
    for t in (1, -1):
        k.ball(t * .085, -.31, .72 + t * .02, (.09, .035, .055), LEAF)
    for a in (.5, 1.2, 1.94, 2.64):
        k.rod([(.42 * math.cos(a), 0, .6 + .42 * math.sin(a)), (.5 * math.cos(a), 0, .6 + .5 * math.sin(a))], .026, BUTTER)


def fb_bug(k):
    with k.at(0, 0, .12):
        k.ball(0, 0, .16, (.42, .4, .3), BERRY, seg=26)
        k.ball(0, -.33, .17, (.2, .17, .18), INK, seg=20)
        k.rod([(0, -.2, .37), (0, .05, .468), (0, .34, .3)], .014, INK)
        for x, y, z in ((.2, -.12, .38), (.25, .15, .33), (.1, .24, .37)):
            for t in (1, -1):
                k.ball(t * x, y, z, (.065, .065, .04), INK, seg=14)
        for t in (1, -1):
            k.ball(t * .085, -.475, .22, (.045, .03, .05), '#ffffff')
            k.ball(t * .085, -.5, .22, (.022, .015, .028), INK)
            k.rod([(t * .07, -.38, .32), (t * .13, -.44, .46)], .012, INK)
            k.ball(t * .13, -.44, .47, .028, INK)


def fb_look(k):
    """A palette and a brush."""
    with k.at(0, 0, .5, lean=.12):
        out = [(.47 * math.cos(a) * (1 - .16 * math.exp(-((a - 5.3) / .4) ** 2)), .38 * math.sin(a)) for a in (i / 40 * TAU for i in range(40))]
        k.plate(out, .1, '#e9c79b', soft=.03)
        for (x, z), c in zip(((-.28, .08), (-.13, .22), (.08, .23), (.26, .1), (-.24, -.13)), (BERRY, BUTTER, MINT, BLUE, LAV)):
            k.ball(x, -.11, z, (.078, .04, .07), c)
    with k.at(.14, -.16, .16, lean=.62):
        k.rod([(0, 0, .16), (0, 0, .78)], [.034, .024], PINK)
        k.rod([(0, 0, .08), (0, 0, .2)], .042, STONE)
        k.turned(0, 0, -.12, [(0, 0), (.022, .03), (.05, .12), (.042, .2), (0, .21)], INK, seg=14)


def fb_animal(k):
    """A paw print puffed up like a cushion."""
    k.ball(0, 0, .33, (.3, .14, .25), PEACH, seg=26)
    k.ball(0, -.11, .31, (.17, .06, .14), PINK, seg=20)
    for x, z in ((-.33, .57), (-.12, .77), (.12, .77), (.33, .57)):
        k.ball(x, 0, z, (.115, .1, .135), PEACH, seg=18)
        k.ball(x, -.075, z, (.06, .04, .075), PINK, seg=14)


def fb_building(k):
    k.box(0, 0, 0, .74, .58, .46, CREAM, r=.05)
    k.gable(0, 0, .44, .74, .58, .42, BLUE, over=.1, rows=4)
    with k.at(0, -.29):
        k.plate(soft(.2, .3, .09, x=-.12, z=.15), .04, BERRY, soft=.012)
        k.ball(-.06, -.03, .15, .016, BUTTER)
        k.plate(soft(.17, .17, .05, x=.18, z=.25), .035, '#ffe9a8', soft=.012, glow=.2)
    k.box(.22, .1, .66, .13, .13, .26, WOOD, r=.02)


def fb_speed(k):
    """A snail in no hurry."""
    k.rod([(-.42, 0, .07), (-.1, 0, .06), (.22, 0, .08), (.36, 0, .2), (.38, 0, .4)], [.05, .09, .1, .1, .1], '#f3d9b6')
    with k.at(-.07, -.13, .36, tip=TAU / 4):
        k.turned(0, 0, -.26, [(0, 0), (.2, .01), (.29, .08), (.31, .14), (.29, .2), (.2, .27), (0, .28)], LAV, seg=32)
    spiral = [((.26 - .025 * t) * math.cos(t), -.155, (.26 - .025 * t) * math.sin(t)) for t in np.linspace(0, 9.6, 46)]
    k.rod([(x - .07, y, z + .36) for x, y, z in spiral], .022, '#fffaf0')
    for t in (1, -1):
        k.rod([(.39, t * .05, .46), (.44, t * .08, .62)], .018, '#f3d9b6')
        k.ball(.44, t * .08, .64, .036, INK)
    k.ball(.44, -.07, .37, (.02, .03, .02), PINK)


def fb_account(k):
    """A key with a heart for its bow."""
    with k.at(0, 0, .52, lean=.62):
        for a, b in (((0, .02), (0, -.42)), ((0, -.4), (.15, -.4)), ((0, -.27), (.12, -.27))):
            k.rod([(a[0], 0, a[1]), (b[0], 0, b[1])], .05, GOLD)
        k.plate(heart(.27, 0, .24), .13, GOLD, soft=.05)
        k.plate(heart(.12, 0, .245), .16, CREAM, soft=.01)


def fb_other(k):
    """Two speech bubbles."""
    with k.at(.1, .1, 0):
        k.plate(soft(.66, .42, .19, x=.03, z=.68), .16, BLUE, soft=.05)
        k.plate([(.2, .5), (.36, .36), (.33, .56)], .12, BLUE, soft=.02)
    with k.at(-.1, -.12, 0):
        k.plate(soft(.72, .44, .2, x=0, z=.42), .16, '#fffaf0', soft=.05)
        k.plate([(-.22, .26), (-.36, .08), (-.06, .22)], .12, '#fffaf0', soft=.02)
        for i in range(3):
            k.ball(-.17 + i * .17, -.165, .42, (.05, .035, .05), (BERRY, BUTTER, MINT)[i])


def chart(k):
    """What was read each day: four round bars on a little easel board."""
    k.box(0, .03, .12, 1., .09, .8, WOOD, r=.05)
    with k.at(0, -.02):
        k.plate(soft(.88, .68, .06, z=.52), .03, '#fffaf0', soft=.012)
        for i, (h, c) in enumerate(((.18, BLUE), (.3, MINT), (.24, BUTTER), (.46, BERRY))):
            k.plate(soft(.13, h, .055, x=-.29 + i * .19, z=.26 + h / 2), .07, c, soft=.025)
        k.rod([(-.38, -.03, .245), (.38, -.03, .245)], .012, '#d8ccbe', ends=1)
        k.plate(star(.075, .28, .81), .06, GOLD, soft=.015)
    for s in (1, -1):
        k.rod([(s * .3, .02, .16), (s * .4, -.04, 0)], .035, OAK)


def islemap(k):
    """A map folded in three: the island in its sea, a dotted way across it and a pin."""
    sea, land = '#bfe3f2', LEAF
    for i, t in enumerate((.3, -.3, .3)):
        with k.at((i - 1) * .345, 0, 0, t):
            k.box(0, 0, .1, .362, .05, .78, '#fffaf0', r=.02)
            with k.at(0, -.025):
                k.plate(soft(.315, .69, .03, z=.49), .014, sea, soft=.005)
                for w, h, d, c, r in ((.24, .23, .03, '#f6dfae', .012), (.18, .17, .05, land, .015)):
                    # Half an oval on each side and the middle between them, so the folds run through one island.
                    side = 1 if i == 0 else -1
                    half = [(side * (.158 - w * math.sin(t / 14 * math.pi)), .48 + h * math.cos(t / 14 * math.pi)) for t in range(15)]
                    k.plate(half if i != 1 else [(-.158, .48 - h), (.158, .48 - h), (.158, .48 + h), (0, .5 + h), (-.158, .48 + h)], d, c, soft=r)
    for x, z in ((-.27, .4), (-.17, .37), (-.07, .4), (.02, .46), (.1, .53)):
        k.ball(x, -.13, z, .026, '#fffaf0')
    with k.at(.17, -.2):
        k.plate(circle(.125, z=.86), .1, BERRY, soft=.045)
        k.plate([(-.1, .8), (.1, .8), (.012, .6), (-.012, .6)], .08, BERRY, soft=.03)
        k.plate(circle(.05, z=.86), .13, '#fffaf0', soft=.02)


def afloat(k):
    """A clock in a small window of its own that hovers over a bigger page."""
    k.box(-.06, .1, .1, .9, .07, .66, '#8fb9dc', r=.05)
    with k.at(-.06, .065):
        k.plate(soft(.8, .56, .04, z=.43), .015, '#dff1fb', soft=.006)
        for i, w in enumerate((.3, .22, .26)):
            k.plate(soft(w, .045, .02, x=-.34 + w / 2, z=.6 - i * .11), .02, '#a9cfe4', soft=.006)
    k.box(.16, -.12, .32, .68, .1, .62, PINK, r=.09)
    with k.at(.16, -.17):
        k.plate(circle(.225, z=.63), .03, '#fffaf0', soft=.012)
        k.rod([(0, -.05, .63), (0, -.05, .77)], .02, INK, ends=1)
        k.rod([(0, -.05, .63), (.095, -.05, .59)], .02, BERRY, ends=1)
        k.ball(0, -.05, .63, .028, GOLD)


def reading(k):
    """Reading together: a round table with cushions around it, a lamp and open books."""
    for a, c in ((.25, BLUE), (1.45, PINK), (2.9, MINT), (4.05, BUTTER), (5.35, LAV)):
        k.ball(.4 * math.cos(a), .34 * math.sin(a), .1, (.17, .15, .09), c, seg=20)
    k.turned(0, 0, .02, [(0, 0), (.13, 0), (.07, .05), (.06, .24), (0, .24)], OAK, seg=24)
    k.turned(0, 0, .26, [(0, 0), (.33, 0), (.36, .025), (.36, .05), (.33, .075), (0, .075)], WOOD, seg=36)
    k.turned(0, .08, .335, [(0, 0), (.08, 0), (.08, .02), (.022, .035), (.02, .24), (0, .24)], CREAM, seg=20)
    k.turned(0, .08, .54, [(.2, 0), (.205, .02), (.11, .21), (.1, .22), (0, .22)], '#ffd98a', seg=28, glow=.2)
    k.ball(0, .08, .785, .032, BERRY)
    for x, y, t, c in ((-.15, -.17, .35, BERRY), (.17, -.13, -.4, BLUE)):
        with k.at(x, y, .34, turn=t):
            k.box(0, 0, 0, .23, .16, .02, c, r=.008)
            for s in (1, -1):
                k.box(s * .054, 0, .012, .098, .14, .03, '#fffdf6', r=.012)


def phone(k):
    """A phone that is still being made: the island on its screen, and a stamp in the corner."""
    with k.at(0, 0, 0, lean=.06):
        k.box(0, 0, .04, .6, .11, 1.0, PINK, r=.1)
        with k.at(0, -.055):
            k.plate(soft(.49, .84, .06, z=.54), .015, '#cfeaf7', soft=.006)
            k.plate([(-.235, .16), (.235, .16), (.235, .36), (.1, .39), (-.08, .35), (-.235, .39)], .025, '#8fd0dd', soft=.008)
            k.plate([(-.17, .36), (.17, .36), (.14, .43), (.04, .47), (-.1, .45)], .04, '#a9d483', soft=.014)
            k.plate(circle(.055, x=.11, z=.8), .03, BUTTER, soft=.018)
        k.box(.0, -.085, .45, .12, .06, .1, CREAM, r=.02)
        with k.at(0, -.085):
            k.plate([(-.09, .545), (.09, .545), (0, .64)], .06, BERRY, soft=.012)
        k.box(0, -.055, .985, .14, .015, .02, INK, r=.007)
    with k.at(.3, -.13, 0):
        k.plate(star(.17, 0, .17), .07, GOLD, soft=.03)


def flask(k):
    """A round flask with a seedling in it, for what is still being tried."""
    k.turned(0, 0, .02, [(0, 0), (.2, 0), (.33, .08), (.385, .22), (.36, .36), (.26, .47), (.13, .55), (.115, .62), (.115, .76), (.15, .79), (.15, .83), (0, .83)], '#d4eef6', seg=34, gloss=.95)
    k.turned(0, 0, .015, [(0, 0), (.21, 0), (.34, .08), (.395, .2), (.392, .25), (0, .25)], '#f3b6cf', seg=34, gloss=.6)
    for x, y, z, r in ((-.17, -.36, .3, .032), (.12, -.375, .2, .026), (.22, -.3, .33, .02)):
        k.ball(x, y, z, r, '#ffffff')
    k.rod([(0, 0, .8), (.01, 0, .92), (0, 0, 1.0)], .024, LEAF)
    for t in (1, -1):
        k.ball(t * .1, 0, 1.0 + t * .015, (.11, .045, .06), LEAF)
    k.rod([(math.cos(i / 24 * TAU) * .125, math.sin(i / 24 * TAU) * .125, .62) for i in range(25)], .02, BERRY, ends=1)


ICONS = (board, doorbell, years, scrapbook, present, mail, camera, gear, alarm, radio, idcard, shell, stall, shovel, can, hanger, basket, notebook, diary, friends, passport, calendar, postcard, paper, jar, album, screen, afloat, islemap, saver, postbox, kiosk, flag, lamp_idea, chart, reading, phone, flask,
         fb_bug, fb_look, fb_animal, fb_building, fb_speed, fb_account, fb_other)

if __name__ == '__main__':
    out, samples = sys.argv[1], int(sys.argv[2]) if len(sys.argv) > 2 else 40
    only = sys.argv[3].split(',') if len(sys.argv) > 3 else None
    os.makedirs(out, exist_ok=True)
    for f in ICONS:
        if only and f.__name__ not in only:
            continue
        toy.reset()
        k = Kit(3)
        f(k)
        o = toy.add(f.__name__, k.build(f.__name__, 24))
        o.rotation_euler = (0, 0, math.radians(-20))
        toy.studio(192, 192, samples)
        for l in ('Key', 'Fill', 'Rim'):
            bpy.data.objects[l].data.energy *= .7
        bpy.context.scene.world.node_tree.nodes['Background'].inputs[1].default_value = .86
        toy.shoot(os.path.join(out, f'{f.__name__}.png'), (0, -8, 3.3), (0, 0, .5), ortho=1.42)
    print('icons', len(ICONS))
