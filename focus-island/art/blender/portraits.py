"""Pictures of the same animals that live on the island.

    python art/blender/portraits.py photo cat out/ [samples]   the photo for the card, 552 x 624, clear background
    python art/blender/portraits.py poses cat out/ [samples] [poses]   what each of them does, for stories and pages of the site: cut to what is there
    python art/blender/portraits.py sheet out.png              all six from the front, the side, the back and between
"""
import os
import sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
import numpy as np
from mathutils import Matrix, Vector
import moves
import pals
import rig as rigs
import toy

# A moment that says who they are: movement, when in it, which way they turn, and what they wear.
MOMENT = {
    'cat': ('Sitting', .3, 14, 'scarf'), 'dog': ('Special', .28, -10, 'hat'), 'rabbit': ('Special', .68, 8, 'hat'),
    'bear': ('Waving', .45, -10, 'scarf'), 'fox': ('Special', .84, 14, 'glasses'), 'panda': ('Snacking', .4, 10, 'scarf'),
}


def pose(name, clip, t, wear, turn):
    """The animal in one moment of a movement, turned `turn` degrees."""
    bones, objects, _ = rigs.build(name)
    p = {c[0]: c for c in moves.CLIPS}[clip][1](t, {**rigs.STYLE[name], 'name': name})
    moves.apply(bones, p)
    bpy.context.view_layer.update()
    graph = bpy.context.evaluated_depsgraph_get()
    for key, o in list(objects.items()):
        if not (key in rigs.PROPS and p.k[key].x < .5) and not (key in ('scarf', 'bag', 'hat', 'glasses') and key != wear):
            made = toy.add(f'{name}_{key}', bpy.data.meshes.new_from_object(o.evaluated_get(graph), depsgraph=graph))
            made.matrix_world = Matrix.Rotation(np.radians(turn), 4, 'Z')
        o.hide_render = True


def photo(name, out, samples):
    toy.reset()
    clip, t, turn, wear = MOMENT[name]
    pose(name, clip, t, wear, turn)
    toy.studio(552, 624, samples)
    bpy.data.objects['Key'].data.size = 3.4
    tall = {'rabbit': .13}.get(name, 0)
    toy.shoot(os.path.join(out, f'{name}.png'), (0, -5.2, .95 + tall), (0, 0, .66 + tall * .9), lens=146 - tall * 150)


# Movement, when in it, and which way they turn.
POSES = {'wave': ('Waving', .45, -8), 'read': ('Reading', .3, 16), 'write': ('Writing', .24, 20), 'sleep': ('Sleeping', .2, 28), 'cheer': ('Celebrating', .4, 8), 'snack': ('Snacking', .12, -12)}
# The moment of a jump or a turn that shows the face.
GLAD = {'cat': .4, 'dog': .2, 'rabbit': .3, 'bear': .35, 'fox': .25, 'panda': .62}


def poses(name, out, samples, only=None):
    for key, (clip, t, turn) in POSES.items():
        if only and key not in only:
            continue
        toy.reset()
        pose(name, clip, GLAD[name] if key == 'cheer' else t, None, turn)
        toy.studio(960, 960, samples)
        bpy.data.objects['Key'].data.size = 3.4
        toy.shoot(os.path.join(out, f'{name}-{key}.png'), (0, -7, 1.9), (0, -.05, .74), ortho=1.72)


def sheet(path, px=260, samples=32):
    toy.reset()
    hide, names, views = {'shut', 'joy', 'yum'}, list(pals.PALS), (0, 45, 90, 180)
    for i, n in enumerate(names):
        k, parts = 0, [p for p in pals.PALS[n]().pieces() if not set(p.bones) & hide]
        faces = []
        for p in parts:
            faces.append(p.f + k)
            k += len(p.v)
        cat = lambda key: np.concatenate([getattr(p, key) for p in parts])
        me = toy.mesh(n, cat('v'), np.concatenate(faces), cat('c'), cat('n'), cat('gloss'), cat('glow') * 0)
        for j, a in enumerate(views):
            toy.add(f'{n}{j}', me).matrix_world = Matrix.Translation(((i - 2.5) * 1.16, 0, (1.5 - j) * 1.56 - .62)) @ Matrix.Rotation(np.radians(a), 4, 'Z')
    toy.studio(px * 6, int(px * 4 * 1.56 / 1.16), samples)
    for l in ('Key', 'Fill', 'Rim'):
        bpy.data.objects.remove(bpy.data.objects[l])
    for d, e, c in (((-.5, .8, -.9), 2.2, (1, .95, .9)), ((.8, .5, -.3), .7, (.9, .95, 1)), ((.2, -.8, -.7), 1.1, (1, .95, .95))):
        l = bpy.data.lights.new('S', 'SUN')
        l.energy, l.color, l.angle = e, c, .5
        toy.add('S', l).rotation_euler = Vector(d).to_track_quat('-Z', 'Y').to_euler()
    toy.shoot(path, (0, -16, 1.6), (0, 0, 0), ortho=6 * 1.16)


if sys.argv[1] == 'photo':
    os.makedirs(sys.argv[3], exist_ok=True)
    photo(sys.argv[2], sys.argv[3], int(sys.argv[4]) if len(sys.argv) > 4 else 64)
elif sys.argv[1] == 'poses':
    os.makedirs(sys.argv[3], exist_ok=True)
    poses(sys.argv[2], sys.argv[3], int(sys.argv[4]) if len(sys.argv) > 4 else 64, sys.argv[5].split(',') if len(sys.argv) > 5 else None)
else:
    sheet(sys.argv[2])
