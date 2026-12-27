"""Build the animals: python art/blender/make_pals.py [names] -> art/blend/<name>.blend and build/<name>.glb

    python3.13 -m venv v && v/bin/pip install bpy==5.3.1 numpy scikit-image pillow
"""
import os
import sys
sys.path.insert(0, os.path.dirname(__file__))
import bpy
import moves
import rig
import toy

HERE = os.path.dirname(os.path.abspath(__file__))
names = sys.argv[1].split(',') if len(sys.argv) > 1 else list(rig.STYLE)
out = sys.argv[2] if len(sys.argv) > 2 else os.path.join(HERE, '..', 'build')
os.makedirs(out, exist_ok=True)
for name in names:
    toy.reset()
    bpy.context.scene.render.fps = moves.FPS
    bones, objects, _ = rig.build(name)
    # The same animal with far fewer points, for when it is a neighbour across the island.
    spare, few, _ = rig.build(name, .22)
    far = few['body']
    far.name = far.data.name = f'{name}_far'
    far.parent = bones
    far.modifiers['Rig'].object = bones
    bpy.data.objects.remove(spare)
    moves.bake(bones, {**rig.STYLE[name], 'name': name})
    toy.export(os.path.join(out, f'{name}.glb'), [bones, *objects.values(), far])
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(HERE, '..', 'blend', f'{name}.blend'), compress=True)
    print(name, {k: len(o.data.polygons) for k, o in objects.items()}, 'far', len(far.data.polygons))
