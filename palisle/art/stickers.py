"""Cut the stickers out and lay everything of the stationery shop on two sheets.

python art/stickers.py <renders of art/blender/stationery.py>   (needs Pillow and numpy)

src/ui/stickers.webp: the 36 stickers of src/paper.ts, six to a row, each with its white edge.
src/ui/paper.webp: covers, inks, and a sheet of stickers for each pack, six to a row, as the shop shows them.
"""
import os
import sys
import numpy as np
from PIL import Image, ImageFilter

UI = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'src', 'ui')
CELL, EDGE = 168, 6
PLANTS = 'daisy tulip lavender rose hydrangea bellflower strawberry blueberry carrot orange sakura sunflower pumpkin poinsettia skydaisy hearttulip duskrose starbell pinkberry'.split()
HOMES = 'townhall dresser joiner mailhouse camerahouse bed_wood bed_cloud bed_tent table_round table_warm table_desk rug_round rug_paw rug_flower lamp_floor lamp_moon lamp_mushroom shelf_low shelf_mirror shelf_house wall_picture wall_clock wall_lights corner_plant corner_tank corner_climb shortcake tart carrotcake jelly pumpkinpie cookies mochi macaron parfait'.split()
GOODS = 'heartseat swing hammock teaset lounger campfire piano starlamp moonlamp garland jars toro glowcaps bloomarch bloomcart topcat birdbath tub hedge picket sunflowers studydesk bookcase globe easel telescope mailbox signpost pinwheels balloons sandcastle rowboat tent'.split()


def cell(sheet, i, row):
    im = Image.open(os.path.join(UI, sheet)).convert('RGBA')
    w = im.width // row
    return im.crop((i % row * w, i // row * w, i % row * w + w, i // row * w + w))


def cut(im, size=CELL):
    """The thing alone, as large as fits, with a white edge around it."""
    a = np.asarray(im).copy()
    a[..., 3][a[..., 3] < 40] = 0  # no soft shadow under it
    im = Image.fromarray(a).crop(Image.fromarray(a).getbbox())
    k = (size - 2 * EDGE - 6) / max(im.size)
    im = im.resize((max(1, round(im.width * k)), max(1, round(im.height * k))), Image.LANCZOS)
    big = Image.new('RGBA', (size, size))
    big.alpha_composite(im, ((size - im.width) // 2, (size - im.height) // 2))
    # Twice as large while it is cut, so the edge is smooth.
    mask = big.getchannel('A').resize((size * 2, size * 2), Image.LANCZOS).point(lambda v: 255 if v > 90 else 0)
    mask = mask.filter(ImageFilter.MaxFilter(EDGE * 4 + 1)).filter(ImageFilter.GaussianBlur(5)).point(lambda v: 255 if v > 127 else 0).filter(ImageFilter.GaussianBlur(1.1)).resize((size, size), Image.LANCZOS)
    out = Image.new('RGBA', (size, size), (255, 255, 255, 0))
    out.paste(Image.new('RGBA', (size, size), '#ffffff'), (0, 0), mask)
    out.alpha_composite(big)
    return out


def card(six, tone, size=256):
    """A sheet as it hangs in the shop: a card with a hole, and six stickers."""
    big = Image.new('RGBA', (size, size))
    w, h = round(size * .7), round(size * .9)
    body = Image.new('L', (w * 4, h * 4), 0)
    from PIL import ImageDraw
    d = ImageDraw.Draw(body)
    d.rounded_rectangle((0, 0, w * 4 - 1, h * 4 - 1), 60, fill=255)
    d.rounded_rectangle((w * 2 - 60, 34, w * 2 + 60, 72), 19, fill=0)
    body = body.resize((w, h), Image.LANCZOS)
    paper = Image.new('RGBA', (w, h), tone)
    ImageDraw.Draw(paper).rounded_rectangle((8, 26, w - 9, h - 9), 9, fill='#fffdf8')
    paper.putalpha(body)
    s = (w - 26) // 2
    for i, im in enumerate(six):
        im = im.resize((s, s), Image.LANCZOS).rotate((-7, 6, 5, -5, -4, 8)[i], Image.BICUBIC)
        at = (11 + i % 2 * (s + 3), 27 + i // 2 * round((h - 38 - s) / 2))
        shade = Image.new('RGBA', im.size, (150, 120, 100, 0))
        shade.putalpha(im.getchannel('A').filter(ImageFilter.GaussianBlur(2)).point(lambda v: v // 3))
        paper.alpha_composite(shade, (at[0], at[1] + 2))
        paper.alpha_composite(im, at)
    big.alpha_composite(paper, ((size - w) // 2, (size - h) // 2))
    big = big.rotate(4, Image.BICUBIC)
    shade = Image.new('RGBA', big.size, (120, 90, 70, 0))
    shade.putalpha(big.getchannel('A').filter(ImageFilter.GaussianBlur(5)).point(lambda v: v // 4))
    under = Image.new('RGBA', big.size)
    under.alpha_composite(shade, (0, 4))
    under.alpha_composite(big)
    return under


if __name__ == '__main__':
    at = sys.argv[1]
    made = lambda n: Image.open(os.path.join(at, f'{n}.png')).convert('RGBA')
    packs = {
        'basic': [made(f'basic{i}') for i in range(6)],
        'animals': [Image.open(os.path.join(UI, 'animals', f'{k}.webp')).convert('RGBA').crop((0, 0, 552, 560)) for k in ('cat', 'dog', 'rabbit', 'bear', 'fox', 'panda')],
        'garden': [cell('plants.webp', 2 + PLANTS.index(p) * 3 + 2, 9) for p in ('tulip', 'rose', 'sunflower', 'strawberry', 'sakura', 'lavender')],
        'sweets': [cell('homes.webp', HOMES.index(p), 8) for p in ('shortcake', 'macaron', 'cookies', 'parfait', 'mochi', 'tart')],
        'study': [made(f'study{i}') for i in range(6)],
        'island': [cell('goods.webp', GOODS.index(p), 8) for p in ('campfire', 'tent', 'rowboat', 'sandcastle', 'balloons', 'telescope')],
    }
    packs = {k: [cut(i) for i in v] for k, v in packs.items()}
    sheet = Image.new('RGBA', (CELL * 6, CELL * 6))
    for r, six in enumerate(packs.values()):
        for i, im in enumerate(six):
            sheet.paste(im, (CELL * i, CELL * r))
    sheet.save(os.path.join(UI, 'stickers.webp'), quality=86, method=6)
    goods = [made(f'cover_{c}') for c in ('daisy', 'gingham', 'cloud', 'berry', 'night', 'sea')] + [made(f'ink_{c}') for c in ('sky', 'rose', 'leaf', 'plum', 'cocoa', 'sunset')]
    goods += [card(packs[k], c) for k, c in (('animals', '#f7c3ce'), ('garden', '#b9e0c4'), ('sweets', '#fbdca0'), ('study', '#bcd7f2'), ('island', '#cdbff0'))]
    paper = Image.new('RGBA', (192 * 6, 192 * 3))
    for i, im in enumerate(goods):
        paper.paste(im.resize((192, 192), Image.LANCZOS), (192 * (i % 6), 192 * (i // 6)))
    paper.save(os.path.join(UI, 'paper.webp'), quality=86, method=6)
    print('stickers', sum(map(len, packs.values())), 'goods', len(goods))
