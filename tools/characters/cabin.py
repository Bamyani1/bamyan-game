"""Getting into vehicles and out of them, made by Kimodo (NVIDIA): it is told where feet, hands and hips are at a few moments, as the door, the sill and the seat want it, and finds the way between them.
python cabin.py <folder with kimodo> <folder of the model> <texts.npz, see kimodo.py> <folder for the movements> [--seeds 0,1,2,3] [in_low out_low ...]    asks for them, half a minute for four tries
python cabin.py --pack <folder of the movements>    puts the tries of USED on our skeleton and writes cabin.bin and cabin.json in public/assets/characters, which src/actors/ways.ts reads
All places are in the space of the vehicle, metres: x to its left, y up, z ahead. He uses the left door; the game turns everything over for the right one."""
import json, math, os, sys
import made as makers
from made import *
FAR = 1 / 0.898   # their figure is so much larger than ours
SOLE = 0.035      # and its ankle is so much lower
HIP, SWING = 0.857, 1.12   # height of the hips of who stands; how far a door opens, radians
TEXT = dict(into='A person opens a car door, sits down sideways into the seat and pulls the legs in.', climb='A person climbs up into the cab of a truck, holding on with both hands, and sits down.',
            outof='A person sitting in the driver seat of a car pushes the door open with the left hand, puts the left foot on the ground, leans out and stands up.')

def car(hip, left, right, side, sill, roof, belt=0, door=None, gap=None, stand=None, grab=None, step=0.):
    """hip, left, right: hips and ankles of who sits there. side: how far out the edge is he steps over. door: its rear edge and its hinge, lengthways. gap: where he goes through if there is none. step: height of a step he climbs."""
    at = [stand or side + 0.5, 0, min(door[0] - 0.12, hip[2] - 0.2) if door else gap]
    return dict(F=np.array(hip), L=np.array(left) - [0, SOLE, 0], R=np.array(right) - [0, SOLE, 0], side=side, sill=sill, roof=roof, belt=belt, door=door, mid=gap if gap is not None else sum(door) / 2, at=np.array(at, float), grab=grab, step=step)
CARS = dict(
    low=car((.36, .372, .12), (.493, .347, .527), (.141, .347, .506), .9, .28, 1.255, .855, (-.19, .8)),
    mid=car((.36, .662, -.06), (.492, .447, .347), (.14, .447, .326), .95, .47, 1.64, 1.176, (-.19, .93)),
    van=car((.38, .802, 1.), (.512, .397, 1.407), (.16, .397, 1.386), .838, .7, 1.715, 1.176, (.84, 1.93)),
    bus=car((.5, .902, 1.94), (.632, .687, 2.347), (.28, .687, 2.326), 1.075, .95, 2.18, 1.365, (1.96, 2.85), step=.45),
    truck=car((.55, 1.65, 2.35), (.682, 1.287, 2.757), (.33, 1.287, 2.736), 1.3, 1.53, 2.8, 2.2, (2., 2.98), step=.8),
    slide=car((.4, .817, 0), (.549, .397, .477), (.235, .397, .372), .838, .31, 1.74, gap=.163, grab=(.808, 1.3, .72)),
    zarang=car((0, .572, .35), (.132, .307, .757), (-.22, .307, .736), .6, .21, 1.54, gap=.56, stand=1.15, grab=(.55, 1.3, .72)),
    buggy=car((.3, .532, -.14), (.432, .452, .267), (.079, .452, .246), .6, .6, 1.78, gap=0, stand=1.05, grab=(.52, 1.45, .16)),
    tractor=car((0, 1.22, -.75), (.132, .762, -.343), (-.22, .762, -.364), .5, .6, 2.32, gap=.12, stand=1.35, grab=(.24, 1.36, .06), step=.6),
    roller=car((0, 1.27, -.12), (.132, .917, .287), (-.22, .917, .266), .92, .82, 2.55, gap=.24, stand=1.45, grab=(.86, 1.62, .6), step=.82),
)
USED = dict(in_low=0, out_low=1, in_mid=3, out_mid=1, in_van=2, out_van=1, in_bus=1, out_bus=0, in_truck=3, out_truck=0, in_slide=2, out_slide=0, in_zarang=2, out_zarang=3, in_buggy=2, out_buggy=3,
    in_tractor=3, out_tractor=1, in_roller=3, out_roller=1)   # the best try of each
Y = lambda a: rot('y', a)

class Scene:
    """What he is told of one way in or out: `key(moments, hips, facing, ...)` with the feet as (place, facing, sole tipped up) and the hands as (place, where the fingers point)."""
    def __init__(s, sk, stand, sit, c, start):
        s.sk, s.N, s.base, s.c, s.K = sk, list(sk.bone_order_names), dict(stand=stand, sit=sit), c, []; s.o = np.array([start[0], 0, start[2]])
    def key(s, when, hips, yaw, how='stand', **ends):
        import torch; from kimodo.constraints import EndEffectorConstraintSet as Ends; P, R = s.base[how]; P, R = P @ Y(yaw).T + (np.asarray(hips, float) - s.o) * FAR, Y(yaw) @ R; names = []; at = lambda p: (np.asarray(p, float) - s.o) * FAR; P0, R0 = s.base['stand']
        for k, (p, *how_) in ends.items():
            if isinstance(how_[-1], str): how_ = how_[:-1]
            side, foot = ('Left', 'Right')[k[0] == 'R'], k[1] == 'F'; i, e = s.N.index(side + ('Foot' if foot else 'Hand')), s.N.index(side + ('ToeBase' if foot else 'HandMiddleEnd')); names.append(s.N[i])
            if foot: d = P0[e] - P0[i]; A = Y(how_[0]) @ rot('x', -how_[1]) @ Y(-math.atan2(d[0], d[2])); P[i] = at(p); P[e] = P[i] + A @ d; R[i] = A @ R0[i]
            else: f = unit(np.array(how_[0], float)); d = P[e] - P[i]; far = np.linalg.norm(d); R[i] = between(d / far, f) @ R[i]; P[i] = at(p) - f * far * 0.45; P[e] = P[i] + f * far
        T = lambda a: torch.tensor(np.asarray(a), dtype=torch.float32)
        for f in when if isinstance(when, (tuple, range)) else (when,): s.K.append(Ends(s.sk, torch.tensor([f]), T(P)[None], T(R)[None], None, joint_names=names))
    def over(s, P, N, back):
        """Each foot goes over the sill: from a first try without it he learns where his hips are when it crosses, and is told to lift it there. `back`: on the way out."""
        P = P.astype(float) / FAR + s.o; c, i = s.c, {n: k for k, n in enumerate(N)}; line = c['side'] - .03
        for f in ('Left', 'Right'):
            x = P[:, i[f + 'Foot'], 0]; at = [k for k in range(1, len(x)) if (x[k] - line) * (x[k - 1] - line) < 0]; k = at[0 if back else -1]; p, q, d = P[k, i[f + 'Foot']], P[k, i[f + 'ToeBase']] - P[k, i[f + 'Foot']], P[k, i['LeftLeg']] - P[k, i['RightLeg']]
            s.key(k, P[k, 0], math.atan2(-d[2], d[0]), **{f[0] + 'F': ((c['side'], max(p[1], c['sill'] + GROUND + .02), p[2]), math.atan2(q[0], q[2]), .3)})
    def edge(s, open_, k=1., low=0.):
        """The rear edge of the door, as far open; `k`: that part of the way from the hinge, `low`: so far under the window."""
        c = s.c; a = open_ * open_ * (3 - 2 * open_) * SWING; l = (c['door'][1] - c['door'][0]) * k; return np.array([c['side'] - .03 + math.sin(a) * l, min(c['belt'] + .04, 1.3) - low, c['door'][1] - math.cos(a) * l])
    @property
    def pull(s): return min(1.3, s.c['belt'] + .04) - (s.c['belt'] - .15 if s.c['belt'] < 2 else 1.95)   # the handle inside, under the window; that of a truck is over his knees

GROUND = 0.0625; SIT = dict(L=(.1, .2), R=(0, .2)); TIGHT = (-.8, 0, .6)
def into(s):
    c = s.c; F, at, e, mid = c['F'], c['at'], c['side'], c['mid']; q = -math.pi / 2; foot = lambda x, y, z, a: ((x, y, z), a, 0); L, R = (c['L'], *SIT['L']), (c['R'], *SIT['R']); L0, R0 = foot(at[0], GROUND, at[2] + .1, q + .15), foot(at[0], GROUND, at[2] - .1, q - .15)
    here = lambda x, y, z: (at[0] + x, HIP + y, at[2] + z); s.key((0, 1), here(0, 0, 0), q, LF=L0, RF=R0); t = 17
    if c['door']:
        s.key(6, here(-.03, 0, 0), q, LF=L0, RF=R0, LH=((e + .05, min(c['belt'] - .1, 1.45), c['door'][0] + .16), (-1, 0, .3), 'handle'))
        s.key(12, here(.02, 0, .02), q + .15, RF=R0, LH=(s.edge(.5) + [0, 0, -.04], (-.4, 0, .9), 'handle')); s.key(17, here(0, 0, .08), q + .35, RF=R0, LH=(s.edge(1) + [0, 0, -.06], TIGHT, 'edge')); hold = dict(LH=(s.edge(1) + [-.02, 0, -.05], TIGHT, 'edge'))
    else: hold = dict(LH=(c['grab'], (-.5, .5, .5), 'edge')); t = 3; s.key(8, here(-.08, 0, .02), q + .1, RF=R0, **hold)
    if c['step']:
        near = foot(e + .32, GROUND, mid - .2, q + .2); step = foot(e + (.05 if c['door'] else -.08), GROUND + c['step'], mid - .06, q); post = dict(RH=((e + .06, min(c['belt'] + .1, c['roof'] - .5), c['door'][0] - .02), (-.3, .9, 0), 'post')) if c['door'] else {}; up = GROUND + c['step'] + .74
        s.key((t + 9, t + 11), (e + .36, HIP - .04, mid - .3), q + .3, RF=near, LF=step, **hold, **post); s.key((t + 23, t + 25), (e + .14, max(up, F[1] - .1), mid - .14), q + .45, LF=step, **hold, **post)
        s.key(t + 37, (e - .22, max(up, F[1] + .2), (F[2] + mid) / 2), q + 1.1, LF=step, RF=R, **hold); t += 46; s.key(t, F, -.14, 'sit', RF=R)
    else:
        out = lambda a: foot(e + .28, GROUND, mid - .2, q + a); s.key((t + 8, t + 12), (e + .22, HIP - .05, at[2] + .24 if c['door'] else mid - .1), q + .6, LF=out(.7), **hold)
        s.key(t + 24, (e - .24, F[1] + .2, F[2] + .02 if c['door'] else (F[2] + mid) / 2), q + 1.05, LF=out(.8), RF=R, **hold); t += 33; s.key((t, t + 1), F, -.14, 'sit', LF=out(.85), RF=R)
    if c['door']: s.key(t + 8, F + [.03, 0, 0], .1, 'sit', RF=R, LH=(s.edge(1, .72, s.pull) + [-.08, 0, 0], (.7, 0, .6), 'inner')); s.key((t + 16, t + 17), F, 0, 'sit', LF=L, RF=R, LH=(s.edge(0, .66, s.pull) + [-.1, 0, 0], (.3, 0, .95), 'inner'))
    else: s.key((t + 15, t + 17), F, 0, 'sit', LF=L, RF=R)
    wheel = {k + 'H': (F + [x, .32, .42], (0, .5, .85), 'wheel') for k, x in (('L', .17), ('R', -.17))}; s.key((t + 27, t + 30, t + 33), F, 0, 'sit', LF=L, RF=R, **wheel); return t + 34
def outof(s):
    c = s.c; F, at, e, mid = c['F'], c['at'], c['side'], c['mid']; q = .8; foot = lambda x, y, z, a: ((x, y, z), a, 0); L, R = (c['L'], *SIT['L']), (c['R'], *SIT['R']); w = np.array([math.cos(q), 0, -math.sin(q)]) * .1; g = np.array([0, GROUND, 0]); L1, R1 = (at + w + g, q + .15, 0), (at - w + g, q - .15, 0); stand = at + [0, HIP, 0]
    s.key((0, 2), F, 0, 'sit', LF=L, RF=R); t = 15
    if c['door']: s.key(6, F, .1, 'sit', LF=L, RF=R, LH=(s.edge(0, .66, s.pull) + [-.1, 0, 0], (.3, 0, .95), 'inner')); s.key(15, F + [.03, 0, 0], .4, 'sit', RF=R, LH=(s.edge(1, .66, s.pull) + [-.1, 0, 0], (.7, 0, .7), 'inner')); hold = dict(LH=(s.edge(1) + [-.04, 0, -.05], (.2, .4, .9), 'edge'))
    else: hold = dict(LH=(c['grab'], (-.3, .8, .5), 'edge')); t = 6; s.key(6, F + [.02, 0, 0], .2, 'sit', RF=R)
    if c['step']:
        step = foot(e + (.05 if c['door'] else -.08), GROUND + c['step'], mid - .06, 1.35); post = dict(RH=((e + .06, min(c['belt'] + .1, c['roof'] - .5), c['door'][0] - .02), (-.3, .9, 0), 'post')) if c['door'] else {}; up = GROUND + c['step'] + .7
        s.key((t + 13, t + 15), (e - .22, max(up, F[1] + .14), (F[2] + mid) / 2), 1.2, LF=step, RF=(c['R'], .5, .1), **hold); s.key((t + 25, t + 27), (e + .16, up, mid - .12), 1.75, LF=step, **hold, **post)
        s.key((t + 39, t + 41), (e + .36, HIP - .06, mid - .28), 1.7, RF=foot(e + .3, GROUND, mid - .3, 1.6), LF=step); t += 57
    else:
        out = foot(e + .26, GROUND, F[2] + .12 if c['door'] else mid, 1.1); s.key((t + 8, t + 11), F + [.08, 0, .03], .8, 'sit', LF=out, RF=(c['R'], .1, .2), **hold); s.key((t + 25, t + 26), (e + .1, HIP - .12, F[2] + .02 if c['door'] else mid - .08), 1.15, LF=out, **hold); t += 43
    if c['door']: s.key(t - 4, stand, q + .1, LF=L1, RH=(s.edge(1) + [-.03, 0, -.05], (.4, 0, .9), 'push')); s.key(t + 5, stand, q - .1, LF=L1, RF=R1, RH=(s.edge(0) + [.05, 0, 0], (-.7, 0, .7), 'push'))
    s.key((t + 14, t + 17), stand, q, LF=L1, RF=R1); return t + 18

def ask(code, model, texts, out, names, seeds):
    import torch, kimodo as K; K.TEXT.update(TEXT); M = K.load(code, model, texts); torch.set_num_threads(3)
    def still(text, n, k):
        """A pose to start from: how their own figure stands, or sits."""
        torch.manual_seed(0); o = M([TEXT[text]], [n], 25, constraint_lst=[], cfg_weight=[2., 2.], return_numpy=True, post_processing=True, progress_bar=lambda x: x); nm = list(M.output_skeleton.bone_order_names); i = [nm.index(b) for b in M.skeleton.bone_order_names]
        P, R = o['posed_joints'][0, k][i].astype(float), o['global_rot_mats'][0, k][i].astype(float); d = P[M.skeleton.bone_order_names.index('LeftLeg')] - P[M.skeleton.bone_order_names.index('RightLeg')]; Q = Y(math.atan2(d[2], d[0])); return (P - P[0]) @ Q.T, Q @ R
    stand, sit = still('into', 60, 0), still('outof', 140, 0)
    for n in names:
        way, c = n.split('_'); c = CARS[c]; s = Scene(M.skeleton, stand, sit, c, c['at'] if way == 'in' else c['F']); long = (into if way == 'in' else outof)(s); text = 'outof' if way == 'out' else 'climb' if c['step'] else 'into'
        nm = list(M.output_skeleton.bone_order_names)
        def go(L): torch.manual_seed(L[0] + 100); return M([TEXT[text]] * len(L), [long] * len(L), 25, constraint_lst=[s.K] * len(L), cfg_weight=[2., 2.], return_numpy=True, post_processing=True, first_heading_angle=torch.full((len(L),), -math.pi / 2 if way == 'in' else 0.), progress_bar=lambda x: x)
        s.over(go(seeds[:1])['posed_joints'][0], nm, way == 'out')
        for i in range(0, len(seeds), 4):
            L = seeds[i:i + 4]; o = go(L)
            for k, x in enumerate(L): np.savez(f'{out}/{n}_{x}.npz', R=o['global_rot_mats'][k].astype('f4'), P=o['posed_joints'][k].astype('f4'), o=s.o, names=np.array(nm))
        print(n, long, 'moments', flush=True)

class Plan(Scene):
    """Only writes down what he is told: which part of the vehicle hips and feet belong to at that moment (0 where he stands, 1 the doorway, 2 the seat) and what the hands hold."""
    def __init__(s, c): s.c = c; s.where = dict(hips=[], L=[], R=[]); s.holds = []
    def key(s, when, hips, yaw, how='stand', **ends):
        c = s.c; f = list(when) if isinstance(when, tuple) else [when]; hips = np.asarray(hips, float); far = lambda p: np.linalg.norm((np.asarray(p, float) - c['at'])[[0, 2]]); s.where['hips'] += [(i, 2 if np.linalg.norm(hips - c['F']) < 0.12 else 0 if far(hips) < 0.15 else 1) for i in f]
        for k, v in ends.items():
            if k[1] == 'F': s.where[k[0]] += [(i, 2 if np.allclose(v[0], c[k[0]]) else 0 if far(v[0]) < 0.13 else 1) for i in f]
            else: s.holds += [(k[0], v[-1], i) for i in f]
def shares(path, keys):
    """How much of him belongs to the doorway and how much to the seat: between two moments he was told of it goes over as far as he has got on his way."""
    n = len(path); gone = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(path, axis=0), axis=1))]); W = np.zeros((n, 3)); W[:keys[0][0], keys[0][1]] = 1; W[keys[-1][0]:, keys[-1][1]] = 1
    for (a, p), (b, q) in zip(keys, keys[1:]): x = soft((gone[a:b] - gone[a]) / max(1e-6, gone[b] - gone[a])); W[a:b] = 0; W[a:b, p] += 1 - x; W[a:b, q] += x
    return W[:, 1:]
SEATED = 0.57   # height of the hips over the place of the figure when he sits
def pack(folder):
    sk = Skeleton(); rest = np.load(makers.STORE); nm = rest['bones'].tolist(); R0 = np.broadcast_to(np.eye(3), (len(nm), 3, 3)).copy(); body, ways, info = [], [], dict(cars={}, clips=[]); r3 = lambda a: [round(float(x), 3) for x in a]
    for b, a in TILT.items(): R0[nm.index(b)] = rot('x', -np.radians(a))
    for k, c in CARS.items():
        if 'in_' + k in USED: info['cars'][k] = dict(hip=r3(c['F']), feet=[r3(c[s] + [0, SOLE, 0]) for s in 'LR'], side=c['side'], sill=c['sill'], mid=round(c['mid'], 3), at=r3(c['at']), door=bool(c['door']))
    for n, best in USED.items():
        way, k = n.split('_'); c = CARS[k]; d = np.load(f'{folder}/{n}_{best}.npz'); names = d['names'].tolist(); at = [names.index(x) for x in nm]; P = d['P'].astype(float); lift = [0, SOLE, 0]
        R, hip, size = retarget(sk, dict(names=nm, R=d['R'][:, at].astype(float), P=P[:, at], R0=R0, p0=rest['rest'].astype(float)), SOMA); hip = P[:, 0] / FAR + d['o']; feet = [P[:, names.index(s + 'Foot')] / FAR + d['o'] + lift for s in ('Left', 'Right')]
        yaw = facing(sk, R, hip); end = {'in': 0, 'out': 0.8}[way]; yaw -= 2 * np.pi * np.round((yaw[-1] - end) / 2 / np.pi); u = soft(np.linspace(0, 1, len(R)) * 1.4 - 0.4); yaw += (end - yaw[-1]) * u + ((-np.pi / 2 if way == 'in' else 0) - yaw[0]) * (1 - soft(np.linspace(0, 1, len(R)) * 2.5))
        plan = Plan(c); assert (into if way == 'in' else outof)(plan) == len(R)
        w = [shares(p, plan.where[s]) for s, p in (('hips', hip), ('L', feet[0]), ('R', feet[1]))]; sits = -1 if way == 'in' else 0
        hip, *feet = (p + (seat - p[sits]) * x[:, 1:] for p, x, seat in zip((hip, *feet), w, (c['F'], c['L'] + lift, c['R'] + lift)))   # just into the seat
        X = sk.fk(R, hip); low = np.zeros(len(hip))   # our legs are a little shorter: over a foot that stands the hips come down until it is reached
        for S, f in zip('LR', feet): d = X[:, I[S + '_Thigh']] - f; far = np.hypot(d[:, 0], d[:, 2]); still = np.linalg.norm(np.gradient(f, axis=0), axis=1) < 0.012; low = np.maximum(low, still * np.clip(d[:, 1] - np.sqrt(np.maximum(0.01, (0.99 * sk.leg) ** 2 - far ** 2)), 0, 0.12))
        low = np.array([low[max(0, i - 3):i + 4].max() for i in range(len(low))]); hip[:, 1] -= np.convolve(np.pad(low, 4, 'edge'), np.hanning(11)[1:-1] / 5, 'valid')
        q = even(m2q(local(sk, R, yaw))); high = hip[:, 1] - (c['F'][1] - SEATED) * w[0][:, 1] - sk.p0[0, 1]; X = sk.fk(R, hip)
        body.append(np.concatenate([[len(q), len(BODY)], np.concatenate([(q.reshape(len(q), -1) * 32767).round(), np.stack([0 * high, high, 0 * high], 1) * 1e4], 1).round().ravel()])); top = X[:, I['Head']] + [0, .19, 0]
        ways.append(np.concatenate([hip, yaw[:, None], *feet, *w, top[:, :2]], 1) * 8000)
        info['clips'].append(dict(name=n, holds=[[s, h, min(t), max(t)] for (s, h) in dict.fromkeys(x[:2] for x in plan.holds) for t in [[x[2] for x in plan.holds if x[:2] == (s, h)]]])); far = max(np.abs(np.linalg.norm(X[:, I[s + '_Thigh']] - f, axis=1)).max() for s, f in zip('LR', feet))
        print(f'{n:12s} {len(q)} moments, legs stretched to {far / sk.leg:.2f}, hips lowered by {low.max() * 100:.0f} cm')
    np.concatenate(body + [w.round().ravel() for w in ways]).astype('<i2').tofile(f'{HERE}/../../public/assets/characters/cabin.bin'); json.dump(info, open(f'{HERE}/../../public/assets/characters/cabin.json', 'w'), separators=(',', ':'))

if __name__ == '__main__':
    A = sys.argv[1:]
    if A[0] == '--pack': pack(A[1]); sys.exit()
    seeds = [int(x) for x in A.pop(A.index('--seeds') + 1).split(',')] if '--seeds' in A else [0, 1, 2, 3]; A = [a for a in A if a != '--seeds']
    ask(*A[:4], A[4:] or [f'{w}_{c}' for c in CARS for w in ('in', 'out')], seeds)
