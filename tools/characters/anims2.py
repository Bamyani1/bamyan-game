"""More motion for the people of the town: walks, ways of standing, talking and listening -> out/glb/anims2.glb and out/clips.json.
Runs without the Blender program: pip install bpy numpy pillow; W=<work folder> python anims2.py (fetch the clips named in USE and extract.py first)."""
import sys, os, json; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from retarget import *
# name: (source, loop length in frames, how much it may differ). A walk has no length: the source is one whole cycle.
WALK = dict(walk_b='m_walk_neutral_03', walk_old='m_walk_slow_01', walk_f='f_walk_neutral_02', walk_f2='f_walk_slow_01', walk_fast='m_walk_fast_01')
LOOP = dict(idle_b=('m_idle_neutral_03', 300, 60), idle_c=('m_idle_neutral_06', 300, 60), idle_wait=('m_idle_waiting_01', 330, 60), idle_f=('f_idle_neutral_01', 270, 60), idle_f2=('f_idle_neutral_04', 300, 60),
            talk_c=('m_gestic_talk_neutral_02', 270, 60), talk_d=('m_gestic_talk_neutral_03', 270, 60), talk_e=('m_gestic_talk_relaxed_02', 240, 60), talk_f=('f_gestic_talk_neutral_01', 270, 60), talk_f2=('f_gestic_talk_relaxed_01', 270, 60),
            listen_a=('m_gestic_listen_neutral_01', 270, 60), listen_b=('m_gestic_listen_relaxed_01', 270, 60), listen_f=('f_gestic_listen_neutral_01', 270, 60),
            squat=('m_crouch_idle', 180, 20), squat_talk=('m_crouch_gestic', 270, 50))
ONCE = dict(nod='m_gestic_listen_accept_01', nod_b='m_gestic_listen_accept_03', laugh='m_gestic_laugh_low', laugh_f='f_gestic_laugh_low', shrug='m_gestic_shrug_01', dust_off='m_idle_dust_01', scratch='m_idle_scratch_head_01')
s = reset(); mesh, arm = load(MALE); bind(mesh, arm); sk = Skel(arm); clips, meta = {}, {}
sm = lambda x: (lambda t: t * t * (3 - 2 * t))(np.clip(x, 0, 1))
def inplace(c):
    d = c.P[-1] - c.P[0]; d[2] = 0; c.P -= d * np.linspace(0, 1, c.n)[:, None]; c.P[:, :2] -= c.P[:, :2].mean(0); return np.linalg.norm(d) / ((c.n - 1) / 30)
def face(c):
    """Turn the whole clip so that the hips look straight ahead on average; some takes walk or stand askew."""
    X = c.fk(); d = (X[:, c.i('L_Thigh')] - X[:, c.i('R_Thigh')]).mean(0); a = math.degrees(math.atan2(d[1], d[0])); M = axis_rot((0, 0, 1), -a); c.R = np.einsum('ij,fbjk->fbik', M, c.R); c.P = c.P @ M.T; return c, a
def loop(c, L, tol, k=15):
    """The most similar pair of frames about L apart, still at both ends, closed."""
    loc = c.locals().reshape(c.n, -1); best = None
    for a in range(1, c.n - 1 - L + tol, 2):
        b = np.arange(a + L - tol, min(c.n - 2, a + L + tol), 2)
        if not len(b): continue
        e = np.linalg.norm(loc[b] - loc[a], axis=1) + 8 * np.linalg.norm(c.P[b] - c.P[a], axis=1) + 2 * np.linalg.norm((loc[a + 1] - loc[a]) - (loc[b] - loc[b - 1]), axis=1); j = int(e.argmin())
        if best is None or e[j] < best[0]: best = (e[j], a, int(b[j]))
    return c.cut(best[1], best[2]).close(k), best[0]
def put(n, c, lp, src, speed=None, note=''):
    c.ground('clip'); clips[n] = c; meta[n] = dict(duration=round((c.n - 1) / 30, 3), loop=lp, source='Rocketbox ' + src, hip_height=round(float(c.P[0, 2]), 3)); print('@@', n, meta[n]['duration'], note, flush=True)
    if speed: meta[n]['speed'] = round(speed, 2)
stand, _ = face(rocket(sk, 'm_idle_neutral_01')); stand = stand.cut(0, 0); stand.P[:, :2] = 0; stand.ground('clip')
for n, src in WALK.items(): c, a = face(rocket(sk, src)); v = inplace(c); put(n, c.close(4), True, src, v, f'{v:.2f} m/s, was turned {a:.0f}')
for n, (src, L, tol) in LOOP.items(): c, a = face(rocket(sk, src)); c, e = loop(c, L, tol); c.P[:, :2] -= c.P[:, :2].mean(0); put(n, c, True, src, None, f'seam {e:.2f}, was turned {a:.0f}')
for n, src in ONCE.items():
    c, a = face(rocket(sk, src)); c = c.cut(0, min(c.n - 1, 165)); c.P[:, :2] -= c.P[:1, :2]; f = np.arange(c.n); c.ground('clip'); c.blend_to(stand, 1 - sm(f / 6)); c.blend_to(stand, sm((f - (c.n - 9)) / 8)); put(n, c, False, src)
arm.animation_data_clear()
for a in list(bpy.data.actions): bpy.data.actions.remove(a)
for n, c in clips.items(): write_action(arm, sk, c, n)
bpy.data.objects.remove(mesh); arm.animation_data.action = None; arm.matrix_world = Matrix(); os.makedirs(f'{OUT}/glb', exist_ok=True); json.dump(meta, open(f'{OUT}/clips.json', 'w'), indent=1)
for a in list(bpy.data.actions): t = arm.animation_data.nla_tracks.new(); t.name = a.name; st = t.strips.new(a.name, 0, a); st.action_slot = a.slots[0]; st.name = a.name
only(arm); bpy.ops.export_scene.gltf(filepath=f'{OUT}/glb/anims2.glb', export_format='GLB', use_selection=True, export_animations=True, export_animation_mode='NLA_TRACKS', export_force_sampling=True, export_frame_step=1, export_optimize_animation_size=False, export_yup=True, export_def_bones=False, export_reset_pose_bones=True)
