"""What every Palisle model shares: soft shapes from formulas, one toy material, a photo studio, and export.

Blender's own axes: x to the right, z up, and everything looks towards -y. Colours live on the points
(`Color`). The first UV layer is not for pictures: u is how glossy a point is, v is how much it glows at night.
"""
import math
import os
import bpy
import numpy as np
from mathutils import Matrix, Vector
from skimage.measure import marching_cubes

F = np.float64
A = lambda *v: np.array(v, F)
unit = lambda v: v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)
step = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))


def rgb(h):
    """A #hex colour as linear light, the way Blender and glTF keep it."""
    c = np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)]) / 255
    return np.where(c < .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)


def mix(a, b, t):
    t = np.asarray(t, F)
    return a + (b - a) * (t[:, None] if t.ndim else t)


# ---- soft shapes: how far each point is from a surface, negative inside
def egg(p, c, r):
    q = (p - A(*c)) / A(*r)
    k = np.linalg.norm(q, axis=1)
    return k * (k - 1) / np.maximum(np.linalg.norm(q / A(*r), axis=1), 1e-6)


def limb(p, a, b, ra, rb):
    a, b = A(*a), A(*b)
    d = b - a
    t = np.clip((p - a) @ d / (d @ d), 0, 1)
    return np.linalg.norm(p - a - t[:, None] * d, axis=1) - (ra + (rb - ra) * t)


def join(a, b, k):
    h = np.clip(.5 + .5 * (b - a) / k, 0, 1)
    return b + (a - b) * h - k * h * (1 - h)


def cut(a, b, k):
    return -join(-a, b, k)


def worm(p, points, radii, k=.03):
    """A limb with bends in it."""
    d = None
    for i in range(len(points) - 1):
        s = limb(p, points[i], points[i + 1], radii[i], radii[i + 1])
        d = s if d is None else join(d, s, k)
    return d


def slope(far, p, e=1e-3):
    return unit(np.stack([far(p + A(*(e if i == j else 0 for j in range(3)))) - far(p - A(*(e if i == j else 0 for j in range(3)))) for i in range(3)], 1))


# ---- meshes
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.preferences.addon_enable(module='io_scene_gltf2')


def toy_material():
    """The one material: matte like felt, except where the UV says glossy."""
    m = bpy.data.materials.get('Toy')
    if m:
        return m
    m = bpy.data.materials.new('Toy')
    m.use_nodes = True
    n, l = m.node_tree.nodes, m.node_tree.links
    b = n['Principled BSDF']
    c = n.new('ShaderNodeVertexColor')
    c.layer_name = 'Color'
    uv = n.new('ShaderNodeUVMap')
    uv.uv_map = 'Kind'
    sep = n.new('ShaderNodeSeparateXYZ')
    rough = n.new('ShaderNodeMapRange')
    rough.inputs['To Min'].default_value, rough.inputs['To Max'].default_value = .82, .12
    l.new(c.outputs['Color'], b.inputs['Base Color'])
    l.new(uv.outputs['UV'], sep.inputs[0])
    l.new(sep.outputs['X'], rough.inputs['Value'])
    l.new(rough.outputs['Result'], b.inputs['Roughness'])
    b.inputs['Specular IOR Level'].default_value = .35
    b.inputs['Sheen Weight'].default_value = .35
    b.inputs['Sheen Roughness'].default_value = .5
    b.inputs['Sheen Tint'].default_value = (1, .95, .9, 1)
    b.inputs['Subsurface Weight'].default_value = 0
    return m


def mesh(name, verts, faces, colors, normals=None, gloss=0., glow=0.):
    """`colors` is one colour or one for each point; `gloss` and `glow` likewise."""
    me = bpy.data.meshes.new(name)
    me.from_pydata([tuple(v) for v in verts], [], [tuple(int(i) for i in f) for f in faces])
    n = len(verts)
    at = me.color_attributes.new('Color', 'FLOAT_COLOR', 'POINT')
    c = np.ones((n, 4))
    c[:, :3] = colors
    at.data.foreach_set('color', c.ravel())
    me.color_attributes.active_color = at
    uv = me.uv_layers.new(name='Kind')
    k = np.stack([np.broadcast_to(gloss, n), np.broadcast_to(glow, n)], 1).astype(F)
    corner = np.empty(len(me.loops), int)
    me.loops.foreach_get('vertex_index', corner)
    uv.data.foreach_set('uv', k[corner].ravel())
    me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
    if normals is not None:
        me.normals_split_custom_set_from_vertices([tuple(v) for v in normals])
    me.materials.append(toy_material())
    me.update()
    return me


def add(name, me, collection=None):
    ob = bpy.data.objects.new(name, me)
    (collection or bpy.context.scene.collection).objects.link(ob)
    return ob


def sculpt(name, far, lo, hi, cell, tris, paint, gloss=0.):
    """The surface of a soft shape, thinned to about `tris` triangles, then pushed back onto the shape."""
    lo, hi = A(*lo), A(*hi)
    n = np.ceil((hi - lo) / cell).astype(int) + 1
    g = np.stack(np.meshgrid(*[lo[i] + np.arange(n[i]) * cell for i in range(3)], indexing='ij'), -1).reshape(-1, 3)
    d = np.concatenate([far(g[i:i + 200000]) for i in range(0, len(g), 200000)]).reshape(n)
    v, f, _, _ = marching_cubes(d, 0, spacing=(cell,) * 3)
    v = v + lo
    tmp = add('tmp', mesh('tmp', v, f, (1, 1, 1)))
    if len(f) > tris:
        # Keep more points where the colour changes, so markings have clean edges.
        c = paint(v)
        e = np.unique(np.sort(np.concatenate([f[:, :2], f[:, 1:], f[:, ::2]]), 1), axis=0)
        edge = np.zeros(len(v))
        jump = np.abs(c[e[:, 0]] - c[e[:, 1]]).max(1)
        np.maximum.at(edge, e[:, 0], jump)
        np.maximum.at(edge, e[:, 1], jump)
        busy = np.clip(edge * 9, 0, 1)
        g2 = tmp.vertex_groups.new(name='calm')
        for level in range(11):
            g2.add([int(i) for i in np.nonzero(np.round(busy * 10) == level)[0]], 1 - level / 10 * .97, 'REPLACE')
        m = tmp.modifiers.new('thin', 'DECIMATE')
        m.ratio = tris / len(f)
        m.vertex_group = 'calm'
        m.vertex_group_factor = 3
        dg = bpy.context.evaluated_depsgraph_get()
        e = tmp.evaluated_get(dg).to_mesh()
        v = np.empty(len(e.vertices) * 3)
        e.vertices.foreach_get('co', v)
        v = v.reshape(-1, 3)
        f = [tuple(p.vertices) for p in e.polygons]
    bpy.data.objects.remove(tmp)
    for _ in range(3):
        v = v - far(v)[:, None] * slope(far, v)
    return v, np.array(f), slope(far, v), paint(v), np.broadcast_to(gloss, len(v))


def ball(c, r, axes=None, seg=20, rings=12):
    """A squashed ball: points, faces and normals. `axes` are its own directions, as rows."""
    axes = np.eye(3) if axes is None else np.asarray(axes, F)
    v = [(0, 0, 1)]
    for i in range(1, rings):
        a = math.pi * i / rings
        v += [(math.sin(a) * math.cos(2 * math.pi * j / seg), math.sin(a) * math.sin(2 * math.pi * j / seg), math.cos(a)) for j in range(seg)]
    v = np.array(v + [(0, 0, -1)], F)
    at = lambda i, j: 1 + (i - 1) * seg + j % seg
    f = [(0, at(1, j), at(1, j + 1)) for j in range(seg)] + [(len(v) - 1, at(rings - 1, j + 1), at(rings - 1, j)) for j in range(seg)]
    for i in range(1, rings - 1):
        for j in range(seg):
            f += [(at(i, j), at(i + 1, j), at(i + 1, j + 1)), (at(i, j), at(i + 1, j + 1), at(i, j + 1))]
    r = A(*r)
    return A(*c) + (v * r) @ axes, np.array(f), unit(v / r) @ axes


def tube(points, radius, sides=8, ends=3):
    """A round string through the points, thinner at both ends."""
    p = np.asarray(points, F)
    n = len(p)
    t = unit(np.gradient(p, axis=0))
    up = A(0, -1, 0) if abs(t[0][1]) < .8 else A(0, 0, 1)
    v, nor, f = [], [], []
    r = np.broadcast_to(radius, n).astype(F).copy()
    k = min(ends, n // 2)
    for i in range(k):
        s = math.sin((i + .35) / k * math.pi / 2)
        r[i] *= s
        r[n - 1 - i] *= s
    for i in range(n):
        a = unit(np.cross(t[i], up)[None])[0]
        b = np.cross(a, t[i])
        for j in range(sides):
            w = 2 * math.pi * j / sides
            d = a * math.cos(w) + b * math.sin(w)
            v.append(p[i] + d * r[i])
            nor.append(d)
    for i in range(n - 1):
        for j in range(sides):
            a, b, c, d = i * sides + j, i * sides + (j + 1) % sides, (i + 1) * sides + (j + 1) % sides, (i + 1) * sides + j
            f += [(a, b, c), (a, c, d)]
    v += [p[0], p[-1]]
    nor += [-t[0], t[-1]]
    f += [(len(v) - 2, (j + 1) % sides, j) for j in range(sides)] + [(len(v) - 1, (n - 1) * sides + j, (n - 1) * sides + (j + 1) % sides) for j in range(sides)]
    return np.array(v), np.array(f), np.array(nor)


# ---- the studio
def studio(w, h, samples=48, sky=(.96, .93, .95), power=1.):
    s = bpy.context.scene
    s.render.engine = 'CYCLES'
    s.cycles.device = 'CPU'
    s.cycles.samples = samples
    s.cycles.use_denoising = os.environ.get('PALISLE_RENDER_DENOISE', '1') != '0'
    s.cycles.max_bounces = 5
    s.render.resolution_x, s.render.resolution_y, s.render.resolution_percentage = w, h, 100
    s.view_settings.view_transform = 'Standard'
    s.view_settings.look = 'None'
    s.render.film_transparent = True
    s.world = s.world or bpy.data.worlds.new('World')
    s.world.use_nodes = True
    s.world.node_tree.nodes['Background'].inputs[0].default_value = (*sky, 1)
    s.world.node_tree.nodes['Background'].inputs[1].default_value = .62 * power
    for name, at, size, watts, color in (('Key', (-2.2, -3, 3.4), 2.2, 150, (1, .95, .88)), ('Fill', (3, -2, 1.6), 3, 45, (.9, .94, 1)), ('Rim', (1.2, 3, 2.8), 1.6, 110, (1, .93, .96))):
        l = bpy.data.lights.new(name, 'AREA')
        l.size, l.energy, l.color = size, watts * power, color
        o = add(name, l)
        o.location = at
        o.rotation_euler = (Vector((0, 0, .5)) - Vector(at)).to_track_quat('-Z', 'Y').to_euler()


def shoot(path, eye, look, lens=70, ortho=None):
    s = bpy.context.scene
    c = bpy.data.objects.get('Shot') or add('Shot', bpy.data.cameras.new('Shot'))
    c.data.lens = lens
    c.data.type = 'ORTHO' if ortho else 'PERSP'
    if ortho:
        c.data.ortho_scale = ortho
    c.location = eye
    c.rotation_euler = (Vector(look) - Vector(eye)).to_track_quat('-Z', 'Y').to_euler()
    s.camera = c
    s.render.filepath = os.path.abspath(path)
    bpy.ops.render.render(write_still=True)


def export(path, objects):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objects:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objects[0]
    bpy.ops.export_scene.gltf(filepath=os.path.abspath(path), export_format='GLB', use_selection=True, export_apply=False, export_yup=True, export_texcoords=True, export_normals=True, export_vertex_color='ACTIVE',
                              export_all_vertex_colors=False, export_materials='EXPORT', export_animations=True, export_animation_mode='ACTIONS', export_force_sampling=True, export_optimize_animation_size=True,
                              export_def_bones=False, export_skins=True, export_morph=False, export_extras=True)
