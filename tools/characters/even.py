"""Long even runs out of the man's own strides. In the studio he never ran straight for more than two seconds; here the strides of all his takes that go on best from one another are put in a row, melted into each other and straightened."""
import numpy as np
from steps import *
SW = [I[b.replace('L_', '#').replace('R_', 'L_').replace('#', 'R_')] if b[:2] in ('L_', 'R_') else i for i, b in enumerate(BODY)]
MARKS = dict(Head=1, L_Hand=.8, R_Hand=.8, L_Forearm=.8, R_Forearm=.8, L_Calf=1.2, R_Calf=1.2, L_Foot=1.6, R_Foot=1.6, L_Toe0=1, R_Toe0=1, Spine2=1, Pelvis=1.3)   # what has to fit where two strides meet
def mirrored(Q, H, V):
    q = Q[:, SW].copy(); q[:, 1:, :2] *= -1; x, y, z, w = (q[:, 0, k].copy() for k in range(4)); q[:, 0] = np.stack([z, w, x, y], -1); return q, H * [-1, 1, 1], V * [-1, 1, -1]
def melt(a, b, t): b = b * np.where((a * b).sum(-1, keepdims=True) < 0, -1, 1); q = a + (b - a) * t; return q / np.linalg.norm(q, axis=-1, keepdims=True)

class Even:
    STAY = 16; HALF = 5; NEAR = 40   # moments between two changes at least; moments on either side of a change in which the two takes go on beside each other; how many ways into each moment are looked at
    def __init__(o, Q, H, V, end, goal, low, high, straight=0.7, turn=0.0):
        """`end`: last moment of the take each belongs to. `low` to `high`: speeds of the strides that may be used, m/s, `goal` the one looked for. `turn`: radians a second of the curve he runs."""
        o.n = len(Q); o.turn = turn; o.Q, o.H, o.V = (np.concatenate(x) for x in zip((Q, H, V), mirrored(Q, H, V))); end = np.concatenate([end, end + o.n]); N = len(end); start = np.r_[0, np.flatnonzero(np.diff(end)) + 1]; first = start[np.searchsorted(start, np.arange(N), 'right') - 1]; k = np.arange(N)
        v = np.stack([gaussian_filter1d(o.V[:, j], 4) for j in range(3)], 1); s = np.linalg.norm(v[:, :2], axis=1); way = np.arctan2(v[:, 0], v[:, 1]); f = o.f = np.flatnonzero((s > low) & (s < high) & (np.abs(v[:, 2] - turn) < straight) & (np.abs(way) < 0.35) & (k > first + o.HALF + 3) & (k < end - o.HALF - 3)); m = o.m = len(f)
        no = -np.ones(N + o.STAY, int); no[f] = np.arange(m); o.prev = no[f - 1]; o.on = np.stack([no[f + j] for j in range(o.STAY)]); o.good = np.flatnonzero((o.on >= 0).all(0)); o.c = 0.02 * (3 * ((s[f] - goal) / 0.5) ** 2 + ((v[f, 2] - turn) / 0.5) ** 2 + (way[f] / 0.2) ** 2)
        X = sk.fk(joined(sk, q2m(o.Q)), o.H * [0, 1, 0] + [0, sk.p0[0, 1], 0])[:, [I[b] for b in MARKS]] * np.array(list(MARKS.values()))[:, None]; G = np.concatenate([X.reshape(N, -1), np.gradient(X, axis=0).reshape(N, -1) * 3, s[:, None] * 0.25], 1)[f]; q = (G ** 2).sum(1); o.near = np.zeros((m, o.NEAR), int); o.far = np.zeros((m, o.NEAR))
        for i in range(0, m, 500):
            d = q + q[i:i + 500, None] - 2 * G[i:i + 500] @ G.T; d[np.abs(f - f[i:i + 500, None]) < 12] = 1e9; o.near[i:i + 500] = np.argpartition(d, o.NEAR, 1)[:, :o.NEAR]; o.far[i:i + 500] = np.take_along_axis(d, o.near[i:i + 500], 1)
        o.far = np.maximum(o.far, 0) * 6 + 0.25   # a change costs something by itself
        while True:   # no stride from which none goes on
            o.out = np.zeros(m, bool); o.out[o.near[o.good]] = True; later = np.zeros(m, bool)
            for i in np.argsort(-f, kind='stable'): later[i] = o.out[i] or (no[f[i] + 1] >= 0 and later[no[f[i] + 1]])
            g = o.good[later[o.on[-1][o.good]]]; same = len(g) == len(o.good); o.good = g
            if same: break
    def path(o, T, worn, begin=None):
        """The cheapest way through T moments. `worn`: what each moment costs more because it was shown a short while ago."""
        c = o.c + worn; S = o.STAY; g = o.good; e = o.on[S - 1][g]; first = np.array([c[o.on[j][g]] for j in range(S)]).sum(0); D = np.full((T, o.m), 1e9); P = np.full((T, o.m), -1); A = {}
        if begin is None: D[S - 1, e] = first; P[S - 1, e] = -2 - g
        else: D[0, begin] = 0
        for t in range(1, T):
            go = np.where(o.prev >= 0, D[t - 1][o.prev], 1e9) + c; b = go < D[t]; D[t][b] = go[b]; P[t][b] = o.prev[b]
            if t < S or (begin is None and t < 2 * S): continue
            q = D[t - S][o.near[g]] + o.far[g]; j = q.argmin(1); q = q[np.arange(len(g)), j] + first; b = q < D[t][e]; D[t][e[b]] = q[b]; P[t][e[b]] = -2 - g[b]; A[t] = dict(zip(g[b], o.near[g[b], j[b]]))
        best = np.full(o.m, 1e9); best[o.out] = D[-1][o.out]   # it ends where another stride can take over
        j = int(best.argmin()); t = T - 1; out = []
        if best[j] > 1e8: return None   # nothing ends just then
        while t >= 0:
            p = P[t, j]; b = -2 - p
            if p < -1: out += [o.on[k][b] for k in range(S - 1, -1, -1)]; t -= S; j = A[t + S][b] if t >= 0 else -1
            else: out.append(j); t -= 1; j = p
        return out[::-1], best.min() / T
    def run(o, seconds, piece=2.5, tired=0.12):
        """He runs so long, always with the strides not shown for longest. The body in the room: turns, hips; and where it changes from take to take."""
        worn = np.zeros(o.m); same = {int(x): i for i, x in enumerate(o.f)}; way = []; cost = []
        while len(way) < seconds * FPS:
            new, c = next(x for x in (o.path(int(piece * FPS) + j, worn, way[-1] if way else None) for j in range(1, 40)) if x); way += new[1:] if way else new; cost.append(c); worn *= 0.75
            for x in np.unique(np.concatenate([o.f[new] + j for j in range(-4, 5)])):   # it wears out the mirrored stride as well
                for y, k in ((x, tired), ((x + o.n) % (2 * o.n), tired * 0.6)):
                    if int(y) in same: worn[same[int(y)]] += k
        w = o.f[np.array(way)]; cut = np.flatnonzero(np.diff(w) != 1) + 1; q, h, u = o.Q[w].copy(), o.H[w].copy(), o.V[w].copy()
        for x in cut:
            for k in range(-o.HALF, o.HALF):
                if 0 <= x + k < len(w): t = (k + o.HALF + 0.5) / (2 * o.HALF); t = t * t * (3 - 2 * t); i, j = w[x - 1] + 1 + k, w[x] + k; q[x + k] = melt(o.Q[i], o.Q[j], t); h[x + k] = o.H[i] * (1 - t) + o.H[j] * t; u[x + k] = o.V[i] * (1 - t) + o.V[j] * t
        slow = lambda y, s: gaussian_filter1d(y, s, mode='nearest'); yaw = np.r_[0, np.cumsum(u[:, 2] - slow(u[:, 2], 14))[:-1]] / FPS; yaw += o.turn * np.arange(len(yaw)) / FPS - slow(yaw, 40); s = np.hypot(u[:, 0], u[:, 1]); a = np.arctan2(u[:, 0], u[:, 1]); a = yaw + a - slow(a, 14); d = np.stack([np.sin(a) * s, np.cos(a) * s], 1) / FPS; p = np.concatenate([[[0, 0]], np.cumsum(d, 0)[:-1]])
        R = rot('y', yaw)[:, None] @ joined(sk, q2m(q)); c, s_ = np.cos(yaw), np.sin(yaw); return R, np.stack([p[:, 0] + h[:, 0] * c + h[:, 2] * s_, h[:, 1] + sk.p0[0, 1], p[:, 1] - h[:, 0] * s_ + h[:, 2] * c], 1), w % o.n, cut, float(np.mean(cost)), s
