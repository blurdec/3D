"""Pictures of the public pages (web/), from screenshots of the app and the portraits: python3 art/site/pack.py <folder with the screenshots> public/i
Screenshots come from the app itself: ?debug=1&hour=10&date=2026-11-10 with the island seen from far away, and the app on a phone of 390 x 844."""
import json, os, sys
from PIL import Image
src, out = sys.argv[1:3]
os.makedirs(out, exist_ok=True)
def save(im, name, q=80): im.save(os.path.join(out, name + '.webp'), quality=q, method=6)
def fit(im, w): return im.resize((w, round(im.height * w / im.width)), Image.LANCZOS)
shot = lambda n: Image.open(os.path.join(src, n + '.png'))
for name, n in (('isle', 'sc-far'), ('night', 'sc-night')):
    im = shot(n).convert('RGB')
    for w in (960, 1280, 1920): save(fit(im, w), f'{name}-{w}', 76)
for i, r in enumerate((0, 15, 60, 150, 320), 1):
    im = shot(f'sc-g{i}').convert('RGB')
    for w in (640, 1280): save(fit(im, w), f'grow-{r}-{w}', 78)
for lang in ('th', 'en'):
    for n in ('home', 'sounds', 'closet', 'plan', 'shop'): save(fit(shot(f'ui-{n}-{lang}').convert('RGB'), 560), f'app-{n}-{lang}', 78)
    save(fit(shot(f'ui-card-{lang}').convert('RGBA'), 900), f'card-{lang}', 82)
    save(fit(shot(f'ui-story-{lang}').convert('RGB'), 540), f'story-{lang}', 80)
here = os.path.join(os.path.dirname(__file__), '..', '..', 'src', 'ui')
for who in ('cat', 'dog', 'rabbit', 'bear', 'fox', 'panda'):
    for pose in ('wave', 'read', 'cheer', 'sleep', 'write', 'snack'):
        im = Image.open(f'{here}/poses/{who}-{pose}.webp').convert('RGBA'); im.thumbnail((400, 400), Image.LANCZOS); save(im, f'{who}-{pose}', 84)
    im = Image.open(f'{here}/animals/{who}.webp').convert('RGBA'); im.thumbnail((400, 400), Image.LANCZOS); save(im, who, 84)
for c in ('castle', 'garden', 'lighthouse', 'moon', 'morning', 'night', 'sakura', 'snow', 'sunset', 'village'):
    save(Image.open(f'{here}/cards/{c}.webp').convert('RGB'), f'view-{c}', 80)
# How big each portrait really is, so that a page keeps the right room for it before it is there.
json.dump({f[:-5]: Image.open(os.path.join(out, f)).size for f in sorted(os.listdir(out)) if f.split('-')[0].removesuffix('.webp') in ('cat', 'dog', 'rabbit', 'bear', 'fox', 'panda')}, open(os.path.join(os.path.dirname(__file__), '..', '..', 'web', 'sizes.json'), 'w'), separators=(',', ':'))
