"""The island on the app icon, on a clear ground: python art/blender/islandicon.py out.png [pixels] [samples]
A beach in the sea with the cat's house, the lighthouse and a boat. No tree and no seedling, so that nobody takes it for a tree timer.
art/appicon.py puts the sky behind it."""
import math
import os
import sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
import numpy as np
import homes
import marks
import toy

PX, SAMPLES = int(sys.argv[2]) if len(sys.argv) > 2 else 1024, int(sys.argv[3]) if len(sys.argv) > 3 else 64
TILT, W = math.radians(24), '#ffffff'
# (colour, x, y, z, half sizes) of the round pieces of ground: the sea, its shallow water, the foam, the beach, the lawn.
GROUND = [('#86cdf3', 0, 0, -1.02, (30, 5.6, 1.0)), ('#b4e8f8', 0, 0, -.2, (4.45, 3.6, .22)), ('#ffffff', 0, 0, -.15, (4.02, 3.2, .3)), ('#ffeec4', 0, 0, -.1, (3.7, 2.9, .5)), ('#d5f3bd', -.1, .3, .02, (2.9, 1.95, .5))]
# (shape, x, y, z, scale, turn)
THINGS = [(homes.HOMES['home_cat'], -.5, .1, .42, 1.36, .1), (marks.SHORE['lighthouse'], 2.55, .75, .2, .56, 0), (marks.SHORE['sailboat'], 2.7, -2.75, -.1, .72, .35)]
if os.environ.get('ONLY'): THINGS = [THINGS[int(i)] for i in os.environ['ONLY'].split(',')]

toy.reset()
for i, (tone, x, y, z, half) in enumerate(GROUND):
    v, f = toy.ball((0, 0, 0), half, seg=96, rings=32)[:2]
    toy.add(f'ground{i}', toy.mesh(f'ground{i}', v, f, np.tile(toy.rgb(tone), (len(v), 1)))).location = (x, y, z)
for i, (shape, x, y, z, scale, turn) in enumerate(THINGS):
    o = toy.add(f'thing{i}', shape().build(f'thing{i}', 28))
    o.scale, o.rotation_euler, o.location = [scale] * 3, (0, 0, turn), (x, y, z)
toy.studio(PX, PX, SAMPLES)
for l in [o for o in bpy.data.objects if o.type == 'LIGHT']:
    bpy.data.objects.remove(l)
sun = bpy.data.lights.new('sun', 'SUN')
sun.energy, sun.angle, sun.color = 2.8, .3, (1, .95, .88)
toy.add('sun', sun).rotation_euler = (math.radians(44), 0, math.radians(-36))
bpy.context.scene.world.node_tree.nodes['Background'].inputs[1].default_value = .9
at = (0, 0, float(os.environ.get('UP', 1.6)))
toy.shoot(sys.argv[1], (0, -90 * math.cos(TILT), at[2] + 90 * math.sin(TILT)), at, ortho=float(os.environ.get('WIDE', 8.0)))
