"""Hands on things: picks up, takes from a table or a shelf, lifts and sets down a load, sits down and gets up, carries, digs. Writes hands.bin and hands.json for src/ajian/hands.ts.
Needs our own poses as numbers: node tools/qa/hands.mjs <folder> --dump idle,sit_chair,carry_idle, then OURS=<folder> python hands.py"""
from base import *
import hashlib, pickle
from multiprocessing import get_context
OURS = os.environ.get('OURS', '/tmp/ajian/w3/ours'); CACHE = os.environ.get('CACHE')
LE, RI = [I['L_Foot'], I['L_Toe0']], [I['R_Foot'], I['R_Toe0']]; FLAT = np.arctan2(sk.p0[LE[0], 1] - sk.p0[LE[1], 1], np.linalg.norm((sk.p0[LE[1]] - sk.p0[LE[0]])[[0, 2]]))

def one(j): return make(j[0], **dict(j[1]))
def ask(jobs):
    """Each from a process of its own: their generator holds one family of movements at a time."""
    key = f'{CACHE}/' + hashlib.md5(repr(jobs).encode()).hexdigest() if CACHE else ''
    if key and os.path.exists(key): return pickle.load(open(key, 'rb'))
    with get_context('fork').Pool(3, maxtasksperchild=1) as p: out = p.map(one, jobs, 1)
    if key: pickle.dump(out, open(key, 'wb'))
    return out
def ours(n):
    d = json.load(open(f'{OURS}/{n}.json')); R = q2m(unit(np.array(d['q']).reshape(d['n'], len(BODY), 4))); hip = np.array(d['p']).reshape(-1, 3) + sk.p0[0]
    for i in range(1, len(BODY)): R[:, i] = R[:, sk.par[i]] @ R[:, i]
    return R, hip
def ease(x): x = np.clip(x, 0, 1); return x * x * (3 - 2 * x)
def mix(A, B, w): a, b = m2q(A), m2q(B); b = b * np.where((a * b).sum(-1, keepdims=True) < 0, -1, 1); w = np.reshape(w, (-1, 1, 1)); return q2m(unit(a * (1 - w) + b * w))
IDLE = tuple(x[:1].copy() for x in ours('idle')); SEAT = tuple(x[:1].copy() for x in ours('sit_chair')); AT = lambda P, b: sk.fk(*P)[0, I[b]]
def joined(R, hip, A=None, a=0, B=None, b=0, arms=True):
    """Begins in the pose A and ends in B, over so many rows."""
    n = np.arange(len(R)); keep = R.copy()
    for P, w in ((A, 1 - ease(n / a) if A else 0), (B, ease((n - len(R) + 1 + b) / b) if B else 0)):
        if P: R = mix(R, np.repeat(P[0], len(R), 0), w); hip = hip + (P[1] - hip) * w[:, None]
    return R, hip
def stands(R, hip, like=IDLE, then=None, when=dict(L=(.3, .62), R=(.02, .3)), shift=dict(L=(0, 0), R=(0, 0))):
    """Both feet where our people have them in `like`, nothing slides; with `then` each goes over by one small step at its time, seconds. Of theirs only the heel stays that comes up."""
    X = sk.fk(R, hip); worst = 0; T0 = np.arange(len(R)) / FPS
    for s, (f, t) in dict(L=LE, R=RI).items():
        u = (T0 - when[s][0]) / (when[s][1] - when[s][0]); w = ease(u) if then else 0 * u; F = [mix(np.repeat(like[0][:, [b]], len(R), 0), np.repeat((then or like)[0][:, [b]], len(R), 0), w)[:, 0] for b in (f, t)]; Y = [AT(like, BODY[b]) + (AT(then or like, BODY[b]) - AT(like, BODY[b])) * w[:, None] for b in (f, t)]; rise = .05 * np.sin(np.pi * np.clip(u, 0, 1)) * (then is not None)
        v = X[:, t] - X[:, f]; up = soft(np.clip(np.arctan2(-v[:, 1], np.hypot(v[:, 0], v[:, 2])) - FLAT, 0, .9), 1.5); d = Y[1] - Y[0]; h = unit(np.mean(d, 0) * [1, 0, 1]); ax = np.array([h[2], 0, -h[0]]); c, n = np.cos(up)[:, None, None], np.sin(up)[:, None, None]; k = np.array([[0, -ax[2], ax[1]], [ax[2], 0, -ax[0]], [-ax[1], ax[0], 0]]); T = np.eye(3) + n * k + (1 - c) * (k @ k)
        R[:, f] = T @ F[0]; R[:, t] = F[1]; goal = Y[1] + np.array([shift[s][0], 0, shift[s][1]]) - np.einsum('fij,fj->fi', T, d); goal[:, 1] += rise; solve(sk, R, hip, s, goal); worst = max(worst, np.abs(sk.fk(R, hip)[:, f] - goal).max())
    if worst > .015: print(f'   a leg is {worst * 100:.1f} cm too short')
    return R, hip
def here(R, hip, row=0, like=IDLE):
    """Moved so that the balls of their feet are around the place of ours, half way: they stand with the hips further ahead over them."""
    X, Y = sk.fk(R, hip)[row], sk.fk(*like)[0]; d = (Y[LE[1]] + Y[RI[1]] - X[LE[1]] - X[RI[1]]) / 2; d[:2] = 0; d /= 2; return hip + d, d
def seat(R): return np.round(np.degrees(np.arctan2(*(lambda v: (v[:, 2], v[:, 1]))(sk.fk(R, np.zeros((len(R), 3)))[:, I['Neck']]))))
def table(R, hip, hands):
    """Every tenth of a second: height of the hands, how far ahead, height of the hips, as in look/loads.ts."""
    X = sk.fk(R, hip); H = np.mean([X[:, I[s + '_Hand']] for s in hands], 0); return [[round(float(x), 3) for x in (H[f, 1], H[f, 2], hip[f, 1])] for f in range(0, len(R), 3)]
def falls(T, low, two):
    """The heights fall all the way to the row `low` and only rise after it, else the seeking in them would stop early."""
    for i in range(low - 1, -1, -1): T[i][0] = max(T[i][0], T[i + 1][0] + .001); T[i][2] = max(T[i][2], T[i + 1][2] + .001)
    for i in range(low + 1, len(T)): T[i][0] = max(T[i][0], T[i - 1][0] + .001); T[i][2] = max(T[i][2], T[i - 1][2] + .001)
    return T
def evs(d): return {a: b * FPS for a, b in d['events']}
clips = {}
def put(name, R, hip, **more): clips[name] = dict(R=R, hip=hip, **more); look('hands_' + name, R, hip)

# one hand: down to it, up with it ------------------------------------------------------------------------------------------
HIGH = [0., .1, .2, .3, .4, .5, .6, .7, .8, .95, 1.1, 1.3]; OTHER = dict(R=dict(seed=733, stagger=.033), L=dict(seed=412, stagger=-.02, hip_hinge=.7))
def grab(h, s, pace, action='lift', x=.13, z=.45): return ('@pickup', tuple(sorted(dict(height=max(0., h / K - .02), x=(x if s == 'R' else -x) / K, z=z / K, hand='right' if s == 'R' else 'left', pace=pace, before=.372, after=.447, urgency=1. if pace > 1.3 else .3, step='still', action=action, **OTHER[s]).items())))
def taken(d, s, start, down, whole, end=.45, z=None):
    """`down`: the second of the touch. `end`: seconds over which it goes back into our standing."""
    R, hip, t = body(d); e = evs(d); miss = reach(R, hip, s, wrist(t, s)); hip, by = here(R, hip); top = min(len(R) - 1, e['回稳']); R, hip = timed(R, hip, [(start, 0), (e['拾起'], down), (e['回收'], down + (e['回收'] - e['拾起']) / FPS), (top, whole)])
    R, hip = joined(R, hip, IDLE, min(8, int(down * FPS * .6)), IDLE, int(end * FPS)); R, hip = stands(R, hip); X = sk.fk(R, hip); f = round(down * FPS); print(f'   {s} touch {down:.2f} s wrist {X[f, I[s + "_Hand"]].round(2)} hips {hip[f].round(2)} lean {seat(R)[f]} miss {miss.max():.3f} speed down {(e["拾起"] - start) / FPS / down:.2f} up {(top - e["拾起"]) / FPS / (whole - down):.2f}'); return R, hip
def far(R, hip, s, t): return round(float(sk.fk(R, hip)[round(t * FPS), I[s + '_Hand'], 2]), 3)
SIDES = ['R', 'L']; g = ask([grab(.1, 'R', 1.45, 'stow'), grab(.8, 'R', 1.2, 'stow'), *(grab(h, s, 1.45) for h in HIGH for s in SIDES)])
print('pickup'); R, hip = taken(g[0], 'R', 11, .5, 43 / FPS, .4); put('pickup', R, hip, moment=.5, hand='R')
print('pickup with the arms alone'); R, hip = taken(g[1], 'R', 10, .5, 43 / FPS, .4); put('aj_reach', R, hip, moment=.5, hand='R')
for i, h in enumerate(HIGH):
    for s, d in zip(SIDES, g[2 + 2 * i:]):
        e = evs(d); down = float(np.interp(h, [0, .2, .6], [.6, .56, .42])); print('take', h); R, hip = taken(d, s, e['拾起'] - down * FPS * 1.25, down, down + (e['回稳'] - e['拾起']) / FPS / 1.3, .35); put(f'aj_take{round(h * 100)}{s.lower()}', R, hip, moment=down, hand=s, high=h, far=far(R, hip, s, down))

# a load: up with it, down with it; to a low one he steps 5 cm nearer than their hands reach, as palms lie under it ------------------------------------------------------------------------------------------
B = dict(turn=0., inbound=0., approach_turn=0., walk_off=0., leave_turn=0., destination=0., room='simple', departure=None, put_inset=0., take_inset=0., load=.5)
up, dn, way, sit, rise, dig = ask([('freight/HandsAcross14', tuple({**B, 'height': 0., 'finish': 'hold', 'travel': 0.}.items())), ('freight/HandsAcross14', tuple({**B, 'height': -1., 'finish': 'put', 'travel': 0.}.items())), ('freight/HandsAcross14', tuple({**B, 'height': -1., 'finish': 'hold', 'travel': 4.2}.items())), ('sit/Short', tuple(dict(height=.49, end='sit', wait=.94, hands='thighs').items())), ('sit/Short', tuple(dict(height=.49, start='sit', wait=.94, hands='thighs').items())), ('@shovel', (('cycles', 3), ('handle', 1.11)))])
WIDE = dict(L=(.03, .03), R=(-.06, -.01)); SEAT, RISE = tuple(x[-1:].copy() for x in ours('to_chair')), tuple(x[:1].copy() for x in ours('from_chair'))
def report(n, R, hip, at): X = sk.fk(R, hip); f = round(at * FPS); print(f'{n}: {len(R)} rows, at {at} hands {X[f, I["L_Hand"]].round(2)} {X[f, I["R_Hand"]].round(2)} hips {hip[f].round(2)} lean {seat(R)[f]}')
def both(R, hip, t, low, w=None, wide=.2):
    """Hands 40 cm apart as on our crates, at the bottom as low as the under edge of a box, at the top where they carry it."""
    L, Q = wrist(t, 'L'), wrist(t, 'R'); y = (L[:, 1] + Q[:, 1]) / 2; low_ = 1 - ease((y - y.min()) / .5); d = (low - y.min()) * low_ + .12 * ease((y - .45) / .45); mid = (L[:, 0] + Q[:, 0]) / 2
    return max(reach(R, hip, s, np.stack([mid + (wide if s == 'L' else -wide), P[:, 1] + d, P[:, 2] + .06 + .05 * (1 - ease((y - .4) / .5))], 1), w).max() for s, P in (('L', L), ('R', Q)))
R, hip, t = body(up); short = both(R, hip, t, .05, ease((np.arange(len(R)) / FPS - .75) / .4)); hip, _ = here(R, hip, 20); R, hip = timed(R, hip, [(22, 0), (39, 1.0), (44, 1.18), (62, 1.95), (70, 2.13)]); R, hip = joined(R, hip, IDLE, 8); R, hip = stands(R, hip, shift=WIDE); put('lift', R, hip, moment=1., hand='both', rows=[[a, round(b - .05 * float(np.clip((.4 - a) / .2, 0, 1)), 3), c] for a, b, c in falls(table(R, hip, 'LR'), 10, True)]); report('lift', R, hip, 1.); report('lift', R, hip, 1.95); print('   short', round(short, 3))
R, hip, t = body(dn); short = both(R, hip, t, .06, 1 - ease((np.arange(len(R)) / FPS - 1.79) / .4)); hip, _ = here(R, hip, 60); R, hip = timed(R, hip, [(29, 0), (48, 1.1), (54, 1.27), (73, 2.03)]); R, hip = joined(R, hip, None, 0, IDLE, 9); R, hip = stands(R, hip, shift=WIDE); put('lay', R, hip, moment=1.1, hand='both', rows=falls(table(R, hip, 'LR'), 11, True)); report('lay', R, hip, 0); report('lay', R, hip, 1.1); print('   short', round(short, 3))

# a chair -------------------------------------------------------------------------------------------------------------------
def settled(d, keys, A, B, a, b, sat, when):
    """`sat`: their row on the seat; there our hips are where ours sit."""
    R, hip, _ = body(d); stand = hip[keys[0 if A is IDLE else -1][0]]; there = (B if A is IDLE else A)[1][0]; go = hip[sat] - stand; k = np.where(np.abs(go) < .05, 1, (there - IDLE[1][0]) / np.where(np.abs(go) < .05, 1, go)); hip = IDLE[1] + (hip - stand) * k; R, hip = timed(R, hip, keys); R, hip = joined(R, hip, A, a, B, b); return stands(R, hip, A, B, when)
R, hip = settled(sit, [(37, 0), (52, .4), (75, .95), (108, 1.97)], IDLE, SEAT, 8, 30, 78, dict(L=(.3, .6), R=(.03, .3))); put('to_chair', R, hip, moment=.95); [report('to_chair', R, hip, x) for x in (.5, .95, 1.9)]
R, hip = settled(rise, [(32, 0), (47.6, .42), (50, .53), (70, 1.15), (84, 1.87)], RISE, IDLE, 12, 14, 40, dict(L=(1.45, 1.75), R=(1.15, 1.42))); put('from_chair', R, hip, moment=.53); [report('from_chair', R, hip, x) for x in (0, .5, 1.2)]

# carrying, and the shovel --------------------------------------------------------------------------------------------------
def loop(R, hip, a, n, over=6):
    """`n` rows from `a`, the last ones led into the ones before the first."""
    w = ease((np.arange(n) - (n - 1 - over)) / over); i = a + np.arange(n); j = np.maximum(i - n + 1, 0); return mix(R[i], R[j], w), hip[i] + (hip[j] - hip[i]) * w[:, None]
def carried(R, hip, ahead=.05):
    """Hands 40 cm apart, the thing a little further ahead: our people are broader there. The palms lie as ours do, for planks as well as crates."""
    X = sk.fk(R, hip); O = ours('carry_idle')[0][0]
    for s, x in (('L', .2), ('R', -.2)): P = X[:, I[s + '_Hand']]; reach(R, hip, s, np.stack([.25 * (P[:, 0] - P[:, 0].mean()) + x, P[:, 1] + .02, P[:, 2] + ahead], 1)); R[:, I[s + '_Hand']] = O[I[s + '_Hand']]
    return R, hip
def begun(R, hip):
    """The loop begins where his arms are nearest to how they hang, so that nothing turns the long way round when it fades in."""
    L = np.stack([np.swapaxes(R[:, sk.par[i]], -1, -2) @ R[:, i] for i in range(1, len(BODY))], 1); O = np.stack([IDLE[0][0, sk.par[i]].T @ IDLE[0][0, i] for i in range(1, len(BODY))]); far = np.arccos(np.clip((np.einsum('fbij,bij->fb', L, O) - 1) / 2, -1, 1)).max(1); a = int(np.argmin(far[:-1])); print('   begins at row', a, 'turn', np.degrees(far[a]).round(), 'most', np.degrees(far.max()).round()); k = np.r_[np.arange(a, len(R) - 1), np.arange(a + 1)]; return R[k], hip[k]
R, hip, t = body(way); v = np.linalg.norm(hip[150] - hip[60]) / 3; R, hip, _ = spot(R, hip); R, hip = carried(*loop(R, hip, 77, 34)); put('carry_walk', R, hip, loop=True, speed=round(float(v), 2), cycles=1, phase=.25); report('carry_walk', R, hip, .5); print('   speed', v)
R, hip = (x[62:63] for x in (clips['lift']['R'], clips['lift']['hip'])); A, h = ours('idle'); n = len(A); R = (A @ np.swapaxes(A.mean(0), -1, -2)) @ np.repeat(R, n, 0); hip = hip + (h - h.mean(0)); R, hip = carried(R, hip, 0); R, hip = stands(R, hip); put('carry_idle', R, hip, loop=True); report('carry_idle', R, hip, 1)
R, hip, t = body(dig); L, Q = wrist(t, 'L'), wrist(t, 'R'); rod = unit(L - Q); deep = -.07 - (Q + rod * 1.46)[:, 1]; slip = soft(np.maximum(0, deep / np.maximum(.3, -rod[:, 1])), 2); print('the blade slips up by', slip.max().round(2), 'm') # our spade is longer than theirs
miss = [reach(R, hip, s, P - rod * slip[:, None]).max() for s, P in (('L', L), ('R', Q))]; R, hip = loop(R, hip, 41, 153, 10); R, hip = begun(R, hip); hip[:, [0, 2]] -= hip[:, [0, 2]].mean(0); put('work_dig', R, hip, loop=True, hand='both'); print('dig', len(R), 'rows, short', np.round(miss, 3)); [report('work_dig', R, hip, x) for x in (0, .5, 1, 1.5, 2)]
save('hands', clips)
