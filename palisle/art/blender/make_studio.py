"""Build the shop's Music Studio GLB and contact sheet from the existing toy pipeline."""
import os
import runpy
import sys

here = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, here)
import goods
import instruments
import kit
import shopshots
import toy

args = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
model, sheet = args
toy.reset()
objects = []
for fine in (True, False):
    kit.FINE[0] = fine
    for key, make in instruments.INSTRUMENTS.items():
        name = key if fine else key + '_far'
        objects.append(toy.add(name, make().build(name)))
kit.FINE[0] = True
toy.export(model, objects)

goods.GOODS.update(instruments.INSTRUMENTS)
# Reuse the same shot framing and contact sheet settings as the existing store.
os.environ.setdefault('PX', '96')
os.environ.setdefault('PALISLE_RENDER_DENOISE', '0')
sys.argv = [shopshots.__file__, sheet, '24', ','.join(instruments.INSTRUMENTS), '5']
runpy.run_path(shopshots.__file__, run_name='__main__', init_globals={'STUDIO_DYES': instruments.FIRST})
