"""Looking at the clothes.

    python art/blender/clothshots.py worn out.png [samples] [animals] [pieces] [degrees]   on the animals, to check them
    python art/blender/clothshots.py sheet out.png [samples]                               each on its own, for src/ui/shots.ts, in the order of WEAR there
"""
import os
import sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
import numpy as np
from mathutils import Matrix, Vector
import clothes
import moves
import rig as rigs
import toy

DYES = {'pink': '#f7a9b8', 'blue': '#a9c9ee', 'butter': '#f8d383', 'mint': '#a5dcc0', 'lilac': '#c8b6f0', 'peach': '#f9bb94', 'berry': '#f3a0a0', 'cream': '#fff3e2'}
FIRST = dict(ribbon='pink', headphones='lilac', crown='berry', chef='pink', wizard='lilac', sailor='blue', bowtie='berry', bell='berry', lei='pink', collar='blue', sweater='pink', overalls='blue', raincoat='butter', apron='mint', dress='lilac', wings='blue', cape='berry', backpack='mint', turtle='mint', hearts='pink', santa='berry', cone='blue', cupid='pink', posy='pink', straw='blue', lotus='pink', cake='pink')


def dye(me, tone):
    n = len(me.vertices)
    uv, at, own, c = np.empty(len(me.loops) * 2), np.empty(len(me.loops), int), np.zeros(n), np.empty(n * 4)
    me.uv_layers[0].data.foreach_get('uv', uv)
    me.loops.foreach_get('vertex_index', at)
    own[at] = uv[::2]
    me.color_attributes[0].data.foreach_get('color', c)
    c = c.reshape(-1, 4)
    c[own > .5, :3] *= toy.rgb(tone)
    me.color_attributes[0].data.foreach_set('color', c.ravel())
    uv[::2] = np.where(uv[::2] > .5, uv[::2] - .502, uv[::2]) * 2
    me.uv_layers[0].data.foreach_set('uv', uv)


def sun():
    toy_lights = [o for o in bpy.data.objects if o.type == 'LIGHT']
    for l in toy_lights:
        bpy.data.objects.remove(l)
    for d, e, c in (((-.5, .8, -.9), 2.2, (1, .95, .9)), ((.8, .5, -.3), .7, (.9, .95, 1)), ((.2, -.8, -.7), 1.1, (1, .95, .95))):
        l = bpy.data.lights.new('S', 'SUN')
        l.energy, l.color, l.angle = e, c, .5
        toy.add('S', l).rotation_euler = Vector(d).to_track_quat('-Z', 'Y').to_euler()


def sheet(out, samples):
    COLS, PX, TILT, TURN = 8, int(os.environ.get('PX', 160)), np.radians(16), np.radians(22)
    toy.reset()
    rig, made = clothes.skeleton('cat'), []
    for w in clothes.CLOTHES:
        made.append(clothes.sew('cat', w, rig).data)
        if w in FIRST:
            dye(made[-1], DYES[FIRST[w]])
        else:
            dye(made[-1], '#ffffff')
    # What friendship brings: the same for all but the hat.
    for kind, who in (('scarf', 'cat'), ('bag', 'cat'), ('glasses', 'cat'), *(('hat', n) for n in rigs.STYLE)):
        made.append(rigs.merge(f'{kind}_{who}', rigs.worn(rigs.PALS[who](), rigs.STYLE[who])[kind], rig).data)
    for o in list(bpy.data.objects):
        o.hide_render = True
    rows = -(-len(made) // COLS)
    for i, me in enumerate(made):
        v = np.empty(len(me.vertices) * 3)
        me.vertices.foreach_get('co', v)
        v = v.reshape(-1, 3)
        turn = TURN + (np.pi if me.name[-6:] == 'turtle' or me.name.split('.')[0] in ('wings', 'cape', 'backpack') else 0)
        x, y = v[:, 0] * np.cos(turn) - v[:, 1] * np.sin(turn), v[:, 0] * np.sin(turn) + v[:, 1] * np.cos(turn)
        up = y * np.sin(TILT) + v[:, 2] * np.cos(TILT)
        size = .84 / max(np.ptp(x), np.ptp(up), .2)
        cx, cy = i % COLS - (COLS - 1) / 2, (rows - 1) / 2 - i // COLS
        o = toy.add(f'shot{i}', me)
        o.scale, o.rotation_euler = [size] * 3, (0, 0, turn)
        o.location = (cx - (x.max() + x.min()) / 2 * size, 0, (cy - (up.max() + up.min()) / 2 * size) / np.cos(TILT))
    toy.studio(PX * COLS, PX * rows, samples)
    sun()
    toy.shoot(out, (0, -40 * np.cos(TILT), 40 * np.sin(TILT)), (0, 0, 0), ortho=max(COLS, rows))


if __name__ == '__main__':
    if sys.argv[1] == 'sheet':
        sheet(sys.argv[2], int(sys.argv[3]) if len(sys.argv) > 3 else 40)
        sys.exit()
    out, samples = sys.argv[2], int(sys.argv[3]) if len(sys.argv) > 3 else 16
    who = sys.argv[4].split(',') if len(sys.argv) > 4 else list(rigs.STYLE)
    what = sys.argv[5].split(',') if len(sys.argv) > 5 and sys.argv[5] != 'all' else list(clothes.CLOTHES)
    turn, clip, t = float(sys.argv[6]) if len(sys.argv) > 6 else 20, os.environ.get('CLIP', 'Idle'), float(os.environ.get('AT', .3))
    toy.reset()
    COLS = len(what) if len(who) > 1 else min(8, len(what))
    k = 0
    for name in who:
        bones, objects, _ = rigs.build(name)
        p = {c[0]: c for c in moves.CLIPS}[clip][1](t, {**rigs.STYLE[name], 'name': name})
        moves.apply(bones, p)
        for w in what:
            objects[f'+{w}'] = clothes.sew(name, w, bones, f'{name}_')
        bpy.context.view_layer.update()
        graph = bpy.context.evaluated_depsgraph_get()
        made = {key: bpy.data.meshes.new_from_object(o.evaluated_get(graph), depsgraph=graph) for key, o in objects.items() if key[0] == '+' or key == 'body' or (key in rigs.PROPS and p.k[key].x > .5)}
        for w in what:
            if w in FIRST:
                dye(made[f'+{w}'], DYES[FIRST[w]])
            print(name, w, len(made[f'+{w}'].polygons))
            col, row = k % COLS, k // COLS
            k += 1
            for key, me in made.items():
                if key[0] != '+' or key == f'+{w}':
                    toy.add(key, me).matrix_world = Matrix.Translation((col * 1.16, 0, -row * 1.5)) @ Matrix.Rotation(np.radians(turn), 4, 'Z')
        for o in objects.values():
            o.hide_render = True
    rows = -(-k // COLS)
    px = int(os.environ.get('PX', 230))
    toy.studio(px * COLS, int(px * rows * 1.5 / 1.16), samples)
    sun()
    cx, cz = (COLS - 1) * .58, .66 - (rows - 1) * .75
    toy.shoot(out, (cx, -16, cz + 1.6), (cx, 0, cz), ortho=max(COLS * 1.16, rows * 1.5))
