"""Sets Laila's head on her dressed body: sit.py <body.npz> <dress.pkl> <head> <line.json> <out> [pose]; <head> and <out> are <name>.json with <name>.bin in the space of the game, line.json holds the middle line of the braid there.
The head gets a little larger, as in the approved picture, and the braid is laid over the hood, down her back or, with BRAID=front, over her left shoulder. Writes <out>.json, .bin and <out>_line.json: the new middle line, for the bones."""
import json, os, pickle, sys
import bpy  # noqa: F401
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [HERE, os.path.join(HERE, '..', 'jan')]
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from scipy.interpolate import CubicSpline, PchipInterpolator
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
from scipy.spatial import cKDTree
import pose as poses_, wear
SCALE, BIG, THICK = .97, 1.06, .0150
WAYS = {'front': [(.040, 1.532, -.076), (.066, 1.512, -.040), (.088, 1.502, .006), (.102, 1.470, .052), (.096, 1.415, .092), (.084, 1.345, .118), (.078, 1.28, .125)],  # between neck and shoulder, then down beside the opening of the jacket
        'back': [(.014, 1.525, -.100), (.014, 1.492, -.137), (.013, 1.46, -.163), (.012, 1.42, -.181), (.010, 1.37, -.189), (.008, 1.32, -.186), (.006, 1.26, -.170), (.005, 1.18, -.156)]}
BACK = os.environ.get('BRAID', 'back') == 'back'; WAY = WAYS['back' if BACK else 'front']
unit = lambda v: v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9); ease = lambda t: (lambda t: t * t * (3 - 2 * t))(np.clip(t, 0, 1))

def even(w, m):
    d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(w, axis=0), axis=1))]; return CubicSpline(d, w)(np.linspace(0, d[-1], m)), d[-1]

def frames(w, out=None):
    """Way and side along a line: without twist, or so that its flat side looks along `out`."""
    go = unit(np.gradient(w, axis=0))
    if out is not None: return go, unit(np.cross(go, out))
    a = unit(np.cross(go[0], [0, 1., 0])); side = []
    for g in go: a = unit(a - g * (a @ g)); side.append(a)
    return go, np.array(side)

def whole(tri, w, of=None):
    """One lock of hair goes one way: the middle value of its points, or the highest, for all of them."""
    part = connected_components(coo_matrix((np.ones(len(tri) * 2), np.r_[tri[:, :2], tri[:, 1:]].T), (len(w),) * 2))[1]; o = np.lexsort((w, part)); at = np.searchsorted(part[o], np.arange(part.max() + 2)); return w[o][at[1:] - 1 if of is np.max else (at[:-1] + at[1:]) // 2][part]

def woven(w):
    """Where the flat side of the braid looks as it was woven: plait() in second_hero/head3d/head/hair3.py."""
    q = ease((np.linspace(0, 1, len(w)) - .40) / .45)[:, None]; o = unit((w - [0, 0, -.025]) * [1, 0, 1]); return unit((o + [0, .25, 0]) * (1 - q) + np.array([.28, .05, .95]) * q)

def away(w, solid):
    """Away from the clothes under the line, softly."""
    n = np.array([unit(p - np.array(solid.find_nearest(Vector(p))[0])) for p in w]); n[:4] = n[4]; g = np.exp(-(np.arange(-12, 13) / 5.) ** 2); return unit(np.stack([np.convolve(np.pad(c, 12, 'edge'), g / g.sum(), 'valid') for c in n.T], 1))

def lie(start, long, solid, m=60):
    """A heavy cord of this length from `start` along WAY: its weight pulls it down, the clothes carry it, and it bends softly."""
    w, l = even(np.r_[start, WAY], 200); d = np.linspace(0, l, 200); x = np.stack([np.interp(np.linspace(0, long, m), d, w[:, k]) for k in range(3)], 1); step = long / (m - 1); aim = x.copy(); held = len(start)
    fixed = np.linalg.norm(x - x[0], axis=1) < np.linalg.norm(start[-1] - start[0]) + 1e-4; r = THICK * np.interp(np.linspace(0, 1, m), [0, .15, .4, 1], [.7, .9, 1., .8])
    for e in range(400):
        q = x.copy(); q[:, 1] -= .0006; q[:, [0, 2]] += (aim - x)[:, [0, 2]] * .02; q[2:-2] = q[2:-2] * .6 + .1 * (q[1:-3] + q[3:-1] + q[:-4] + q[4:]); q[7:-7] = q[7:-7] * .7 + .15 * (q[:-14] + q[14:])
        for _ in range(12):
            v = np.diff(q, axis=0); l = np.linalg.norm(v, axis=1, keepdims=True); c = v * (1 - step / l) * .5; q[:-1] += c; q[1:] -= c; q[fixed] = x[fixed]
        for i in np.where(~fixed)[0]:
            hit, n, _, far = solid.find_nearest(Vector(q[i])); n = np.array(n); off = (q[i] - np.array(hit)) @ n
            if off < 0 and far < .03: q[i] += n * (r[i] + far)
            elif 0 <= off and far < r[i]: q[i] += unit(q[i] - np.array(hit)) * (r[i] - far)
        x = q
    gap = [solid.find_nearest(Vector(p))[3] for p in x]; print('braid', round(long, 3), 'm, gap to the clothes in mm', np.round(np.array(gap)[::6] * 1e3, 1)); return x

if __name__ == '__main__':
    body, dress, head, line, out = sys.argv[1:6]; T = poses_.own(body, sys.argv[6] if len(sys.argv) > 6 else 'stand'); J = json.load(open(head + '.json')); b = bytearray(open(head + '.bin', 'rb').read()); view = lambda g, a: np.frombuffer(b, '<f4', J[g][a][1], J[g][a][0]).reshape(-1, 3).copy(); P, N = ({g: view(g, a) for g in J} for a in ('position', 'normal')); FLOW = {g: view(g, 'color') * 2 - 1 for g in ('braid', 'hair') if g in J}
    top = P['skin'][:, 1].max() + .012; line = np.array(json.load(open(line)))
    def grow(p, w=1.): q = np.stack([p[:, 0] * BIG, top + (p[:, 1] - top) * BIG, p[:, 2] * BIG], 1); return p + (q - p) * w
    for g, p in P.items(): P[g] = grow(p, ease((p[:, 1:2] - 1.40) / .06) if g == 'skin' else 1.)
    old, long = even(grow(line), 60); V, F, k = [], [], 0
    for part, d in pickle.load(open(dress, 'rb')).items():
        for m, L in d.items():
            for x in [x for x in L if part in ('jacket', 'hood', 'sweater', 'gear') and m != 'flat' and x.name != 'rope']:
                q = wear.bend(x.points, x.weights, T); V.append(np.c_[q[:, 0], q[:, 2], -q[:, 1]] * SCALE); F += [[int(i) + k for i in f] for f in x.faces]; k += len(q)
    skin = P['skin']; tri = np.frombuffer(b, '<u4', J['skin']['index'][1], J['skin']['index'][0]).reshape(-1, 3); tri = tri[skin[tri][:, :, 1].min(1) > 1.42]; F += (tri + k).tolist(); V.append(skin); solid = BVHTree.FromPolygons(np.concatenate(V).tolist(), F)
    new = lie(old[:3 if BACK else 7], long * 1.14, solid); (go0, a0), (go1, a1) = (frames(old, woven(old)), frames(new, away(new, solid))) if BACK else (frames(old), frames(new)); far = lambda w, go: np.r_[w, w[-1] + go[-1] * np.linspace(.002, .07, 30)[:, None]]; O, W_ = far(old, go0), far(new, go1); tree = cKDTree(O); s = np.r_[np.linspace(0, long, 60), long + np.linspace(.002, .07, 30)]; ext = lambda a: np.r_[a, np.repeat(a[-1:], 30, 0)]; go0, a0, go1, a1 = map(ext, (go0, a0, go1, a1)); b0, b1 = np.cross(go0, a0), np.cross(go1, a1); hang = np.r_[np.zeros(60), np.linspace(.002, .07, 30)]; W_[60:, 1] -= .25 * hang[60:]
    for g in ('braid', 'hair'):
        if g not in P: continue
        p, n = P[g], N[g]; d, i = tree.query(p); t = ((p - O[i]) * go0[i]).sum(1); w = np.ones(len(p)) if g == 'braid' else whole(np.frombuffer(b, '<u4', J[g]['index'][1], J[g]['index'][0]).reshape(-1, 3), (d < .045) * 1.); w = (w * ease((s[i] - .012) / .02))[:, None]; turn = lambda v: go1[i] * (v * go0[i]).sum(1, keepdims=True) + a1[i] * (v * a0[i]).sum(1, keepdims=True) + b1[i] * (v * b0[i]).sum(1, keepdims=True)
        P[g] = p + (W_[i] + turn(p - O[i]) - p) * w; N[g] = unit(n + (turn(n) - n) * w);
        if g == 'hair' and BACK: tri = np.frombuffer(b, '<u4', J[g]['index'][1], J[g]['index'][0]).reshape(-1, 3); span = lambda q: np.linalg.norm(q[tri[:, [0, 1, 2]]] - q[tri[:, [1, 2, 0]]], axis=2); k = np.abs(span(P[g]) - span(p)); torn = np.zeros(len(p)); np.maximum.at(torn, tri.ravel(), np.repeat(k.max(1), 3)); torn = (whole(tri, torn, np.max) > .005) | (np.abs(whole(tri, d) - .0395) < .0055); P[g][torn] = [0, 1.62, 0]; print('hairs taken out: points', torn.sum(), 'of', len(p))  # they were bent out of shape at the nape
        c = FLOW[g]; at, k = J[g]['color']; b[at:at + k * 4] = (unit(c + (turn(c) - c) * w) * .5 + .5).astype('<f4').tobytes()
    for g in P:
        for a, v in (('position', P[g]), ('normal', N[g])): at, c = J[g][a]; b[at:at + c * 4] = v.astype('<f4').tobytes()
    json.dump(J, open(out + '.json', 'w')); open(out + '.bin', 'wb').write(b); json.dump(even(new, 8)[0].round(4).tolist(), open(out + '_line.json', 'w')); print(even(new, 8)[0].round(3).tolist())
