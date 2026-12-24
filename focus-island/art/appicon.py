"""App icons from the same portrait of the cat that the cards use. python art/appicon.py"""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter
HERE = Path(__file__).resolve().parent.parent
cat = Image.open(HERE / 'src/ui/animals/cat.webp').convert('RGBA')
cat = cat.crop(cat.getbbox())
N = 1024
def art(scale, top_at):
    im = Image.new('RGBA', (N, N)); d = ImageDraw.Draw(im)
    top, low = (143, 206, 238), (214, 240, 250)
    for y in range(N): d.line([(0, y), (N, y)], fill=tuple(round(a + (b - a) * y / N) for a, b in zip(top, low)) + (255,))
    big = Image.new('RGBA', (N * 2, N * 2)); b = ImageDraw.Draw(big)
    b.ellipse((-360, 1470, 2408, 2900), fill=(168, 220, 160, 255)); b.ellipse((-560, 1590, 2608, 3100), fill=(142, 205, 142, 255))
    im.alpha_composite(big.resize((N, N), Image.LANCZOS))
    w = round(N * scale); c = cat.resize((w, round(w * cat.height / cat.width)), Image.LANCZOS)
    x, y = (N - w) // 2, round(N * top_at); c = c.crop((0, 0, w, min(c.height, N - y)))
    shade = Image.new('RGBA', (N, N)); shade.paste((60, 90, 110, 70), (x, y + 14), c.getchannel('A')); im.alpha_composite(shade.filter(ImageFilter.GaussianBlur(18)))
    im.alpha_composite(c, (x, y))
    return im
def rounded(im):
    m = Image.new('L', (N * 2, N * 2)); ImageDraw.Draw(m).rounded_rectangle((0, 0, N * 2 - 1, N * 2 - 1), 460, fill=255); im.putalpha(m.resize((N, N), Image.LANCZOS)); return im
full, mask = art(.78, .12), art(.58, .22)
full.convert('RGB').resize((180, 180), Image.LANCZOS).save(HERE / 'public/icon-180.png', optimize=True)
mask.convert('RGB').resize((512, 512), Image.LANCZOS).save(HERE / 'public/icon-mask.png', optimize=True)
r = rounded(full)
for n in (192, 512): r.resize((n, n), Image.LANCZOS).save(HERE / f'public/icon-{n}.png', optimize=True)
