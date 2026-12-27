"""Sew everything for every animal: python art/blender/make_clothes.py [animals] -> art/blend/clothes_<animal>.blend and build/<animal>_<where>.glb"""
import os
import sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
import clothes
import toy

HERE = os.path.dirname(os.path.abspath(__file__))
out = os.path.join(HERE, '..', 'build')
os.makedirs(out, exist_ok=True)
for name in sys.argv[1].split(',') if len(sys.argv) > 1 else list(clothes.PALS):
    toy.reset()
    rig = clothes.skeleton(name)
    made = {w: clothes.sew(name, w, rig) for w in clothes.CLOTHES}
    for where, pieces in clothes.SLOTS.items():
        toy.export(os.path.join(out, f'{name}_{where}.glb'), [rig, *[made[f.__name__] for f in pieces]])
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(HERE, '..', 'blend', f'clothes_{name}.blend'), compress=True)
    print(name, sum(len(o.data.polygons) for o in made.values()), {o.name: len(o.data.polygons) for o in made.values()})
