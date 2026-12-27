"""Small pictures of what a round can bring, for the garden of the day: python art/blender/garden.py out.png [samples]"""
import math
import os
import sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
import numpy as np
import nature
import toy

# The same colours as on the island (src/world/props.ts).
TONES = {'raintree': '#a5d98a', 'trumpet': '#f9b4c6', 'pine': '#86cdb0', 'palm': '#a9da8c', 'bougain': '#f49bb6', 'daisy': '#ffffff', 'lavender': '#c0aaf0', 'boulder': '#e2d8dd', 'stack': '#e8dfdc'}
W, H, WIDE, HIGH, TILT = 200, 236, 2.2, 2.6, math.radians(30)
toy.reset()
for i, (name, tone) in enumerate(TONES.items()):
    me = nature.ITEMS[name]().build(name, 32)
    own = [0.] * len(me.vertices)
    for loop in me.loops:
        own[loop.vertex_index] = me.uv_layers[0].data[loop.index].uv[0]
    for j, u in enumerate(own):
        if u > .5:
            z = me.color_attributes[0].data[j]
            z.color = (*(np.array(z.color[:3]) * toy.rgb(tone)), 1)
    o = toy.add(name, me)
    o.location = ((i - 4) * WIDE - (.3 if name == 'palm' else 0), 0, 0)
    o.scale = [1 if i < 4 else 1.55] * 3  # flowers and stones would be lost beside the trees
toy.studio(W * 9, H, int(sys.argv[2]) if len(sys.argv) > 2 else 48)
for l in [o for o in bpy.data.objects if o.type == 'LIGHT']:
    bpy.data.objects.remove(l)
sun = bpy.data.lights.new('sun', 'SUN')
sun.energy, sun.angle, sun.color = 2.7, .2, (1, .95, .88)
toy.add('sun', sun).rotation_euler = (math.radians(46), 0, math.radians(-38))
bpy.context.scene.world.node_tree.nodes['Background'].inputs[1].default_value = .8
mid = (HIGH / 2 - .42) / math.cos(TILT)
toy.shoot(sys.argv[1], (0, -60 * math.cos(TILT), mid + 60 * math.sin(TILT)), (0, 0, mid), ortho=WIDE * 9)
