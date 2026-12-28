"""Jan's teeth, gums and tongue, from MakeHuman (CC0).

  python3 tools/characters/jan/teeth.py <makehuman_system_assets> <work>

writes <work>/teeth.npz: both files fitted into the mouth of <work>/body.npz. build.py hangs them on skull and jaw."""
import sys

import numpy as np

SETS = ('teeth/teeth_base/teeth_base', 'teeth/teeth_base/teeth.png'), ('tongue/tongue01/tongue01', 'tongue/tongue01/tongue01_diffuse.png')
OPEN, FRONT = 0.13, 0.040  # how far the jaw goes down, radians; what lies deeper than this behind the front teeth is never seen, metres
FORWARD = np.array([0, -0.0080, -0.0006])  # his lips stand further out than those of MakeHuman
TALLER, WIDER = 1.35, 1.05
ENAMEL, GUM = np.array([0.46, 0.405, 0.33]), np.array([0.165, 0.048, 0.045])


def fitted(path, body):
    """Points of the file on the body, by the points and distances that its .mhclo names. Up is the second direction."""
    rows, scale, on = [], [1, 1, 1], False
    for t in map(str.split, open(path + '.mhclo')):
        if t and t[0] in ('x_scale', 'y_scale', 'z_scale'):
            k = 'xyz'.index(t[0][0]); scale[k] = abs(body[int(t[1]), k] - body[int(t[2]), k]) / float(t[3])
        elif on and len(t) in (1, 9): rows.append([float(x) for x in t] if len(t) == 9 else [float(t[0])] * 3 + [1, 0, 0, 0, 0, 0])
        elif t: on = t[0] == 'verts'
    r = np.array(rows); return (body[r[:, :3].astype(int)] * r[:, 3:6, None]).sum(1) + r[:, 6:] * scale


def faces(path):
    F, U, T = [], [], []
    for t in map(str.split, open(path + '.obj')):
        if t and t[0] == 'vt': T.append([float(x) for x in t[1:3]])
        elif t and t[0] == 'f':
            q = np.array([x.split('/')[:2] for x in t[1:]], int) - 1
            for k in range(1, len(q) - 1): F.append(q[[0, k, k + 1], 0]); U.append(q[[0, k, k + 1], 1])
    return np.array(F), np.array(T)[np.array(U)]


def painted(file, F, U, n):
    """The colour of the picture at every point."""
    import cv2
    im = (cv2.imread(file)[:, :, ::-1] / 255.0) ** 2.2; h, w = im.shape[:2]; c, k = np.zeros((n, 3)), np.zeros(n)
    x, y = (U[..., 0] * w).astype(int).clip(0, w - 1), ((1 - U[..., 1]) * h).astype(int).clip(0, h - 1)
    np.add.at(c, F, im[y, x]); np.add.at(k, F, 1)
    return c / np.maximum(k, 1)[:, None]


def pieces(F, n):
    from scipy.sparse import coo_matrix
    from scipy.sparse.csgraph import connected_components
    return connected_components(coo_matrix((np.ones(2 * len(F)), (F[:, :2].T.ravel(), F[:, 1:].T.ravel())), (n, n)))[1]


def shaped(P, part, upper, lower, gum):
    """Those of MakeHuman are short round beads: taller, flatter in front and shoulder to shoulder. The gums go along."""
    from scipy.spatial import cKDTree
    P, old = P.copy(), P; belongs = np.where(cKDTree(old[upper]).query(old)[0] < cKDTree(old[lower]).query(old)[0], 1, -1)
    for row, way, more in ((upper, 1, TALLER), (lower, -1, 1.1)):
        ids = np.unique(part[row]); mid = np.array([old[part == i].mean(0) for i in ids]); order = np.argsort(np.arctan2(mid[:, 0], mid[:, 1].max() + 0.012 - mid[:, 1])); mid, ids = mid[order], ids[order]
        high = np.median([np.ptp(old[part == i][:, 2]) for i in ids]); P[gum & (belongs == way), 2] += way * (more - 1) * high * 1.3
        for k, i in enumerate(ids):
            on = part == i; q = old[on] - mid[k]; along = mid[min(k + 1, len(ids) - 1)] - mid[max(k - 1, 0)]; along[2] = 0; along /= np.linalg.norm(along); out = np.array([along[1], -along[0], 0])
            half = np.abs(q @ along).max(); x, y = q @ along / half, q @ out; end = (q[:, 2] * way).min()
            x = np.sign(x) * np.abs(x) ** 0.8 * half * WIDER; y = np.where(y > 0, y * 0.75, y); z = end + (q[:, 2] * way - end) * more
            P[on] = mid[k] + x[:, None] * along + y[:, None] * out + np.array([0, 0, way]) * z[:, None]
    return P


def make(suit, file):
    from mathutils.bvhtree import BVHTree
    from scipy.spatial import cKDTree
    from scipy.spatial.transform import Rotation
    from wear import Piece

    z = np.load(file); P, F, C, kind = z['points'][:, [0, 2, 1]] * [1, -1, 1] + FORWARD, z['faces'], z['colour'], z['kind']  # kind: 0 gums, 1 a tooth, 2 tongue
    soft = lambda x: np.clip(x, 0, 1) ** 2 * (3 - 2 * np.clip(x, 0, 1))
    tooth, part = kind == 1, pieces(F, len(P)); mid = np.array([P[part == p, 2].mean() for p in range(part.max() + 1)])[part]
    line = np.median(P[tooth, 2]); upper = tooth & (mid > line); lower = tooth & (mid <= line)
    P = shaped(P, part, upper, lower, kind == 0)
    (up, a), (low, b) = (cKDTree(P[k]).query(P) for k in (upper, lower)); jaw = np.where(tooth, lower, (kind == 2) | (low < up))
    near = np.where(kind == 2, 0, np.minimum(up, low)); front = P[tooth, 1].min(); deep = P[:, 1] - front
    # only what can be seen past the lips when he shouts
    turn = Rotation.from_rotvec([OPEN, 0, 0]).as_matrix(); q = P + ((P - suit.joint['MJaw']) @ turn.T - (P - suit.joint['MJaw'])) * jaw[:, None]
    tree, seen = BVHTree.FromPolygons(q.tolist(), F.tolist()), np.zeros(len(F), bool); n = np.cross(q[F[:, 1]] - q[F[:, 0]], q[F[:, 2]] - q[F[:, 0]]); n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-15
    for x in np.linspace(-1.1, 1.1, 9):
        for y in (-0.5, -0.2, 0.1, 0.4):
            d = np.array([np.sin(x) * np.cos(y), -np.cos(x) * np.cos(y), np.sin(y)])
            for i in np.where(~seen & (n @ d > 0))[0]: seen[i] = tree.ray_cast((q[F[i]].mean(0) + n[i] * 1e-4).tolist(), d.tolist(), 0.2)[0] is None
    good = (deep < FRONT) & (near < 0.0075); keep = (np.isin(F, np.unique(F[seen])).any(1) | (kind[F] == 2).all(1)) & good[F].all(1)
    # the picture is a dentist's: warmer enamel, and less light the deeper it lies behind the lips
    grey = C.mean(1, keepdims=True); c = np.where(tooth[:, None], ENAMEL * np.clip(grey / np.median(grey[tooth]), 0.5, 1.15) ** 0.5, np.where(kind[:, None] == 2, GUM * 0.4, GUM) * np.clip(grey / np.median(grey[kind == 0]), 0.6, 1.5))
    edge = np.where(upper, P[:, 2] - P[upper, 2].min(), np.where(lower, P[lower, 2].max() - P[:, 2], 0.010)); c = c * (0.16 + 0.84 * np.exp(-((np.maximum(deep, 0) / 0.020) ** 1.4)) * (1 - 0.70 * soft(edge / 0.009)))[:, None]
    out = []  # two pieces, as they touch while his mouth is shut and must never grow together
    for name, bone, on in (('teeth', 'Head', ~jaw[F].any(1)), ('lowteeth', 'MJaw', jaw[F].all(1))):
        used, G = np.unique(F[keep & on], return_inverse=True); x = Piece(name, P[used], G.reshape(-1, 3).tolist(), np.tile(np.eye(len(suit.names))[suit.names.index(bone)], (len(used), 1)), suit.names); x.colour = c[used]; out.append(x)
    return out


if __name__ == '__main__':
    folder, work = sys.argv[1:3]; body = np.load(f'{work}/body.npz')['points']; P, F, C, kind, n = [], [], [], [], 0
    for i, (file, picture) in enumerate(SETS):
        p = fitted(f'{folder}/{file}', body); f, u = faces(f'{folder}/{file}'); label = pieces(f, len(p)); size = np.bincount(label)[label]
        P.append(p); F.append(f + n); C.append(painted(f'{folder}/{picture}', f, u, len(p))); kind.append(np.full(len(p), 2) if i else (size < size.max()).astype(int)); n += len(p)
    np.savez_compressed(f'{work}/teeth.npz', points=np.concatenate(P), faces=np.concatenate(F), colour=np.concatenate(C).astype('f4'), kind=np.concatenate(kind))
    print(n, 'points,', sum(map(len, F)), 'triangles')
