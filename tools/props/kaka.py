"""Kaka's rifle as Jan sees it in his own hands, and what his hands do with it: public/assets/arms/kaka.glb
python3 tools/props/kaka.py <enfield.glb> <bumstrum_bolt.glb> [out.glb]   Needs numpy, scipy, Pillow; docs/credits/part1_kaka.json says where both models come from.
The rifle stands in units of demo_ak.glb with the right palm at nought: +z ahead, +y up, +x to his left."""
import os, sys
import numpy as np
from scipy.ndimage import distance_transform_edt, gaussian_filter, label, map_coordinates
from scipy.optimize import least_squares
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
from scipy.spatial.transform import Rotation as R

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(HERE + '/../..')
sys.path.insert(0, HERE + '/../characters/arms')
from glb import Glb, Out, Image, trs

UNIT = 0.943 / 110.354
SCALE, PALM = 1.13 / 15.04, np.array([0, 0.022, -0.3])
U = lambda *m: np.array(m) / UNIT
PIVOT = {'base': U(0, 0, 0), 'bolt': U(0, 0.0585, 0.047), 'trigger': U(0, -0.005, 0.072), 'mag': U(0, -0.003, 0.155), 'strap': U(0, 0, 0), 'clip': U(0, 0, 0), 'round': U(0, 0, 0)}

# ---------------------------------------------------------------- the rifle
TILE = {'Metal': (0, 0, 1024), 'Wood': (1024, 0, 1024), 'Mechanic': (0, 1024, 1024), 'Magazine': (1024, 1024, 512), 'Strap': (1536, 1024, 512), 'Ammo': (1024, 1536, 512), 'Plain': (1536, 1536, 512)}
BRASS, COPPER, STEEL = (0.17, 0.2), (0.5, 0.2), (0.83, 0.2)  # places in the plain tile


def loose(p, t):
    _, u = np.unique(p.round(5), axis=0, return_inverse=True)
    u = u.reshape(-1)
    e = np.r_[t[:, :2], t[:, 1:]]
    n = u.max() + 1
    return connected_components(coo_matrix((np.ones(len(e)), (u[e[:, 0]], u[e[:, 1]])), (n, n)), False)[1][u[t[:, 0]]]


def keep(m, h):
    use, t = np.unique(m['tri'][h], return_inverse=True)
    return {**{k: v[use] for k, v in m.items() if k != 'tri'}, 'tri': t.reshape(-1, 3)}


def join(l):
    at = np.cumsum([0] + [len(m['POSITION']) for m in l])
    return {**{k: np.concatenate([m[k] for m in l]) for k in ('POSITION', 'NORMAL', 'TEXCOORD_0')}, 'tri': np.concatenate([m['tri'] + o for m, o in zip(l, at)])}


def tile(uv, name):
    x, y, s = TILE[name]
    return (np.clip(uv, 0.5 / 1024, 1 - 0.5 / 1024) * s + [x, y]) / 2048


def lathe(line, n, at):
    """a round thing along z; `line`: (radius, z) from the back to the tip, metres"""
    line = np.array(line)
    a = np.arange(n + 1) / n * 2 * np.pi
    p = np.stack([np.outer(line[:, 0], np.cos(a)), np.outer(line[:, 0], np.sin(a)), np.repeat(line[:, 1:], n + 1, 1)], -1)
    d = np.gradient(line, axis=0)
    nz = np.stack([np.outer(d[:, 1], np.cos(a)), np.outer(d[:, 1], np.sin(a)), np.repeat(-d[:, :1], n + 1, 1)], -1)
    i = (np.arange(len(line) - 1)[:, None] * (n + 1) + np.arange(n)).reshape(-1)
    t = np.r_[np.c_[i, i + 1, i + n + 2], np.c_[i, i + n + 2, i + n + 1]]
    p, nz = p.reshape(-1, 3), nz.reshape(-1, 3)
    return {'POSITION': p, 'NORMAL': nz / np.maximum(np.linalg.norm(nz, axis=1, keepdims=True), 1e-9), 'TEXCOORD_0': np.tile(tile(np.array([at]), 'Plain'), (len(p), 1)), 'tri': t}


def box(a, b, at):
    a, b = np.minimum(a, b), np.maximum(a, b)
    P, N, T = [], [], []
    for k in range(3):
        for s in (0, 1):
            i, j = (k + 1) % 3, (k + 2) % 3
            q = np.zeros((4, 3))
            q[:, k] = (a, b)[s][k]
            q[:, i] = [a[i], b[i], b[i], a[i]]
            q[:, j] = [a[j], a[j], b[j], b[j]]
            T += [[len(P) * 4 + x for x in f] for f in ([(0, 1, 2), (0, 2, 3)] if s else [(0, 2, 1), (0, 3, 2)])]
            P.append(q)
            N.append(np.tile(np.eye(3)[k] * (2 * s - 1), (4, 1)))
    P = np.concatenate(P)
    return {'POSITION': P, 'NORMAL': np.concatenate(N), 'TEXCOORD_0': np.tile(tile(np.array([at]), 'Plain'), (len(P), 1)), 'tri': np.array(T)}


def moved(m, by):
    return {**m, 'POSITION': m['POSITION'] + by}


STEP = 0.0112  # m from round to round in the strip
TOP = np.array([0, 0.084, 0.1235])  # back end of the lowest round when the strip stands in its guide, before he presses


def rounds():
    case = [(0, 0), (0.0066, 0), (0.0066, 0.0016), (0.0056, 0.0019), (0.0056, 0.003), (0.0058, 0.0036), (0.0052, 0.046), (0.0043, 0.0485), (0.0043, 0.056)]
    tip = [(0.004, 0.056), (0.0039, 0.064), (0.0027, 0.072), (0.0012, 0.0765), (0, 0.0775)]
    one = join([lathe(case, 12, BRASS), lathe(tip, 12, COPPER)])
    return join([moved(one, [0, k * STEP, 0.0012 * (k % 2)]) for k in range(5)])


def strip():
    """five rounds sit with their rims in it"""
    h = 5 * STEP
    y0, y1 = -0.0075, h - 0.0035
    return join([box((-0.0078, y0, -0.0022), (0.0078, y1, -0.0012), STEEL)] + [box((s * 0.0078, y0, -0.0022), (s * 0.0069, y1, 0.0042), STEEL) for s in (-1, 1)] + [box((s * 0.0078, y0, 0.0032), (s * 0.0058, y1, 0.0042), STEEL) for s in (-1, 1)])


def rifle(path):
    g = Glb(path)
    w, out = g.world(), {}
    for i, x in enumerate(g.nodes):
        if 'mesh' not in x:
            continue
        me = g.j['meshes'][x['mesh']]
        what = g.j['materials'][me['primitives'][0]['material']]['name']
        m = g.mesh(me['name'])
        n = m['NORMAL'] @ w[i, :3, :3].T
        m = {
            'POSITION': (m['POSITION'] @ w[i, :3, :3].T + w[i, :3, 3]) * SCALE - PALM,
            'NORMAL': n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9),
            'TEXCOORD_0': tile(m['TEXCOORD_0'], what) if what in TILE else m['TEXCOORD_0'],
            'tri': m['tri'],
        }
        l = loose(m['POSITION'], m['tri'])
        c = m['POSITION'][m['tri']]
        inside = lambda lo, hi: ((c > lo) & (c < hi)).all((1, 2))
        if what in ('Bayonet', 'Ammo'):
            continue
        if what == 'Magazine':
            out['mag'] = [m]
        elif what == 'Mechanic':
            out.setdefault('bolt', []).append(m)
        elif what == 'Strap':
            out['strap'] = [m]
        elif what == 'Metal':
            b = np.isin(l, (8, 11))
            t = inside((-0.008, -0.038, 0.059), (0.008, -0.002, 0.082))
            out.setdefault('bolt', []).append(keep(m, b))
            out['trigger'] = [keep(m, t)]
            out.setdefault('base', []).append(keep(m, ~b & ~t))
        else:
            out.setdefault('base', []).append(m)
    out['round'], out['clip'] = [rounds()], [strip()]
    r = {}
    for k, l in out.items():
        m = join(l)
        m['POSITION'] = m['POSITION'] / UNIT - PIVOT[k]
        r[k] = m
    # the notch of the rear sight is wider and deeper than on the model, or the post would fill it
    p = r['base']['POSITION']
    n = (p[:, 2] > 43) & (p[:, 2] < 45) & (np.abs(p[:, 0]) < 0.35) & (p[:, 1] > 10.2)
    p[n & (p[:, 1] < 10.55), 1] -= 0.3
    p[n, 0] *= 2.3
    return g, r


def pictures(g):
    """one set of 2048 out of the seven of the model"""
    c, o, n = (np.zeros((2048, 2048, 3), np.uint8) for _ in range(3))
    n[:] = (128, 128, 255)
    y, x = np.mgrid[:1024, :1024] / 1024
    rng = np.random.default_rng(3)
    cloud = sum(gaussian_filter(rng.standard_normal((1024, 1024)).astype(np.float32), s, mode='wrap') * s * k for s, k in ((40, 1), (12, 0.7), (3, 0.35)))
    cloud /= cloud.std()
    for i, m in enumerate(g.j['materials']):
        if m['name'] not in TILE:
            continue
        a, b, d = (np.asarray(g.picture(i * 3 + k).resize((1024, 1024), 1)).astype(np.float32) for k in range(3))
        l = a @ [0.3, 0.6, 0.1]
        rough, metal = b[..., 1], b[..., 2]
        # how the bumps turn: ridges stand out bright there, where hands have rubbed them bare
        bend = np.gradient(gaussian_filter(d[..., 0], 1.2), axis=1) - np.gradient(gaussian_filter(d[..., 1], 1.2), axis=0)
        edge = np.clip(bend / 14 - 0.15, 0, 1)
        if m['name'] == 'Wood':
            t = np.clip(l / np.median(l), 0.55, 1.9)[..., None] ** 0.75
            a = np.array([82, 58, 41]) * t * (1 + 0.045 * cloud[..., None]) + edge[..., None] * [38, 30, 22]
            rough = np.clip(rough * 0.55 + 82 + 10 * cloud, 90, 205)
            metal = metal * 0
        elif m['name'] in ('Metal', 'Mechanic', 'Magazine'):
            t = l / np.median(l)
            bare = np.clip((t - 1.25) / 1.5, 0, 1)
            if m['name'] == 'Mechanic':  # the bolt is worked bright by a thousand hands
                a = np.array([146, 142, 134]) * np.clip(t, 0.6, 1.25)[..., None] ** 0.35 * (1 + 0.05 * cloud[..., None])
                rough = np.clip(78 + 14 * cloud + 25 * (1 - np.clip(t, 0, 1)), 55, 140)
            else:
                rust = np.clip(cloud - 1.5, 0, 1) * 0.5
                a = np.array([60, 59, 58]) * np.clip(t, 0.6, 1.1)[..., None] * (1 + 0.07 * cloud[..., None])
                k = np.maximum(bare, edge)[..., None]
                a = a * (1 - k) + np.array([158, 152, 142]) * k
                a = a * (1 - rust[..., None]) + np.array([88, 58, 38]) * rust[..., None]
                rough = np.clip(rough * 0.5 + 62 - 40 * k[..., 0] + 60 * rust, 70, 190)
                metal = 235 - 160 * rust
            if m['name'] == 'Mechanic':
                metal = metal * 0 + 240
        elif m['name'] == 'Strap':
            a = np.array([98, 84, 58]) * np.clip(l / np.median(l), 0.6, 1.4)[..., None] * (1 + 0.1 * cloud[..., None])
            rough, metal = rough * 0 + 225, metal * 0
        X, Y, s = TILE[m['name']]
        orm = np.stack([np.clip(b[..., 0], 60, 255), rough, metal], -1)
        for to, v in ((c, a), (o, orm), (n, d)):
            to[Y : Y + s, X : X + s] = np.asarray(Image.fromarray(np.clip(v, 0, 255).astype(np.uint8)).resize((s, s), 1))
    X, Y, s = TILE['Plain']
    for k, (rgb, r) in enumerate((((186, 148, 82), 90), ((168, 104, 74), 95), ((122, 118, 110), 105))):
        q = slice(X + k * s // 3, X + (k + 1) * s // 3)
        c[Y : Y + s, q], o[Y : Y + s, q] = rgb, (255, r, 240)
    return [Image.fromarray(v) for v in (c, o, n)]


# ---------------------------------------------------------------- how far a point is from the rifle
class Solid:
    """Distance to a closed shape, below 0 inside it, on a grid of 0.2 units (1.7 mm)."""

    def __init__(self, parts, lo, hi, h=0.2):
        self.lo, self.h = np.array(lo, float), h
        size = np.ceil((np.array(hi) - lo) / h).astype(int)
        full = np.zeros(size, bool)
        for p, t in parts:
            c = p[t]
            c = c[((c.max(1) > lo) & (c.min(1) < hi)).all(1)]
            n = np.ceil(np.linalg.norm(c - np.roll(c, 1, 1), axis=2).max(1) / (h * 0.6)).astype(int) + 1
            for k in np.unique(n):
                i, j = np.meshgrid(np.arange(k + 1), np.arange(k + 1), indexing='ij')
                ok = i + j <= k
                w = np.stack([i[ok], j[ok], k - i[ok] - j[ok]], 1) / k
                q = np.floor((np.einsum('kc,ncd->nkd', w, c[n == k]).reshape(-1, 3) - lo) / h).astype(int)
                q = q[((q >= 0) & (q < size)).all(1)]
                full[tuple(q.T)] = True
        # slots and the bore are narrower than a finger: they count as closed
        wide = distance_transform_edt(~full) * h > 0.7
        air = label(wide)[0]
        full |= distance_transform_edt(air != air[0, -1, 0]) * h > 0.75
        self.d = ((distance_transform_edt(~full) - distance_transform_edt(full)) * h).astype(np.float32)

    def __call__(self, p):
        return map_coordinates(self.d, ((p - self.lo) / self.h - 0.5).reshape(-1, 3).T, order=1, mode='nearest').reshape(p.shape[:-1])


# ---------------------------------------------------------------- the hands
FINGERS = ('thumb', 'point', 'middle', 'ring', 'pink')


class Hand:
    """One hand of demo_ak.glb. A pose is a matrix for the wrist and a turn vector for each of its 16 joints, all against the pose the skin was made in."""

    def __init__(self, g, side):
        sk = g.j['skins'][0]
        J, names = sk['joints'], [g.names[i] for i in sk['joints']]
        ib = g.array(sk['inverseBindMatrices']).reshape(-1, 4, 4).transpose(0, 2, 1).astype(float)
        bind = np.linalg.inv(ib)
        wrist = next(i for i, n in enumerate(names) if n.startswith(side + '_wrist'))
        inside = [wrist]
        for i in range(len(J)):
            if g.up[J[i]] in [J[k] for k in inside] and i not in inside:
                inside.append(i)
        self.side, self.names, self.sign = side, [names[i] for i in inside], 1 if side == 'R' else -1
        self.up = [inside.index(J.index(g.up[J[i]])) if i != wrist else -1 for i in inside]
        self.bind = np.stack([np.eye(4) if u < 0 else ib[inside[u]] @ bind[i] for i, u in zip(inside, self.up)])
        rest = g.local()
        for k, i in enumerate(inside[1:], 1):
            self.bind[k, :3, 3] = rest[J[i], :3, 3]
        self.joint = {n.split('_')[1] if n[1] == '_' else 'end%d' % k: k for k, n in enumerate(self.names)}
        m = g.mesh(g.j['meshes'][0]['name'])
        j, w = m['JOINTS_0'].astype(int), m['WEIGHTS_0']
        to = np.full(len(J), 0)
        to[inside] = np.arange(len(inside))
        mine = (np.isin(j, inside) * w).sum(1)
        self.vert = np.nonzero(mine > 0.98)[0]
        j, w = to[j[self.vert]], w[self.vert]
        p = np.c_[m['POSITION'][self.vert], np.ones(len(self.vert))]
        self.W = np.zeros((len(p), len(inside)))
        np.add.at(self.W, (np.arange(len(p))[:, None], j), w)
        self.W /= self.W.sum(1, keepdims=True)
        self.at = np.einsum('kab,nb->nka', ib[inside], p)
        self.near = self.W.argmax(1)
        f = lambda n: next(k for k, x in enumerate(self.names) if x[2:].startswith(n))
        self.chain = {n: [f(n + str(i)) for i in (1, 2, 3)] for n in FINGERS}
        self.palm = next(k for k, x in enumerate(self.names) if 'palm' in x)
        self.tip = {n: next(k for k, u in enumerate(self.up) if u == c[2]) for n, c in self.chain.items()}

    def turn(self, v):
        """turn vectors (16, 3) -> places of the joints against the wrist"""
        m = self.bind.copy()
        m[:, :3, :3] = m[:, :3, :3] @ R.from_rotvec(v).as_matrix()
        return m

    def fk(self, wrist, v):
        m = self.turn(v)
        out = [np.asarray(wrist)]
        for k in range(1, len(m)):
            out.append(out[self.up[k]] @ m[k])
        return np.stack(out)

    def skin(self, w):
        return np.einsum('nk,kab,nkb->na', self.W, w[:, :3], self.at)


class Recorded:
    """The hands of the bolt recording in the space of its gun, on the joints of the other skeleton."""

    def __init__(self, path):
        self.g = g = Glb(path)
        self.at = {n: i for i, n in enumerate(g.names)}
        sk = g.j['skins'][0]
        ib = g.array(sk['inverseBindMatrices']).reshape(-1, 4, 4).transpose(0, 2, 1).astype(float)
        self.bind = {g.names[i]: np.linalg.inv(m) for i, m in zip(sk['joints'], ib)}

    def name(self, side, part):
        if part == 'palm':
            return 'palm_016' if side == 'L' else 'palm_2_040'
        return next(n for n in self.bind if n.startswith(side + '_' + part + '_'))

    def turned(self, hand):
        """how a wrist (or palm) of the other set lies in this one: from the places of the knuckles"""
        root = np.linalg.inv(self.bind[self.name(hand.side, 'wrist')])
        w = hand.fk(np.eye(4), np.zeros((len(hand.up), 3)))
        a = np.array([(root @ self.bind[self.name(hand.side, f + '1')])[:3, 3] for f in FINGERS])
        b = np.array([w[hand.chain[f][0]][:3, 3] for f in FINGERS])
        return R.align_vectors(a, b)[0].as_matrix()

    def pose(self, hand, times):
        """(times, 4, 4) wrists in the space of the gun and (times, joints, 3) turn vectors"""
        w = self.g.world(times)
        inv = np.linalg.inv(w[:, self.at['base']])
        get = lambda part: inv @ w[:, self.at[self.name(hand.side, part)]]
        c = self.turned(hand)
        wrist = get('wrist')
        wrist[:, :3, :3] = wrist[:, :3, :3] @ c
        quarter = R.from_euler('z', 90 * hand.sign, degrees=True).as_matrix()
        v = np.zeros((len(times), len(hand.up), 3))
        T = {0: wrist[:, :3, :3]}
        T[hand.palm] = T[0] @ hand.bind[hand.palm, :3, :3]
        for f, c in hand.chain.items():
            for i, k in enumerate(c):
                T[k] = get(f + str(i + 1))[:, :3, :3] @ quarter
                v[:, k] = R.from_matrix(np.swapaxes(T[hand.up[k]] @ hand.bind[k, :3, :3], 1, 2) @ T[k]).as_rotvec()
        return wrist, v


def pads(hand):
    """for each finger joint the skin on the side that grips"""
    w = hand.fk(np.eye(4), np.zeros((len(hand.up), 3)))
    p, out = hand.skin(w), {}
    for f, c in hand.chain.items():
        for i, k in enumerate(c):
            q = np.nonzero(hand.near == k)[0]
            l = (p[q] - w[k, :3, 3]) @ w[k, :3, :3]
            out[k] = q[l[:, 0] * -hand.sign > np.quantile(l[:, 0] * -hand.sign, 0.75)]
    return out


def fit(hand, wrist, v, solid, touch=(), goals=(), loose_=1.0, hold=(3.0, 1.2), steps=60):
    """Settles a hand on a thing: skin not inside it, the named finger joints on it, goals (joint, place in its space, target, weight) reached, else as little change as possible.
    `hold`: how stiffly the wrist keeps its place (units) and turn (radians)."""
    first = [c[0] for c in hand.chain.values()]
    joints = [k for c in hand.chain.values() for k in c]
    pad = pads(hand)
    some = np.arange(0, len(hand.vert), 2)
    W, at = hand.W[some], hand.at[some]
    bend = np.array([0, hand.sign, 0])

    def pose(x):
        m = np.array(wrist, float)
        m[:3, 3] += x[:3]
        m[:3, :3] = R.from_rotvec(x[3:6]).as_matrix() @ m[:3, :3]
        u = v.copy()
        u[joints] += x[6:21, None] * bend
        u[first, 0] += x[21:26]
        u[hand.chain['thumb'][0], 2] += x[26]
        return m, u

    def miss(x):
        m, u = pose(x)
        w = hand.fk(m, u)
        d = solid(np.einsum('nk,kab,nkb->na', W, w[:, :3], at))
        r = [np.minimum(d - 0.02, 0) * 1.5, x[:3] / hold[0], x[3:6] / hold[1] * 2, x[6:21] * 0.9 / loose_, x[21:27] * 2.5 / loose_]
        flex = u[joints] @ bend
        r.append(np.maximum(flex - 1.65, 0) * 8 + np.minimum(flex + 0.35, 0) * 8)
        for k in touch:
            q = pad[k]
            e = solid(np.einsum('nk,kab,nkb->na', hand.W[q], w[:, :3], hand.at[q]))
            r.append(np.sort(e)[: max(2, len(e) // 4)].mean(keepdims=True) * 2.5)
        for k, p, to, weight in goals:
            r.append((w[k] @ [*p, 1])[:3] * weight - np.array(to) * weight)
        return np.concatenate(r)

    s = least_squares(miss, np.zeros(27), method='trf', x_scale=np.r_[[1.0] * 3, [0.2] * 24], max_nfev=steps, loss='linear', diff_step=1e-3)
    m, u = pose(s.x)
    d = solid(hand.skin(hand.fk(m, u)))
    return m, u, {'deepest mm': round(float(-d.min()) * UNIT * 1000, 1), 'turned deg': round(float(np.degrees(np.linalg.norm(s.x[3:6]))), 1), 'cost': round(s.cost, 2)}


def lay(at, fingers, thumb):
    """a wrist at `at`, its fingers pointing along `fingers`, the thumb side towards `thumb`"""
    z = -np.array(fingers, float) / np.linalg.norm(fingers)
    x = np.cross(thumb, z)
    x /= np.linalg.norm(x)
    m = np.eye(4)
    m[:3, :3], m[:3, 3] = np.stack([x, np.cross(z, x), z], 1), at
    return m


# ---------------------------------------------------------------- where the hands lie
RAISED, BACK = -65, -0.09 / UNIT
AIR = -5.2 * STEP / UNIT  # how far he presses the five rounds down
KNOB = np.array([-5.56, -4.43, 0.01])  # its middle in the space of the bolt
spin = lambda axis, deg: R.from_euler(axis, deg, degrees=True).as_matrix()


def knob(roll, back):
    return np.einsum('...ab,b->...a', spin('z', roll), KNOB) + PIVOT['bolt'] + np.multiply.outer(back, [0, 0, 1])


def poses(gun, ak, rec):
    """the seven ways a hand holds something, each settled on the shape itself"""
    left, right = Hand(ak, 'L'), Hand(ak, 'R')
    at = {k: m['POSITION'] + (TOP / UNIT if k in ('clip', 'round') else PIVOT[k]) for k, m in gun.items()}
    part = lambda k, p=None: (at[k] if p is None else p, gun[k]['tri'])
    bolt = lambda roll, back: part('bolt', gun['bolt']['POSITION'] @ spin('z', roll).T + PIVOT['bolt'] + [0, 0, back])
    solid = lambda lo, hi, *more: Solid([part('base'), part('mag'), *more], (-20, -16, lo), (16, 24, hi))
    c, tip, out = right.chain, right.tip, {}
    w, v = rec.pose(left, [0.0])
    # low enough that no fingertip stands beside the front sight when he aims
    w[0, :3, 3] += [0.6, -2.0, -2]
    q = left.chain
    out['fore'] = fit(left, w[0], v[0], solid(12, 62), [q[f][i] for f in FINGERS for i in (1, 2)] + [q['middle'][0], q['ring'][0]], loose_=1.8, hold=(1.5, 0.6))
    w, v = rec.pose(right, [0.0, 0.8])
    out['grip'] = fit(
        right,
        lay((-6, -4.5, -8), (0.25, 0.3, 0.9), (0.5, 0.85, -0.2)),
        v[0],
        solid(-26, 26, bolt(0, 0)),
        [c[f][i] for f in ('middle', 'ring', 'pink') for i in range(3)] + c['thumb'][1:],
        [(tip['point'], (0, 0, 0.5), U(-0.002, -0.02, 0.083), 1), (tip['thumb'], (0, 0, 0), (1.6, 3.4, -1), 0.3)],
        hold=(2, 0.35),
    )
    m = out['grip'][0].copy()
    m[:3, 3] += [-4.6, -1.6, 0]
    v0 = out['grip'][1].copy()
    v0[[k for f in FINGERS[1:] for k in c[f]]] *= 0.35
    out['off'] = fit(right, m, v0, solid(-26, 26, bolt(0, 0)))
    # where the knob of the recorded gun lies in the recorded hand
    g = rec.g
    p = g.mesh('bolt_sniper_0')['POSITION']
    p = p[p[:, 0] < -4.4]
    m = g.world([0.8])[0]
    m = np.linalg.inv(m[rec.at['base']]) @ m[rec.at['bolt']]
    inside = w[1][:3, :3].T @ (m[:3, :3] @ ((p.min(0) + p.max(0)) / 2) + m[:3, 3] - w[1][:3, 3])
    for name, roll, back in (('down', 0, 0), ('up', RAISED, 0), ('back', RAISED, BACK)):
        m = w[1].copy()
        m[:3, 3] = knob(roll, back) - m[:3, :3] @ inside
        # the knob lies in the hand: two fingers pass in front of it and close round the stalk above and below, the thumb over its back
        mid, turn = knob(roll, back), spin('z', roll)
        o, u, f = np.array([-0.78, -0.62, 0]), np.array([-0.62, 0.78, 0]), np.array([0, 0, 1])
        want = ((tip['point'], -1.5 * o + 1.2 * u + 0.5 * f), (c['point'][2], 0.7 * u + 1.9 * f), (tip['middle'], -1.5 * o - 1.2 * u + 0.5 * f), (c['middle'][2], -0.8 * u + 1.9 * f), (tip['thumb'], -0.9 * o + 0.9 * u - 1.5 * f))
        close = [(k, (0, 0, 0), mid + turn @ to, 1.0) for k, to in want]
        out[name] = fit(right, m, v[1], solid(-34, 26, bolt(roll, back)), c['point'][1:] + c['middle'][1:] + c['thumb'][2:], close, loose_=2.6, hold=(3, 0.6), steps=120)
        out[name][2]['knob mm'] = round(float(np.linalg.norm(right.skin(right.fk(*out[name][:2])) - knob(roll, back), axis=1).min() - 1.05) * UNIT * 1000, 1)
    top = TOP[1] / UNIT + 5 * STEP / UNIT + 0.6
    open_, near = bolt(RAISED, BACK), (0, 0, 0)
    out['hold'] = fit(
        right,
        lay((-8, 18, 4), (0.35, -0.3, 0.9), (0.9, 0.45, 0)),
        v[1],
        solid(-12, 40, open_, part('round'), part('clip')),
        [c['point'][2], c['middle'][2]],
        [(tip['thumb'], near, (0.2, top, 17), 1.2), (tip['point'], near, (-1.7, 13.5, 20), 0.8), (tip['middle'], near, (-1.8, 12, 21.5), 0.6)],
        1.3,
        (4, 0.7),
    )
    m = out['hold'][0].copy()
    m[1, 3] -= 5
    out['press'] = fit(right, m, out['hold'][1], solid(-12, 40, open_, part('clip')), [], [(tip['thumb'], near, (0, top + AIR, 17), 1.5)], 1.3, (4, 0.7))
    return left, right, out


# ---------------------------------------------------------------- what happens when, seconds
RATE = 60
CUT = {'rest': (0, 0), 'shot': (0, 0.3), 'bolt': (0.4, 1.35), 'load': (1.5, 4.0), 'empty': (4.15, 7.45), 'away': (7.6, 8.0), 'draw': (8.1, 8.85), 'idle': (8.95, 9.95), 'blow': (10.1, 11.0)}
LENGTH = 11.1
# the hand: until when it is where. `strip`: five new rounds come with it
# fmt: off
HAND = [
    (0.4, 'grip'), (0.481, 'off'), (0.555, 'down'), (0.62, 'up'), (0.74, 'back'), (0.8, 'back'), (0.93, 'up'), (1.0, 'down'), (1.096, 'off'), (1.2, 'grip'),
    (1.5, 'grip'), (1.604, 'off'), (1.7, 'down'), (1.78, 'up'), (1.91, 'back'), (1.94, 'back'), (2.3, 'pouch'), (2.34, 'pouch'), (2.7, 'over'), (2.77, 'hold'), (2.8, 'hold'), (3.08, 'press'), (3.11, 'press'), (3.42, 'back'), (3.44, 'back'), (3.57, 'up'), (3.65, 'down'), (3.77, 'off'), (3.9, 'grip'),
    (4.15, 'grip'), (4.244, 'off'), (4.33, 'down'), (4.4, 'up'), (4.52, 'back'), (4.54, 'back'), (4.84, 'pouch'), (4.87, 'pouch'), (5.19, 'over'), (5.25, 'hold'), (5.27, 'hold'), (5.52, 'press'), (5.54, 'press'), (5.6, 'flick'), (5.86, 'pouch'), (5.89, 'pouch'), (6.2, 'over'), (6.26, 'hold'), (6.28, 'hold'), (6.53, 'press'), (6.55, 'press'), (6.83, 'back'), (6.85, 'back'), (6.98, 'up'), (7.06, 'down'), (7.19, 'off'), (7.33, 'grip'),
]
STRIPS = [(2.32, 2.77, 2.8, 3.08, 3.5), (4.855, 5.25, 5.27, 5.52, 5.55), (5.875, 6.26, 6.28, 6.53, 6.91)]  # in his hand, in the guide, pressing from, to, flies off
MOMENT = {'bolt': {'back': 0.74, 'eject': 0.72, 'shut': 1.0, 'free': 1.2}, 'load': {'back': 1.91, 'in': 2.77, 'full': 3.08, 'shut': 3.65, 'free': 3.95}, 'empty': {'back': 4.52, 'in': 5.25, 'half': 5.52, 'in2': 6.26, 'full': 6.53, 'shut': 7.06, 'free': 7.38}, 'draw': {'up': 8.6}, 'blow': {'hit': 10.22}}
# knocks the gun gets from his hand: when, (place, turn in degrees) it is thrown by
KNOCK = [(1.91, (0, 0, -9), (3, 0, 0)), (2.77, (0, -9, 0), (-5, 0, -3)), (3.06, (0, -13, 0), (-8, 0, -5)), (3.56, (0, 0, 10), (-5, 0, 0)), (3.65, (0, -6, 0), (0, 0, -9)), (4.52, (0, 0, -10), (3, 0, 0)), (5.25, (0, -9, 0), (-5, 0, -3)), (5.5, (0, -13, 0), (-8, 0, -5)), (6.26, (0, -9, 0), (-5, 0, -3)), (6.51, (0, -13, 0), (-8, 0, -5)), (6.97, (0, 0, 10), (-5, 0, 0)), (7.06, (0, -6, 0), (0, 0, -9))]
# (recorded second, ours): how the gun itself rocks
WARP = [[(0, 0), (0.4, 0.3)], [(0.4, 0.4), (0.67, 0.555), (0.73, 0.62), (0.93, 0.74), (1.2, 0.8), (1.33, 0.93), (1.53, 1.0), (2.0, 1.3)], [(3.86, 7.6), (4.2, 8.0), (4.2, 8.1), (4.4, 8.4), (4.74, 8.85)], [(4.74, 8.95), (5.53, 9.95)], [(5.53, 10.1), (5.6, 10.22), (5.8, 10.34), (6.5, 11.0)]]
# the calm of a man who tips the rifle to look into it: (time, muzzle up, tilt, degrees; higher, units)
TIP = [(0.4, 0, 0, 0), (0.62, -2, 2, 2.6), (0.8, -2.5, 4, 3.4), (1.0, -1, 1, 1.8), (1.33, 0, 0, 0), (1.5, 0, 0, 0), (1.95, 1, 5, 1), (2.4, 3, 9, 1.5), (3.1, 2, 8, 1), (3.6, 0, 3, 0.5), (3.9, 0, 0, 0), (4.15, 0, 0, 0), (4.55, 1, 5, 1), (4.95, 3, 9, 1.5), (5.5, 2, 8, 1), (5.95, 3, 10, 1.5), (6.5, 2, 8, 1), (7.0, 0, 3, 0.5), (7.33, 0, 0, 0)]
# fmt: on
SHOULDER = {'L': np.array([19.0, -5.0, -14.0]), 'R': np.array([-9.0, -4.0, -27.0])}
ELBOW = {'L': np.array([0.5, -1.0, -0.1]), 'R': np.array([-0.75, -1.0, 0.0])}
PLACE = np.array([0, 4.26, 0.36])  # of the gun, as in demo_ak.glb
PARK = np.array([0, -40.0, -70.0])  # behind him: a strip nobody sees

ease = lambda x: np.clip(x, 0, 1) ** 3 * (10 - 15 * np.clip(x, 0, 1) + 6 * np.clip(x, 0, 1) ** 2)
hit = lambda x: np.clip(x, 0, 1) ** 1.7  # speeds up until it knocks against something


def slerp(a, b, k):
    d = R.from_matrix(a[:3, :3].T @ b[:3, :3]).as_rotvec()
    m = np.eye(4)
    m[:3, :3], m[:3, 3] = a[:3, :3] @ R.from_rotvec(d * k).as_matrix(), a[:3, 3] * (1 - k) + b[:3, 3] * k
    return m


def leave(s, P):
    """from the grip (0) over the open hand (1) to the knob (2), and back the same way"""
    if s < 1:  # the fingers open first
        m, v, w, k = slerp(P['grip'][0], P['off'][0], s**2), P['grip'][1], P['off'][1], np.sin(np.pi / 2 * min(1, 1.5 * s))
    else:
        x = s - 1
        m, v, w, k = slerp(P['off'][0], P['down'][0], 1 - (1 - x) ** 1.6), P['off'][1], P['down'][1], x**2.5
        m[0, 3] -= 3 * np.sin(np.pi * x)
    v = v + (w - v) * k
    if 'way' in P:  # what settling it on the rifle has changed
        n = P['way']
        i = min(int(s / 2 * (len(n) - 1)), len(n) - 2)
        f = s / 2 * (len(n) - 1) - i
        d = n[i] * (1 - f) + n[i + 1] * f
        m[:3, 3] += d[0]
        v = v + d[1:]
    return m, v


def travel(t, hand, P):
    """right wrist, finger turns, bolt (roll, back), all in the space of the gun"""
    i = max(0, min(len(HAND) - 2, np.searchsorted([h[0] for h in HAND], t, 'right') - 1))
    (ta, a), (tb, b) = HAND[i], HAND[i + 1]
    x = np.clip((t - ta) / (tb - ta), 0, 1)
    ON = ('down', 'up', 'back')
    if a in ON and b in ON:
        k = x if a == b else {'downup': hit(x) * 0.5 + ease(x) * 0.5, 'updown': ease(x), 'upback': 0.5 * hit(x) + 0.5 * ease(x), 'backup': 0.5 * hit(x) + 0.5 * ease(x)}[a + b]
        roll = lambda n: 0 if n == 'down' else RAISED
        back = lambda n: BACK if n == 'back' else 0
        ro, ba = roll(a) + (roll(b) - roll(a)) * k, back(a) + (back(b) - back(a)) * k
        m = slerp(P[a][0], P[b][0], k)
        away = [P[n][0][:3, 3] - knob(roll(n), back(n)) for n in (a, b)]
        m[:3, 3] = knob(ro, ba) + away[0] * (1 - k) + away[1] * k
        return m, P[a][1] * (1 - k) + P[b][1] * k, ro, ba
    k = ease(x)
    if a + b == 'holdpress':
        k = 0.6 * ease(x) + 0.4 * hit(x)
    m, v = slerp(P[a][0], P[b][0], k), P[a][1] * (1 - k) + P[b][1] * k
    way = ('grip', 'off', 'down')
    if a != b and a in way and b in way:
        m, v = leave(way.index(a) + (way.index(b) - way.index(a)) * x, P)
    s = np.sin(np.pi * x) ** 2
    out = {'pressback': (-4, 3, 0), 'backpouch': (-4, 1, 2), 'pouchover': (-5, 5, 3), 'flickpouch': (-5, 3, 2)}.get(a + b)
    if out:
        m[:3, 3] += np.array(out) * s
        v = v * (1 - 0.3 * s)
    n = max((h for h in HAND[: i + 1] if h[1] in ON), key=lambda h: h[0], default=(0, 'down'))[1]
    return m, v, 0 if n == 'down' else RAISED, BACK if n == 'back' else 0


def rocking(rec, times):
    """how the gun moves in his hands: (n, 4, 4) against its place at rest"""
    out = np.tile(np.eye(4), (len(times), 1, 1))
    at = rec.at['base']
    first = np.linalg.inv(rec.g.world([0.0])[0, at])
    for l in WARP:
        q, u = np.array(l).T
        h = (times >= u[0] - 1e-6) & (times <= u[-1] + 1e-6)
        fine = np.linspace(u[0], u[-1], 1 + int(round((u[-1] - u[0]) * 960)))
        m = first @ rec.g.world(np.interp(fine, u, q))[:, at]
        v = np.c_[R.from_matrix(m[:, :3, :3]).as_rotvec(), m[:, :3, 3]]
        if l is not WARP[0]:  # it was drawn in straight lines from pose to pose
            v = gaussian_filter(v, (18, 0), mode='nearest')
            v *= ease(np.minimum(fine - u[0], u[-1] - fine) / 0.05)[:, None]
        z = np.stack([np.interp(times[h], fine, v[:, k]) for k in range(6)], 1)
        out[h, :3, :3], out[h, :3, 3] = R.from_rotvec(z[:, :3]).as_matrix(), z[:, 3:]
    t, up, tilt, high = np.array(TIP).T
    from scipy.interpolate import PchipInterpolator

    inside = (times >= t[0]) & (times <= t[-1])
    e = np.zeros((len(times), 6))
    e[inside, 1], e[inside, 3], e[inside, 5] = (PchipInterpolator(t, k)(times[inside]) for k in (high, -up, tilt))
    for when, p, r in KNOCK:
        x = np.clip(times - when + 0.015, 0, None)
        swing = np.exp(-13 * x) * np.sin(24 * x) / 10 * (x < 0.5)
        e += swing[:, None] * np.r_[p, np.negative(r[0]), r[1], r[2]] * [1, 1, 1, 2, 2, 2]
    own = np.tile(np.eye(4), (len(times), 1, 1))
    own[:, :3, :3], own[:, :3, 3] = R.from_euler('xyz', e[:, 3:], degrees=True).as_matrix(), e[:, :3]
    return out @ own


def strips(t, hand, P):
    """places of the strip and of its rounds in the space of the gun"""
    parked = np.eye(4)
    parked[:3, 3] = PARK
    stand = np.eye(4)
    stand[:3, 3] = TOP / UNIT
    clip, rounds_ = parked, stand.copy()
    rounds_[1, 3] += AIR - 4  # down in the magazine
    for take, seat, a, b, off in STRIPS:
        if take <= t < seat:
            m = travel(t, hand, P)[0]
            clip = rounds_ = m @ np.linalg.inv(P['hold'][0]) @ stand
        elif seat <= t < off + 0.55:
            clip, rounds_ = stand.copy(), stand.copy()
            rounds_[1, 3] += AIR * (0.6 * ease((t - a) / (b - a)) + 0.4 * hit((t - a) / (b - a)))
            if t > off:
                x = t - off
                clip[:3, 3] += [-170 * x, 190 * x - 574 * x * x, -30 * x]
                clip[:3, :3] = R.from_rotvec(np.array([4, -3, 11]) * x).as_matrix()
            rounds_[1, 3] -= 4 * ease((t - b - 0.32) / 0.16)
    return clip, rounds_


def reach(hand, wrist, shoulder, pole, bind):
    """upper arm and forearm to a wrist; both turn about themselves so that nothing is wrung between elbow and wrist"""
    up, low = 31.83, 32.11
    d = wrist[:3, 3] - shoulder
    l = np.linalg.norm(d)
    if l > 0.985 * (up + low):  # the shoulder comes along
        shoulder = shoulder + d * (1 - 0.985 * (up + low) / l)
        d = wrist[:3, 3] - shoulder
        l = np.linalg.norm(d)
    n = d / l
    side = pole - n * (pole @ n)
    side /= np.linalg.norm(side)
    a = (up * up - low * low + l * l) / (2 * l)
    elbow = shoulder + n * a + side * np.sqrt(max(up * up - a * a, 0))

    def bone(frm, to, child, rest):
        z = (frm - to) / np.linalg.norm(frm - to)
        x = np.cross([0.3, 0.9, 0.1], z)
        x /= np.linalg.norm(x)
        m = np.stack([x, np.cross(z, x), z], 1)
        for _ in range(12):
            q = R.from_matrix(rest.T @ m.T @ child).as_quat()
            f = 2 * np.arctan2(q[2], q[3])
            m = m @ spin('z', np.degrees((f + np.pi) % (2 * np.pi) - np.pi) * 0.9)
        return m

    fore = bone(elbow, wrist[:3, 3], wrist[:3, :3], bind[1])
    return shoulder, bone(shoulder, elbow, fore, bind[0]), fore


def moves(gun, ak, rec):
    """every joint and part, 60 times a second"""
    left, right, P = poses(gun, ak, rec)
    for k, a in P.items():
        print(f'{k:6}', a[2])
    P['flick'] = (P['press'][0].copy(), P['press'][1] * 0.8)
    P['flick'][0][:3, 3] += [-6, 5, -1]
    P['over'] = (P['hold'][0].copy(), P['hold'][1])
    P['over'][0][:3, 3] += [-0.6, 3.2, -0.4]
    P['over'][0][:3, :3] = spin('z', 7) @ P['over'][0][:3, :3]
    rifle_ = Solid([(gun[k]['POSITION'] + PIVOT[k], gun[k]['tri']) for k in ('base', 'mag', 'trigger')], (-20, -16, -26), (16, 24, 26))
    way = np.zeros((21, 1 + len(right.up), 3))
    for i in range(1, 20):
        m, v = leave(i / 10, P)
        q, u, _ = fit(right, m, v, rifle_, loose_=2, hold=(6, 0.02), steps=25)
        way[i, 0], way[i, 1:] = q[:3, 3] - m[:3, 3], u - v
    P['way'] = way
    P['pouch'] = (lay((-15, -24, -14), (0.1, -0.85, 0.5), (0.6, 0.45, 0.6)), P['hold'][1])
    n = int(LENGTH * RATE) + 1
    times = np.arange(n) / RATE
    rock = rocking(rec, times)
    sk = ak.j['skins'][0]
    J = {ak.names[i]: i for i in sk['joints']}
    ib = {ak.names[i]: m for i, m in zip(sk['joints'], ak.array(sk['inverseBindMatrices']).reshape(-1, 4, 4).transpose(0, 2, 1).astype(float))}
    bind = lambda up, k: (ib[up] @ np.linalg.inv(ib[k]))[:3, :3]
    turn, place, parts = {k: np.zeros((n, 3, 3)) for k in J if k != '_rootJoint'}, {}, {k: np.tile(np.eye(4), (n, 1, 1)) for k in ('base', 'bolt', 'trigger', 'mag', 'strap', 'clip', 'round')}
    parts['base'] = rock.copy()
    parts['base'][:, :3, 3] += PLACE
    for k in ('mag', 'strap'):
        parts[k][:, :3, 3] = PIVOT[k]
    for i, t in enumerate(times):
        m, v, roll, back = travel(t, right, P)
        pull = np.interp(t, [0, 0.02, 0.12, 0.24], [0, 1, 1, 0])
        v = v.copy()
        v[right.chain['point'][1:], 1] += 0.16 * pull
        parts['trigger'][i, :3, :3], parts['trigger'][i, :3, 3] = spin('x', 15 * pull), PIVOT['trigger']
        parts['bolt'][i, :3, :3], parts['bolt'][i, :3, 3] = spin('z', roll), PIVOT['bolt'] + [0, 0, back]
        parts['clip'][i], parts['round'][i] = strips(t, right, P)
        for h, wrist, u in ((right, m, v), (left, P['fore'][0], P['fore'][1])):
            arm, elbow = (next(k for k in J if k.startswith(h.side + x)) for x in ('_arm', '_elbow'))
            wrist = parts['base'][i] @ wrist
            s, a, e = reach(h, wrist, SHOULDER[h.side], ELBOW[h.side], (bind(arm, elbow), bind(elbow, h.names[0])))
            place.setdefault(arm, np.zeros((n, 3)))[i] = s
            turn[arm][i], turn[elbow][i], turn[h.names[0]][i] = a, a.T @ e, e.T @ wrist[:3, :3]
            f = h.turn(u)
            for k, name in enumerate(h.names[1:], 1):
                turn[name][i] = f[k, :3, :3]
    return times, turn, place, parts


def save(path, ak, gun, maps, times, turn, place, parts):
    """the joints stand as they do in demo_ak.glb; the gun hangs beside them"""
    o = Out()
    N = o.j['nodes']
    joints = {ak.names[i] for i in ak.j['skins'][0]['joints']}
    want = lambda i: ak.names[i] in joints or any(want(c) for c in ak.nodes[i].get('children', []))
    number = {}

    def copy(i):
        number[i] = len(N)
        x = {k: v for k, v in ak.nodes[i].items() if k in ('name', 'translation', 'rotation', 'scale', 'matrix')}
        N.append(x)
        c = [copy(k) for k in ak.nodes[i].get('children', []) if want(k)]
        if c:
            x['children'] = c
        return number[i]

    copy(0)
    t = [o.picture(im, q, n) for im, q, n in zip(maps, (90, 86, 88), ('kaka_col', 'kaka_orm', 'kaka_nor'))]
    o.j['materials'].append({'name': 'kaka', 'normalTexture': {'index': t[2]}, 'occlusionTexture': {'index': t[1]}, 'pbrMetallicRoughness': {'baseColorTexture': {'index': t[0]}, 'metallicRoughnessTexture': {'index': t[1]}}})
    where = {}
    for k in parts:
        where[k] = len(N)
        N.append({'name': k, 'translation': parts[k][0, :3, 3].tolist(), 'children': [len(N) + 1]})
        N.append({'name': k + '_kaka_0', 'mesh': o.mesh(k + '_kaka_0', gun[k], 0)})
    N[where['base']]['children'] += [i for k, i in where.items() if k != 'base']
    root = next(x for x in N if '_rootJoint' in [N[c]['name'] for c in x.get('children', [])])
    root['children'].append(where['base'])
    a = {'name': 'allanims', 'channels': [], 'samplers': []}
    whole, still = o.array(times.astype(np.float32), 'SCALAR', True), o.array(times[[0, -1]].astype(np.float32), 'SCALAR', True)

    def track(node, what, v):
        moves_ = np.ptp(v, 0).max() > 1e-5
        a['samplers'].append({'input': whole if moves_ else still, 'output': o.array((v if moves_ else v[[0, -1]]).astype(np.float32), 'VEC4' if what == 'rotation' else 'VEC3')})
        a['channels'].append({'sampler': len(a['samplers']) - 1, 'target': {'node': node, 'path': what}})

    def quats(m):
        q = R.from_matrix(m).as_quat()
        flip = np.cumprod(np.r_[1, np.where((q[1:] * q[:-1]).sum(1) < 0, -1, 1)])
        return q * flip[:, None]

    at = {ak.names[i]: k for i, k in number.items()}
    for k, m in turn.items():
        track(at[k], 'rotation', quats(m))
        rest = ak.nodes[ak.at(k)].get('translation', [0, 0, 0])
        track(at[k], 'translation', place[k] if k in place else np.tile(rest, (len(times), 1)))
    for k, m in parts.items():
        track(where[k], 'rotation', quats(m[:, :3, :3]))
        track(where[k], 'translation', m[:, :3, 3])
    o.j['animations'] = [a]
    return o.save(path)


if __name__ == '__main__':
    out = sys.argv[3] if len(sys.argv) > 3 else ROOT + '/public/assets/arms/kaka.glb'
    ak = Glb(ROOT + '/public/assets/arms/demo_ak.glb')
    model, gun = rifle(sys.argv[1])
    size = save(out, ak, gun, pictures(model), *moves(gun, ak, Recorded(sys.argv[2])))
    print({k: len(m['tri']) for k, m in gun.items()}, sum(len(m['tri']) for m in gun.values()), 'triangles', round(size / 1e6, 2), 'MB')
