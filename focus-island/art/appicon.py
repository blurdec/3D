"""App icons: the island from art/blender/islandicon.py under a light sky. python art/appicon.py island.png"""
import sys
from pathlib import Path
from PIL import Image, ImageDraw
HERE = Path(__file__).resolve().parent.parent
isle = Image.open(sys.argv[1]).convert('RGBA')
N = 1024
def art(scale, at):
    """The picture `scale` times as wide as the icon, moved down by `at`. The sky and the sea go on to the edges."""
    w = round(N * scale); im = Image.new('RGBA', (N, N)); d = ImageDraw.Draw(im)
    for y in range(N): d.line([(0, y), (N, y)], fill=tuple(round(a + (b - a) * min(1, y / (N * .55))) for a, b in zip((140, 205, 244), (226, 245, 253))) + (255,))
    big = Image.new('RGBA', (N * 2, N * 2)); b = ImageDraw.Draw(big)
    for x, y, r in ((250, 520, 120), (400, 460, 150), (560, 530, 110)): b.ellipse((x - r, y - r, x + r, y + r), fill=(255, 255, 255, 235))
    b.rounded_rectangle((130, 520, 670, 640), 60, fill=(255, 255, 255, 235)); im.alpha_composite(big.resize((N, N), Image.LANCZOS))
    c = isle.resize((w, w), Image.LANCZOS); x, y = (N - w) // 2, round(N * at)
    low = c.getpixel((w // 2, w - 3))
    if y + w < N: d.rectangle((0, y + w - 4, N, N), fill=low[:3] + (255,))
    if w < N:  # its own sea, drawn out to both sides
        for side, col in ((0, 2), (N - x - 1, w - 3)): im.alpha_composite(c.crop((col, 0, col + 1, w)).resize((x + 1, w)), (side if side == 0 else x + w - 1, max(0, y)))
        im.alpha_composite(c, (x, y))
    else: im.alpha_composite(c.crop((-x, 0, -x + N, min(w, N - y))), (0, y))
    return im
def rounded(im):
    m = Image.new('L', (N * 2, N * 2)); ImageDraw.Draw(m).rounded_rectangle((0, 0, N * 2 - 1, N * 2 - 1), 460, fill=255); im.putalpha(m.resize((N, N), Image.LANCZOS)); return im
full, mask = art(1, 0), art(.8, .1)
full.convert('RGB').resize((180, 180), Image.LANCZOS).save(HERE / 'public/icon-180.png', optimize=True)
mask.convert('RGB').resize((512, 512), Image.LANCZOS).save(HERE / 'public/icon-mask.png', optimize=True)
r = rounded(full)
for n in (192, 512): r.resize((n, n), Image.LANCZOS).save(HERE / f'public/icon-{n}.png', optimize=True)
