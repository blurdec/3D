"""One picture of each room, the way the app looks into it: python art/blender/roomshots.py out/ [samples] [names]

`home` is furnished with what everybody starts with. The app shows these on the map and while a room is on its way."""
import math
import os
import sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
import numpy as np
import indoor
import rooms
import toy

TONES = {'home_wall': '#fff3e2', 'home_floor': '#f9d9b4', 'bed_wood': '#a9c9ee', 'table_round': '#f7a9b8', 'rug_round': '#a5dcc0', 'lamp_floor': '#f8d383', 'shelf_low': '#c8b6f0', 'wall_picture': '#a5dcc0', 'corner_plant': '#f9bb94'}
# The places in a home, as in src/rooms.ts: x, y, z, turn.
SPOTS = {'bed': (-1.25, .82, 0, 0), 'table': (.98, -.42, 0, 0), 'rug': (-.45, -.75, 0, 0), 'lamp': (-.2, 1.4, 0, 0), 'shelf': (1.3, 1.5, 0, 0), 'wall': (.35, 1.735, 1.62, 0), 'corner': (-1.6, -1.25, 0, .5)}


def tinted(me, tone):
    n = len(me.vertices)
    own, uv, at, c = np.zeros(n), np.empty(len(me.loops) * 2), np.empty(len(me.loops), int), np.empty(n * 4)
    me.uv_layers[0].data.foreach_get('uv', uv)
    me.loops.foreach_get('vertex_index', at)
    own[at] = uv[::2]
    me.color_attributes[0].data.foreach_get('color', c)
    c = c.reshape(-1, 4)
    c[own > .5, :3] *= toy.rgb(tone)
    me.color_attributes[0].data.foreach_set('color', c.ravel())
    return me


if __name__ == '__main__':
    out, samples = sys.argv[1], int(sys.argv[2]) if len(sys.argv) > 2 else 30
    PX = int(os.environ.get('PX', 640))
    for name in sys.argv[3].split(',') if len(sys.argv) > 3 else rooms.ROOMS:
        toy.reset()
        k = rooms.ROOMS[name]()
        toy.add(name, rooms.finish(k, name, 24))
        if name == 'home':
            for n, tone in TONES.items():
                if n in rooms.HOME:
                    toy.add(n, tinted(rooms.finish(rooms.HOME[n](), n, 24), tone))
                else:
                    x, y, z, turn = SPOTS[n.split('_')[0]]
                    o = toy.add(n, tinted(indoor.INDOOR[n]().build(n, 24), tone))
                    o.location, o.rotation_euler = (x, y, z), (0, 0, turn)
        toy.studio(PX, int(PX * .82), samples)
        for l in [o for o in bpy.data.objects if o.type == 'LIGHT']:
            bpy.data.objects.remove(l)
        sun = bpy.data.lights.new('sun', 'SUN')
        sun.energy, sun.angle, sun.color = 2.3, .4, (1, .95, .88)
        toy.add('sun', sun).rotation_euler = (math.radians(40), 0, math.radians(38))
        bpy.context.scene.world.node_tree.nodes['Background'].inputs[1].default_value = 1.
        toy.shoot(f'{out}/{name}.png', (6.2, -9.4, 6.2), (0, 0, 1.0), ortho=6.35)
