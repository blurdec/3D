"""Build everything that stands still: python art/blender/make_town.py [files] [outdir] -> art/blend/<file>.blend and <file>.glb

Every shape that may be seen from far away is made twice; `<name>_far` has a tenth of the points.
"""
import os
import sys
sys.path.insert(0, os.path.dirname(__file__))
import bpy
import cottages
import goods
import homes
import kit
import marks
import nature
import shops
import toy

HERE = os.path.dirname(os.path.abspath(__file__))
FILES = {'goods': (goods.GOODS, True), **{n: ({n: f}, True) for n, f in homes.HOMES.items()}, 'nature': (nature.NATURE, True), 'shore': (marks.SHORE, False),
         'village': ({**cottages.COTTAGES, **shops.SHOPS, **cottages.NOOKS, 'fountain': marks.MARKS['fountain'], }, True), 'marks': ({k: v for k, v in marks.MARKS.items() if k != 'fountain'}, False), 'castle': ({**marks.CASTLE, 'scaffold': marks.scaffold}, True)}
names = sys.argv[1].split(',') if len(sys.argv) > 1 else list(FILES)
out = sys.argv[2] if len(sys.argv) > 2 else os.path.join(HERE, '..', 'build')
os.makedirs(out, exist_ok=True)
for name in names:
    shapes, far = FILES[name]
    toy.reset()
    objects = []
    for fine in ((True, False) if far else (True,)):
        kit.FINE[0] = fine
        for n, make in shapes.items():
            n = n if fine else n + '_far'
            objects.append(toy.add(n, make().build(n)))
    kit.FINE[0] = True
    toy.export(os.path.join(out, f'{name}.glb'), objects)
    # Side by side in the file people open; at the origin in the one the island loads.
    x = 0
    for o in objects:
        w = o.dimensions.x / 2 + .4
        o.location.x = x + w
        x += 2 * w
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(HERE, '..', 'blend', f'{name}.blend'), compress=True)
    print(name, len(objects), 'shapes', sum(len(o.data.polygons) for o in objects), 'triangles')
