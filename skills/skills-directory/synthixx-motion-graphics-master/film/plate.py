#!/usr/bin/env python3
"""plate.py: photoreal 3D shots for a film, path-traced with Blender Cycles (`start.py doctor --fix` installs it; no Blender app needed).

A film's 2D layer (film.js) draws UI, type and liquid. When a shot needs a REAL object (a cup, a key, a phone, a room),
write a small scene file that imports this module, and it renders numbered JPEGs plus `track.json`: where named 3D
points land in the frame, so the 2D layer can lock graphics to them and match-cut into the shot.

    from plate import *
    s = Stage(out="plates/cup", fps=30, start=3.0, end=12.0, size=(1080, 1920))
    cup = lathe([(0,0),(2,0),(3.4,4)...], ceramic())
    s.camera(lambda t: Orbit(target=(0,0,3), dist=30, elev=90, azim=0, lens=60, fstop=2.8))   # function of film time
    s.animate(cube, lambda t: dict(loc=(0,0,20-...)))
    s.track("rim", lambda t: (3.4,0,5))
    s.run()        # CLI: python scene.py --frame 4.5 (one still) | --range 3-12 | --half (fast look)

Real motion blur and depth of field come from the renderer. Finished frames are kept, so a stopped render resumes.
"""
import argparse, json, math, os, subprocess, sys, time
from dataclasses import dataclass
from pathlib import Path

try:
    import bmesh, bpy
    from mathutils import Matrix, Vector
    from bpy_extras.object_utils import world_to_camera_view
except ImportError:                                    # this Python has no Blender: run the same command inside the one start.py finds
    from start import blender
    cmd = blender() or sys.exit(f"Blender is not installed: python {Path(__file__).with_name('start.py')} doctor --fix")
    sys.exit(subprocess.run([*cmd, sys.argv[0], *(["--"] if "--python" in cmd else []), *sys.argv[1:]]).returncode)
if bpy.app.background and "--" in sys.argv: sys.argv = [sys.argv[sys.argv.index("--python") + 1], *sys.argv[sys.argv.index("--") + 1:]]      # inside the Blender app

# ---------- colour and materials ----------
def srgb(h, a=1.0):
    """'#C4692B' -> linear rgba"""
    h = h.lstrip("#"); c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in c) + (a,)

def material(name, color, rough=.5, metal=0., sss=0., sss_color=None, coat=0., trans=0., ior=1.45, sheen=0.):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    def put(k, v):
        if k in b.inputs: b.inputs[k].default_value = v
    put("Base Color", srgb(color)); put("Roughness", rough); put("Metallic", metal); put("IOR", ior)
    put("Coat Weight", coat); put("Coat Roughness", .04); put("Transmission Weight", trans); put("Sheen Weight", sheen)
    if sss:
        put("Subsurface Weight", sss); put("Subsurface Radius", srgb(sss_color or color)[:3]); put("Subsurface Scale", .35)
    return m

def ceramic(color="#F3EEE5"): return material("ceramic", color, rough=.22, coat=.55)
def brass(): return material("brass", "#C9A874", rough=.2, metal=1)
def steel(): return material("steel", "#C9CBCE", rough=.2, metal=1)
def glass(): return material("glass", "#FFFFFF", rough=.0, trans=1, ior=1.47)

def bumpy(m, scale=6., strength=.12, dist=.05, detail=8., stain=None, stain_scale=.35):
    """micro relief (and a soft tonal drift towards `stain`): a surface with none reads as CG at once"""
    n, l = m.node_tree.nodes, m.node_tree.links; b = n["Principled BSDF"]
    co = n.new("ShaderNodeTexCoord")
    t = n.new("ShaderNodeTexNoise"); t.inputs["Scale"].default_value = scale; t.inputs["Detail"].default_value = detail
    l.new(co.outputs["Object"], t.inputs["Vector"])
    k = n.new("ShaderNodeBump"); k.inputs["Strength"].default_value = strength; k.inputs["Distance"].default_value = dist
    l.new(t.outputs[0], k.inputs["Height"]); l.new(k.outputs[0], b.inputs["Normal"])
    if stain:
        s = n.new("ShaderNodeTexNoise"); s.inputs["Scale"].default_value = stain_scale; s.inputs["Detail"].default_value = 6
        l.new(co.outputs["Object"], s.inputs["Vector"])
        r = n.new("ShaderNodeValToRGB"); r.color_ramp.elements[0].position = .35; r.color_ramp.elements[1].position = .7
        r.color_ramp.elements[0].color = b.inputs["Base Color"].default_value; r.color_ramp.elements[1].color = srgb(stain)
        l.new(s.outputs[0], r.inputs[0]); l.new(r.outputs[0], b.inputs["Base Color"])
    return m

# ---------- real surfaces, props and skies (Poly Haven, CC0; see assets.py) ----------
def _mean(path):
    """average linear colour of a picture, so a tint can say what colour the surface IS, not what is multiplied in"""
    import numpy as np
    i = bpy.data.images.load(str(path)); i.scale(32, 32); a = np.array(i.pixels[:]).reshape(-1, 4)[:, :3]; bpy.data.images.remove(i); a = np.where(a <= .04045, a / 12.92, ((a + .055) / 1.055) ** 2.4); return a.mean(0)

used = set()                                              # what this plate took; run() writes the film's CREDITS.md from it
def _img(path, data=False):
    i = bpy.data.images.load(str(path), check_existing=True)
    if data: i.colorspace_settings.name = "Non-Color"
    return i

def pbr(name, size=100., res="1k", tint=None, rough=1., relief=1., turn=0., up=False, wet=None, puddle=.5):
    """a photographed surface, laid on from three sides so nothing needs UVs. `size` = how many units one repeat covers. tint = the colour the surface should have on average.
    up = turn the picture so boards run upright on walls and doors. wet = 0..1: darker, glossier, and flat mirrors where a slow noise is above `puddle` (0 = no puddles). Faster to render than noise materials, and real"""
    import assets
    f = assets.fetch("tex", name, res); used.add(("tex", name)); m = bpy.data.materials.new(name); m.use_nodes = True; n, l = m.node_tree.nodes, m.node_tree.links; b = n["Principled BSDF"]
    co = n.new("ShaderNodeTexCoord"); mp = n.new("ShaderNodeMapping"); mp.inputs["Scale"].default_value = (1 / size,) * 3; mp.inputs["Rotation"].default_value = (math.pi / 2 if up else 0, 0, math.radians(turn)); l.new(co.outputs["Object"], mp.inputs[0])
    def tex(k):
        t = n.new("ShaderNodeTexImage"); t.image = _img(f[k], k != "color"); t.projection = "BOX"; t.projection_blend = .25; l.new(mp.outputs[0], t.inputs[0]); return t.outputs[0]
    def math_(op, a, c):
        q = n.new("ShaderNodeMath"); q.operation = op; q.use_clamp = op != "MULTIPLY"
        for i, v in enumerate((a, c)):
            if hasattr(v, "links"): l.new(v, q.inputs[i])
            else: q.inputs[i].default_value = v
        return q.outputs[0]
    def mul(c, k):
        q = n.new("ShaderNodeMix"); q.data_type = "RGBA"; q.blend_type = "MULTIPLY"; q.inputs[0].default_value = 1; l.new(c, q.inputs[6]); q.inputs[7].default_value = k; return q.outputs[2]
    def paint(c):                                         # keep the photo's light and dark, take most of its own hue out, then lay the colour on
        g = n.new("ShaderNodeRGBToBW"); l.new(c, g.inputs[0]); q = n.new("ShaderNodeMix"); q.data_type = "RGBA"; q.inputs[0].default_value = .7; l.new(c, q.inputs[6]); l.new(g.outputs[0], q.inputs[7]); lum = max(.03, float(_mean(f["color"]) @ (.2126, .7152, .0722)))
        return mul(q.outputs[2], tuple(min(4., v / lum) for v in srgb(tint)[:3]) + (1,))
    col = tex("color"); col = paint(col) if tint else col; ro = math_("MULTIPLY", tex("rough"), rough) if "rough" in f else None; h = tex("height") if "height" in f else None; flat = None
    if wet:
        col = mul(col, (1 - .45 * wet,) * 3 + (1,)); ro = math_("MULTIPLY", ro if ro is not None else .6, 1 - .72 * wet)
        if puddle:
            t = n.new("ShaderNodeTexNoise"); t.inputs["Scale"].default_value = .9 / size; t.inputs["Detail"].default_value = 3; l.new(co.outputs["Object"], t.inputs["Vector"]); g = n.new("ShaderNodeMapRange"); g.interpolation_type = "SMOOTHSTEP"
            g.inputs[1].default_value, g.inputs[2].default_value = puddle - .06, puddle + .06; l.new(t.outputs[0], g.inputs[0]); flat = g.outputs[0]; dry = math_("SUBTRACT", 1, flat); ro = math_("ADD", math_("MULTIPLY", ro, dry), .025); h = math_("MULTIPLY", h, dry) if h is not None else None
    l.new(col, b.inputs["Base Color"])
    if ro is not None: l.new(ro, b.inputs["Roughness"])
    if "metal" in f: l.new(tex("metal"), b.inputs["Metallic"])
    if h is not None: k = n.new("ShaderNodeBump"); k.inputs["Strength"].default_value = min(1, .6 * relief); k.inputs["Distance"].default_value = size * .012 * relief; l.new(h, k.inputs["Height"]); l.new(k.outputs[0], b.inputs["Normal"])
    return m

def model(name, res="1k", only=None, scale=1., keep=None):
    """a scanned or hand-made prop in real size (1 unit = 1 cm). Returns an empty: move, turn or animate that. only = "l_LOD0" keeps the parts whose name has it"""
    import assets
    path = assets.fetch("model", name, res); used.add(("model", name))
    with bpy.data.libraries.load(str(path)) as (a, b): b.objects = [o for o in a.objects if not only or only in o]
    root = bpy.data.objects.new(name, None); bpy.context.collection.objects.link(root); root.scale = (100 * scale,) * 3; have = [o for o in b.objects if o and o.type in ("MESH", "CURVE", "EMPTY")]
    lod = [o for o in have if "LOD" in o.name]; best = min((o.name[o.name.index("LOD"):][:4] for o in lod), default=None)
    for o in have:
        if best and "LOD" in o.name and best not in o.name: continue      # one level of detail, the finest
        bpy.context.collection.objects.link(o)
        if not o.parent or o.parent not in have: o.parent = root
    return root

def person(folder, s, loc=(0, 0), turn=180, tunic=None, trouser=None, skin=None, boots=None):
    """a real walking person made by people.py. turn 180 = walks toward +y. who.at("hips" | "hand" | "head", t) says where that point is; who.parts are the meshes"""
    d = Path(folder); J = json.loads((d / "person.json").read_text()); before = set(bpy.data.objects); files = set(bpy.data.cache_files); bpy.ops.wm.alembic_import(filepath=str(d / "person.abc"), as_background_job=False, set_frame_range=False); new = [o for o in bpy.data.objects if o not in before]
    for c in set(bpy.data.cache_files) - files: c.frame_offset = s.t0 * s.fps - J["pre"]          # the plate's first frame = the first step
    root = bpy.data.objects.new("person", None); bpy.context.collection.objects.link(root); root.scale = (100,) * 3; a = math.radians(turn); root.rotation_euler = (0, 0, a); root.location = (*loc, 0)
    mats = {"tunic": tunic or pbr("rough_linen", 34, tint="#2E7F86", relief=.6), "trouser": trouser or pbr("cotton_jersey", 26, tint="#EFE9DC", relief=.5), "skin": skin or material("skin", "#9C6B4C", rough=.5, sss=.1, sss_color="#B5694A"), "boot": boots or bumpy(material("rubber", "#2F4A3A", rough=.28, coat=.4), scale=.5, strength=.1, dist=.1)}; mats["sleeve"] = mats["tunic"]
    for o in new:
        if o.parent not in new: o.parent = root
        k = next((k for k in mats if k in (o.name + (o.parent.name if o.parent else "")).lower()), None)
        if o.type == "MESH" and k: o.data.materials.clear(); o.data.materials.append(mats[k]); o.data.polygons.foreach_set("use_smooth", [True] * len(o.data.polygons))
    class Who:
        parts, obj = new, root
        def at(_, name, t):
            i = min(J["n"] - .001, max(0, (t - s.t0) * J["fps"])); p, q = J[name][int(i)], J[name][int(i) + 1]; x, y, z = (100 * (u + (v - u) * (i - int(i))) for u, v in zip(p, q)); return loc[0] + x * math.cos(a) - y * math.sin(a), loc[1] + x * math.sin(a) + y * math.cos(a), z
    return Who()

# ---------- geometry ----------
def _obj(name, verts, faces, mat, smooth=True):
    me = bpy.data.meshes.new(name); me.from_pydata(verts, [], faces); me.update()
    if smooth: me.polygons.foreach_set("use_smooth", [True] * len(me.polygons))
    o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o)
    if mat: me.materials.append(mat)
    return o

def lathe(profile, mat, seg=160, name="lathe", subdiv=2):
    """spin an (r, z) outline around z: cups, plates, bottles, knobs. Walk the outline once round the wall (outside up, inside down)."""
    v, f, n = [], [], len(profile)
    for i in range(seg):
        a = 2 * math.pi * i / seg
        v += [(max(r, 1e-4) * math.cos(a), max(r, 1e-4) * math.sin(a), z) for r, z in profile]
    for i in range(seg):
        j = (i + 1) % seg
        f += [(i * n + k, j * n + k, j * n + k + 1, i * n + k + 1) for k in range(n - 1)]
    o = _obj(name, v, f, mat); o.data.validate()
    if subdiv: m = o.modifiers.new("s", "SUBSURF"); m.levels = m.render_levels = subdiv
    return o

def tube(points, radius, mat, name="tube", flat=1.0):
    """a rounded rod through points: handles, cables, spoon stems. `radius` may be a list, one per point."""
    c = bpy.data.curves.new(name, "CURVE"); c.dimensions = "3D"; c.bevel_depth = 1; c.bevel_resolution = 8; c.resolution_u = 24; c.use_fill_caps = True
    s = c.splines.new("NURBS"); s.points.add(len(points) - 1); s.order_u = 4; s.use_endpoint_u = True
    for i, p in enumerate(points):
        s.points[i].co = (*p, 1); s.points[i].radius = radius[i] if isinstance(radius, (list, tuple)) else radius
    o = bpy.data.objects.new(name, c); bpy.context.collection.objects.link(o); c.materials.append(mat)
    return o

_shared = {}
def _copy(name, key, mat, build):
    """an object whose mesh is made once and shared by every equal one: a street of 2,000 parts builds in seconds and fits a small GPU"""
    me = _shared.get(key)
    if me is None:
        bm = bmesh.new(); build(bm); me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); me.polygons.foreach_set("use_smooth", [True] * len(me.polygons)); me.materials.append(mat); _shared[key] = me
    o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o); return o

def box(size, mat, bevel=.08, name="box"):
    def build(bm):
        bmesh.ops.create_cube(bm, size=1); bmesh.ops.scale(bm, vec=size, verts=bm.verts)
        if bevel: bmesh.ops.bevel(bm, geom=bm.edges[:], offset=min(bevel, min(size) * .45), segments=3, profile=.5, affect="EDGES")
    return _copy(name, ("box", *size, bevel, mat.name), mat, build)

def ball(radius, mat, scale=(1, 1, 1), name="ball"):
    o = _copy(name, ("ball", radius, mat.name), mat, lambda bm: bmesh.ops.create_uvsphere(bm, u_segments=48, v_segments=24, radius=radius)); o.scale = scale; return o

def ground(mat, size=400): 
    o = _obj("ground", [(-size, -size, 0), (size, -size, 0), (size, size, 0), (-size, size, 0)], [(0, 1, 2, 3)], mat, smooth=False)
    return o

class Liquid:
    """a disc whose height is a function: height(x, y, t). Keeps rings, sway and a meniscus alive without a simulation."""
    def __init__(self, radius, z, mat, height, rings=90, seg=180):
        self.h, self.z, self.pts = height, z, [(0, 0)]
        for i in range(1, rings + 1):
            r = radius * i / rings
            self.pts += [(r * math.cos(2 * math.pi * j / seg), r * math.sin(2 * math.pi * j / seg)) for j in range(seg)]
        f = [(0, 1 + j, 1 + (j + 1) % seg) for j in range(seg)]
        for i in range(rings - 1):
            a, b = 1 + i * seg, 1 + (i + 1) * seg
            f += [(a + j, b + j, b + (j + 1) % seg, a + (j + 1) % seg) for j in range(seg)]
        self.o = _obj("liquid", [(x, y, z) for x, y in self.pts], f, mat)
    def update(self, t):
        co = []
        for x, y in self.pts: co += [x, y, self.z + self.h(x, y, t)]
        self.o.data.vertices.foreach_set("co", co); self.o.data.update()

def rings(x, y, t, x0, y0, t0, amp=.12, speed=5.5, width=.5, decay=1.6):
    """height of a drop's ripple: a few crests that run outward from (x0, y0) after t0 and die"""
    a = t - t0
    if a <= 0: return 0.
    d = math.hypot(x - x0, y - y0); u = (d - speed * a) / width
    return amp * math.exp(-decay * a) * math.exp(-(u / 2.4) ** 2) * math.cos(2.4 * u) / (1 + .35 * d)

def image_material(path, rough=.35, emit=0.):
    """a picture on a surface: a label, a card, a screen (emit about 1.2 for a lit screen). Render the picture from film.mjs with --still"""
    m = material(Path(path).stem, "#FFFFFF", rough=rough); n, l = m.node_tree.nodes, m.node_tree.links; t = n.new("ShaderNodeTexImage"); t.image = bpy.data.images.load(str(Path(path).resolve()))
    b = n["Principled BSDF"]; l.new(t.outputs[0], b.inputs["Base Color"])
    if emit: l.new(t.outputs[0], b.inputs["Emission Color"]); b.inputs["Emission Strength"].default_value = emit
    return m

def slab(w, h, d, radius, mat, face=None, bevel=.05, name="slab", inset=0.):
    """a rounded plate lying on z = 0 (phone, card, tablet, tile). `face` is an image_material for its top; inset leaves a rim round it"""
    def outline(w, h, r, n=14): return [(sx * (w / 2 - r) + r * math.cos(a), sy * (h / 2 - r) + r * math.sin(a)) for sx, sy, q in ((1, 1, 0), (-1, 1, 1), (-1, -1, 2), (1, -1, 3)) for a in [(q + i / n) * math.pi / 2 for i in range(n + 1)]]
    p = outline(w, h, radius); n = len(p); o = _obj(name, [(x, y, 0) for x, y in p] + [(x, y, d) for x, y in p], [tuple(range(n))[::-1], tuple(range(n, 2 * n))] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)], mat, smooth=False)
    m = o.modifiers.new("b", "BEVEL"); m.width = bevel; m.segments = 4; m.limit_method = "ANGLE"
    if face:
        q = outline(w - 2 * inset, h - 2 * inset, max(.01, radius - inset)); f = _obj(name + "_face", [(x, y, d + .004) for x, y in q], [tuple(range(len(q)))], face, smooth=False); uv = f.data.uv_layers.new(); W, H = w - 2 * inset, h - 2 * inset
        for i, lp in enumerate(f.data.loops): x, y = q[lp.vertex_index]; uv.data[i].uv = (x / W + .5, y / H + .5)
        f.parent = o
    return o

def phone3d(screen, edge="#2B2B2E"):
    """a phone, 7.1 x 14.7 cm, lying face up. screen = path of a 1179x2556 picture (phone() from parts.js draws the same screen flat)"""
    o = slab(7.09, 14.67, .83, 1.05, material("titanium", edge, rough=.32, metal=1), bevel=.16, name="phone"); g = slab(6.86, 14.44, .02, .94, material("glassback", "#050506", rough=.06, coat=1), image_material(screen, rough=.05, emit=1.1), bevel=.008, name="screen", inset=.13); g.parent = o; g.location = (0, 0, .825); return o

def coin(r, d, mat, reeds=120, name="coin"):
    o = lathe([(0, 0), (r * .86, 0), (r * .9, d * .08), (r * .97, d * .08), (r, d * .2), (r, d * .8), (r * .97, d * .92), (r * .9, d * .92), (r * .86, d * .84), (0, d * .84)], mat, seg=reeds * 2, name=name, subdiv=0)
    for v in o.data.vertices:
        if v.co.xy.length > r * .985 and v.index // 10 % 2: v.co.x *= .985; v.co.y *= .985
    return o

# ---------- light set-ups: one call each, then tune ----------
def window_light(s, elev=38, azim=-40, turn=lambda t: 0, panes=(17, 27), leaves=34, strength=5.4, seed=7):
    """late-morning sun through a window that is never seen: bars and leaves lie across the table as shadow. turn(t) = degrees the sun has moved"""
    import random
    rnd = random.Random(seed); s.sky("#E4E8EE", .5); s.s.view_settings.exposure = .42; sun = s.sun(strength, "#FFD9A6", .9); dark = material("gobo", "#30302E", rough=1); root = bpy.data.objects.new("gobo", None); bpy.context.collection.objects.link(root); D = 110
    for k in range(-3, 4):                                # bars sit half a pane off, so the hero at the origin stands in the sun
        for size, loc in (((1.5, 260, .4), ((k + .5) * panes[0], 0, 0)), ((160, 1.5, .4), (0, (k + .5) * panes[1], 0))): b = box(size, dark, bevel=0, name="bar"); b.location = loc; b.parent = root
    for _ in range(leaves): L = rnd.uniform(5, 9); f = ball(1, dark, (L, L * .3, .05), name="leaf"); f.location = (rnd.uniform(14, 52), rnd.uniform(-46, 40), rnd.uniform(-6, 6)); f.rotation_euler = (rnd.uniform(-.6, .6), rnd.uniform(-.6, .6), rnd.uniform(0, 6.28)); f.parent = root
    s.still(*root.children)
    for o in root.children: o.visible_camera = o.visible_glossy = o.visible_diffuse = False
    s.animate(sun, lambda t: dict(rot=(0, 90 - elev, azim + turn(t)))); e = math.radians(elev)
    def pos(t): a = math.radians(azim + turn(t)); return dict(loc=(D * math.cos(e) * math.cos(a), D * math.cos(e) * math.sin(a), D * math.sin(e)), rot=(0, 90 - elev, math.degrees(a) + 6))
    s.animate(root, pos); return sun

def studio(s, target=(0, 0, 4), size=40, key=26000, sweep="#EDEBE7"):
    """product photography: one big softbox upper left, a strip behind for the rim, a bright sweep. For metal, glass and anything glossy"""
    s.sky("#F4F5F7", .85); s.s.view_settings.exposure = .55; x, y, z = target; s.softbox((x - size * 1.1, y - size * .5, z + size * 1.2), target, size, key); s.softbox((x + size * 1.0, y + size * .9, z + size * .6), target, size * .35, key * .45)
    prof = [(-200, 0), (45, 0)] + [(45 + 30 * math.sin(k * math.pi / 24), 30 - 30 * math.cos(k * math.pi / 24)) for k in range(1, 13)] + [(75, 200)]      # floor that curves up into the wall: no horizon line
    v = [(sx, py, pz) for py, pz in prof for sx in (-300, 300)]; n = len(prof); _obj("sweep", v, [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(n - 1)], material("sweep", sweep, rough=.6))
    dark = material("flag", "#101012", rough=1)                                              # a black card at each side: gives metal and glass an edge
    for k in (-1, 1): f = box((.5, size, size * .8), dark, bevel=0, name="flag"); f.location = (x + k * size * .62, y - size * .15, z + size * .2); f.visible_camera = False; f.visible_diffuse = False; f.visible_shadow = False

def overcast(s, strength=1.25):
    """flat bright sky, soft shadows: streets, rain, architecture"""
    s.sky("#E3E9F0", strength); s.sun(.7, "#FFF6EA", 35).rotation_euler = (math.radians(28), math.radians(20), 0)

def dusk(s, lamp=(-14, 6, 16), power=5200, target=(0, 0, 3)):
    """one warm lamp in a blue room. Needs 32+ samples"""
    s.sky("#5E6E8C", .22); s.softbox(lamp, target, 5, power, "#FFB469")

# ---------- camera ----------
@dataclass
class Orbit:
    """a camera on a sphere round its target; elev 90 = straight down with no flip on the way there"""
    target: tuple = (0, 0, 0)
    dist: float = 30
    elev: float = 30
    azim: float = 0
    lens: float = 60
    fstop: float = 2.8
    focus: tuple = None
    roll: float = 0
    def matrix(self):
        e, a = math.radians(self.elev), math.radians(self.azim)
        back = Vector((math.sin(a) * math.cos(e), -math.cos(a) * math.cos(e), math.sin(e)))
        up = Vector((-math.sin(a) * math.sin(e), math.cos(a) * math.sin(e), math.cos(e)))
        right = up.cross(back)
        R = Matrix((right, up, back)).transposed() @ Matrix.Rotation(math.radians(self.roll), 3, "Z")
        return Matrix.Translation(Vector(self.target) + back * self.dist) @ R.to_4x4()

class Stage:
    def __init__(self, out, fps=30, start=0., end=1., size=(1080, 1920), samples=12, shutter=.5, exposure=0., look="AgX - Medium High Contrast", bounces=6):
        self.out, self.fps, self.t0, self.t1, self.size = Path(out), fps, start, end, size
        _shared.clear(); used.clear()
        for coll in (bpy.data.objects, bpy.data.meshes, bpy.data.materials, bpy.data.lights, bpy.data.cameras):
            for x in list(coll): coll.remove(x)
        s = self.s = bpy.context.scene
        s.render.engine = "CYCLES"; s.render.fps = fps; s.frame_start, s.frame_end = round(start * fps), round(end * fps)
        s.render.resolution_x, s.render.resolution_y = size; s.render.resolution_percentage = 100
        c = s.cycles; c.samples = samples; c.use_adaptive_sampling = True; c.adaptive_threshold = .03; c.use_denoising = True
        c.max_bounces = bounces; c.diffuse_bounces = min(3, bounces); c.glossy_bounces = 3; c.use_light_tree = False; c.transmission_bounces = bounces; c.caustics_reflective = c.caustics_refractive = False
        c.sample_clamp_indirect = 6; c.seed = 0; s.render.use_persistent_data = True
        for kind in os.environ.get("CYCLES_DEVICE", "OPTIX CUDA METAL HIP ONEAPI").split():     # a GPU if there is one; CYCLES_DEVICE=CPU turns it off
            try:
                p = bpy.context.preferences.addons["cycles"].preferences; p.compute_device_type = kind; p.get_devices()
                if any(d.type == kind for d in p.devices):
                    for d in p.devices: d.use = d.type == kind
                    c.device = "GPU"
                    if kind == "OPTIX": c.denoiser = "OPTIX"          # on the GPU: 1 s a frame where the default denoiser takes 7
                    break
            except Exception: continue
        print("rendering on", ", ".join(f"{d.name} ({d.type})" for d in p.devices if d.use) if c.device == "GPU" else "the CPU: no GPU that Cycles can use was found", flush=True)
        s.render.use_motion_blur = True; s.render.motion_blur_shutter = shutter
        s.view_settings.view_transform = "AgX"; s.view_settings.exposure = exposure
        try: s.view_settings.look = look
        except TypeError: pass
        s.render.image_settings.file_format = "JPEG"; s.render.image_settings.quality = 96
        cd = bpy.data.cameras.new("cam"); self.cam = bpy.data.objects.new("cam", cd); bpy.context.collection.objects.link(self.cam); s.camera = self.cam
        cd.sensor_fit = "VERTICAL"; cd.sensor_height = 36; cd.dof.use_dof = True; cd.clip_end = 5000
        self.camfn, self.anim, self.updates, self.tracks = None, [], [], {}

    def sky(self, color="#DCE6F2", strength=.7):
        w = bpy.data.worlds.new("w"); self.s.world = w; w.use_nodes = True
        b = w.node_tree.nodes["Background"]; b.inputs[0].default_value = srgb(color); b.inputs[1].default_value = strength
    def hdri(self, name, strength=1., turn=0., res="2k", tint=None):
        """a photographed sky: light, reflections and what is seen behind the set all agree"""
        import assets
        p = assets.fetch("sky", name, res); used.add(("sky", name)); self.sky(strength=strength); t = self.s.world.node_tree; n, l = t.nodes, t.links; e = n.new("ShaderNodeTexEnvironment"); e.image = _img(p); m = n.new("ShaderNodeMapping"); m.inputs["Rotation"].default_value[2] = math.radians(turn); c = n.new("ShaderNodeTexCoord")
        l.new(c.outputs["Generated"], m.inputs[0]); l.new(m.outputs[0], e.inputs[0]); out = e.outputs[0]
        if tint: q = n.new("ShaderNodeMix"); q.data_type = "RGBA"; q.blend_type = "MULTIPLY"; q.inputs[0].default_value = 1; l.new(out, q.inputs[6]); q.inputs[7].default_value = srgb(tint); out = q.outputs[2]
        l.new(out, n["Background"].inputs[0])
    def sun(self, strength=4., color="#FFE2B8", angle=1.2):
        l = bpy.data.lights.new("sun", "SUN"); l.energy = strength; l.color = srgb(color)[:3]; l.angle = math.radians(angle)
        o = bpy.data.objects.new("sun", l); bpy.context.collection.objects.link(o); return o
    def softbox(self, loc, target, size=20, power=2000, color="#FFFFFF"):
        l = bpy.data.lights.new("area", "AREA"); l.energy = power; l.size = size; l.color = srgb(color)[:3]
        o = bpy.data.objects.new("area", l); bpy.context.collection.objects.link(o); o.location = loc
        o.rotation_euler = (Vector(loc) - Vector(target)).to_track_quat("Z", "Y").to_euler(); return o

    def still(self, *objs):
        """no motion blur for these (shadow casters, sets): much faster rays"""
        for o in objs: o.cycles.use_motion_blur = False
    def camera(self, fn): self.camfn = fn
    def animate(self, obj, fn): obj.rotation_mode = "XYZ"; self.anim.append((obj, fn))
    def every_frame(self, fn): self.updates.append(fn)
    def track(self, name, fn): self.tracks[name] = fn

    def _bake(self, f0, f1):
        cam, d = self.cam, self.cam.data; cam.rotation_mode = "QUATERNION"; prev = None
        for f in range(f0 - 1, f1 + 2):
            t = f / self.fps; o = self.camfn(t); m = o.matrix(); q = m.to_quaternion()
            if prev and q.dot(prev) < 0: q.negate()
            prev = q.copy(); cam.location, cam.rotation_quaternion = m.translation, q
            d.lens = o.lens; d.dof.aperture_fstop = o.fstop; d.dof.focus_distance = (m.translation - Vector(o.focus or o.target)).length
            cam.keyframe_insert("location", frame=f); cam.keyframe_insert("rotation_quaternion", frame=f)
            d.keyframe_insert("lens", frame=f); d.dof.keyframe_insert("focus_distance", frame=f); d.dof.keyframe_insert("aperture_fstop", frame=f)
            for ob, fn in self.anim:
                k = fn(t)
                if "loc" in k: ob.location = k["loc"]; ob.keyframe_insert("location", frame=f)
                if "rot" in k: ob.rotation_euler = [math.radians(x) for x in k["rot"]]; ob.keyframe_insert("rotation_euler", frame=f)
                if "scale" in k: ob.scale = k["scale"]; ob.keyframe_insert("scale", frame=f)

    def _project(self, t):
        self.s.frame_set(round(t * self.fps)); bpy.context.view_layer.update(); out = {}
        for k, fn in self.tracks.items():
            p = world_to_camera_view(self.s, self.cam, Vector(fn(t))); out[k] = [round(p.x, 5), round(1 - p.y, 5), round(p.z, 3)]
        return out, self._matrix()

    def _matrix(self):
        """row-major 3x4: [x*w, y*w, w] = P * (X, Y, Z, 1), x and y in 0..1 from the top left; the 2D layer can project any point"""
        w, h = self.size; m = self.cam.calc_matrix_camera(bpy.context.evaluated_depsgraph_get(), x=w, y=h) @ self.cam.matrix_world.inverted()
        r = [[.5 * (m[0][i] + m[3][i]) for i in range(4)], [.5 * (m[3][i] - m[1][i]) for i in range(4)], [m[3][i] for i in range(4)]]
        return [round(v, 6) for row in r for v in row]

    def run(self, argv=None):
        a = argparse.ArgumentParser(); a.add_argument("--frame", type=float, action="append"); a.add_argument("--range")
        a.add_argument("--half", action="store_true"); a.add_argument("--scale", type=int); a.add_argument("--samples", type=int); a.add_argument("--track-only", action="store_true")
        a.add_argument("--force", action="store_true"); a = a.parse_args(argv)
        s = self.s; self.out.mkdir(parents=True, exist_ok=True)
        if used: import assets; assets.credit(self.out.parent.parent, used)
        t0, t1 = map(float, a.range.split("-")) if a.range else (self.t0, self.t1)
        frames = [round(t * self.fps) for t in a.frame] if a.frame else list(range(round(t0 * self.fps), round(t1 * self.fps) + 1))
        if a.half: s.render.resolution_percentage = 50
        if a.scale: s.render.resolution_percentage = a.scale
        if a.samples: s.cycles.samples = a.samples
        if a.frame: self._bake(min(frames), max(frames))
        else:
            self._bake(round(self.t0 * self.fps), round(self.t1 * self.fps))
            tr = {str(f): self._project(f / self.fps) for f in range(round(self.t0 * self.fps), round(self.t1 * self.fps) + 1)}
            (self.out / "track.json").write_text(json.dumps({"fps": self.fps, "start": round(self.t0 * self.fps), "end": round(self.t1 * self.fps), "points": {k: v[0] for k, v in tr.items()}, "P": {k: v[1] for k, v in tr.items()}}))
            if a.track_only: return
        began = time.time()
        for i, f in enumerate(frames):
            final = self.out / f"{'look_' if a.frame else ''}{f:05d}.jpg"
            if final.exists() and not a.frame and not a.force: continue
            s.frame_set(f)
            for fn in self.updates: fn(f / self.fps)
            tmp = self.out / f"tmp_{os.getpid()}.jpg"; s.render.filepath = str(tmp); bpy.ops.render.render(write_still=True); os.replace(tmp, final)
            print(f"plate {final.name}  {i + 1}/{len(frames)}  {(time.time() - began) / (i + 1):.1f} s/frame", flush=True)
