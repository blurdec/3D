"""Bones, things to hold, things to wear, and every movement of the animals."""
import math
import bpy
import numpy as np
from mathutils import Matrix, Quaternion, Vector
from pals import LINE, PALS, Piece
from toy import A, F, add, ball, cut, egg, join, mesh, mix, rgb, sculpt, step, tube, unit

FPS = 24
FACE = ('eyes', 'shut', 'joy', 'mouth', 'yum')
PROPS = ('book', 'pencil', 'mug', 'desk', 'treat')
TAU = 2 * math.pi
BOOK, LEAN = (0, -.262, .272), .5  # on the lap, its top away from the reader

# Every animal's own colours for what it wears, its hat, and how it moves.
STYLE = {
    'cat': dict(scarf='#f28ba0', bag='#8fbfe0', hat='beret', hue='#ef7f93', tempo=.9, bounce=.8, sway=1.2, tail=1.3, wag=.7, ear=1.),
    'dog': dict(scarf='#e8615c', bag='#f2c14e', hat='cap', hue='#5fa8d8', tempo=1.25, bounce=1.4, sway=1.2, tail=1.4, wag=2.4, ear=1.1),
    'rabbit': dict(scarf='#b9a5e2', bag='#f7b6c2', hat='flowers', hue='#f7a8b8', tempo=1.05, bounce=.75, sway=.7, tail=.5, wag=1.4, ear=1.7),
    'bear': dict(scarf='#e9b44c', bag='#7fb08a', hat='beanie', hue='#d9785f', tempo=.8, bounce=.9, sway=1.1, tail=.4, wag=.8, ear=.7),
    'fox': dict(scarf='#4fa796', bag='#a8714a', hat='straw', hue='#f3dca0', tempo=1.15, bounce=1.2, sway=1.4, tail=1.5, wag=1.2, ear=1.2),
    'panda': dict(scarf='#8bc48a', bag='#f2a07e', hat='nightcap', hue='#9db8ea', tempo=.68, bounce=.65, sway=1.3, tail=.4, wag=.6, ear=.6),
}


def bones(p):
    """Where each bone starts, and what it hangs from."""
    b = {
        'root': ((0, 0, 0), None), 'hips': ((0, 0, .15), 'root'), 'spine': ((0, 0, .23), 'hips'), 'belly': ((0, .005, .2), 'spine'), 'head': ((0, .005, .465), 'spine'),
        'arm.L': ((.15, -.005, .385), 'spine'), 'hand.L': ((.205, -.022, .3), 'arm.L'), 'leg.L': ((.1, 0, .125), 'hips'),
        'ear1.L': (p.ear, 'head'), 'ear2.L': (p.ear_mid, 'ear1.L'),
        'tail1': (p.tail[0], 'hips'), 'tail2': (p.tail[1], 'tail1'), 'tail3': (p.tail[2], 'tail2'),
        'book': (BOOK, 'spine'), 'page': (BOOK, 'book'), 'desk': ((0, 0, 0), 'root'), 'treat': ((-.25, -.05, .2), 'hand.R'),
        'pencil': ((-.25, -.05, .2), 'hand.R'), 'mug': ((0, -.27, .27), 'spine'),
        **{f: ((0, -.29, p.eye[1] - (.012 if f == 'eyes' else 0) if f in ('eyes', 'shut', 'joy') else p.nose_at - .034), 'head') for f in FACE},
    }
    for k in ('arm.L', 'hand.L', 'leg.L', 'ear1.L', 'ear2.L'):
        (x, y, z), up = b[k]
        b[k[:-1] + 'R'] = ((-x, y, z), up[:-1] + 'R' if up.endswith('.L') else up)
    return b


# ---- things
def soft(far, lo, hi, cell, tris, color, gloss=0., glow=0., **w):
    paint = color if callable(color) else lambda p: np.broadcast_to(rgb(color), p.shape)
    v, f, n, c, g = sculpt('x', far, lo, hi, cell, tris, paint, gloss)
    return Piece(v, f, n, c, g, glow, **w)


def slab(p, c, r, k):
    """A box with round edges."""
    q = np.abs(p - A(*c)) - (A(*r) - k)
    return np.linalg.norm(np.maximum(q, 0), axis=1) + np.minimum(q.max(1), 0) - k


def turned(p, c, x=0., y=0., z=0.):
    m = np.array(Matrix.Rotation(z, 3, 'Z') @ Matrix.Rotation(y, 3, 'Y') @ Matrix.Rotation(x, 3, 'X'), F)
    return (p - A(*c)) @ m + A(*c)


def book(at, cover, lean, **w):
    """An open book. Its pages look back at whoever reads it."""
    out = []
    for side in (1, -1):
        bone = dict(w)
        c = (at[0] + side * .083, at[1] - .012, at[2])
        board = lambda p, g=.0: slab(turned(turned(p, at, lean), (at[0], at[1], at[2]), 0, 0, side * .22), c, (.088 + g, .009, .108 + g), .008)
        leaf = lambda p: slab(turned(turned(p, at, lean), (at[0], at[1], at[2]), 0, 0, side * .22), (c[0] - side * .003, c[1] + .017, c[2]), (.08, .014, .098), .008)
        lines = lambda p: mix(np.broadcast_to(rgb('#fff8e8'), p.shape), rgb('#cbb7a4'), step(.0035, .0015, np.abs(((turned(p, at, lean)[:, 2] - at[2]) % .028) - .014)) * step(.066, .06, np.abs(np.abs(p[:, 0] - at[0]) - .08)) * step(at[1] + .005, at[1] + .012, turned(p, at, lean)[:, 1]) * .8)
        lo, hi = A(*at) - .2, A(*at) + .2
        out.append(soft(board, lo, hi, .0072, 700, cover, .15, **bone))
        out.append(soft(leaf, lo, hi, .0072, 1400, lines, **bone))
    return out


def held(style):
    """What the animals use while they read, write and rest."""
    things = {k: [] for k in PROPS}
    things['book'] = book(BOOK, style['hue'], LEAN, book=1)
    things['book'].append(soft(lambda p: slab(turned(p, BOOK, LEAN), A(*BOOK) + A(.076, .032, 0), (.072, .0035, .092), .003), A(*BOOK) + A(-.03, -.12, -.15), A(*BOOK) + A(.18, .14, .15), .005, 260, '#fffdf4', page=1))
    a, b = A(-.262, -.085, .235), A(-.245, -.13, .12)
    along = lambda p: ((p - a) @ (b - a)) / ((b - a) @ (b - a))
    things['pencil'] = [soft(lambda p: np.maximum(np.linalg.norm(p - a - np.clip(along(p), 0, 1)[:, None] * (b - a), axis=1) - .0125 * np.clip((1.02 - along(p)) / .2, .12, 1), -.02 - along(p) * .12), (-.31, -.18, .08), (-.2, -.04, .27), .0045, 420,
        lambda p: mix(mix(np.broadcast_to(rgb('#f6c453'), p.shape), rgb('#f3d9b8'), step(.78, .82, along(p))), rgb('#4b4048'), step(.93, .95, along(p))) * .999 + mix(np.zeros_like(p), rgb('#f08d92') - rgb('#f6c453'), step(.1, .06, along(p))), pencil=1)]
    cup = lambda p: cut(join(egg(p, (0, -.27, .262), (.066, .066, .07)), slab(p, (0, -.27, .27), (.058, .058, .05), .03), .02), egg(p, (0, -.27, .335), (.054, .054, .05)), .012)
    things['mug'] = [soft(cup, (-.1, -.37, .17), (.1, -.17, .36), .0065, 900, lambda p: mix(mix(np.broadcast_to(rgb(style['scarf']), p.shape), rgb('#fff6ea'), step(.262, .268, p[:, 2])), rgb('#8a5a44'), step(1.1, .95, np.linalg.norm((p - A(0, -.27, .3)) / A(.05, .05, .02), axis=1))), .35, mug=1)]
    # The low desk, with a notebook, a lamp, books and a tiny plant.
    wood, edge = '#f0cfa2', '#e0b586'
    top = lambda p: slab(p, (0, -.43, .235), (.4, .185, .022), .02)
    legs = lambda p: np.min([egg(p * A(1, 1, 1), (x, y, .11), (.034, .034, .13)) for x in (.33, -.33) for y in (-.31, -.55)], 0)
    d = things['desk']
    d.append(soft(lambda p: join(top(p), np.maximum(legs(p), .002 - p[:, 2]), .02), (-.44, -.65, -.01), (.44, -.21, .3), .012, 1500, lambda p: mix(np.broadcast_to(rgb(edge), p.shape), rgb(wood), step(.24, .25, p[:, 2])), .1, desk=1))
    page = lambda p: mix(np.broadcast_to(rgb('#fffaf0'), p.shape), rgb('#b9c6dc'), step(.003, .0012, np.abs((p[:, 1] % .026) - .013)) * step(.012, .02, np.abs(p[:, 0])) * step(.118, .112, np.abs(p[:, 0])) * step(.27, .272, p[:, 2]) * .9)
    d.append(soft(lambda p: slab(p, (0, -.4, .259), (.142, .108, .006), .006), (-.17, -.53, .23), (.17, -.27, .29), .006, 500, style['hue'], .1, desk=1))
    d.append(soft(lambda p: np.min([slab(p, (x, -.4, .268), (.066, .1, .009), .008) for x in (.067, -.067)], 0), (-.17, -.53, .24), (.17, -.27, .3), .005, 1500, page, desk=1))
    for i, (c, w, turn) in enumerate((('#8cc3dd', .078, .2), ('#f5b7a8', .07, -.12), ('#f6d77f', .064, .3))):
        z = .272 + i * .031
        d.append(soft(lambda p: slab(turned(p, (.27, -.47, z), 0, 0, turn), (.27, -.47, z), (w, .056, .0145), .008), (.15, -.58, z - .03), (.39, -.36, z + .03), .0075, 420,
                      lambda p: mix(np.broadcast_to(rgb(c), p.shape), rgb('#fff8ea'), step(.008, .0065, np.abs(p[:, 2] - z)) * step(-.41, -.4, turned(p, (.27, -.47, z), 0, 0, turn)[:, 1] + 0 * z)), .1, desk=1))
    v, f, n = tube([(-.29, -.5, .255), (-.29, -.5, .33), (-.285, -.5, .4), (-.25, -.49, .44), (-.215, -.475, .445)], .008, 8, 1)
    d.append(Piece(v, f, n, rgb('#e9e2da'), .3, desk=1))
    d.append(soft(lambda p: np.maximum(egg(p, (-.29, -.5, .255), (.052, .052, .02)), .25 - p[:, 2]), (-.36, -.57, .24), (-.22, -.43, .29), .006, 260, '#f29c8c', .2, desk=1))
    shade = (-.2, -.468, .425)
    d.append(soft(lambda p: cut(egg(p, shade, (.062, .062, .056)), egg(p, (shade[0], shade[1], shade[2] - .045), (.055, .055, .05)), .006), (-.29, -.56, .34), (-.11, -.37, .5), .0062, 800, '#f29c8c', .15, desk=1))
    v, f, n = ball((shade[0], shade[1], shade[2] - .012), (.026, .026, .026), None, 12, 8)
    d.append(Piece(v, f, n, rgb('#fff0c2'), .2, 1., desk=1))
    # Something small to nibble in the break.
    things['treat'] = [soft(lambda p: egg(p, (-.262, -.105, .215), (.045, .03, .045)), (-.33, -.16, .15), (-.2, -.05, .28), .006, 320, lambda p: mix(np.broadcast_to(rgb('#eebf7c'), p.shape), rgb('#8a5a44'), np.max([step(.011, .007, np.linalg.norm((p - A(-.262 + x, -.135, .215 + z)) * A(1, .35, 1), axis=1)) for x, z in ((.015, .018), (-.02, .004), (.008, -.018))], 0)), treat=1)]
    return things


def worn(p, style):
    """What an animal gets to wear as it and its person become closer."""
    s, out = style, {}
    tone = rgb(s['scarf'])
    ring = lambda q: np.hypot((np.hypot(q[:, 0] / 1.08, q[:, 1] - .003) - .142) * .95, q[:, 2] - .452 - .02 * step(-.05, .12, q[:, 1])) - .04
    ends = lambda q: np.minimum(slab(turned(q, (.07, -.18, .38), -.18, -.18), (.068, -.186, .368), (.035, .013, .075), .012), slab(turned(q, (.02, -.18, .38), -.18, .22), (.03, -.186, .386), (.032, .013, .056), .012))
    stripes = lambda q: mix(np.broadcast_to(tone, q.shape), rgb('#fff6ea'), step(.004, -.004, np.abs(q[:, 2] - .322) - .009) * step(-.12, -.14, q[:, 1]) * .95)
    out['scarf'] = [soft(lambda q: join(join(ring(q), ends(q), .02), egg(q, (.048, -.178, .428), (.036, .026, .03)), .015), (-.24, -.25, .26), (.24, .24, .54), .0085, 2600, stripes, belly=1)]
    # A little satchel: its strap follows the body around.
    a = np.linspace(0, TAU, 41)
    way = np.stack([np.cos(a) * .74, np.sin(a), np.cos(a) * -.67], 1)  # from one shoulder to the other hip
    mid = A(0, .005, .285)
    r = np.full(len(a), .45)
    for _ in range(40):
        r -= p.body(mid + way * r[:, None]) * .8
    v, f, n = tube((mid + way * (r + .006)[:, None])[:-1][np.r_[0:40, 0]], .0105, 8, 1)
    out['bag'] = [Piece(v, f, n, rgb(s['bag']) * .62, .1, belly=1)]
    at = A(.225, .05, .165)
    out['bag'].append(soft(lambda q: slab(turned(q, at, 0, -.2, .2), at, (.036, .07, .058), .028), at - .13, at + .13, .0085, 900, lambda q: mix(np.broadcast_to(rgb(s['bag']), q.shape), rgb(s['bag']) * .72, step(at[2] + .004, at[2] + .012, q[:, 2])), .1, hips=1))
    v, f, n = ball(at + A(.04, -.0, -.002), (.008, .013, .013), None, 10, 6)
    out['bag'].append(Piece(v, f, n, rgb('#fff1c9'), .4, hips=1))
    out['hat'] = hat(p, s)
    # Round reading glasses.
    x, z = p.eye
    wire = '#e9b95a' if type(p).__name__ in ('Panda', 'Bear') else '#8a5a4a'
    t = np.linspace(0, TAU, 29)
    g = []
    for side in (1, -1):
        q, nor = p.front(side * x + np.cos(t) * .078, z + np.sin(t) * .076)
        c = (q + nor * .022).mean(0)
        flat = unit(nor.mean(0)[None])[0]
        pts = q + nor * .022
        pts = pts - (((pts - c) @ flat) * .55)[:, None] * flat
        v, f, n = tube(pts, .0072, 8, 1)
        g.append(Piece(v, f, n, rgb(wire), .5, head=1))
    q, nor = p.front(np.linspace(-(x - .078), x - .078, 9), z + .012 + .012 * (1 - np.linspace(-1, 1, 9) ** 2))
    v, f, n = tube(q + nor * .024, .0068, 8, 1)
    out['glasses'] = g + [Piece(v, f, n, rgb(wire), .5, head=1)]
    return out


def hat(p, s):
    kind, hue = s['hat'], s['hue']
    lo, hi = A(-.42, -.42, .78), A(.42, .42, 1.34)
    if kind == 'beret':
        c = (.075, -.02, .985)
        q = lambda m: turned(m, c, -.12, .3)
        return [soft(lambda m: join(egg(q(m), c, (.205, .195, .062)), egg(q(m), (c[0], c[1], c[2] + .072), (.016, .016, .034)), .02), lo, hi, .0105, 1500, hue, head=1)]
    if kind == 'cap':
        lo = A(-.42, -.5, .78)  # room for the whole peak
        c = (0, -.02, .925)
        crown = lambda m: cut(egg(m, c, (.245, .235, .135)), slab(m, (0, 0, .7), (.5, .5, .15), .01), .015)
        peak = lambda m: cut(egg(m, (0, -.285, .93 ), (.165, .17, .026)), slab(m, (0, .1, .9), (.5, .3, .5), .01), .01)
        return [soft(lambda m: np.minimum(join(crown(m), peak(m), .012), egg(m, (0, -.02, 1.06), (.022, .022, .014))), lo, hi, .0105, 1700, lambda m: mix(mix(np.broadcast_to(rgb(hue), m.shape), rgb(hue) * .62, step(-.225, -.245, m[:, 1]) * step(.965, .955, m[:, 2])), rgb('#fff6ea'), step(.032, .026, np.hypot(m[:, 0], m[:, 1] + .02))), head=1)]
    if kind == 'beanie':
        c = (0, .0, .905)
        dome = lambda m: cut(egg(m, c, (.26, .245, .165)), slab(m, (0, 0, .7), (.5, .5, .2), .01), .01)
        band = lambda m: np.hypot(np.hypot(m[:, 0] / 1.05, m[:, 1]) - .25, (m[:, 2] - .905) * .62) - .024
        return [soft(lambda m: join(join(dome(m), band(m), .012), egg(m, (0, 0, 1.105), (.06, .06, .058)), .012), lo, hi, .0105, 2200, lambda m: mix(mix(np.broadcast_to(rgb(hue), m.shape), rgb('#fff3e0'), step(.944, .938, m[:, 2])), rgb('#fff3e0'), step(1.052, 1.06, m[:, 2])), head=1)]
    if kind == 'straw':
        c = (0, -.0, .955)
        crown = lambda m: cut(egg(m, (0, 0, .955), (.185, .175, .125)), slab(m, (0, 0, .76), (.5, .5, .2), .01), .01)
        brim = lambda m: (lambda r, z: np.hypot(np.maximum(r - .285, 0), z) - .0165)(np.hypot(m[:, 0], m[:, 1]), m[:, 2] - .962 + 1.1 * np.maximum(np.hypot(m[:, 0], m[:, 1]) - .18, 0) ** 2)
        return [soft(lambda m: join(crown(m), brim(m), .02), lo, hi, .0085, 2200, lambda m: mix(np.broadcast_to(rgb('#f5dc9e'), m.shape), rgb('#e8705f'), step(.978, .984, m[:, 2]) * step(1.022, 1.016, m[:, 2]) * step(.24, .22, np.hypot(m[:, 0], m[:, 1]))), head=1)]
    if kind == 'nightcap':
        dome = lambda m: cut(egg(m, (0, 0, .9), (.25, .235, .17)), slab(m, (0, 0, .7), (.5, .5, .205), .01), .01)
        tip = lambda m: join(join(egg(m, (.07, .02, 1.06), (.12, .1, .07)), egg(m, (.19, .02, 1.075), (.085, .06, .045)), .07), egg(m, (.27, .01, 1.03), (.045, .04, .05)), .05)
        band = lambda m: np.hypot(np.hypot(m[:, 0] / 1.05, m[:, 1]) - .243, (m[:, 2] - .912) * .7) - .021
        star = lambda m: egg(m, (.3, 0, .965), (.036, .036, .036))
        return [soft(lambda m: join(join(join(dome(m), tip(m), .07), band(m), .01), star(m), .01), lo, hi, .0105, 2300, lambda m: mix(mix(np.broadcast_to(rgb(hue), m.shape), rgb('#fff6e4'), step(.94, .934, m[:, 2]) * step(.29, .28, m[:, 0])), rgb('#ffe08a'), step(.042, .036, np.linalg.norm(m - A(.3, 0, .965), axis=1))), head=1)]
    # A ring of small flowers around the ears.
    out, roll = [], np.random.default_rng(4)
    a = np.linspace(0, TAU, 37)
    ringed = np.stack([np.cos(a) * .215, np.sin(a) * .2 - .0, .915 - .02 * np.sin(a)], 1)
    v, f, n = tube(ringed, .012, 7, 1)
    out.append(Piece(v, f, n, rgb('#8fbf7f'), head=1))
    for i in range(11):
        b = TAU * i / 11 + .28
        at = A(math.cos(b) * .222, math.sin(b) * .207, .918 - .02 * math.sin(b))
        away = unit(A(math.cos(b), math.sin(b), .55)[None])[0]
        u = unit(np.cross(A(0, 0, 1), away)[None])[0]
        w = np.cross(away, u)
        tint = ('#ffd3dc', '#fff3c9', '#d9ccf5', '#ffffff')[i % 4]
        for k in range(5):
            t = TAU * k / 5
            v, f, n = ball(at + away * .012 + (u * math.cos(t) + w * math.sin(t)) * .02, (.0165, .0165, .009), np.stack([u, w, away]), 8, 6)
            out.append(Piece(v, f, n, rgb(tint), head=1))
        v, f, n = ball(at + away * .018, (.0115, .0115, .01), np.stack([u, w, away]), 8, 6)
        out.append(Piece(v, f, n, rgb('#f6b84b'), head=1))
    return out


# ---- building one animal
def merge(name, pieces, rig):
    k, V, T, N, C, G, W = 0, [], [], [], [], [], []
    for p in pieces:
        V.append(p.v), T.append(p.f + k), N.append(p.n), C.append(p.c), G.append(p.gloss), W.append(p.glow)
        k += len(p.v)
    ob = add(name, mesh(name, np.concatenate(V), np.concatenate(T), np.concatenate(C), np.concatenate(N), np.concatenate(G), np.concatenate(W)))
    k = 0
    for p in pieces:
        for bone, w in p.bones.items():
            g = ob.vertex_groups.get(bone) or ob.vertex_groups.new(name=bone)
            w = np.round(np.clip(w, 0, 1), 3)
            for value in np.unique(w[w > .002]):
                g.add([int(i) + k for i in np.nonzero(w == value)[0]], float(value), 'REPLACE')
        k += len(p.v)
    ob.parent = rig
    ob.modifiers.new('Rig', 'ARMATURE').object = rig
    return ob


def build(name, detail=1.):
    """One animal with its bones, everything it holds and wears. `detail` below 1 is for those far away."""
    p, style = PALS[name](), STYLE[name]
    p.detail = detail
    arm = bpy.data.armatures.new(f'{name}_rig')
    rig = add(name, arm)
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.mode_set(mode='EDIT')
    plan = bones(p)
    for b, (at, _) in plan.items():
        e = arm.edit_bones.new(b)
        e.head, e.tail = at, Vector(at) + Vector((0, 0, .06))
    for b, (_, up) in plan.items():
        arm.edit_bones[b].parent = arm.edit_bones[up] if up else None
    bpy.ops.object.mode_set(mode='OBJECT')
    objects = {'body': merge(f'{name}_body', p.pieces(), rig)}
    if detail >= 1:
        for k, pieces in held(style).items():
            objects[k] = merge(f'prop_{k}', pieces, rig)
        for k, pieces in worn(p, style).items():
            objects[k] = merge(f'wear_{k}', pieces, rig)
    return rig, objects, p
