"""Pictures of everything that can be put on the island, in one sheet: python art/blender/shopshots.py out.png [samples] [names|all|homes|festive] [columns]

`homes` is the second sheet: buildings with a room, furniture, sweets. `festive` is the third.
The order is the one of `SHEET` in src/ui/shots.ts: what the shops sell, what the island earns, and the themes."""
import math
import os
import sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
import numpy as np
import cottages
import festive
import goods
import houses
import indoor
import nature
import toy

# The colour each one comes in until someone picks another (src/goods.ts keeps the same names).
DYES = {'pink': '#f7a9b8', 'blue': '#a9c9ee', 'butter': '#f8d383', 'mint': '#a5dcc0', 'lilac': '#c8b6f0', 'peach': '#f9bb94', 'berry': '#f3a0a0', 'cream': '#fff3e2'}
FIRST = dict(zip(goods.GOODS, 'pink mint butter pink blue cream lilac blue cream pink mint peach pink pink peach blue lilac pink cream cream cream mint pink lilac peach blue berry butter lilac pink blue blue mint cream pink pink cream peach butter mint'.split()))
SECOND = {**houses.HOUSES, **indoor.INDOOR, **indoor.SWEETS}
# Its colours (`dye` in src/goods.ts).
FIRST2 = dict(zip(SECOND, 'blue pink butter berry lilac blue lilac butter pink lilac mint mint pink butter butter blue peach lilac pink blue mint peach peach blue butter pink blue peach mint butter lilac pink cream peach mint'.split()))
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


def parts(name):
    """(shape, colour, x, y, z, scale, turn) of everything in one picture."""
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
        names = list(SECOND) if sys.argv[3] == 'homes' else list(festive.FESTIVE) if sys.argv[3] == 'festive' else sys.argv[3].split(',')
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
