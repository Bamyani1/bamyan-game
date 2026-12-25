"""Recorded boxing for src/fight/clips.ts: guard, blows, kicks, blocks, dodges and steps of one man -> public/assets/characters/blows.bin and blows.json.
python -I blows.py <folder with Male2_*.bvh> [folder for sheets of stick figures]    (docs/credits/v3_fights.json says where they come from)
He recorded most of it with the right foot ahead; here every take is turned so that the left foot leads and the man he fights stands at +z.
Each clip is one movement out of its take, begins and ends in one guard, keeps his feet where they stand and waits less after the blow than he did."""
import sys, os, json; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from motion import *
sk = Skeleton(); OUT = f'{HERE}/../../public/assets/characters'; SW = [I[('R_' if b[0] == 'L' else 'L_') + b[2:]] if b[1] == '_' else i for i, b in enumerate(BODY)]; FLIP = np.diag([-1, 1, 1.])
LF, RF, LT, RT = I['L_Foot'], I['R_Foot'], I['L_Toe0'], I['R_Toe0']; FEET = (LF, RF); sm = lambda t: (lambda x: x * x * (3 - 2 * x))(np.clip(t, 0, 1)); wrap = lambda a: (a + np.pi) % (2 * np.pi) - np.pi
# name: (take, kind, limb that strikes, where the other man stood in the hall in degrees, and what is set by hand: cut=(first, last frame), turn=degrees, stop=frames in which a run comes to a halt)
RIGHT = 'E1_JabLeft E4_CrossRight E11_BackfistLeft E14_BodyCrossRight E16_BodyJabLeft G17_PushKickLeft G15_RoundhouseBodyRight G1_SidekickLeadingLeft'.split()   # these he recorded with the left foot ahead: they stay as they are
KICK = dict(turn=0)   # after a kick he stands more sideways than before; that is not a turn of his way
CLIPS = dict(
    b_in=('D1_StandToReady', 'turn', None, 0), b_out=('D4_ReadyToRelax', 'turn', None, 0, dict(cut=(39, 99))),
    b_jab_l=('E1_JabLeft', 'straight', 'L_Hand', 10), b_jab_l2=('E2_JabRight', 'straight', 'L_Hand', 2), b_cross_r=('E4_CrossRight', 'straight', 'R_Hand', -7), b_cross_r2=('E3_CrossLeft', 'straight', 'R_Hand', -16),
    b_hook_l=('E6_HookRight', 'round', 'L_Hand', 0), b_hook_r=('E5_HookLeft', 'round', 'R_Hand', 5), b_upper_l=('E8_UppercutRight', 'up', 'L_Hand', 7), b_upper_r=('E7_UppercutLeft', 'up', 'R_Hand', 10),
    b_bodyhook_l=('E10_BodyHookRight', 'round', 'L_Hand', 0), b_bodyhook_r=('E9_BodyHookLeft', 'round', 'R_Hand', 5), b_backfist_l=('E11_BackfistLeft', 'round', 'L_Hand', 22), b_backfist_l2=('E12_BackfistRight', 'round', 'L_Hand', -40),
    b_bodyjab_l=('E16_BodyJabLeft', 'straight', 'L_Hand', 17), b_bodyjab_l2=('E15_BodyJabRight', 'straight', 'L_Hand', -35), b_bodycross_r=('E14_BodyCrossRight', 'straight', 'R_Hand', 32), b_bodycross_r2=('E13_BodyCrossLeft', 'straight', 'R_Hand', -42),
    b_kick_front=('G2_FrontKick', 'straight', 'L_Foot', -44, KICK), b_kick_push_l=('G17_PushKickLeft', 'straight', 'L_Foot', 41, KICK), b_kick_push_l2=('G18_PushKickRight', 'straight', 'L_Foot', -40, KICK),
    b_kick_body_r=('G15_RoundhouseBodyRight', 'round', 'R_Foot', 22, KICK), b_kick_body_r2=('G14_RoundhouseBodyLeft', 'round', 'R_Foot', 0, KICK), b_kick_side_l=('G1_SidekickLeadingLeft', 'straight', 'L_Foot', -5, KICK), b_kick_side_l2=('G3_SidekickLeadingRight', 'straight', 'L_Foot', -7, KICK),
    b_block_lh=('E13_BlockRightHigh', 'guard', None, 0), b_block_ll=('E14_BlockRightLow', 'guard', None, 0), b_block_lm=('E16_BlockRightMiddle', 'guard', None, 0), b_block_rh=('E11_BlockLeftHigh', 'guard', None, 0), b_block_rl=('E12_BlockLeftLow', 'guard', None, 0), b_block_rm=('E15_BlockLeftMiddle', 'guard', None, 0),
    b_block_mh=('E17_BlockMiddleHigh', 'guard', None, 0), b_block_ml=('E18_BlockMiddleLow', 'guard', None, 0), b_dodge_l=('E20_DodgeRight', 'lean', None, 0), b_dodge_r=('E19_DodgeLeft', 'lean', None, 0), b_duck_l=('E22_DuckRight', 'duck', None, 0), b_duck_r=('E21_DuckLeft', 'duck', None, 0),
    b_adv=('E3_Advance', 'step', None, 0, dict(cut=(119, 153), turn=0)), b_adv_quick=('E4_QuickAdvance', 'step', None, 0, dict(cut=(15, 38), turn=0, stop=6)), b_back=('E5_Retreat', 'step', None, 0, dict(cut=(150, 186), turn=0)), b_back_quick=('E6_QuickRetreat', 'step', None, 0, dict(cut=(59, 79), turn=0, stop=6)),
    b_side_l=('E10_SideStepRight', 'step', None, 0), b_side_r=('E9_SideStepLeft', 'step', None, 0))
READY = ('E8_Bounce', 82, 166, 1.0)   # the stretch in which both feet stand, and how much of its swaying is kept

def mix(A, B, w): q, p = m2q(A), m2q(B); p = p * np.where((q * p).sum(-1, keepdims=True) < 0, -1, 1); w = np.asarray(w, float); return q2m(unit(q + (p - q) * w.reshape(w.shape + (1,) * (q.ndim - w.ndim))))
def middle(R): q = m2q(R); q = q * np.where((q * q[:1]).sum(-1, keepdims=True) < 0, -1, 1); return q2m(unit(q.mean(0)))
def turned(R, hip, a): M = rot('y', a); return np.einsum('ij,...jk->...ik', M, R), hip @ M.T
def yaw(v): return np.arctan2(v[..., 0], v[..., 2])
def speed(X, b): return np.linalg.norm(np.gradient(gaussian_filter1d(X[:, I[b]], 1, axis=0), axis=0), axis=-1) * FPS
def stir(X): return np.max([speed(X, b) for b in ('L_Hand', 'R_Hand', 'L_Foot', 'R_Foot', 'Head', 'Pelvis')], axis=0)
def world(X, way): return X if way is None else np.einsum('fij,fbj->fbi', rot('y', way[:, 2]), X) + np.stack([way[:, 1], way[:, 0] * 0, way[:, 0]], -1)[:, None]
def take(D, n, at=0, still=[]):
    """A take on our skeleton, the left foot ahead, the floor at 0, the other man at +z."""
    if not still: s = read_bvh(f'{D}/Male2_A1_Stand.bvh', 0.01, FPS); still += [s['R'][0].copy(), s['P'][0].copy()]   # these files have no upright rest pose of their own
    t = read_bvh(f'{D}/Male2_{n}.bvh', 0.01, FPS); t['R0'], t['p0'] = still; R, hip, _ = retarget(sk, t, ACCAD)
    if n not in RIGHT: R, hip = np.einsum('ij,fbjk,kl,blm->fbim', FLIP, np.einsum('fbij,bkj->fbik', R, sk.R0)[:, SW], FLIP, sk.R0), hip * [-1, 1, 1]
    R, hip = turned(R, hip, -np.radians(at)); C = ground(sk, R, hip); return R, hip, C
def busy(X, limb):
    """First and last frame of the one movement in a take: he stands still before and after. A blow begins where his body starts to go into it."""
    s = stir(X); n = len(s); quiet = lambda f: (s[f:f + 5] < 0.22).all()
    if limb:
        a = b = int(speed(X, limb).argmax()); p = X[:, I[limb]] - X[:, 0]; home = lambda f: np.linalg.norm(p[f] - p[a]) < 0.25 and np.linalg.norm((X[f, 0] - X[-1, 0])[[0, 2]]) < 0.06   # the limb is back and he stands where the take ends
        while a > 0 and s[a - 1] > 0.9: a -= 1
        while b < n - 1 and not (quiet(b) and home(b)): b += 1
        return max(0, a - 2), min(n - 1, b + 1)
    return max(0, runs(s > 0.3, 3)[0][0] - 2), min(n - 1, runs(s > 0.22, 3)[-1][1] + 1)

def pace(R, hip, C, r):
    """The same motion at another pace: r is how fast time runs at each of its frames."""
    n = len(R); u = [0.]
    while u[-1] < n - 1: u.append(u[-1] + np.interp(u[-1], np.arange(n), r))
    u = np.minimum(u, n - 1); i = np.floor(u).astype(int); j = np.minimum(i + 1, n - 1); k = u - i; return mix(R[i], R[j], k), hip[i] + (hip[j] - hip[i]) * k[:, None], C[np.round(u).astype(int)]

class Guard:
    """The pose every clip begins and ends in, with its hips over the spot he stands on."""
    def __init__(s, R, hip): s.R = R.copy(); s.hip = hip * [0, 1, 0]; X = sk.fk(R[None], s.hip[None])[0]; s.ank = X[[LF, RF]]; s.toe = X[[LT, RT]]; s.fy = yaw(X[[LT, RT]] - X[[LF, RF]]); s.line = yaw(X[LF] - X[RF])
def path(hip, a, b, soft=4):
    """His smoothed hips over the ground, from a to b."""
    n = len(hip); pad = 12; h = np.concatenate([np.repeat(hip[:1], pad, 0), hip, np.repeat(hip[-1:], pad, 0)]); h = gaussian_filter1d(h, soft, axis=0)[pad:-pad] * [1, 0, 1]; h = h + (a - h[0]) + np.outer(sm(np.arange(n) / (n - 1)), (b - h[-1]) - (a - h[0]))
    k = np.arange(n - 1); v = np.minimum(sm((k + 1) / 4), sm((n - 1 - k) / 6)) + 1e-3; u = np.concatenate([[0], v.cumsum()]) * (n - 1) / v.sum(); return np.stack([np.interp(u, np.arange(n), h[:, c]) for c in range(3)], 1)   # it starts from rest and comes to rest, so that clips join without a jolt
def feet(G, out, hp, X, R, w, GR, ends, C, t, lo, hi):
    """Each foot stands on the guard's footprint where the clip is the guard; what it is off by there goes over into the other end between the frames lo and hi: while the foot is in the air, or else with a small step of its own, the leading foot first."""
    for s, (F, T) in enumerate(((LF, LT), (RF, RT))):
        (d0, p0), (d1, p1) = ends[s]; air = ~C[:, s] & (t >= lo) & (t < hi); far = np.linalg.norm(d1 - d0) + 0.12 * abs(wrap(p1 - p0)); up = 0
        if air.sum() > 2: e = air * np.clip((X[:, T, 1] - sk.p0[LT, 1] - 0.008) / 0.03, 0.02, 1); e = e.cumsum() / e.sum()   # most of it while the foot is well off the ground
        elif far < 0.02: e = sm((t - lo) / max(1, hi - lo))
        else: m = lo + (hi - lo) * (0.3, 0.68)[s]; u = np.clip((t - m + 3.5) / 7, 0, 1); e = sm(u); up = np.sin(np.pi * u) * min(0.045, 0.012 + far * 0.25)
        toe = np.where((t < len(t) / 2)[:, None], X[0, T] + (X[:, T] - X[0, T]) * w[:, None], X[-1, T] + (X[:, T] - X[-1, T]) * w[:, None]) + np.outer(1 - e, d0) + np.outer(e, d1); psi = p0 * (1 - e) + p1 * e   # the toes are what stands: the heel may turn about them. A foot that is on its way at an end of the clip starts and lands softly
        for B in (F, T): out[:, B] = mix(GR[:, B], np.einsum('fij,fjk->fik', rot('y', psi), R[:, B]), w)
        toe[:, 1] = np.maximum(sk.p0[LT, 1] - 0.004, G.toe[s, 1] * (1 - w) + X[:, T, 1] * w + up); goal = toe - np.einsum('fij,j->fi', out[:, F], sk.off[T]); goal[:, 1] = np.maximum(goal[:, 1], sk.p0[LF, 1] - 0.012); solve(sk, out, hp, 'LR'[s], goal)

def fit(G, R, hip, C, a, b, kind, limb, turn=None, stop=0):
    """Cuts a take to a clip: from the guard into the take and back, the feet on the ground where they stand, and his way over the ground apart from the pose. Returns turns, hips and way (or None)."""
    lead, tail = (4, 7); R, hip, C = R[a:b + 1].copy(), hip[a:b + 1].copy(), C[a:b + 1]; X = sk.fk(R, hip); o0 = X[0, 0] * [1, 0, 1]   # the spot he stands on: under his hips, as in the guard
    if limb: r = np.clip(0.6 / np.maximum(stir(X), 1e-3), 1, 3); r[:int(when(kind, limb, X - o0)) + 4] = 1; R, hip, C = pace(R, hip, C, gaussian_filter1d(r, 1.5))   # he does not stand and wait in the middle of a blow: once it has landed, time runs up to three times as fast where nothing of him moves faster than 0.6 m/s
    if stop: R, hip, C = pace(R, hip, C, np.clip(np.sqrt((len(R) - 1 - np.arange(len(R))) / stop), 0.25, 1))   # cut out of a run: he comes to a stop
    X = sk.fk(R, hip)
    n = len(R); t = np.arange(n)
    ch = [yaw(X[:, LF] - X[:, RF]), yaw(np.cross((X[:, I['L_Thigh']] - X[:, I['R_Thigh']]) * [1, 0, 1], [0, 1, 0])), yaw(X[:, LT] - X[:, LF]), yaw(X[:, RT] - X[:, RF])]; th1 = float(np.median([wrap(c[-1] - c[0]) for c in ch])) if turn is None else np.radians(turn)
    if abs(th1) < 0.1: th1 = 0.
    o1 = X[-1, 0] * [1, 0, 1]; moves = kind == 'step' or kind not in ('guard', 'lean') and (np.linalg.norm(o1 - o0) > 0.12 or abs(th1) > 0.26)
    if not moves: o1, th1 = o0, 0.
    h = path(hip, o0, o1) if moves else np.repeat(o0[None], n, 0); d = np.linalg.norm(np.diff(h, axis=0), axis=1).cumsum(); th = th1 * (np.concatenate([[0], d / d[-1]]) if moves and d[-1] > 1e-6 else sm(t / (n - 1)))
    w = np.minimum(sm(t / lead), sm((n - 1 - t) / tail))   # 0 in the guard, 1 in the take
    GR = np.einsum('fij,bjk->fbik', rot('y', th), G.R); out = mix(GR, R, w); hp = (h + G.hip) * (1 - w)[:, None] + hip * w[:, None]
    f = 0 if kind == 'step' else when(kind, limb, X - o0); ends = []   # what he did with his feet in the blow stays; they go back to the guard after it
    for s, (F, T) in enumerate(((LF, LT), (RF, RT))): fy = yaw(X[:, T] - X[:, F]); ends.append((((o0 + G.toe[s] - X[0, T]) * [1, 0, 1], wrap(G.fy[s] - fy[0])), ((o1 + G.toe[s] @ rot('y', th1).T - X[-1, T]) * [1, 0, 1], wrap(G.fy[s] + th1 - fy[-1]))))
    feet(G, out, hp, X, R, w, GR, ends, C, t, max(lead, int(f) + 3), n - tail); back = rot('y', -th)
    return np.einsum('fij,fbjk->fbik', back, out), np.einsum('fij,fj->fi', back, hp - h), np.stack([h[:, 2] - h[0, 2], h[:, 0] - h[0, 0], th], -1) if moves else None

def ends_of(G, R, hip, C, a, b, first):
    """Standing up into the guard, or out of it: only one end is the guard."""
    R, hip, C = R[a:b + 1].copy(), hip[a:b + 1].copy(), C[a:b + 1]; n = len(R); X = sk.fk(R, hip); t = np.arange(n); tail = 7; e = n - 1 if first else 0; o = X[e, 0] * [1, 0, 1]; far = hip[0 if first else -1] * [1, 0, 1]; h = path(hip, *((far, o) if first else (o, far)), 5)
    w = sm((n - 1 - t) / tail) if first else sm(t / tail); GR = np.broadcast_to(G.R, R.shape); out = mix(GR, R, w); hp = (h + G.hip) * (1 - w)[:, None] + hip * w[:, None]; none = (np.zeros(3), 0.); ends = []
    for s, (F, T) in enumerate(((LF, LT), (RF, RT))): g = ((o + G.toe[s] - X[e, T]) * [1, 0, 1], wrap(G.fy[s] - yaw(X[e, T] - X[e, F]))); ends.append((none, g) if first else (g, none))
    feet(G, out, hp, X, R, w, GR, ends, C, t, 0, n); return out, hp - h, np.stack([h[:, 2] - h[0, 2], h[:, 0] - h[0, 0], t * 0.], -1)

def ready(D, G0):
    """The guard as a loop: the swaying of the take around its middle, put onto the common guard; the toes stay."""
    n, a, b, amp = READY; R, hip, C = take(D, n); X = sk.fk(R, hip); q = lambda f: np.concatenate([(X[f] - hip[f]).ravel(), hip[f] * 3]); best = (1e9, a, b)
    for i in range(a, a + 30):
        for j in range(i + 60, b):
            e = np.linalg.norm(q(i) - q(j)) + 0.6 * np.linalg.norm((q(i + 1) - q(i - 1)) - (q(j + 1) - q(j - 1))) * 3
            if e < best[0]: best = (e, i, j)
    _, a, b = best; R, hip = R[a:b + 1], hip[a:b + 1]; n = len(R) - 1; k = np.arange(n + 1) / n
    R = mix(R, np.einsum('bij,fbjk->fbik', np.einsum('bij,bkj->bik', R[0], R[-1]), R), k); hip = hip + np.outer(k, hip[0] - hip[-1])   # the small gap between end and beginning, spread over the loop
    dl = np.einsum('fbij,bkj->fbik', R, middle(R)); dl = mix(np.broadcast_to(np.eye(3), dl.shape), dl, amp); out = np.einsum('fbij,bjk->fbik', dl, G0.R); hp = G0.hip + (hip - hip.mean(0)) * amp
    for s, (F, T) in enumerate(((LF, LT), (RF, RT))): solve(sk, out, hp, 'LR'[s], G0.toe[s] - np.einsum('fij,j->fi', out[:, F], sk.off[T]))
    print('ready', a, b, 'gap', round(best[0], 3)); return out, hp - hp[0] * [1, 0, 1]

def when(kind, limb, X):
    """The moment a blow arrives or a guard stands, in frames. X: where his joints are, seen from the spot he began on."""
    n = len(X)
    if limb:
        p = X[:, I[limb]]; z = p[:, 2]; far = int(z.argmax()); v = speed(X, limb)
        if kind == 'round': c = [f for f in range(1, n) if p[f - 1, 0] * p[f, 0] <= 0 and z[f] > 0.6 * z[far] and v[f] > 0.4 * v.max()]; return c[0] - abs(p[c[0], 0]) / max(1e-6, abs(p[c[0], 0] - p[c[0] - 1, 0])) if c else far   # a hook goes around: it arrives where it crosses the line between the two men, mostly between two frames
        if kind == 'up': h = X[0, I['Neck'], 1]; c = [f for f in range(1, n) if p[f - 1, 1] < h <= p[f, 1] and z[f] > z[far] - 0.25]; return c[0] - (p[c[0], 1] - h) / (p[c[0], 1] - p[c[0] - 1, 1]) if c else far   # an uppercut arrives while it still rises: where the fist comes past the height of his own neck
        return int(np.argmax(z > z[far] - 0.03))
    if kind == 'duck': return int(X[:, I['Head'], 1].argmin())
    if kind == 'lean': d = np.linalg.norm(X[:, I['Head']] - X[0, I['Head']], axis=1); return int(np.argmax(d > 0.85 * d.max()))
    if kind == 'guard':   # a block is there when both arms come to the place before his chest where he then holds them, wherever his feet take him meanwhile
        r = np.concatenate([X[:, I[h]] - X[:, I['Spine2']] for h in ('L_Hand', 'R_Hand')], 1); d = np.linalg.norm(r - r[0], axis=1); a, b = max(runs((np.linalg.norm(np.gradient(r, axis=0), axis=1) * FPS < 1) & (d > 0.5 * d.max()), 1), key=lambda s: s[1] - s[0])
        near = np.linalg.norm(r - r[(a + b) // 2], axis=1) < 0.08; return int(next(f for f in range(a, -1, -1) if f == 0 or not near[f - 1]))
    return 0

def sheet(path, name, X, hit):
    import matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt; K = list(range(0, len(X), 3)); f, ax = plt.subplots(3, len(K), figsize=(1.5 * len(K), 5.6)); o = X[0, 0] * [1, 0, 1]
    for c, k in enumerate(K):
        for r, (u, v, sx) in enumerate(((2, 1, 1), (0, 1, -1), (0, 2, -1))):   # from his right side, from the front, from above
            for i, p in enumerate(sk.par):
                if p >= 0: ax[r, c].plot((X[k, [i, p], u] - o[u]) * sx, X[k, [i, p], v] - (o[v] if v == 2 else 0), '-', color='r' if BODY[i][0] == 'R' else 'b' if BODY[i][:2] == 'L_' else 'k', lw=1.2)
            ax[r, c].axhline(0, color='gray', lw=.5); ax[r, c].axvline(0, color='gray', lw=.3); ax[r, c].set_aspect('equal'); ax[r, c].set_xlim(-.9, 1.2) if r == 0 else ax[r, c].set_xlim(-.8, .8); ax[r, c].set_ylim(-.1, 1.8) if r < 2 else ax[r, c].set_ylim(-.7, 1.3); ax[r, c].axis('off')
        ax[0, c].set_title(f'{k}' + (' HIT' if abs(k - hit) < 2 and hit else ''), fontsize=8, color='r' if abs(k - hit) < 2 and hit else 'k')
    plt.suptitle(name, fontsize=9); plt.tight_layout(); plt.savefig(f'{path}/{name}.png', dpi=60); plt.close()

def build(D):
    T = {}; ends = []
    for name, (n, kind, limb, at, *o) in CLIPS.items():
        o = o[0] if o else {}; R, hip, C = take(D, n, at); X = sk.fk(R, hip); a, b = o.get('cut') or busy(X, limb); T[name] = (R, hip, C, a, b, kind, limb, n, o)
        if kind not in ('turn', 'step'): ends += [(R[f], hip[f]) for f in (max(0, a - 1), min(len(R) - 1, b + 1))]
    # the common guard: the one of all beginnings and ends that is nearest to all the others
    P = np.array([(sk.fk(r[None], h[None])[0] - h * [1, 0, 1]).ravel() for r, h in ends]); k = int(((P[:, None] - P[None]) ** 2).sum(-1).sum(1).argmin()); G0 = Guard(*ends[k]); print('guard from', k, 'of', len(ends), 'line of the feet', round(float(np.degrees(G0.line)), 1))
    rr, rh = ready(D, G0); G = Guard(rr[0], rh[0]); out = {'b_ready': (rr, rh, None, dict(take=READY[0], kind='ready', loop=True))}
    for name, (R, hip, C, a, b, kind, limb, n, o) in T.items():
        Q, hp, way = ends_of(G, R, hip, C, a, b, name == 'b_in') if kind == 'turn' else fit(G, R, hip, C, a, b, kind, limb, o.get('turn'), o.get('stop', 0))
        X = sk.fk(Q, hp); W = world(X, way); f = when(kind, limb, W); m = dict(take=n, kind=kind, frames=[int(a), int(b)])
        if kind not in ('step', 'turn'): m['hit'] = round(f / FPS, 3)
        if limb: i = int(f); e = W[:, I[limb]]; p = e[i] + (e[min(i + 1, len(e) - 1)] - e[i]) * (f - i); i += 1   # where it lands, seen from where he began
        if limb: m.update(limb=limb, reach=round(float(np.hypot(p[0], p[2])), 3), high=round(float(p[1]), 3), side=round(float(p[0]), 3), back=round((i + int(np.argmax(np.linalg.norm(e[i:] - e[-1], axis=1) < 0.12))) / FPS, 3))
        out[name] = (Q, hp, way, m)
    return out

def write(out, S):
    Q, H, tab, at = [], [], [], 0
    for name, (R, hp, way, m) in out.items():
        loc = np.stack([R[:, 0]] + [np.swapaxes(R[:, sk.par[i]], -1, -2) @ R[:, i] for i in range(1, len(BODY))], 1); q = m2q(loc)
        for i in range(1, len(q)): q[i] *= np.where((q[i] * q[i - 1]).sum(-1, keepdims=True) < 0, -1, 1)
        Q.append(q.reshape(len(q), -1)); H.append(hp - sk.p0[0]); n = len(q); e = {'name': name, 'at': at, 'n': n, 'dur': round((n - 1) / FPS, 3), 'loop': False, **m}; at += n
        if 'hit' in m: e.setdefault('limb', None)
        if way is not None: e['way'] = [round(float(x), 4) for x in way.ravel()]
        tab.append(e); X = sk.fk(R, hp); lo = min(X[:, LT, 1].min(), X[:, RT, 1].min()); far = (0, 0) if way is None else (np.hypot(way[-1, 0], way[-1, 1]), np.degrees(way[-1, 2]))
        print(f"{name:15s} {m['take']:24s} {m.get('frames', '')!s:10s} n {n:3d} dur {e['dur']:.2f} hit {m.get('hit', 0):.2f} back {m.get('back', 0):.2f} {str(m.get('limb')):7s} reach {m.get('reach', 0):.2f} high {m.get('high', 0):.2f} side {m.get('side', 0):+.2f} way {far[0]:.2f} {far[1]:+.0f} lowest toe {lo:+.3f}")
        if S: os.makedirs(S, exist_ok=True); sheet(S, name, world(X, way), round(m.get('hit', 0) * FPS))
    Q, H = np.concatenate(Q), np.concatenate(H); bin = np.concatenate([np.round(Q * 32767), np.round(H * 10000)], -1).astype('<i2')
    open(f'{OUT}/blows.bin', 'wb').write(np.array([len(Q), len(BODY)], '<i2').tobytes() + bin.tobytes()); json.dump(dict(fps=FPS, bones=['Bip01_' + b for b in BODY], clips=tab), open(f'{OUT}/blows.json', 'w'), separators=(',', ':')); print(len(Q), 'frames', bin.nbytes, 'bytes', len(tab), 'clips')
if __name__ == '__main__': write(build(sys.argv[1]), sys.argv[2] if len(sys.argv) > 2 else None)
