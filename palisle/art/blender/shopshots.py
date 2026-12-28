"""Pictures of everything that can be put on the island, in one sheet: python art/blender/shopshots.py out.png [samples] [names|all|homes|festive] [columns]

`homes` is the second sheet: buildings with a room, furniture, sweets. `festive` is the third. `finds` has the
butterflies and what the sea brings, `marks` what the island gets at set numbers of rounds, both for the collection book.
The order is the one of `SHEET` in src/ui/shots.ts: what the shops sell, what the island earns, and the themes."""
import math
import os
import sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
import numpy as np
import cottages
import festive
import finds
import goods
import homes
import houses
import indoor
import kit
import marks
import nature
import plots
import shops
import toy

# The colour each one comes in until someone picks another (src/goods.ts keeps the same names).
DYES = {'pink': '#f7a9b8', 'blue': '#a9c9ee', 'butter': '#f8d383', 'mint': '#a5dcc0', 'lilac': '#c8b6f0', 'peach': '#f9bb94', 'berry': '#f3a0a0', 'cream': '#fff3e2'}
FIRST = dict(zip(goods.GOODS, 'pink mint butter pink blue cream lilac blue cream pink mint peach pink pink peach blue lilac pink cream cream cream mint pink lilac peach blue berry butter lilac pink blue blue mint cream pink pink cream peach butter mint'.split()))
FIRST.update(globals().get('STUDIO_DYES', {}))
SECOND = {**{n: f for n, f in houses.HOUSES.items() if n != 'museumhouse'}, **indoor.INDOOR, **indoor.SWEETS, 'museumhouse': houses.museumhouse}
# Its colours (`dye` in src/goods.ts).
FIRST2 = dict(zip(SECOND, 'blue pink butter berry lilac blue lilac butter pink lilac mint mint pink butter butter blue peach lilac pink blue mint peach peach blue butter pink blue peach mint butter lilac pink cream peach mint blue'.split()))
# What the festivals bring, and its colours.
FIRST3 = dict(zip(festive.FESTIVE, 'berry pink berry blue berry pink pink pink cream blue pink blue mint blue butter berry mint blue lilac cream butter pink pink pink pink'.split()))
# What the island earns, in its first colour (src/theme.ts).
EARNED = {'raintree': '#a5d98a', 'trumpet': '#f9b4c6', 'pine': '#86cdb0', 'palm': '#a9da8c', 'bougain': '#f49bb6', 'daisy': '#ffffff', 'lavender': '#c0aaf0', 'boulder': '#e2d8dd', 'stack': '#e8dfdc'}
# A small garden in the colours of each theme: grass, two trees, the roof, flowers.
THEMES = {
    'theme_spring': ('#b4de8a', '#a5d98a', '#f9b4c6', '#f8d383', '#ffffff'),
    'theme_sakura': ('#dfe8a8', '#fbc3d2', '#f7a4bd', '#f49db2', '#ffe3ea'),
    'theme_autumn': ('#e6d888', '#f5b26b', '#ee8b72', '#e98f6e', '#ffd98a'),
    'theme_sea': ('#a9e2c0', '#8fd8b4', '#a9d3f4', '#7fb2e8', '#d9efff'),
}

def afloat(shape):
    """Only what stands above the water."""
    def make():
        k = shape()
        k.parts = [(np.maximum(v, (-np.inf, -np.inf, -.05)), *more) for v, *more in k.parts]
        return k
    return make


# What the island gets at 5, 10, 20 … rounds (UNLOCKS in src/island.ts), some of it put together from a few shapes.
C, N, M, W = cottages.COTTAGES, cottages.NOOKS, marks.MARKS, '#ffffff'

LANDMARKS = {
    'house': [(homes.HOMES['home_cat'], W, 0, 0, 0, 1, 0)],
    'bridge': [(None, '#a9dcee', 3.65, 0, -.1, 1.95, 0), (afloat(marks.SHORE['bridge']), W, 0, 0, 0, 1, 0)],
    'lighthouse': [(marks.SHORE['lighthouse'], W, 0, 0, 0, 1, 0)],
    'land1': [(None, '#b4de8a', 0, 0, 0, 1.12, 0), (C['cot_1b'], '#f8d383', -.95, .35, 0, .8, .2), (C['cot_1a'], '#f7a9b8', 1.0, .5, 0, .85, -.2), (N['nook_00'], W, .15, -.75, 0, .7, 0), (nature.NATURE['raintree'], '#a5d98a', -.05, 1.25, 0, .72, 0), (nature.NATURE['trumpet'], '#f9b4c6', 1.75, -.55, 0, .55, 0)],
    'pier': [(None, '#a9dcee', 4.8, -.7, -.12, 2.5, 0), (afloat(marks.SHORE['pier']), W, 0, 0, 0, 1, 0)],
    'clock': [(M['clock'], W, 0, 0, 0, 1, 0), *[(M['clock_long'], W, *at, 5.08, 1, a) for at, a in (((0, -.835), 0), ((.835, 0), math.pi / 2))], *[(M['clock_short'], W, *at, 5.08, 1, a) for at, a in (((0, -.845), 0), ((.845, 0), math.pi / 2))]],
    'library': [(M['library'], W, 0, 0, 0, 1, 0)],
    'land2': [(None, '#b4de8a', 0, 0, -.06, 2.0, 0), (None, '#a6def0', 0, -.1, .04, 1.3, 0), (M['pond'], W, 0, -.2, 0, 1, 0), (nature.NATURE['raintree'], '#a5d98a', -3.0, 1.9, 0, 1.2, 0), (nature.NATURE['trumpet'], '#f9b4c6', 2.9, 2.0, 0, 1.1, 0)],
    'windmill': [(M['windmill'], W, 0, 0, 0, 1, 0), (M['sails'], W, 0, -1.52, 4.0, 1, 0)],
    'watermill': [(M['watermill'], W, 0, 0, 0, 1, 0), (M['wheel'], W, -1.0, 0, .5, 1, 0)],
    'land3': [(None, '#cfe08a', 0, 0, 0, 1.25, 0), (C['cot_3b'], '#f3a0a0', -.75, .55, 0, .78, .25), (N['nook_06'], W, 1.35, .4, 0, .8, 0), (N['nook_09'], W, .75, -1.05, 0, .75, 0), (N['nook_07'], W, -1.2, -1.15, 0, .7, 0)],
    'castle': [(marks.castle_whole, W, 0, 0, 0, 1, 0)],
    **{n: [(f, W, 0, 0, 0, 1, 0)] for n, f in shops.SHOPS.items()},
}


def ground(r, tone, up=0.):
    """A round piece of land `up` high."""
    def make():
        k = kit.Kit(9)
        return k.ball(0, 0, -.12, (r, r * .86, .2 + up), tone, 48)
    return make


N, P = nature.NATURE, plots.PLOTS
SEA = (ground(2.35, '#a6def0'), W, 0, 0, -.14, 1, 0)
LAND = {
    'land_beach': [SEA, (ground(1.95, '#f8e8c9'), W, 0, .05, 0, 1, 0), (P['bigshell'], W, .1, .35, .06, .95, 0), (N['palm'], '#a9da8c', -1.25, .55, .02, 1.05, .4), (N['palm'], '#a9da8c', 1.45, .75, .0, .85, 2.6),
                   (P['driftwood'], W, 1.05, -.62, .04, .62, .4), (P['plume'], '#fff0d8', -1.45, .0, .02, .9, 0), (P['plume'], '#ffdfe0', 1.62, .15, .0, .8, 1), (P['scallop'], '#ffc2cc', -.85, -.72, .06, 1.35, .4), (P['scallop'], '#ffe6b4', -.3, -1.02, .05, 1.2, -.5), (P['scallop'], '#d9cdf6', .3, -.98, .05, 1.1, .2), (P['seastar'], '#ffb07f', -.05, -.62, .07, 1.1, .3)],
    'land_meadow': [(ground(2.2, '#a9d67f'), W, 0, 0, 0, 1, 0), (ground(1.55, '#b9e08c', .5), W, 0, .2, 0, 1, 0), (P['sundial'], W, 0, .3, .55, .8, 0), (N['trumpet'], '#f9b4c6', -1.45, .55, .05, .95, 0), (N['raintree'], '#a5d98a', 1.5, .7, .05, .85, 0),
                    *[(N['tulips'], c, x, y, z, 1.15, x) for c, x, y, z in (('#ffc4d2', -1.2, -.55, .12), ('#ffe08f', -.55, -.95, .16), ('#d9c8fb', .3, -1.05, .14), ('#ffc4d2', .95, -.75, .15), ('#ffffff', 1.5, -.3, .06))],
                    *[(N['daisy'], c, x, y, z, .9, y) for c, x, y, z in (('#ffffff', -.75, -.35, .42), ('#ffe08f', .72, -.3, .42), ('#ffc4d2', 0, -.55, .4))], (N['lavender'], '#c0aaf0', -1.75, -.05, .05, .9, 0), (N['lavender'], '#c0aaf0', 1.85, .15, .02, .8, 0)],
    'land_isle': [(ground(1.95, '#a6def0'), W, 0, 0, -.14, 1, 0), (ground(1.35, '#f8e8c9'), W, .42, .12, -.02, 1, 0), (ground(1.12, '#b4de8a', .1), W, .42, .16, 0, 1, 0), (P['moonpost'], W, .3, .42, .16, 1.0, .35), (N['palm'], '#a9da8c', 1.32, .72, .04, .86, 2.9), (N['shrub'], W, -.35, .5, .14, 1.2, 0),
                  *[(N['slab'], c, x, y, .02, s, x) for c, x, y, s in (('#fdf0dc', -.98, -.5, .85), ('#f9e2cf', -1.32, -.82, .8), ('#f3e6ee', -1.62, -.42, .62))], (N['tulips'], '#ffc4d2', .1, -.5, .12, .95, 0), (N['tulips'], '#ffe08f', .85, -.45, .12, .9, 1), (P['scallop'], '#ffc2cc', .42, -.98, .05, 1.1, .3), (P['seastar'], '#ffb07f', 1.25, -.6, .06, .9, 0)],
}


def lifted(shape, by=1.0):
    """Turned up to the camera, to see all of its wings."""
    def make():
        k = shape()
        r = np.array([[1, 0, 0], [0, math.cos(by), -math.sin(by)], [0, math.sin(by), math.cos(by)]])
        k.parts = [(v @ r.T, f, n @ r.T, *more) for v, f, n, *more in k.parts]
        return k
    return make


def parts(name):
    """(shape, colour, x, y, z, scale, turn) of everything in one picture."""
    if name in finds.FINDS:
        return [(lifted(finds.FINDS[name]) if name.startswith('fly_') else finds.FINDS[name], '#ffffff', 0, 0, 0, 1, 0)]
    if name in LAND:
        return LAND[name]
    if name.startswith('mark_'):
        return LANDMARKS[name[5:]]
    if name in goods.GOODS:
        return [(goods.GOODS[name], DYES[FIRST[name]], 0, 0, 0, 1, 0)]
    if name in SECOND:
        return [(SECOND[name], DYES[FIRST2[name]], 0, 0, 0, 1, 0)]
    if name in festive.FESTIVE:
        return [(festive.FESTIVE[name], DYES[FIRST3[name]], 0, 0, 0, 1, 0)]
    if name in EARNED:
        return [(nature.NATURE[name], EARNED[name], 0, 0, 0, 1, 0)]
    grass, a, b, roof, petal = THEMES[name]
    return [(None, grass, 0, 0, 0, 1, 0), (cottages.COTTAGES['cot_1b'], roof, .1, .55, 0, .8, 0), (nature.NATURE['raintree'], a, -1.35, .35, 0, .8, 0), (nature.NATURE['trumpet'], b, 1.45, .1, 0, .72, 0), (nature.NATURE['daisy'], petal, -.75, -.95, 0, .9, 0), (nature.NATURE['daisy'], petal, .95, -1.0, 0, .8, 1)]


if __name__ == '__main__':
    names = [*goods.GOODS, *EARNED, *THEMES]
    if len(sys.argv) > 3 and sys.argv[3] != 'all':
        names = list(LAND) if sys.argv[3] == 'land' else [*[f'fly_{n}' for n in finds.KINDS], *[f'sea_{n}' for n in finds.SEA]] if sys.argv[3] == 'finds' else [f'mark_{n}' for n in LANDMARKS] if sys.argv[3] == 'marks' else list(SECOND) if sys.argv[3] == 'homes' else list(festive.FESTIVE) if sys.argv[3] == 'festive' else sys.argv[3].split(',')
    COLS, PX, TILT = int(sys.argv[4]) if len(sys.argv) > 4 else 8, int(os.environ.get('PX', 160)), math.radians(28)
    rows, TURN = math.ceil(len(names) / COLS), math.radians(-24)
    toy.reset()
    for i, name in enumerate(names):
        made, xs, ups = [], [], []
        for k, (shape, tone, px, py, pz, scale, more) in enumerate(parts(name)):
            if shape is None:  # a round piece of ground
                v, f = toy.ball((0, 0, -.16), (2.35, 1.95, .22), seg=48, rings=16)[:2]
                me = toy.mesh('ground', v, f, np.tile(toy.rgb(tone), (len(v), 1)))
            else:
                me = shape().build(f'{name}{k}', 28)
                n = len(me.vertices)
                own, uv, at, c = np.zeros(n), np.empty(len(me.loops) * 2), np.empty(len(me.loops), int), np.empty(n * 4)
                me.uv_layers[0].data.foreach_get('uv', uv)
                me.loops.foreach_get('vertex_index', at)
                own[at] = uv[::2]
                me.color_attributes[0].data.foreach_get('color', c)
                c = c.reshape(-1, 4)
                c[own > .5, :3] *= toy.rgb(tone)
                me.color_attributes[0].data.foreach_set('color', c.ravel())
            v = np.empty(len(me.vertices) * 3)
            me.vertices.foreach_get('co', v)
            v = v.reshape(-1, 3) * scale
            v = np.stack([v[:, 0] * math.cos(more) - v[:, 1] * math.sin(more) + px, v[:, 0] * math.sin(more) + v[:, 1] * math.cos(more) + py, v[:, 2] + pz], 1)
            x, y = v[:, 0] * math.cos(TURN) - v[:, 1] * math.sin(TURN), v[:, 0] * math.sin(TURN) + v[:, 1] * math.cos(TURN)
            up = y * math.sin(TILT) + v[:, 2] * math.cos(TILT)
            xs += [x.min(), x.max()]
            ups += [up.min(), up.max()]
            made.append((me, px, py, pz, scale, more))
        size = .86 / max(max(xs) - min(xs), max(ups) - min(ups))
        col, row = i % COLS, i // COLS
        cx, cy = col - (COLS - 1) / 2, (rows - 1) / 2 - row
        # Move it along the ground until its middle is in the middle of its own square.
        ox, oy = cx - (max(xs) + min(xs)) / 2 * size, (cy - (max(ups) + min(ups)) / 2 * size) / math.sin(TILT)
        for k, (me, px, py, pz, scale, more) in enumerate(made):
            o = toy.add(f'{name}{k}', me)
            o.scale, o.rotation_euler = [size * scale] * 3, (0, 0, TURN + more)
            o.location = (ox + (px * math.cos(TURN) - py * math.sin(TURN)) * size, oy + (px * math.sin(TURN) + py * math.cos(TURN)) * size, pz * size)
    toy.studio(PX * COLS, PX * rows, int(sys.argv[2]) if len(sys.argv) > 2 else 40)
    for l in [o for o in bpy.data.objects if o.type == 'LIGHT']:
        bpy.data.objects.remove(l)
    sun = bpy.data.lights.new('sun', 'SUN')
    sun.energy, sun.angle, sun.color = 2.7, .25, (1, .95, .88)
    toy.add('sun', sun).rotation_euler = (math.radians(46), 0, math.radians(-38))
    bpy.context.scene.world.node_tree.nodes['Background'].inputs[1].default_value = .85
    toy.shoot(sys.argv[1], (0, -90 * math.cos(TILT), 90 * math.sin(TILT)), (0, 0, 0), ortho=max(COLS, rows))
