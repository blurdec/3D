"""Rooms, the buildings that lead into them, furniture and sweets: python art/blender/make_rooms.py [rooms|houses|indoor|sweets] [outdir]

Every room and every piece of furniture is a file of its own, so opening a door fetches only what is behind it."""
import os
import sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
import houses
import indoor
import kit
import rooms
import toy

HERE = os.path.dirname(os.path.abspath(__file__))
names = sys.argv[1].split(',') if len(sys.argv) > 1 else ['rooms', 'houses', 'indoor', 'sweets']
out = sys.argv[2] if len(sys.argv) > 2 else os.path.join(HERE, '..', 'build')
os.makedirs(out, exist_ok=True)


def save(name, objects):
    x = 0
    for o in objects:
        w = o.dimensions.x / 2 + .4
        o.location.x = x + w
        x += 2 * w
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(HERE, '..', 'blend', f'{name}.blend'), compress=True)
    print(name, len(objects), 'shapes', sum(len(o.data.polygons) for o in objects), 'triangles')


for what in names:
    toy.reset()
    if what == 'rooms':
        made = {n: toy.add(n, rooms.finish(f(), n)) for n, f in {**rooms.ROOMS, **rooms.HOME}.items()}
        for n, o in made.items():
            if n not in rooms.HOME:
                toy.export(os.path.join(out, f'room_{n}.glb'), [o] + ([made[h] for h in rooms.HOME] if n == 'home' else []))
    elif what == 'indoor':
        made = {n: toy.add(n, f().build(n)) for n, f in indoor.INDOOR.items()}
        for n, o in made.items():
            toy.export(os.path.join(out, f'in_{n}.glb'), [o])
    else:
        made = {}
        for fine in (True, False):
            kit.FINE[0] = fine
            for n, f in (houses.HOUSES if what == 'houses' else indoor.SWEETS).items():
                n = n if fine else n + '_far'
                made[n] = toy.add(n, f().build(n))
        kit.FINE[0] = True
        toy.export(os.path.join(out, f'{what}.glb'), list(made.values()))
    save(what, list(made.values()))
