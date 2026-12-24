"""Pictures of the plants at every size, in one sheet: python art/blender/plantshots.py out.png [samples] [names|all] [columns]

The order is the one in src/ui/shots.ts: seeded, sprout, three of each plant, then each in its pot."""
import math
import os
import sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
import numpy as np
import plants
import toy

if __name__ == '__main__':
    all_ = {**plants.grown(), **{f'pot_{n}': (lambda n=n: plants.potted(n)) for n in plants.PLANTS}}
    names = [n for n in all_ if n not in ('pot', 'planter')] if len(sys.argv) < 4 or sys.argv[3] == 'all' else sys.argv[3].split(',')
    COLS, PX, TILT, TURN = int(sys.argv[4]) if len(sys.argv) > 4 else 9, int(os.environ.get('PX', 128)), math.radians(26), math.radians(-14)
    rows = math.ceil(len(names) / COLS)
    toy.reset()
    for i, name in enumerate(names):
        me = all_[name]().build(name, 24)
        v = np.empty(len(me.vertices) * 3)
        me.vertices.foreach_get('co', v)
        v = v.reshape(-1, 3)
        v[:, 2] = np.maximum(v[:, 2], -.012)  # what is under the soil is not in the picture
        me.vertices.foreach_set('co', v.ravel())
        x, y = v[:, 0] * math.cos(TURN) - v[:, 1] * math.sin(TURN), v[:, 0] * math.sin(TURN) + v[:, 1] * math.cos(TURN)
        # What stands above the soil. Younger plants stay smaller than the grown one, but not lost.
        up = y * math.sin(TILT) + v[:, 2] * math.cos(TILT)
        size = .9 / max(x.max() - x.min(), up.max() - up.min(), .34 if name in ('seeded', 'sprout') else .42 if name.endswith('_0') else .3)
        cx, cy = i % COLS - (COLS - 1) / 2, (rows - 1) / 2 - i // COLS
        o = toy.add(name, me)
        o.scale, o.rotation_euler = [size] * 3, (0, 0, TURN)
        # All of them stand on the same line, so they can be laid over the edge of a planter.
        o.location = (cx - (x.max() + x.min()) / 2 * size, (cy - .44 - up.min() * size) / math.sin(TILT), 0)
    toy.studio(PX * COLS, PX * rows, int(sys.argv[2]) if len(sys.argv) > 2 else 40)
    for l in [o for o in bpy.data.objects if o.type == 'LIGHT']:
        bpy.data.objects.remove(l)
    sun = bpy.data.lights.new('sun', 'SUN')
    sun.energy, sun.angle, sun.color = 2.7, .25, (1, .95, .88)
    toy.add('sun', sun).rotation_euler = (math.radians(46), 0, math.radians(-38))
    bpy.context.scene.world.node_tree.nodes['Background'].inputs[1].default_value = .85
    toy.shoot(sys.argv[1], (0, -90 * math.cos(TILT), 90 * math.sin(TILT)), (0, 0, 0), ortho=max(COLS, rows))
