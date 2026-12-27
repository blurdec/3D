"""Build everything that stands still: python art/blender/make_town.py [files] [outdir] -> art/blend/<file>.blend and <file>.glb

Every shape that may be seen from far away is made twice; `<name>_far` has a tenth of the points.
"""
import os
import sys
sys.path.insert(0, os.path.dirname(__file__))
import bpy
import cottages
import festive
import finds
import goods
import homes
import kit
import marks
import nature
import plants
import plots
import shops
import toy

HERE = os.path.dirname(os.path.abspath(__file__))
FILES = {'plots': (plots.PLOTS, True), 'goods': ({n: f for n, f in goods.GOODS.items() if n != 'planter'}, True), 'plants': ({'planter': goods.GOODS['planter'], **plants.grown()}, True), **{n: ({n: f}, True) for n, f in homes.HOMES.items()}, 'festive': ({**festive.FESTIVE, **festive.AIR}, True), 'finds': (finds.FINDS, False), 'nature': (nature.NATURE, True), 'shore': (marks.SHORE, False),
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
    if name in ('plants', 'festive'):  # one small file for each, so only what is on the island is fetched
        parts = {}
        for o in objects:
            what = o.name.removesuffix('_far')
            plant = what.split('_')[0]
            part = f"plant_{plant if plant in plants.PLANTS else 'bed'}" if name == 'plants' else 'air' if what in festive.AIR else f'fe_{what}'
            parts.setdefault(part, []).append(o)
        for part, some in parts.items():
            toy.export(os.path.join(out, f'{part}.glb'), some)
    else:
        toy.export(os.path.join(out, f'{name}.glb'), objects)
    # Side by side in the file people open; at the origin in the one the island loads.
    x = 0
    for o in objects:
        w = o.dimensions.x / 2 + .4
        o.location.x = x + w
        x += 2 * w
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(HERE, '..', 'blend', f'{name}.blend'), compress=True)
    print(name, len(objects), 'shapes', sum(len(o.data.polygons) for o in objects), 'triangles')
