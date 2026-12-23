"""Build the 32 game clips on the shared skeleton -> out/anims.blend, out/clips.json, preview strips in out/strips."""
import sys, os, json; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from retarget import *
s = reset(); mesh, arm = load(MALE); bind(mesh, arm); sk = Skel(arm); S = PELVIS_Z / .895
LA, RA = ('L_UpperArm', 'L_Forearm', 'L_Hand'), ('R_UpperArm', 'R_Forearm', 'R_Hand')
LL, RL = ('L_Thigh', 'L_Calf', 'L_Foot'), ('R_Thigh', 'R_Calf', 'R_Foot')
clips, meta = {}, {}
sm = lambda x: (lambda t: t * t * (3 - 2 * t))(np.clip(x, 0, 1))

def put(n, c, loop, src, speed=None):
    clips[n] = c; meta[n] = dict(duration=round((c.n - 1) / 30, 3), loop=loop, source=src)
    if speed is not None: meta[n]['speed'] = round(speed, 2)

def inplace(c, center=True):
    """Remove travel; returns ground speed along the travel direction."""
    d = c.P[-1] - c.P[0]; d[2] = 0; t = np.linspace(0, 1, c.n)[:, None]; c.P -= d * t
    if center: c.P[:, :2] -= c.P[:, :2].mean(0)
    return np.linalg.norm(d) / ((c.n - 1) / 30)

def stance_speed(c):
    """Ground speed of an in-place gait: how fast the planted foot slides backwards."""
    X = c.fk(); v = []
    y = {k: X[:, c.i(k + '_Toe0')] for k in 'LR'}
    for f in range(c.n - 1):
        k = min('LR', key=lambda q: y[q][f, 2] + y[q][f + 1, 2]); v.append((y[k][f + 1, 1] - y[k][f, 1]) * 30)
    v = np.array(v); return float(np.median(v[v > 0]))

def loop_cut(c, L, tol, lo=0, hi=None, k=15):
    """Find the most similar pair of frames about L apart and close the loop."""
    hi = hi or c.n - 1; loc = c.locals(); best = None
    for a in range(lo, hi - L + tol, 3):
        for b in range(a + L - tol, min(hi, a + L + tol), 3):
            e = np.linalg.norm(loc[a] - loc[b], axis=(1, 2)).sum() + 8 * np.linalg.norm(c.P[a] - c.P[b])
            e += 2 * np.linalg.norm((loc[a + 1] - loc[a]) - (loc[b] - loc[b - 1]), axis=(1, 2)).sum() if a + 1 < c.n else 0
            if best is None or e < best[0]: best = (e, a, b)
    return c.cut(best[1], best[2]).close(k)

def xy0(c, f=0): c.P[:, :2] -= c.P[f, :2]; return c
def ease(c, first=None, last=None, a=6, b=8):
    """Blend the first a / last b frames to a standing pose."""
    if first is not None: c.blend_to(first, 1 - sm(np.arange(c.n) / a))
    if last is not None: c.blend_to(last, sm((np.arange(c.n) - (c.n - 1 - b)) / b))
    return c
def fist(c, side, src, f=0):
    for i in range(5): c.copy_rel(src, f'{side}_Finger{i}', f'{side}_Hand', f)

idle = rocket(sk, 'm_idle_neutral_01'); idle.close(10); stand = idle.cut(0, 0)
put('idle', idle, True, 'Rocketbox m_idle_neutral_01')
put('idle_look', rocket(sk, 'm_idle_look_around_03').close(10), True, 'Rocketbox m_idle_look_around_03')
for n, src in (('walk', 'm_walk_neutral_01'), ('run', 'm_run_neutral_01'), ('sprint', 'm_run_fast_01')):
    c = rocket(sk, src); v = inplace(c); put(n, c.close(4), True, 'Rocketbox ' + src, v)

# jump: crouch and launch / air / land
j = m2m(sk, 'jump-start'); air = xy0(m2m(sk, 'jump-air')); 
c = j.cut(0, 34).resample(16); xy0(c); c.ground('clip')
X = c.fk(); put('jump_start', ease(c, first=stand, a=4), False, 'mesh2motion jump-start')
c = air.copy(); put('fall', c.close(10), True, 'mesh2motion jump-air')
c = xy0(m2m(sk, 'jump-land').cut(4, 48).resample(26), -1); c.ground('clip'); put('land', ease(c, last=stand, b=9), False, 'mesh2motion jump-land')

# crouch: lift the hips a little so the walk reads as stealth, not a squat
def crouch(n, up, unbend):
    c = xy0(m2m(sk, n)); c.P[:, :2] -= c.P[:, :2].mean(0); c.ground('clip'); X = c.fk(); feet = [X[:, c.i(k + '_Foot')].copy() for k in 'LR']
    rf = [np.einsum('fij,kj->fik', c.R[:, c.i(k + '_Foot')], sk.R0[c.i(k + '_Foot')]) for k in 'LR']
    c.P[:, 2] += up; c.local_turn('Spine1', (1, 0, 0), -unbend); c.local_turn('Head', (1, 0, 0), -unbend * .3)
    c.P[:, 2] += 0; c.ik(LL, feet[0]); c.ik(RL, feet[1])
    for k, r in zip('LR', rf): c.set_world(k + '_Foot', r)
    return c
# Spine carries the thighs on this rig, so only Spine1 upward may bend
put('crouch_idle', crouch('crouch-idle', .14, 12).close(10), True, 'mesh2motion crouch-idle')
c = crouch('crouch-walk', .14, 14).resample(50); put('crouch_walk', c.close(6), True, 'mesh2motion crouch-walk', stance_speed(c))

# fighting
def reach(n):
    c = m2m(sk, n); X = c.fk(); return {k: float((X[:, c.i('Spine2'), 1] - X[:, c.i(k + '_Hand'), 1]).max()) for k in 'LR'}
print('@@ jab', reach('punch-jab'), 'cross', reach('punch-cross'))
jab, cross = m2m(sk, 'punch-jab'), m2m(sk, 'punch-cross'); a, b = ('punch-jab', 'punch-cross') if reach('punch-jab')['L'] > reach('punch-jab')['R'] else ('punch-cross', 'punch-jab')
for n, src in (('punch_l', a), ('punch_r', b)):
    c = xy0(m2m(sk, src)).resample(20); c.ground('clip'); put(n, c, False, 'mesh2motion ' + src)
c = xy0(m2m(sk, 'kick-front')).resample(28); c.ground('clip'); put('kick', c, False, 'mesh2motion kick-front')
guard = xy0(jab.copy()).cut(0, 0); guard.ground('clip')
c = Clip(sk, np.repeat(guard.R, 46, 0), np.repeat(guard.P, 46, 0)); br = np.sin(np.linspace(0, 2 * np.pi, 46)); c.local_turn('Spine2', (1, 0, 0), 5 + 1.2 * br); X = c.fk(); h = X[:, c.i('Head')]
c.ik(LA, h + [.10, -.21, .05], (.6, -.2, -1)); c.ik(RA, h + [-.10, -.19, .01], (-.6, -.2, -1)); c.local_turn('Head', (1, 0, 0), 10)
put('block', c, True, 'authored from mesh2motion punch-jab guard')
c = xy0(m2m(sk, 'hit-chest').resample(14), -1); c.ground('clip'); put('hit', ease(c, last=stand, b=5), False, 'mesh2motion hit-chest')
c = xy0(m2m(sk, 'death-d')); kd = c.cut(0, 62).resample(44); kd.ground('clip'); end = kd.cut(43, 43); put('knockdown', ease(kd, first=stand, a=5), False, 'mesh2motion death-d')
c = xy0(m2m(sk, 'laytoidle'), -1); c.ground('clip'); c.blend_to(end, 1 - sm(np.arange(c.n) / 14)); put('getup', ease(c, last=stand, b=10), False, 'mesh2motion laytoidle')

# seats: hip joint above the origin
c = m2m(sk, 'driving'); c.P[:, :2] = 0; t = np.linspace(0, 2 * np.pi, c.n); H = c.P[0]; st = 9 * np.sin(t)
def wheel(deg): a = np.radians(np.broadcast_to(deg, c.n)); C = H + [0, -.47, .33]; r = .17; ax = np.array([1, 0, 0]); up = np.array([0, .42, .91]); return C + r * (np.cos(a)[:, None] * ax + np.sin(a)[:, None] * up)
c.ik(LA, wheel(12 + st) + [.01, .05, 0], (.8, .3, -1)); c.ik(RA, wheel(168 + st) + [-.01, .05, 0], (-.8, .3, -1))
fist(c, 'L', jab); fist(c, 'R', jab); put('drive', c, True, 'mesh2motion driving, hands re-posed')
c = m2m(sk, 'mount-idle'); c.P[:, :2] = 0; c = loop_cut(c, 60, 30) if c.n > 95 else c; H = c.P[0].copy(); c = Clip(sk, np.repeat(c.R[:1], 91, 0), np.repeat(c.P[:1], 91, 0)); t = np.linspace(0, 2 * np.pi, 91); c.local_turn('Spine1', (1, 0, 0), 9 + 1.3 * np.sin(t)); c.local_turn('Spine2', (0, 0, 1), 1.2 * np.sin(t + 1))      # source is a still pose: add breathing
for k, sg in (('L', 1), ('R', -1)):
    c.ik((k + '_Thigh', k + '_Calf', k + '_Foot'), H + [sg * .20, -.08, -.52], (sg * .35, -1, .15)); c.set_world(k + '_Foot', axis_rot((1, 0, 0), 8))
    c.ik((k + '_UpperArm', k + '_Forearm', k + '_Hand'), H + [sg * .33, -.50, .30], (sg * 1, .3, -.55))
    fist(c, k, jab)
c.local_turn('Head', (1, 0, 0), -9 - 1.3 * np.sin(t)); c.local_turn('Head', (0, 0, 1), 2.5 * np.sin(t)); put('ride', c, True, 'mesh2motion mount-idle, limbs re-posed')
c = m2m(sk, 'meditate'); c.P[:, :2] = 0; t = np.linspace(0, 2 * np.pi, 91); c = Clip(sk, np.repeat(c.R[:1], 91, 0), np.repeat(c.P[:1], 91, 0))
c.local_turn('Spine1', (1, 0, 0), 6 + 1.0 * np.sin(t)); c.local_turn('Head', (0, 0, 1), 5 * np.sin(t)); X = c.fk()
for k, sg in (('L', 1), ('R', -1)): c.ik((k + '_UpperArm', k + '_Forearm', k + '_Hand'), X[0, c.i(k + '_Calf')] + [-sg * .02, .05, .10], (sg * 1, .5, -.4))
put('sit_ground', c, True, 'mesh2motion meditate, arms re-posed')
c = loop_cut(rocket(sk, 'm_sit_chair_idle_neutral_01'), 200, 60, 0, 420); c.P[:, :2] -= c.P[0, :2]; put('sit_chair', c, True, 'Rocketbox m_sit_chair_idle_neutral_01')

for n, src in (('talk_a', 'm_gestic_talk_neutral_01'), ('talk_b', 'm_gestic_talk_relaxed_01')): put(n, loop_cut(rocket(sk, src), 240, 60), True, 'Rocketbox ' + src)
c = rocket(sk, 'm_wave_01'); put('wave', ease(c, stand, stand), False, 'Rocketbox m_wave_01')
c = rocket(sk, 'm_cheer_04'); put('cheer', ease(c.cut(0, 150), stand, stand, b=16), False, 'Rocketbox m_cheer_04')
c = rocket(sk, 'm_take_picture'); X = c.fk(); up = X[:, c.i('R_Hand'), 2] - X[:, c.i('Head'), 2]; hold = np.where(up > up.max() - .07)[0]; print('@@ photo hold', hold.min(), hold.max())
c = c.cut(hold.min(), hold.max()); put('photo', c.close(min(15, c.n - 2)), True, 'Rocketbox m_take_picture (hold)')
c = xy0(m2m(sk, 'pick-up')).cut(0, 56).resample(44); c.ground('clip'); put('pickup', ease(c, stand, stand, b=12), False, 'mesh2motion pick-up')

# point: right arm out, index straight, other fingers curled
n = 61; c = Clip(sk, np.repeat(stand.R, n, 0), np.repeat(stand.P, n, 0)); base = c.copy(); w = sm(np.arange(n) / 11) * sm((n - 1 - np.arange(n)) / 13); X = c.fk()
c.local_turn('Spine2', (0, 0, 1), 9 * w); X = c.fk(); sh = X[:, c.i('R_UpperArm')]; tgt = sh + np.array([-.10, -.50, .02]); c.ik(RA, tgt, (-.5, .1, -1), w); p = c.copy(); fist(p, 'R', jab)
d = p.i('R_Hand'); X = p.fk(); fa = X[30, p.i('R_Hand')] - X[30, p.i('R_Forearm')]
hd = sk.p0[sk.idx['Bip01_R_Finger1']] - sk.p0[d]; M = between(hd, fa); p.set_world('R_Hand', M)
for q in ('R_Finger1', 'R_Finger11', 'R_Finger12'): p.R[:, p.i(q)] = np.einsum('fij,jk,kl->fil', p.R[:, d], sk.R0[d].T, sk.R0[p.i(q)])
c.blend_to(p, w); put('point', c, False, 'authored in Blender on Rocketbox idle')

# carrying a box held in front of the belly
wc = m2m(sk, 'walk-carry')
def carry(c):
    c.local_turn('Spine1', (1, 0, 0), -4); X = c.fk(); ch = X[:, c.i('Spine1')]
    for k, sg in (('L', 1), ('R', -1)):
        c.ik((k + '_UpperArm', k + '_Forearm', k + '_Hand'), ch + [sg * .20, -.36, -.04], (sg * .7, .5, -1))
        Rh = m2m_hand[k]; c.set_world(k + '_Hand', Rh)
    return c
# palms up and inward, fingers forward
def hand_frame(k, fwd, palm):
    a = sk.p0[sk.idx[f'Bip01_{k}_Finger2']] - sk.p0[sk.idx[f'Bip01_{k}_Hand']]; b = sk.p0[sk.idx[f'Bip01_{k}_Finger1']] - sk.p0[sk.idx[f'Bip01_{k}_Finger4']]
    f = lambda a, b: (lambda x, y: np.stack([x, y, np.cross(x, y)], 1))(a / np.linalg.norm(a), (lambda z: z / np.linalg.norm(z))(b - a * (a @ b) / (a @ a)))
    a0 = f(a, b); n0 = np.cross(a, b) * (1 if k == 'L' else -1)      # palm normal at rest
    side = np.cross(palm, fwd) * (1 if k == 'L' else -1); return f(np.array(fwd, float), side) @ a0.T
m2m_hand = {k: hand_frame(k, (-sg * .45, -1, .1), (-sg * .5, 0, .87)) for k, sg in (('L', 1), ('R', -1))}
put('carry_idle', carry(idle.copy()), True, 'Rocketbox idle, arms authored')
c = rocket(sk, 'm_walk_neutral_02'); v = inplace(c); c.close(4); put('carry_walk', carry(c), True, 'Rocketbox m_walk_neutral_02, arms authored', v)

# scared run: hunched, hands over the head
c = rocket(sk, 'm_run_fast_02'); v = inplace(c); c.close(3); c.local_turn('Spine1', (1, 0, 0), 14); X = c.fk(); h = X[:, c.i('Head')]
for k, sg in (('L', 1), ('R', -1)): c.ik((k + '_UpperArm', k + '_Forearm', k + '_Hand'), h + [sg * .13, .02, .13], (sg * 1, -.5, -.1))
for k, sg in (('L', 1), ('R', -1)): c.set_world(k + '_Hand', hand_frame(k, (-sg * .8, .5, .35), (-sg * .4, 0, -1)))
put('scared_run', c, True, 'Rocketbox m_run_fast_02, upper body authored', v)
c = xy0(m2m(sk, 'shovel-dig')); c.ground('clip'); put('work_dig', c.close(8), True, 'mesh2motion shovel-dig')

ORDER = 'idle idle_look walk run sprint jump_start fall land crouch_idle crouch_walk punch_l punch_r kick block hit knockdown getup drive ride sit_ground sit_chair talk_a talk_b wave point carry_idle carry_walk pickup photo cheer scared_run work_dig'.split()
assert sorted(ORDER) == sorted(clips), set(ORDER) ^ set(clips)
only_ = os.environ.get('ONLY'); studio(230, 250, 4); os.makedirs(f'{OUT}/strips', exist_ok=True)
dg = bpy.context.evaluated_depsgraph_get()
def zmin(f):
    s.frame_set(f); e = mesh.evaluated_get(bpy.context.evaluated_depsgraph_get()); co = np.empty(len(e.data.vertices) * 3); e.data.vertices.foreach_get('co', co); return co.reshape(-1, 3)[:, 2].min()
for n in ORDER:
    c = clips[n]; a = write_action(arm, sk, c, n)
    # lying and floor-sitting poses: rest the actual skin/cloth on the ground
    if n in ('sit_ground', 'knockdown', 'getup'):
        z = np.array([zmin(f) for f in range(c.n)]); 
        lift = np.full(c.n, -z.min()) if n == 'sit_ground' else np.maximum(0, -z)
        c.P[:, 2] += np.convolve(np.pad(lift, 2, 'edge'), np.ones(5) / 5, 'valid'); bpy.data.actions.remove(a); a = write_action(arm, sk, c, n)
    X = c.fk(); meta[n]['hip_height'] = round(float(c.P[0, 2]), 3)
    print('@@', n, meta[n], 'loop err %.4f' % np.abs(c.locals()[0] - c.locals()[-1]).max() if meta[n]['loop'] else '', flush=True)
    if only_ and n not in only_.split(','): continue
    for k in range(4):
        f = int(round(k * (c.n - 1) / (4 if meta[n]['loop'] else 3))); s.frame_set(f); shot(f'{OUT}/strips/{n}_{k}.png', yaw=40, target=(0, 0, .8), dist=4.0, lens=52)
json.dump({n: meta[n] for n in ORDER}, open(f'{OUT}/clips.json', 'w'), indent=1)
for o in list(bpy.data.objects):
    if o is not arm: bpy.data.objects.remove(o)
arm.animation_data.action = None; bpy.ops.wm.save_as_mainfile(filepath=f'{OUT}/anims.blend')
