#!/usr/bin/env python3
"""people.py: a real walking person for a 3D shot. Anatomical body (MPFB / MakeHuman), a recorded human walk (CMU), clothes simulated on top.

  python people.py <film>/plates/mother --seconds 2.3 --age 38 --hold umbrella
  python people.py <film>/plates/child  --seconds 2.3 --age 8

Writes person.abc + person.json. In the plate script:  who = person("plates/mother", s, loc=(4, 10), cloth=…)  then  who.at("hips", t)
Made for backs, crops at the knee and views from above: no face, no hair. About 1 min of simulation for a second of walking; run nothing beside it.
The first run fetches MPFB (46 MB, extensions.blender.org, GPL; what it makes is CC0), a walk from mocap.cs.cmu.edu (free to use) and rubber boots (Poly Haven, CC0).
It keeps its own Blender settings folder in ~/.cache and leaves yours alone.
"""
import argparse, hashlib, json, math, os, subprocess, sys, time
from pathlib import Path
HERE, HOME = Path(__file__).resolve().parent, Path.home() / ".cache/motion-graphics-master"
MPFB = ("https://extensions.blender.org/download/sha256:c075b3e9b94b8e5556a5f03f4653602d02ea306de08126e8f55ed6dee28a2dad/add-on-mpfb-v2.0.18.zip", "c075b3e9b94b8e5556a5f03f4653602d02ea306de08126e8f55ed6dee28a2dad")
WALK = "https://raw.githubusercontent.com/una-dinosauria/cmu-mocap/master/data/007/07_01.bvh"      # 120 fps, 2.6 s, a calm straight walk

def main():
    a = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter); a.add_argument("out"); a.add_argument("--seconds", type=float, default=2.3); a.add_argument("--fps", type=int, default=30); a.add_argument("--age", type=float, default=38); a.add_argument("--man", action="store_true")
    a.add_argument("--hold", choices=("umbrella", "nothing"), default="nothing"); a.add_argument("--hem", type=float, default=-.06, help="hem of the tunic, metres above the knee"); a = a.parse_args()
    if a.seconds > 2.5: sys.exit("the recorded walk is 2.6 s long: --seconds 2.5 at most (use two shots, or cover the join)")
    from start import blender
    import assets
    cmd = blender() or sys.exit(f"Blender is not installed: python {HERE / 'start.py'} doctor --fix")
    if "--python" not in cmd: sys.exit("people need the Blender app (blender.org), not only the bpy module")
    env = {**os.environ, "BLENDER_USER_RESOURCES": str(HOME / "blender")}; dl = HOME / "dl"; dl.mkdir(parents=True, exist_ok=True); (HOME / "blender").mkdir(exist_ok=True)
    if not (HOME / "blender/extensions/user_default/mpfb").exists():
        z = dl / "mpfb.zip"
        if not z.exists() or hashlib.sha256(z.read_bytes()).hexdigest() != MPFB[1]: print("fetching MPFB, 46 MB", flush=True); z.write_bytes(assets.web(MPFB[0]))
        if hashlib.sha256(z.read_bytes()).hexdigest() != MPFB[1]: sys.exit("the MPFB download is damaged, run it again")
        subprocess.run([cmd[0], "--command", "extension", "install-file", "--repo", "user_default", "--enable", str(z)], env=env, check=True, capture_output=True)
    if not (dl / "walk.bvh").exists(): (dl / "walk.bvh").write_bytes(assets.web(WALK))
    out = Path(a.out).resolve(); out.mkdir(parents=True, exist_ok=True); job = {**vars(a), "out": str(out), "walk": str(dl / "walk.bvh"), "boots": str(assets.fetch("model", "rubber_boots"))}; assets.credit(out.parent.parent, {("model", "rubber_boots")})
    r = subprocess.run([cmd[0], "--background", "--python-exit-code", "1", "--python", __file__, "--", json.dumps(job)], env=env, capture_output=True, text=True, encoding="utf-8", errors="replace"); lines = [l for l in r.stdout.splitlines() if l.startswith("person ")]; print("\n".join(lines))
    if r.returncode or not (out / "person.json").exists(): sys.exit("the figure failed:\n" + "\n".join((r.stdout + r.stderr).splitlines()[-12:]))

# ---------------------------------------------------------------- inside Blender, in metres, walking toward -Y
def build(j):
    import bpy
    from mathutils import Matrix, Quaternion, Vector
    from mathutils.bvhtree import BVHTree
    from mathutils.kdtree import KDTree
    from bl_ext.user_default.mpfb.services.humanservice import HumanService
    from bl_ext.user_default.mpfb.services.targetservice import TargetService
    t0 = time.time(); PRE, N = 26, round(j["seconds"] * j["fps"]) + 2                      # PRE frames let the cloth settle before the walk
    for o in list(bpy.data.objects): bpy.data.objects.remove(o)
    sc = bpy.context.scene; sc.render.fps = j["fps"]; sc.frame_start, sc.frame_end = 1, PRE + N
    age = j["age"]; m = TargetService.get_default_macro_info_dict(); m.update(gender=.95 if j["man"] else .04, age=.5 + (age - 25) / 130 if age >= 25 else .1875 + (age - 1) / 24 * .3125, muscle=.45, weight=.54, height=.52, proportions=.6); m["race"].update(asian=.45, caucasian=.5, african=.05)
    body = HumanService.create_human(feet_on_ground=True, scale=.1, macro_detail_dict=m); rig = HumanService.add_builtin_rig(body, "cmu_mb"); bpy.context.view_layer.update()
    bpy.ops.preferences.addon_enable(module="io_anim_bvh"); bpy.ops.import_anim.bvh(filepath=j["walk"], global_scale=.056444); src = bpy.context.object

    # ---- the recorded walk on this body: every bone turns as the recorded one turned from ITS resting pose
    def rest(a): M = a.matrix_world; return {b.name: ((M.to_3x3() @ (b.tail_local - b.head_local)).normalized(), (M.to_3x3() @ b.matrix_local.to_3x3()).normalized(), M @ b.head_local) for b in a.data.bones}
    S, D = rest(src), rest(rig); order = [b.name for b in rig.data.bones]; par = {b.name: b.parent and b.parent.name for b in rig.data.bones}
    def pose(f):
        sc.frame_set(int(f), subframe=f - int(f)); W = src.matrix_world.to_3x3(); return {p.name: (W @ p.matrix.to_3x3()).normalized() @ S[p.name][1].inverted() for p in src.pose.bones}, src.matrix_world @ src.pose.bones["Hips"].head
    A, step = 14, 120 / j["fps"]; hip0, hip1 = pose(A)[1].copy(), pose(300)[1].copy(); h = hip1 - hip0; turn = Matrix.Rotation(-math.pi / 2 - math.atan2(h.y, h.x), 3, "Z"); leg = lambda q: (q["LeftUpLeg"][2] - q["LeftFoot"][2]).length; k = leg(D) / leg(S); keys = []
    for i in range(N + 1):
        R, p = pose(min(316, A + step * i)); keys.append(({n: turn @ R[n] @ D[n][0].rotation_difference(S[n][0]).to_matrix() if n in R else None for n in order}, turn @ (p - hip0) * k + Vector((0, 0, D["Hips"][2].z + (hip0.z - S["Hips"][2].z) * k))))
    aim = lambda n, d: D[n][0].rotation_difference(Vector(d).normalized()).to_matrix()
    def arm(rot):
        if j["hold"] == "umbrella": rot = {**rot, "RightArm": aim("RightArm", (-.28, -.35, -1)), "RightForeArm": aim("RightForeArm", (.35, -.75, .85)), "RightHand": aim("RightHand", (.45, -.5, .75))}; rot.update({n: rot["RightHand"] for n in ("RightFingerBase", "RightHandFinger1", "RThumb") if n in rot})
        return rot
    def solve(rot, loc):
        out, world = {}, {}
        for n in order:
            r, q, at0 = rot.get(n), par[n], rig.data.bones[n].matrix_local; base = world[q] @ rig.data.bones[q].matrix_local.inverted() @ at0 if q else at0.copy(); w = base.copy()
            if r is not None: w = (r @ at0.to_3x3()).to_4x4(); w.translation = base.translation
            if not q: w.translation = loc
            world[n] = w; out[n] = (base if q else at0).inverted() @ w
        return out, world
    def low(rot, loc):                                                                    # height of the lowest heel or toe
        W = solve(rot, loc)[1]; z = []
        for n in ("LeftFoot", "RightFoot", "LeftToeBase", "RightToeBase"): b = rig.data.bones[n]; q = W[n] @ b.matrix_local.inverted(); z += [(q @ Vector((b.head_local.x, b.head_local.y + (.05 if "Foot" in n else 0), 0))).z, (q @ Vector((b.tail_local.x, b.tail_local.y, 0))).z]
        return min(z)
    for p in rig.pose.bones: p.rotation_mode = "QUATERNION"
    def put(f, rot, loc):
        for n, M in solve(rot, loc)[0].items():
            p = rig.pose.bones[n]; p.rotation_quaternion = M.to_quaternion(); p.keyframe_insert("rotation_quaternion", frame=f)
            if not par[n]: p.location = M.translation; p.keyframe_insert("location", frame=f)
    r0, l0 = arm(keys[0][0]), keys[0][1]; start = rig.data.bones["Hips"].head_local.copy()
    for f in range(1, PRE + 1):
        u = (f - 1) / (PRE - 1); u = u * u * (3 - 2 * u); rot = {n: r0[n] is not None and Quaternion().slerp(r0[n].to_quaternion(), u).to_matrix() or None for n in order}; loc = start.lerp(l0, u); loc.z -= low(rot, loc); put(f, rot, loc)
    zs = [low(arm(r), l) for r, l in keys]
    for i, (r, l) in enumerate(keys): w = zs[max(0, i - 2):i + 3]; l = l.copy(); l.z -= sum(w) / len(w); put(PRE + i, arm(r), l)
    bpy.data.objects.remove(src); sc.frame_set(1); bpy.context.view_layer.update()

    # ---- clothes are cut round the resting body and hang from soft pins
    ev = body.evaluated_get(bpy.context.evaluated_depsgraph_get()); me = ev.to_mesh(); tree = BVHTree.FromPolygons([body.matrix_world @ v.co for v in me.vertices], [tuple(p.vertices) for p in me.polygons]); skin = body.vertex_groups["body"].index; names = [g.name for g in body.vertex_groups]; bones = set(order); W8 = []; kd = KDTree(len(body.data.vertices))
    for v in body.data.vertices:
        W8.append([(names[x.group], x.weight) for x in v.groups if names[x.group] in bones])
        if W8[-1] and any(x.group == skin for x in v.groups): kd.insert(v.co, v.index)
    kd.balance(); J = lambda n: rig.data.bones[n].head_local
    def cloth(name, rings, pinned, mass=.16, stiff=18, bend=.3, gap=.006):
        n, R = len(rings[0]), len(rings); vs = [p for r in rings for p in r]; d = bpy.data.meshes.new(name); d.from_pydata(vs, [], [(i * n + q, i * n + (q + 1) % n, (i + 1) * n + (q + 1) % n, (i + 1) * n + q) for i in range(R - 1) for q in range(n)]); d.polygons.foreach_set("use_smooth", [True] * len(d.polygons)); o = bpy.data.objects.new(name, d); bpy.context.collection.objects.link(o)
        G = {g: o.vertex_groups.new(name=g) for g in order}; pin = o.vertex_groups.new(name="PIN")
        for i, p in enumerate(vs):
            acc = {}
            for _, ix, dd in kd.find_n(p, 3):
                for g, w in W8[ix]: acc[g] = acc.get(g, 0) + w / (dd + .01)
            s = sum(acc.values()) or 1; [G[g].add([i], w / s, "REPLACE") for g, w in acc.items() if w / s > .01]; q = pinned(p, i // n / (R - 1))
            if q > 0: pin.add([i], min(1, q), "REPLACE")
        a = o.modifiers.new("arm", "ARMATURE"); a.object = rig; c = o.modifiers.new("cloth", "CLOTH"); s = c.settings; s.quality = 6; s.vertex_group_mass = "PIN"; s.mass = mass; s.tension_stiffness = s.compression_stiffness = stiff; s.shear_stiffness = 8; s.bending_stiffness = bend; s.air_damping = 1.2
        c.collision_settings.distance_min = gap; c.collision_settings.collision_quality = 2; c.collision_settings.use_self_collision = False; c.point_cache.frame_start, c.point_cache.frame_end = 1, PRE + N; o.modifiers.new("thick", "SOLIDIFY").thickness = .0022; b = o.modifiers.new("sub", "SUBSURF"); b.levels = b.render_levels = 1; o.modifiers["thick"].show_viewport = b.show_viewport = False      # not while simulating: half the time
    def ring(q, axis, n, ease, reach, blur):                                              # what the body measures round `axis`, plus ease
        ax = axis.normalized(); u = Vector((1, 0, 0)) if abs(ax.z) > .99 else ax.orthogonal().normalized(); w = Vector((0, 1, 0)) if abs(ax.z) > .99 else ax.cross(u); D_ = [u * math.cos(2 * math.pi * i / n) + w * math.sin(2 * math.pi * i / n) for i in range(n)]; r = []
        for d in D_: hit = tree.ray_cast(q, d, reach); r.append((hit[3] if hit[0] else reach * .35) + ease)
        return [q + D_[i] * sum(r[(i + e) % n] for e in range(-blur, blur + 1)) / (2 * blur + 1) for i in range(n)]
    Z = Vector((0, 0, 1)); hip, neck, knee = J("LeftUpLeg").z, J("Neck").z, J("LeftLeg").z; H = neck / 1.33; cx = Vector((0, J("Spine").y, 0)); top, hem = neck - .035 * H, knee + j["hem"] * H; belt = hip + .03 * H; rows = []; base = ring(Vector((0, cx.y, belt)), Z, 132, .035 * H, .45, 4)
    for i in range(54):
        z = top + (hem - top) * i / 53
        if z > belt: rows.append(ring(Vector((0, cx.y, z)), Z, 132, (.018 + .012 * max(0, 1.15 * H - z)) * H, .45, 4))
        else: g = (belt - z) / (belt - hem); rows.append([Vector((p.x * (1 + .34 * g) * (1 + .05 * g * math.sin(q * math.pi / 6)), cx.y + (p.y - cx.y) * (1 + .42 * g) * (1 + .05 * g * math.sin(q * math.pi / 6)), z)) for q, p in enumerate(base)])
    cloth("tunic", rows, lambda p, u: max(0, 1 - (top - p.z) / (.30 * H)) ** .7, bend=.28, gap=.022 * H)
    K = .95 * (J("LeftFoot") - rig.data.bones["LeftToeBase"].tail_local).length / .165 if age < 16 else .95; boot = .355 * K / .95                                                       # boots fit the foot
    for side in ("Left", "Right"):
        a, b, c = J(side + "UpLeg"), J(side + "Leg"), J(side + "Foot"); rows = []
        for i in range(40): u = i / 39; z = (a.z - .10 * H) + (boot - .02 - (a.z - .10 * H)) * u; q = a.lerp(b, (a.z - z) / (a.z - b.z)) if z > b.z else b.lerp(c, (b.z - z) / (b.z - c.z)); rows.append(ring(q, Z, 48, (.022 + .016 * math.sin(math.pi * u)) * H * min(1, max(0, (z - boot + .025) / .09)) - .004 * (z < boot + .005), .2, 4))
        cloth("trouser" + side, rows, lambda p, u: 1 if u < .05 else .9 if u > .93 else 0, .2, 12, .2)
        a, b, c = J(side + "Arm"), J(side + "ForeArm"), J(side + "Hand"); a = a + (a - b) * -.1; L1, L2 = (b - a).length, (c - b).length; rows = []
        for i in range(30): d = (L1 + L2 - .012) * i / 29; rows.append(ring(a.lerp(b, d / L1) if d < L1 else b.lerp(c, (d - L1) / L2), (b - a).lerp(c - b, min(1, max(0, (d - L1 + .05) / .1))), 30, (.014 + .012 * d / (L1 + L2)) * H, .16, 2))
        cloth("sleeve" + side, rows, lambda p, u: 1 if u < .1 else .8 if u > .96 else .04, .14, 12, .2)
    body.modifiers.new("col", "COLLISION"); body.collision.thickness_outer = .006; body.collision.cloth_friction = 8
    with bpy.data.libraries.load(j["boots"]) as (_, lib): lib.objects = ["rubber_boots_l_LOD0", "rubber_boots_r_LOD0"]
    rig.data.pose_position = "REST"
    for o, side, x0 in zip(lib.objects, ("Left", "Right"), (-.201, -.399)):
        bpy.context.collection.objects.link(o); bpy.context.view_layer.update(); f = J(side + "Foot"); foot, shin = o.vertex_groups.new(name=side + "Foot"), o.vertex_groups.new(name=side + "Leg"); o.modifiers.clear()
        for v in o.data.vertices: q = o.matrix_world @ v.co; v.co = (f.x + (q.x - x0) * K, f.y + (q.y - .068) * K, q.z * K - .012); w = min(1, max(0, (v.co.z - f.z + .005) / .075)); foot.add([v.index], 1 - w, "REPLACE"); shin.add([v.index], w, "REPLACE")      # the shaft follows the shin, the sole the foot
        o.matrix_world = Matrix.Identity(4); o.name = "boot" + side; o.modifiers.new("arm", "ARMATURE").object = rig
    rig.data.pose_position = "POSE"; shown = {n for n in order if any(x in n for x in ("Head", "Neck", "Hand", "Thumb", "Finger"))} - {"LeftForeArm", "RightForeArm"}; vg = body.vertex_groups.new(name="show"); vg.add([v.index for v in body.data.vertices if any(x.group == skin for x in v.groups) and sum(w for g, w in W8[v.index] if g in shown) > .5], 1, "REPLACE"); body.modifiers.new("keep", "MASK").vertex_group = "show"; body.name = "skin"
    print(f"person built in {time.time() - t0:.0f} s, {neck + .23 * H:.2f} m tall; simulating {PRE + N} frames", flush=True); track = {n: [] for n in ("hips", "hand", "head")}
    for f in range(1, PRE + N + 1):
        sc.frame_set(f)
        if f >= PRE:
            for n, b in (("hips", "Hips"), ("hand", "RightHand"), ("head", "Head")): track[n].append(list(rig.matrix_world @ rig.pose.bones[b].head))
    print(f"person simulated in {time.time() - t0:.0f} s", flush=True)
    for o in bpy.data.objects:
        o.select_set(o.type == "MESH")
        for n in ("thick", "sub"):
            if n in o.modifiers: o.modifiers[n].show_viewport = True
    bpy.ops.wm.alembic_export(filepath=str(Path(j["out"]) / "person.abc"), start=PRE, end=PRE + N, selected=True, subdiv_schema=False); (Path(j["out"]) / "person.json").write_text(json.dumps({"pre": PRE, "n": N, "fps": j["fps"], **track})); print(f"person done in {time.time() - t0:.0f} s", flush=True)

if __name__ == "__main__":
    if "bpy" in sys.modules or "--background" in sys.argv: build(json.loads(sys.argv[sys.argv.index("--") + 1]))
    else: sys.path.insert(0, str(HERE)); main()
