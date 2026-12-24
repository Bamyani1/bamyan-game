"""Shared Blender helpers: load Rocketbox avatars, FK on the shared Bip01 skeleton, IK, action writing, preview renders."""
import bpy, os, math
import numpy as np
from mathutils import Matrix, Vector, Quaternion

W = os.environ.get('W') or os.path.abspath(os.path.join(os.path.dirname(__file__), '../../work/characters'))
OUT = f'{W}/out'
PELVIS_Z = 0.895 * 0.965      # every rig is scaled so that its hip joint sits here
MALE = 'Male_Adult_15'        # canonical skeleton
clean = lambda n: n.replace('Bip02', 'Bip01').replace(' ', '_')


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene; s.render.fps = 30; s.render.fps_base = 1
    return s


def only(*obs):
    bpy.ops.object.select_all(action='DESELECT')
    for o in obs: o.select_set(True)
    bpy.context.view_layer.objects.active = obs[0]


def load(name):
    """Import one avatar -> (mesh object in metres, armature 'Rig'), bones and groups renamed Bip01_*."""
    before = set(bpy.data.objects)
    bpy.ops.import_scene.fbx(filepath=f'{W}/dl/fbx/{name}.fbx')
    new = [o for o in bpy.data.objects if o not in before]
    arm = next(o for o in new if o.type == 'ARMATURE'); mesh = next(o for o in new if o.type == 'MESH')
    arm.animation_data_clear()
    for o in new:
        if o not in (arm, mesh): bpy.data.objects.remove(o)
    pz = (arm.matrix_world @ next(b for b in arm.data.bones if b.name.endswith('Pelvis')).head_local).z
    s = PELVIS_Z / pz
    mw = mesh.matrix_world.copy(); mesh.parent = None; mesh.modifiers.clear()
    mesh.data.transform(Matrix.Scale(s, 4) @ mw); mesh.matrix_world = Matrix()
    arm.parent = None
    arm.matrix_world = Matrix.Scale(s, 4) @ arm.matrix_world
    only(arm); bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    for b in arm.data.bones: b.name = clean(b.name)
    for g in mesh.vertex_groups: g.name = clean(g.name)
    if mesh.data.shape_keys: mesh.shape_key_clear()
    mesh.name = name; arm.name = 'Rig'; arm.data.name = 'Rig'
    return mesh, arm


def bind(mesh, arm):
    mesh.parent = arm; mesh.modifiers.clear()
    m = mesh.modifiers.new('Armature', 'ARMATURE'); m.object = arm


# ---------- skeleton maths (world rotations + pelvis position, Blender space, character faces -Y) ----------
class Skel:
    def __init__(s, arm):
        s.names = [b.name for b in arm.data.bones]; s.idx = {n: i for i, n in enumerate(s.names)}
        s.par = [s.idx[b.parent.name] if b.parent else -1 for b in arm.data.bones]
        s.R0 = np.array([np.array((arm.matrix_world @ b.matrix_local).to_3x3().normalized()) for b in arm.data.bones])
        s.p0 = np.array([np.array(arm.matrix_world @ b.head_local) for b in arm.data.bones])
        s.kids = [[j for j in range(len(s.names)) if s.par[j] == i] for i in range(len(s.names))]

    def desc(s, i):
        r = [i]
        for k in s.kids[i]: r += s.desc(k)
        return r


def axis_rot(ax, deg):
    ax = np.asarray(ax, float); ax = ax / np.linalg.norm(ax); a = math.radians(deg)
    K = np.array([[0, -ax[2], ax[1]], [ax[2], 0, -ax[0]], [-ax[1], ax[0], 0]])
    return np.eye(3) + math.sin(a) * K + (1 - math.cos(a)) * K @ K


def between(a, b):
    a = a / np.linalg.norm(a); b = b / np.linalg.norm(b); v = np.cross(a, b); c = a @ b; n = np.linalg.norm(v)
    if n < 1e-8: return np.eye(3)
    return axis_rot(v, math.degrees(math.atan2(n, c)))


def m2q(R):
    return np.array([list(Matrix(r).to_quaternion()) for r in R])


def slerp_m(A, B, w):
    return np.array(Matrix(A).to_quaternion().slerp(Matrix(B).to_quaternion(), float(w)).to_matrix())


class Clip:
    """R: (frames, bones, 3, 3) world rotations. P: (frames, 3) pelvis position."""
    def __init__(c, sk, R, P): c.sk, c.R, c.P = sk, R.copy(), P.copy()
    @property
    def n(c): return len(c.P)
    def copy(c): return Clip(c.sk, c.R, c.P)
    def i(c, b): return c.sk.idx['Bip01_' + b]
    def fk(c):
        sk = c.sk; X = np.zeros((c.n, len(sk.names), 3))
        for b, p in enumerate(sk.par):
            if p < 0: X[:, b] = c.P; continue
            X[:, b] = X[:, p] + np.einsum('fij,jk,k->fi', c.R[:, p], sk.R0[p].T, sk.p0[b] - sk.p0[p])
        return X
    def turn(c, bone, M):
        """Rotate a bone and everything below it by world matrix M (3x3 or per frame)."""
        d = c.sk.desc(c.i(bone)); M = np.broadcast_to(M, (c.n, 3, 3))
        c.R[:, d] = np.einsum('fij,fbjk->fbik', M, c.R[:, d]); return c
    def local_turn(c, bone, ax, deg):
        """Rotate about an axis given in character space, carried along with the parent's motion."""
        p = c.sk.par[c.i(bone)]; deg = np.broadcast_to(deg, (c.n,))
        M = []
        for f in range(c.n):
            Q = c.R[f, p] @ c.sk.R0[p].T; M.append(Q @ axis_rot(ax, deg[f]) @ Q.T)
        return c.turn(bone, np.array(M))
    def ik(c, chain, target, pole=None, w=1.0):
        """Two-bone IK. chain=(upper, lower, end). target (3,) or (f,3); pole: direction for the middle joint."""
        a, b, e = chain; T = np.broadcast_to(target, (c.n, 3)); w = np.broadcast_to(w, (c.n,)); X = c.fk()
        ia, ib, ie = c.i(a), c.i(b), c.i(e)
        M1 = np.zeros((c.n, 3, 3)); M2 = M1.copy()
        for f in range(c.n):
            A, B, E = X[f, ia], X[f, ib], X[f, ie]; t = E + (T[f] - E) * w[f]
            l1, l2 = np.linalg.norm(B - A), np.linalg.norm(E - B); d = t - A; L = min(np.linalg.norm(d), (l1 + l2) * .999); d = d / np.linalg.norm(d)
            ca = (l1 * l1 + L * L - l2 * l2) / (2 * l1 * L); ca = min(1, max(-1, ca))
            pl = (B - A) if pole is None else np.asarray(pole, float); pl = pl - d * (pl @ d); pl /= np.linalg.norm(pl) + 1e-9
            nB = A + d * l1 * ca + pl * l1 * math.sqrt(1 - ca * ca); nE = A + d * L
            M1[f] = between(B - A, nB - A); M2[f] = between(M1[f] @ (E - B), nE - nB)
        c.turn(a, M1); return c.turn(b, M2)
    def set_world(c, bone, R):
        """Set a bone's world rotation relative to its rest, e.g. to hold a foot flat."""
        cur = c.R[:, c.i(bone)]; tgt = np.broadcast_to(R, (c.n, 3, 3)) @ c.sk.R0[c.i(bone)]
        return c.turn(bone, np.einsum('fij,fkj->fik', tgt, cur))
    def copy_rel(c, src, bone, ref, f=None):
        """Take bone+children from another clip, relative to ref bone."""
        d = c.sk.desc(c.i(bone)); r = c.i(ref)
        for k in range(c.n):
            g = (k % src.n) if f is None else f
            Q = c.R[k, r] @ src.R[g, r].T; c.R[k, d] = np.einsum('ij,bjk->bik', Q, src.R[g, d])
        return c
    def cut(c, a, b): return Clip(c.sk, c.R[a:b + 1], c.P[a:b + 1])
    def rev(c): return Clip(c.sk, c.R[::-1], c.P[::-1])
    def resample(c, n):
        t = np.linspace(0, c.n - 1, n); R = np.zeros((n,) + c.R.shape[1:]); P = np.zeros((n, 3))
        for k, x in enumerate(t):
            i = min(int(x), c.n - 2); w = x - i; P[k] = c.P[i] * (1 - w) + c.P[i + 1] * w
            for b in range(R.shape[1]): R[k, b] = slerp_m(c.R[i, b], c.R[i + 1, b], w)
        return Clip(c.sk, R, P)
    def close(c, k=12):
        """Spread the first/last mismatch over the last k frames so the clip loops exactly."""
        n = c.n; k = min(k, n - 1); loc = c.locals(); dP = c.P[0] - c.P[-1]
        L0, L1 = loc[0].copy(), loc[-1].copy()
        for j in range(k + 1):
            w = j / k; w = w * w * (3 - 2 * w); f = n - 1 - k + j
            for b in range(loc.shape[1]): loc[f, b] = loc[f, b] @ slerp_m(np.eye(3), L1[b].T @ L0[b], w)
            c.P[f] = c.P[f] + dP * w
        c.from_locals(loc); return c
    def locals(c):
        L = c.R.copy()
        for b, p in enumerate(c.sk.par):
            if p >= 0: L[:, b] = np.einsum('fji,fjk->fik', c.R[:, p], c.R[:, b])
        return L
    def from_locals(c, L):
        for b, p in enumerate(c.sk.par): c.R[:, b] = L[:, b] if p < 0 else np.einsum('fij,fjk->fik', c.R[:, p], L[:, b])
    def blend_to(c, other, w):
        """Per-frame blend (local space) to another clip of the same length, or to a single-frame clip."""
        A, B = c.locals(), other.locals(); w = np.broadcast_to(w, (c.n,))
        for f in range(c.n):
            g = f if other.n == c.n else 0
            for b in range(A.shape[1]): A[f, b] = slerp_m(A[f, b], B[g, b], w[f])
            c.P[f] = c.P[f] * (1 - w[f]) + other.P[g] * w[f]
        c.from_locals(A); return c
    def ground(c, mode='clip', lift=0.0):
        """Put the lowest sole point on the floor over the clip, or on every frame."""
        X = c.fk(); s = PELVIS_Z / .895; lows = []
        for side in 'LR':
            f, t = c.i(f'{side}_Foot'), c.i(f'{side}_Toe0'); Rf = np.einsum('fij,kj->fik', c.R[:, f], c.sk.R0[f])
            heel = X[:, f] + np.einsum('fij,j->fi', Rf, np.array([0, .055, -c.sk.p0[f][2]])); ball = X[:, t]
            lows += [heel[:, 2], ball[:, 2] - c.sk.p0[t][2]]
        low = np.min(lows, 0); c.P[:, 2] += lift - (low.min() if mode == 'clip' else low); return c


def write_action(arm, sk, clip, name):
    """Write a clip as an action on the armature, rotations plus pelvis location only."""
    a = bpy.data.actions.new(name); a.use_fake_user = True
    arm.animation_data_create(); arm.animation_data.action = a
    slot = a.slots.new('OBJECT', 'Rig'); arm.animation_data.action_slot = slot
    from bpy_extras import anim_utils
    bag = anim_utils.action_ensure_channelbag_for_slot(a, slot)
    L = clip.locals(); fr = np.arange(clip.n, dtype=float)
    def curve(path, i, v):
        fc = bag.fcurves.new(path, index=i); fc.keyframe_points.add(len(fr)); co = np.empty(2 * len(fr)); co[::2] = fr; co[1::2] = v
        fc.keyframe_points.foreach_set('co', co); fc.keyframe_points.foreach_set('interpolation', [1] * len(fr)); fc.update()
    for b, n in enumerate(sk.names):
        p = sk.par[b]; r0 = sk.R0[b] if p < 0 else sk.R0[p].T @ sk.R0[b]
        q = m2q(np.einsum('ji,fjk->fik', r0, L[:, b]))
        for f in range(1, len(q)):
            if q[f] @ q[f - 1] < 0: q[f] = -q[f]
        arm.pose.bones[n].rotation_mode = 'QUATERNION'
        for i in range(4): curve(f'pose.bones["{n}"].rotation_quaternion', i, q[:, i])
        if p < 0:
            loc = (clip.P - sk.p0[b]) @ sk.R0[b]
            for i in range(3): curve(f'pose.bones["{n}"].location', i, loc[:, i])
    return a


# ---------- previews ----------
def studio(w=360, h=640, samples=16):
    s = bpy.context.scene; s.render.engine = 'BLENDER_EEVEE'; s.render.resolution_x, s.render.resolution_y = w, h
    s.eevee.taa_render_samples = samples; s.render.film_transparent = False; s.view_settings.view_transform = 'AgX'
    wd = bpy.data.worlds.new('w'); s.world = wd; wd.use_nodes = True
    bg = wd.node_tree.nodes.get('Background') or wd.node_tree.nodes.new('ShaderNodeBackground'); bg.inputs[0].default_value = (.55, .65, .8, 1); bg.inputs[1].default_value = .7
    out = wd.node_tree.nodes.get('World Output') or wd.node_tree.nodes.new('ShaderNodeOutputWorld'); wd.node_tree.links.new(bg.outputs[0], out.inputs[0])
    l = bpy.data.lights.new('sun', 'SUN'); l.energy = 3.2; l.color = (1, .95, .87); l.angle = .02; o = bpy.data.objects.new('sun', l); s.collection.objects.link(o); o.rotation_euler = (math.radians(48), 0, math.radians(-35))
    me = bpy.data.meshes.new('floor'); me.from_pydata([(-9, -9, 0), (9, -9, 0), (9, 9, 0), (-9, 9, 0)], [], [(0, 1, 2, 3)]); fl = bpy.data.objects.new('floor', me); s.collection.objects.link(fl)
    m = bpy.data.materials.new('floor'); m.use_nodes = True; m.node_tree.nodes['Principled BSDF'].inputs[0].default_value = (.32, .28, .23, 1); me.materials.append(m)
    c = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); s.collection.objects.link(c); s.camera = c
    return s


def shot(path, yaw=0, target=(0, 0, .9), dist=3.6, lens=55, height=None):
    """yaw 0 = looking at the face (character faces -Y); 90 = from its left side."""
    s = bpy.context.scene; c = s.camera; t = Vector(target); a = math.radians(yaw)
    c.data.lens = lens; c.location = t + Vector((math.sin(a) * dist, -math.cos(a) * dist, 0.12 * dist if height is None else height))
    c.rotation_euler = (t - c.location).to_track_quat('-Z', 'Y').to_euler(); s.render.filepath = path; bpy.ops.render.render(write_still=True)
