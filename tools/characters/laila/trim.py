"""What makes the outfit hers: the hood that lies on her back, the fleece collar, pockets, band, cuffs and cords. All places are read from the approved pictures."""
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from scipy.interpolate import CubicSpline, PchipInterpolator
from scipy.spatial import cKDTree
import jacket as J
from fall import fall, skin, soft_noise
from wear import Piece, Sheet, Surface, bend, button, curve, flap, grid, patch, ribbon, solid, tube, unbend

unit = lambda a: a / np.maximum(np.linalg.norm(a, axis=-1, keepdims=True), 1e-9)
def tree(p): return BVHTree.FromPolygons(p.points.tolist(), [list(map(int, f)) for f in p.faces])

def fleece(p):
    """Turn-down collar of thick cream fleece: stands under the hood, falls wide over the shoulder, blunt points on the chest."""
    line = p.points[J.neckline(p)]; way = np.r_[0, np.cumsum(np.linalg.norm(np.diff(line, axis=0), axis=1))]; N = 73; s = np.linspace(0, 1, N); B = np.stack([np.interp(s * way[-1], way, line[:, k]) for k in range(3)], 1)
    for _ in range(20): B[1:-1] = B[1:-1] * .5 + (B[2:] + B[:-2]) * .25
    O = unit(B[:, :2] - [0, .012]); tip = np.abs(2 * s - 1) ** 3; side = np.sign(2 * s - 1); long = .054 + .026 * tip; pts = []
    rear = J.smooth(1.7 - 2.6 * np.abs(2 * s - 1))[:, None]  # low behind, where the hood lies on it
    for o, h in [(-.003, 0.), (-.004, .009), (-.002, .017), (.004, .022), (.011, .022)]: pts.append(np.c_[B[:, :2] + O * (o + .004 + .008 * rear), B[:, 2] + h * (1 - .75 * tip) * (1 - .85 * rear[:, 0]) - .003])
    low = tree(p); down = unit(np.c_[O * .95, np.full(N, -.80)] + np.c_[side * tip * 1.35, -.10 * tip, .55 * tip]); crest = pts[-1]
    for k in np.linspace(0, 1, 9)[1:]:
        q = crest + down * (long * k)[:, None]
        for i in range(N):
            hit, n, _, _ = low.find_nearest(Vector(q[i])); n = np.array(n); n = n if n @ np.r_[O[i], .4] > 0 else -n; off = (q[i] - np.array(hit)) @ n; gap = .0155 - .004 * k
            q[i] += n * (gap - off) * (1 if off < gap else .75 * k)
        pts.append(q)
    g = np.array(pts)
    for _ in range(3): g[4:-1, 1:-1] = g[4:-1, 1:-1] * .5 + .125 * (g[3:-2, 1:-1] + g[5:, 1:-1] + g[4:-1, :-2] + g[4:-1, 2:])
    M = len(g); near = cKDTree(p.points); W = np.array([p.weights[near.query(B)[1]] * (1 - f) + p.weights[near.query(q)[1]] * f for q, f in zip(g, np.r_[np.zeros(5), np.linspace(.15, 1, M - 5)])])
    c = Piece('collar', g.reshape(-1, 3), grid(N, M), W.reshape(-1, W.shape[-1]), p.names); uv = np.stack([np.tile(s * way[-1], M), np.repeat(np.linspace(0, .11, M), N)], 1); c.uv = [uv[f] for f in c.faces]; return c

def coat(p, suit):
    """Sews on the denim jacket: collar, front strips, pockets with pointed flaps, slanted side pockets, band, cuffs, metal buttons."""
    q, n = p.points, p.normals(); trunk = p.sleeve < .45; F = Sheet(p, q[:, [0, 2]], trunk & (n[:, 1] < .25) & (q[:, 1] < .03)); O = J.OPEN[::-1]; edge = lambda t, k: np.interp(t, O[:, 0], O[:, k]); cloth, metal = [], []; up_ = np.array([0, 0, 1.]); HEM, BAND = J.HEM, J.BAND
    press = lambda S, at, high, size: metal.append(button('b', *(lambda a, m, w: (a[0] + m[0] * high, m[0], up_, size, p.names, w[0]))(*S.at([at]))))
    for s, k in ((-1, 1), (1, 2)):
        inner, outer = (lambda t: edge(t, k) + s * .0012), (lambda t: edge(t, k) + s * .036); l, r = (outer, inner) if s < 0 else (inner, outer); cloth.append(patch(f'strip{k}', F, l, r, HEM + BAND + .002, 1.40, 5, 40, .0022, sink=.002))
        a, b = sorted((s * .095, s * .158)); m = (a + b) / 2; left = lambda t: np.interp(t, [1.166, 1.186], [m - .006, a + .005]); right = lambda t: np.interp(t, [1.166, 1.186], [m + .006, b - .005])
        cloth.append(patch(f'pocket{k}', F, left, right, 1.166, 1.285, 12, 16, .0024, .0020)); cloth.append(flap(f'flap{k}', F, a - .003, b + .003, 1.302, .046, .020, .0056)); press(F, (m, 1.302 - .034), .0060, .0062)
        for t in (1.281, 1.184, 1.085, .990): press(F, (edge(t, k) + s * .018, t), .0026, .0078)
    a = np.arctan2(q[:, 0], -(q[:, 1] - .01)); low = trunk & (q[:, 2] < HEM + .12); L, R = a[low & (a > 0)].min() + .010, a[low & (a < 0)].max() - .010; back = Sheet(p, np.c_[np.where(a < 0, a + 2 * np.pi, a), q[:, 2]], low)
    cloth.append(patch('band', back, lambda t: L, lambda t: R + 2 * np.pi, HEM + .001, HEM + BAND, 110, 8, .0032, sink=.002))
    for at in (L + .10, R + 2 * np.pi - .10): press(back, (at, HEM + BAND / 2), .0036, .0078)
    for s in (1, -1):
        c = np.pi - s * 1.16; cloth.append(patch('tab', back, lambda t: c - .17, lambda t: c + .17, HEM + .009, HEM + BAND - .009, 12, 6, .0056))
        for o in (.05, .12): press(back, (c + s * o, HEM + BAND / 2), .0058, .0066)
    side = Sheet(p, np.c_[a, q[:, 2]], trunk & (np.abs(a) < 2.6))
    for s in (1, -1):
        lo, hi = 1.0, 1.125; c = lambda t: s * np.interp(t, [lo, hi], [1.02, 1.16]); cloth.append(patch('welt', side, lambda t: c(t) - .07, lambda t: c(t) + .07, lo, hi, 5, 12, .0034))
    near = cKDTree(q)
    for x in J.seams(p, suit):
        if x.name == 'armhole':  # runs out under the cloth before the armpit
            z = x.points[:, 2]; low_ = J.armhole(suit, 'L', 1)[0][2] - .035; x.points -= n[near.query(x.points)[1]] * (.008 * J.smooth((low_ + .035 - z) / .035))[:, None]; keep = [i for i, f in enumerate(x.faces) if z[list(f)].max() > low_]; x.faces, x.uv = [x.faces[i] for i in keep], [x.uv[i] for i in keep]
        cloth.append(x)
    for S, s in (('L', 1), ('R', -1)):
        on = (p.sleeve > .6) & (q[:, 0] * s > 0); g, t = J.round_arm(p.rest, suit, S, s); E = Sheet(p, np.c_[g, t], on & (np.abs(g) < 2.6)); seam = Sheet(p, np.c_[np.where(g < 0, g + 2 * np.pi, g), t], on & (np.abs(g) > .05)); end = t[on].max(); B = J._both(E, seam)
        cloth.append(patch(f'cuff{S}', B, lambda v: -np.pi, lambda v: np.pi, end - J.CUFF, end - .0012, 48, 8, .0024, sink=.002)); press(B, (.75, end - J.CUFF / 2), .0030, .0072); p.points = p.points - n * (.0035 * on * J.smooth((t - end + J.CUFF - .002) / .006))[:, None]
    c = fleece(p); c.uv = [np.c_[.03 + u[:, 0], 1.095 + u[:, 1] * .8] / J.WIDE for u in c.uv]; tri = np.array([p.part[i] for i, f in enumerate(p.faces) for _ in range(len(f) - 2)])
    from cloth import follow
    for x in cloth: x.uv = follow(x, p, p.uv, tri)
    rim = np.unique([(i + j * 73) for j in range(len(c.points) // 73) for i in range(73) if i in (0, 72) or j == len(c.points) // 73 - 1]); wool = J.thicker(c, .011).split(); wool.points += wool.normals() * (.0055 * (soft_noise(wool.points, .012, 5) - .5) + .0040 * (soft_noise(wool.points, .0055, 9) - .5))[:, None] * J.smooth(cKDTree(c.points[rim]).query(wool.points)[0] / .010)[:, None]
    return dict(denim=[J.thicker(p, .004)] + cloth, fleece=[wool], metal=metal, flat=[p, c])

# the hood as it lies: angle from the middle of the back (0) to the V in front (180); for each row: x, y, z. From the front, the side and the back picture
A = np.array([0, 45, 90, 135, 180.])
HOOD = dict(
    neck=[(0, .064, 1.466), (.050, .048, 1.468), (.066, 0, 1.462), (.050, -.044, 1.450), (-.009, -.066, 1.430)],
    wall=[(0, .092, 1.500), (.064, .075, 1.508), (.083, .015, 1.512), (.060, -.047, 1.476), (-.009, -.073, 1.441)],
    rim=[(0, .130, 1.519), (.082, .103, 1.528), (.104, .030, 1.536), (.074, -.051, 1.490), (-.009, -.082, 1.447)],
    over=[(0, .156, 1.503), (.104, .127, 1.508), (.128, .036, 1.518), (.090, -.055, 1.481), (-.009, -.087, 1.442)],
    out=[(0, .176, 1.444), (.120, .144, 1.469), (.139, .040, 1.482), (.098, -.056, 1.461), (-.009, -.088, 1.427)],
    low=[(0, .178, 1.384), (.104, .154, 1.415), (.134, .042, 1.450), (.096, -.054, 1.436), (-.009, -.085, 1.409)],
    under=[(0, .160, 1.356), (.080, .134, 1.393), (.118, .036, 1.436), (.086, -.050, 1.423), (.004, -.080, 1.399)],
    back=[(0, .120, 1.396), (.060, .096, 1.423), (.092, .020, 1.450), (.070, -.046, 1.425), (-.009, -.075, 1.401)])

def hood(suit, pose, sweater, coat_):
    """Built as she stands, let down on the jacket under its own weight, then taken back to the resting pose."""
    N, M = 97, 40; th = np.linspace(-180, 180, N); rows = []
    for pts in HOOD.values():
        P = np.array(pts, float); full, at = np.r_[P[:0:-1] * [-1, 1, 1], P], np.r_[-A[:0:-1], A]; rows.append(np.stack([PchipInterpolator(at, full[:, k])(th) if k != 0 else CubicSpline(at, full[:, 0])(th) for k in range(3)], -1))
    R = np.array(rows); way = np.r_[0, np.cumsum(np.linalg.norm(np.diff(R, axis=0), axis=2).mean(1))]; way /= way[-1]; g = CubicSpline(way, R)(np.linspace(0, 1, M)); g[..., 1] -= .0045 * np.clip((th - 135) / 30, 0, 1); pts = g.reshape(-1, 3); faces = grid(N, M)
    solids = [sweater] + [x for x in coat_['denim'][:1] + coat_['fleece']]; P, F, k = [], [], 0
    for x in solids: P.append(bend(x.points, x.weights, pose)); F += [[i + k for i in f] for f in x.faces]; k += len(x.points)
    P = np.concatenate(P); under = BVHTree.FromPolygons(P.tolist(), F); t = np.repeat(np.linspace(0, 1, M), N); front = np.tile(np.abs(th), M)
    for e in range(6):  # out of what it lies on, then smooth again, the last time only out
        for i in np.where(t > .40)[0]:
            hit, n, _, d = under.find_nearest(Vector(pts[i])); off = (pts[i] - np.array(hit)) @ np.array(n)
            if off < .004 and d < .05: pts[i] += np.array(n) * (.004 - off)
        if e < 5: G = pts.reshape(M, N, 3); G[1:-1, 1:-1] = G[1:-1, 1:-1] * .4 + .15 * (G[:-2, 1:-1] + G[2:, 1:-1] + G[1:-1, :-2] + G[1:-1, 2:])
    pins = (t < .10) | (t > .97) | (front > 146); b, bn = skin(*[(bend(x.points, x.weights, pose), x.faces) for x in coat_['denim'][:1]][0]); longer = lambda m, d: 1 + .035 * soft_noise(m, .05, 3)
    x = fall(pts, faces, pins, b, bn, longer, weight=.42, bend=2.4e-5, stay=9, worn=.05, seconds=.7, thick=.005, seed=11, rough=.001)
    W = np.zeros((len(x), len(suit.names))); near = cKDTree(P); w_all = np.concatenate([s.weights for s in solids]); arm = [i for i, a in enumerate(suit.names) if any(k in a for k in ('UpperArm', 'Forearm', 'Hand', 'Finger'))]; w_all = w_all.copy(); chest = suit.names.index('Spine2'); w_all[:, chest] += w_all[:, arm].sum(1); w_all[:, arm] = 0
    d, i = near.query(x, 12); k = 1 / (d + .01); W = np.einsum('vk,vkb->vb', k, w_all[i]) / k.sum(1)[:, None]; W /= W.sum(1, keepdims=True); p = Piece('hood', x, faces, W, suit.names); p.soften_weights(8); p.points = unbend(x, p.weights, pose)
    uv = np.stack([np.tile(np.linspace(0, .92, N), M), np.repeat(np.linspace(0, .36, M), N)], 1); p.uv = [uv[f] for f in faces]; p.rim = np.argmin(np.abs(np.linspace(0, 1, M) - way[2])); p.shape = (M, N); return p

def cords(hood_, sweater):
    """Two flat cords from the hood down the front of the sweater, with metal ends."""
    M, N = hood_.shape; X = hood_.points.reshape(M, N, 3); t = BVHTree.FromPolygons(sweater.points.tolist() + hood_.points.tolist(), [list(map(int, f)) for f in sweater.faces] + [[int(i) + len(sweater.points) for i in f] for f in hood_.faces]); near = cKDTree(sweater.points); out = []
    for s, long in ((1, .205), (-1, .150)):
        c = N // 2 + s * int(N / 2 * 161 / 180); a = X[int(hood_.rim) + 9, c]; a = a + [0, -.003, 0]; L = [a + [0, .0015, .001], a]
        for k in np.linspace(.08, 1, 12):
            q = a + np.array([s * .004 * np.sin(5 * k), -.02, -long * k]); hit = t.ray_cast(Vector(q + [0, -.25, 0]), Vector((0, 1, 0)))[0]; L.append(np.array([q[0], (hit[1] if hit else a[1]) - .0040, q[2]]))
        L = curve(L, 30); w = sweater.weights[near.query(L)[1]]; out.append(('jersey', solid('cord', tube(L, .0026, 6, flat=.7), np.repeat(w, 6, 0), sweater.names))); e = L[-1]; out.append(('metal', solid('end', tube([e + [0, 0, .003], e - [0, 0, .008], e - [0, 0, .019]], [.0030, .0032, .0028], 8), w[-1], sweater.names)))
    return out

def ribbed(p):
    """Draws the lower edge of the sweater in, with the cloth lying over it."""
    z = p.points[:, 2]; c = np.c_[np.zeros_like(z), np.full_like(z, .002)]; d = p.points[:, :2] - c; r = np.linalg.norm(d, axis=1); by = .011 * np.exp(-(((z - .998) / .022) ** 2)) - .005 * (z < .968); p.points[:, :2] = c + d * ((r + by) / r)[:, None]; return p

def cargo(p, suit):
    """Bellows pockets with a flap on the outside of each thigh; the rest is in the pictures."""
    import trousers as T
    S = Surface(p); out = []; v = lambda z: T.spot(0, z, 0)[1]; C, Z, FL = (17.0, 34.5), (.530, .682), (.640, .702)
    for s in (0, 1):
        a, b = (T.spot(c, 0, s)[0] for c in (C if s == 0 else C[::-1])); puff = lambda u, t: .0070 * (np.sin(np.pi * u) ** .5) * np.sin(np.pi * np.clip(t, 0, 1)) ** .6
        out.append(patch('pocket', S, lambda _: a, lambda _: b, v(Z[0]), v(Z[1]), 18, 0, .0030, shape=puff, sink=.003, steps=[0, .02, .08, .2, .35, .5, .65, .8, .92, 1])); out.append(flap('flap', S, a - .004, b + .004, v(FL[1]), (FL[1] - FL[0]) / (T.HIGH - T.LOW), thick=.0098, corner=.006 / (T.HIGH - T.LOW)))
    return dict(cotton=[p] + out)

def rope(suit, pose, coat_, hood_):
    """A coil of climbing rope over her right shoulder: long loops, side by side on the shoulder, together at their lower ends."""
    body = coat_['denim'] + coat_['fleece']; P, F, W, k = [], [], [], 0
    for q in body: P.append(bend(q.points, q.weights, pose)); F += [[i + k for i in f] for f in q.faces]; W.append(q.weights); k += len(q.points)
    P, W = np.concatenate(P), np.concatenate(W); T = BVHTree.FromPolygons(P.tolist(), F); rng = np.random.default_rng(5); out = []; r = .0055; top = suit.names.index('R_Clavicle'); chest = suit.names.index('Spine2'); low = suit.names.index('Spine1')
    def on(x, y0, z, way, off):
        hit = T.ray_cast(Vector((x, y0, z)), Vector(way), .6)[0]; return None if hit is None else np.array(hit) - np.array(way) * off
    for k in range(5):
        xs = -.168 + .0114 * k; end = [.905 - .012 * (k % 3) - .010 * k / 4, .880 - .016 * ((k + 1) % 3)]; line = []; lift = r + .002 + (.0045 if k % 2 else 0)
        for side_, z1 in ((-1, end[0]), (1, end[1])):  # front, then back
            part = []
            for z in np.linspace(z1, 1.36, 22):
                f = (z - z1) / (1.36 - z1); mid = -.158 + .020 * (1 - f) * (side_ < 0) * -1; x_ = xs * f ** .6 + (mid + (xs + .146) * .55) * (1 - f ** .6); hit = on(x_, side_ * .45, z, (0, -side_, 0), lift); part.append(hit if hit is not None else np.array([x_, part[-1][1] if part else side_ * .15, z]))
            line.append(np.array(part))
        front, rear = line; over = []
        for a in np.linspace(-1, 1, 15)[1:-1]: hit = on(xs, .012 + a * .070, 1.75, (0, 0, -1), lift); over.append(hit)
        q = np.concatenate([front, over, rear[::-1]]); q = curve(q, 90); g = 9 if k < 4 else 0
        for e in range(12):
            q[1:-1] = q[1:-1] * .5 + (q[2:] + q[:-2]) * .25
            if e % 3 == 2:
                for i in np.where(q[:, 2] > 1.12)[0]:  # over collar and pockets, not through them
                    d = unit(q[i] - np.array([q[i][0], .012, min(q[i][2], 1.33)])); hit, _, _, far = T.ray_cast(Vector(q[i] + d * .12), Vector(-d), .2)
                    if hit is not None and far < .12 + lift: q[i] += d * (.12 + lift - far)
        out.append(q)
    loops = []
    for i, q in enumerate(out):  # each goes on into the next one through a bow at its lower end
        loops.append(q if i % 2 == 0 else q[::-1])
        if i + 1 < len(out): a, b = loops[-1][-1], (out[i + 1] if (i + 1) % 2 == 0 else out[i + 1][::-1])[0]; m = (a + b) / 2; w = max(.012, np.linalg.norm(a - b) / 2); loops.append(np.array([a * .85 + m * .15 + [0, 0, -.012], m + [0, 0, -.012 - w * .8], b * .85 + m * .15 + [0, 0, -.012]]))
    q = curve(np.concatenate(loops), 420); c = near = cKDTree(P).query(q)[1]; z = np.interp(q[:, 2], [.88, 1.15, 1.33, 1.45], [1, .5, .15, 0]); w = np.zeros((len(q), len(suit.names))); w[:, low] = z * .8; w[:, suit.names.index('Spine')] = z * .2; w[:, chest] = 1 - z; hi = np.clip((q[:, 2] - 1.36) / .08, 0, 1) * .5; w[:, chest] -= hi * (1 - z); w[:, top] = hi * (1 - z); w /= w.sum(1, keepdims=True)
    p, f, uv = tube(q, r, 8); R = solid('rope', (p, f, np.c_[uv[:, 0] / (2 * np.pi * r), uv[:, 1] / .03]), np.repeat(w, 8, 0), suit.names); R.points = unbend(R.points, R.weights, pose); R.uv = [u + np.c_[(u[:, 0] < .5) * (np.ptp(u[:, 0]) > .5), np.zeros(len(u))] for u in R.uv]; return R

def radio(p, suit):
    """A small hand radio clipped to the strip of her jacket, high on her left."""
    from wear import block
    F = Sheet(p, p.points[:, [0, 2]], (p.sleeve < .45) & (p.normals()[:, 1] < .25) & (p.points[:, 1] < .03)); a, n, w = F.at([[.131, 1.350]]); a, n, w = a[0], n[0], w[0]; u = unit(np.array([0, 0, 1.]) - n * n[2]); e = np.cross(u, n); turn = np.array([-e, n, u]); at = lambda x, y, z: a + e * x + n * y + u * z; out = []
    add = lambda kind, name, made: out.append((kind, solid(name, made, w, p.names)))
    add('plastic', 'radio', block(at(0, .0145, 0), (.039, .020, .070), turn, .22)); add('plastic', 'aerial', tube([at(-.012, .015, .032), at(-.012, .015, .052), at(-.0125, .0155, .098)], [.0052, .0042, .0034], 10)); add('plastic', 'knob', tube([at(.010, .015, .033), at(.010, .015, .044)], [.0062, .0058], 12)); add('metal', 'clip', block(at(0, .0035, .004), (.020, .006, .050), turn, .3))
    for i in range(5): add('dark', 'slot', block(at(0, .0248, .022 - i * .0046), (.025, .0014, .0018), turn, .3))
    add('lit', 'window', block(at(0, .0248, -.008), (.021, .0012, .008), turn, .2)); add('dark', 'key', block(at(0, .0249, -.022), (.024, .0020, .008), turn, .3)); return out
