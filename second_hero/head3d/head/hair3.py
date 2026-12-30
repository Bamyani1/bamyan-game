"""Laila's hair for the game: combed back in locks to a loose low knot. Built on the strips and drawn strands of Arman's hair (hair.py) and the sketch (hair2.py)."""
import os, numpy as np, hair as J, hair2 as S, mass, flow
from scipy.ndimage import gaussian_filter1d
from hair import soft, unit, strips, MID
J.flat_top = lambda skull, line, most=0: line   # his hair is kept low on top, hers is not
U = unit(np.cross(S.KNOT, [1., 0, 0])); R = np.cross(S.KNOT, U)
def noise(x, n, seed):
    """Smooth random waves round a circle, n in one turn, -1..1."""
    v = np.random.default_rng(seed).uniform(-1, 1, n); q = (x / (2 * np.pi)) % 1 * n; i = q.astype(int) % n; f = q - np.floor(q); f = f * f * (3 - 2 * f); return v[i] * (1 - f) + v[(i + 1) % n] * f
def full(a, e):
    """How far the outer hair stands off the head at a place."""
    A, E = np.abs(np.degrees((a + np.pi) % (2 * np.pi) - np.pi)), np.degrees(e); ov = E - np.interp(A, S.LINE[:, 0], S.LINE[:, 1])
    d = np.stack([np.sin(a) * np.cos(e), -np.cos(a) * np.cos(e), np.sin(e)], -1); near = np.degrees(np.arccos(np.clip(d @ S.KNOT, -1, 1))); f = np.arctan2(d @ U, d @ R)
    top = soft((E - 22) / 38); h = .0030 + (.0050 + .0085 * top * (1 - .45 * soft((A - 95) / 60))) * soft(ov / 20) ** .8
    return h * (.62 + .38 * soft((near - 8) / 34))
def floor(aa):
    """The lowest place for hair at the sides: along the hairline, round over the ears."""
    g = np.arange(0, 181.); v = np.interp(g, S.LINE[:, 0], S.LINE[:, 1]); k = np.exp(-(np.arange(-12, 13) / 5.) ** 2); return np.radians(np.interp(aa, g, np.convolve(np.pad(v, 12, 'edge'), k / k.sum(), 'valid')) - 1.5)
FRONT = [[0, 21.5], [10, 22.5], [20, 22.5], [30, 21.5], [38.5, 19], [41, 14], [42.7, 8], [44.3, 1], [46.3, -6], [48.3, -12]]; EAR = [[52, -16.5], [57, -13.5], [66, -10.5], [73, -7], [82, -4], [89, -6], [94, -13]]; NAPE = [[98, -21], [103, -30], [109, -39], [117, -46], [130, -50], [150, -52], [180, -53]]   # her left half of the hairline: degrees from the middle of the face, height
class Make(S.Make):
    def back(s, gap, most, h, wide, kinds, m=13, only=None, reach=1., wave=.0, tone=1., rise=.16, lift=0., root=.35, up=0., thin=.8):
        q = s.roots(gap, most, only); n, rng = len(q), s.rng; d0 = unit(q - MID); d1 = unit(S.KNOT + rng.normal(0, .035, (n, 3))); t = np.linspace(0, 1, m)[None] ** 1.1 * (reach if np.isscalar(reach) else reach[0] + (reach[1] - reach[0]) * rng.random(n)[:, None])
        w = np.arccos(np.clip((d0 * d1).sum(1), -1, 1))[:, None].clip(.05); d = (np.sin((1 - t) * w) / np.sin(w))[..., None] * d0[:, None] + (np.sin(t * w) / np.sin(w))[..., None] * d1[:, None]
        a, e = np.arctan2(d[..., 0], -d[..., 1]), np.arctan2(d[..., 2], np.hypot(d[..., 0], d[..., 1])); aa = np.abs(np.degrees(a))
        e = e + wave * (rng.normal(0, 1, n)[:, None] * np.sin(np.pi * t) * .07 + .025 * np.sin(t * rng.uniform(5, 11, n)[:, None] + rng.uniform(0, 6, n)[:, None]))
        e = np.where((aa > 60) & (aa < 150), np.maximum(e, floor(aa)), e).clip(-.95, 1.55)
        for _ in range(6): e[:, 1:-1] = (e[:, :-2] + 2 * e[:, 1:-1] + e[:, 2:]) / 4
        ov_ = np.degrees(e) - np.interp(np.abs(np.degrees((a + np.pi) % (2 * np.pi) - np.pi)), S.LINE[:, 0], S.LINE[:, 1]); A_ = np.abs(np.degrees((a + np.pi) % (2 * np.pi) - np.pi)); ok = ((ov_ > -4) | ((A_ > 70) & (A_ < 106) & (np.degrees(e) > -24))).all(1); a, e, t, n = a[ok], e[ok], (t[ok] if t.shape[0] > 1 else t), int(ok.sum())   # no way over the face or the neck
        k = h[0] + (h[1] - h[0]) * rng.random(n)[:, None]; hh = full(a, e) * (k * soft(t / rise + .10)) + lift * np.sin(np.pi * t) * rng.random(n)[:, None]
        for _ in range(5): hh[:, 1:-1] = (hh[:, :-2] + 2 * hh[:, 1:-1] + hh[:, 2:]) / 4
        line = S.put(s.skull, a, e, hh + .0008 + (up(np.abs(np.degrees(a)), np.degrees(e)) if callable(up) else up))
        # the strips lie flat on the locks: which way is out is read from the hair a little to both sides
        go = unit(np.gradient(line, axis=1)); d2 = np.stack([np.sin(a) * np.cos(e), -np.cos(a) * np.cos(e), np.sin(e)], -1); sd = unit(np.cross(go, d2)); P = []
        for sg in (1, -1):
            v = unit(d2 + sg * .055 * sd); b, c = np.arctan2(v[..., 0], -v[..., 1]), np.arctan2(v[..., 2], np.hypot(v[..., 0], v[..., 1])); P.append(S.put(s.skull, b, c, full(b, c) * k * soft(t / rise + .10)))
        nor = unit(np.cross(P[0] - P[1], go)); nor = nor * np.sign((nor * d2).sum(-1, keepdims=True)); nor = unit(nor + .35 * d2); own = rng.uniform(.80, 1.12, n)[:, None] * tone
        s.cards(line, wide * rng.uniform(.75, 1.25, n)[:, None] * np.interp(t, [0, .1 if thin > .5 else .4, .8, 1], [thin, 1, .85, .5]), rng.choice(kinds, n), own * np.interp(t, [0, .06, .2, .85, 1], [root, .5 + .5 * root, 1, .95, .5]) * np.interp(k, [.4, 1.], [.55, 1.08]), normal=nor)
    def shell(s, nf=176, m=30):
        """The mass of the hair as one closed surface from the hairline to the knot, with the locks as soft ridges; the strips only lie on it as fine strands."""
        f = np.linspace(0, 2 * np.pi, nf + 1)[:-1]; t = t0 = np.linspace(0, 1, m); d, along = flow.ways(FRONT, EAR, NAPE, S.KNOT, nf, m); q = np.arccos(np.clip(d @ S.KNOT, -1, 1)); a, e = np.arctan2(d[..., 0], -d[..., 1]), np.arctan2(d[..., 2], np.hypot(d[..., 0], d[..., 1])); s.along = along > 0
        g0 = .10 + .62 * soft((np.abs(np.degrees(a[:, :1])) - 50) / 14) * soft((116 - np.abs(np.degrees(a[:, :1]))) / 14); arc = np.concatenate([np.zeros((nf, 1)), np.cumsum(np.linalg.norm(np.diff(d, axis=1), axis=-1), 1)], 1) * 105; rise = soft(arc / np.minimum(34, .5 * arc[:, -1:])); grow = g0 + (.94 - g0) * rise; h = full(a, e) * grow
        def lay(h):
            p = S.put(s.skull, a, e, h + .0007); go = unit(np.gradient(p, axis=1)); n = unit(np.cross(np.roll(p, -1, 0) - np.roll(p, 1, 0), go)); return p, go, n * np.sign((n * (p - MID)).sum(-1, keepdims=True))
        calm = lambda V: {**V, 'r': gaussian_filter1d(np.asarray(V['r'], float), .15 / np.median(np.diff(V['th'])), mode='nearest')}; Z_, V_ = calm(dict(mass.Z)), [calm(dict(V)) for k, V in mass.VIEWS.items() if k != 'back']   # the outline of the photos without the single tufts
        even = lambda x, f_, t_: gaussian_filter1d(gaussian_filter1d(x, f_, axis=0, mode='wrap'), t_, axis=1, mode='nearest')
        for _ in range(9):
            p, go, n = lay(h); more, d = mass.outline(p, n, Z_); side = [mass.outline(p, n, V) for V in V_]; more = 1.1 * more + sum(.9 * q[0] for q in side); h = np.maximum(h + .7 * more * np.maximum(rise, g0) * soft((1 - t) / .25)[None], .0002); h = .5 * h + .5 * even(h, 1.5, .8)
        h = even(h, 2.6, 1.3); near = q; lock = .00055 * noise(f[:, None] + .05 * np.sin(3 * near), 38, 3) + .0003 * noise(f[:, None], 71, 4); h = h + lock * (soft(t / .3) * soft((1 - t) / .2))[None]   # soft locks along the way
        print('outline, 3D less than photo by mm', {k: (np.round(q[1][::8] * 1000, 1)).tolist() for k, q in zip(['front', 'side', 'turn'], [mass.outline(*[lay(h)[i] for i in (0, 2)], V) for V in (Z_, *V_)])}); print('outline still off by mm', np.abs(d * 1000).mean().round(2), {k: np.abs(q[1] * 1000).mean().round(2) for k, q in zip(mass.VIEWS, side)}); p, go, n = lay(h); s.top = (p, go, n); from scipy.spatial import cKDTree; tree = cKDTree(np.stack([np.sin(a) * np.cos(e), -np.cos(a) * np.cos(e), np.sin(e)], -1).reshape(-1, 3)); high = h.ravel()
        def fitted(a, e):
            q = np.stack([np.sin(a) * np.cos(e), -np.cos(a) * np.cos(e), np.sin(e)], -1); r, i = tree.query(q.reshape(-1, 3), 4); w = 1 / (r + .004); return ((high[i] * w).sum(1) / w.sum(1)).reshape(np.shape(a))
        globals()['full'] = fitted
        sm = lambda x: (np.roll(x, 2, 0) + np.roll(x, -2, 0) + np.roll(x, 4, 0) + np.roll(x, -4, 0) + x) / 5; ridge = np.clip((h - sm(h)) / .0016, -1, 1); ring = np.r_[np.arange(nf), 0]
        mass.drawn(p[ring], s.along[ring], os.environ['TEX'])
        if os.environ.get('DUMP'): np.savez(os.environ['DUMP'], p=p, a=a, e=e, h=h, along=s.along, skin=np.asarray(s.p))
        u = np.arange(nf + 1) / nf; F, UV = [], []
        for k in range(nf):
            for r in range(m - 1): F.append([k * m + r, (k + 1) * m + r, (k + 1) * m + r + 1, k * m + r + 1]); UV.append([[u[k], t0[r]], [u[k + 1], t0[r]], [u[k + 1], t0[r + 1]], [u[k], t0[r + 1]]])
        P = p[ring].reshape(-1, 3); x = J.Piece('mass', P, F, np.broadcast_to(s.w, (len(P), len(s.w))).copy(), s.n); x.uv = [np.array(q) for q in UV]; x.normal = n[ring].reshape(-1, 3); x.colour = go[ring].reshape(-1, 3) * .5 + .5
        x.shade = ((.92 + .08 * ridge[ring]) * np.interp(t, [0, .12, .85, 1], [.95, 1, .92, .55])).ravel(); s.out.append(x)
    def pulled(s):
        s.shell()
        if os.environ.get("BARE"): return
        T_ = .62; s.comb()
        s.wisps(190)
        for sg in (-1, 1): s.fall(sg, 5 if sg < 0 else 4)
    def on(s, f, r, up):
        """A place on the shell: f round it (0..1), r along it (0..1), up above it; its way and its outside."""
        p, go, n = s.top; F, m = p.shape[:2]; x = (f % 1) * F; i = x.astype(int) % F; u = (x - np.floor(x))[..., None]; y = np.clip(r, 0, 1) * (m - 1); j = np.minimum(y.astype(int), m - 2); v = (y - j)[..., None]
        at = lambda a: (a[i, j] * (1 - v) + a[i, j + 1] * v) * (1 - u) + (a[(i + 1) % F, j] * (1 - v) + a[(i + 1) % F, j + 1] * v) * u; nn = unit(at(n)); return at(p) + nn * np.asarray(up)[..., None], nn
    def comb(s, n=230, m=11):
        """Fine strands that lie on the shell and follow it: they come out of it, run along and go under again."""
        rng = np.random.default_rng(61); p = s.top[0]; F, M_ = p.shape[:2]; area = np.linalg.norm(np.roll(p, -1, 0) - p, axis=-1) * np.linalg.norm(np.gradient(p, axis=1), axis=-1); area[:, int(.86 * M_):] = 0; k = rng.choice(area.size, n, p=(area / area.sum()).ravel()); f0, r0 = (k // M_ + rng.random(n)) / F, (k % M_) / (M_ - 1.); t = np.linspace(0, 1, m)[None]
        long = rng.uniform(.30, .58, n)[:, None]; b0 = np.maximum(r0[:, None] - .45 * long, .07 + .10 * rng.random(n)[:, None]); b1 = np.minimum(r0[:, None] + .55 * long, .97); r = b0 + (b1 - b0) * t; f = f0[:, None] + rng.normal(0, .0035, n)[:, None] * (t - .5) * 2 + .0012 * np.sin(5 * t + rng.uniform(0, 6, n)[:, None]); up = .0002 + rng.uniform(.0003, .0007, n)[:, None] * soft(np.minimum(t, 1 - t) / .4); x, nn = s.on(f, r, up)
        go = unit(np.gradient(x, axis=1)); nn = unit(nn + np.cross(go, nn) * rng.normal(0, .03, n)[:, None, None]); s.cards(x, rng.uniform(.0030, .0066, n)[:, None] * np.interp(t, [0, .45, .6, 1], [.03, 1, .97, .04]), rng.choice([0, 1, 2, 3], n), rng.uniform(.62, .92, n)[:, None], normal=nn, far=np.interp(t, [0, 1], [.10, .62]) * np.ones((n, 1)))
    def edge(s, n=300, m=7):
        """Short fine hairs along the edge at the temples, over the ears and at the nape: they begin on the skin before the hair and run into it, so that it does not begin with a step."""
        rng = np.random.default_rng(62); p, go, _ = s.top; F = len(p); d = unit(p[:, 0] - MID); a = np.abs(np.degrees(np.arctan2(d[:, 0], -d[:, 1]))); e = np.degrees(np.arcsin(d[:, 2])); w = np.where(a < 42, .5, 1.) * np.where((a > 68) & (a < 106) & (e < 16), 0, 1.) * np.where(a > 106, 1.2, 1.); i = rng.choice(F, n, p=w / w.sum()); t = np.linspace(0, 1, m)[None]
        length = np.linalg.norm(np.diff(p, axis=1), axis=-1).sum(1)[i][:, None]; before = (rng.uniform(.000, .0075, n) * np.where(a[i] < 42, .6, 1.) * np.where(a[i] > 106, 1.3, 1.))[:, None]; long = rng.uniform(.018, .036, n)[:, None]; k = -before + long * t; f = (i[:, None] + rng.random(n)[:, None] + rng.normal(0, 1.6, n)[:, None] * t) / F
        x, nn = s.on(f, np.maximum(k, 0) / length, .0004 + .0009 * soft(t / .7)); y = p[i, 0][:, None] + go[i, 0][:, None] * np.minimum(k, 0)[..., None] + (x[:, :1] - p[i, 0][:, None]) * 0; back = unit(y - MID); aa, ee = np.arctan2(back[..., 0], -back[..., 1]), np.arcsin(back[..., 2].clip(-1, 1)); y = S.put(s.skull, aa, ee, np.full(aa.shape, .0009)); x = np.where((k < 0)[..., None], y, x)
        s.cards(x, rng.uniform(.0010, .0020, n)[:, None] * np.interp(t, [0, .3, .7, 1], [.1, 1, .9, .1]), rng.choice([6, 6, 7], n), .60, normal=nn)
    def sheet(s, sg, rows=11, m=12):
        """The temple down to the ear: one thin sheet with drawn hairs, combed back over the top of the ear and under the hair behind it. Where it begins the hairs are single, as in the side view."""
        x = np.array([[41, 18.5], [44, 13], [46, 8], [47.5, 1], [49, -6], [50.5, -12], [53, -16], [57, -16.5], [62, -14.5], [68, -12.5]]) - [2.5, 0]; k = np.r_[0, np.cumsum(np.hypot(*np.diff(x, axis=0).T))]; g = np.linspace(0, 1, rows); A0, E0 = (np.interp(g, k / k[-1], x[:, c])[:, None] for c in (0, 1)); t = np.linspace(0, 1, m)[None]; A1, E1 = 113 + 4 * g[:, None], 25 - 17 * g[:, None] ** .8
        A = A0 + (A1 - A0) * t; E = E0 + (E1 - E0) * soft(t * 1.15) ** .9 - 3.5 * np.sin(np.pi * t) * (1 - g[:, None]); E = np.maximum(E, np.interp(A, [0, 64, 76, 106, 114], [-90, -90, 6.5, 6.5, -20]) + 2.0 * (1 - g[:, None]))
        for _ in range(4): E[:, 1:-1] = (E[:, :-2] + 2 * E[:, 1:-1] + E[:, 2:]) / 4; E[1:-1] = (E[:-2] + 2 * E[1:-1] + E[2:]) / 4
        a, e = np.radians(A) * sg, np.radians(E); hh = .0007 + .0030 * soft(t / .55) * np.ones_like(a); p = S.put(s.skull, a, e, hh); go = unit(np.gradient(p, axis=1)); n = unit(np.cross(np.gradient(p, axis=0), go)); n = n * np.sign((n * (p - MID)).sum(-1, keepdims=True)); u = (.62 if sg > 0 else .30) + g * .115; v = .004 + t[0] * .52; F, UV = [], []
        for i in range(rows - 1):
            for j in range(m - 1): F.append([i * m + j, (i + 1) * m + j, (i + 1) * m + j + 1, i * m + j + 1]); UV.append([[u[i], v[j]], [u[i + 1], v[j]], [u[i + 1], v[j + 1]], [u[i], v[j + 1]]])
        P = p.reshape(-1, 3); q = J.Piece('mass', P, F, np.broadcast_to(s.w, (len(P), len(s.w))).copy(), s.n); q.uv = [np.array(w) for w in UV]; q.normal = n.reshape(-1, 3); q.colour = go.reshape(-1, 3) * .5 + .5; q.shade = np.full(len(P), .72); s.out.append(q)
        rng = np.random.default_rng(70 + sg); n2 = 60; m2 = 7; i = rng.uniform(0, rows - 1.01, n2); b = rng.uniform(-.06, .30, n2)[:, None] + rng.uniform(.25, .5, n2)[:, None] * np.linspace(0, 1, m2)[None]; c = (i[:, None] + rng.normal(0, .5, n2)[:, None] * np.linspace(0, 1, m2)[None]).clip(0, rows - 1.01); gi = lambda M_: (lambda y, z: (M_[y.astype(int), z.astype(int)] * (1 - z % 1) + M_[y.astype(int), z.astype(int) + 1] * (z % 1)) * (1 - y % 1) + (M_[y.astype(int) + 1, z.astype(int)] * (1 - z % 1) + M_[y.astype(int) + 1, z.astype(int) + 1] * (z % 1)) * (y % 1))(c, b.clip(0, .98) * (m - 1))
        y = S.put(s.skull, gi(a) + np.radians(np.minimum(b, 0) * 60) * sg, gi(e), gi(hh) + .0004 + .0008 * np.sin(np.pi * np.linspace(0, 1, m2))[None]); s.cards(y, rng.uniform(.0010, .0022, n2)[:, None] * np.interp(np.linspace(0, 1, m2), [0, .3, .7, 1], [.1, 1, .9, .1])[None], rng.choice([6, 6, 3], n2), .60, normal=unit(y - MID))
    def temple(s, tone):
        """The hair of the temple, combed back over the top of the ear: in the side view it reaches lower than from the front (templeline.py)."""
        front, A = S.LINE, np.abs(np.degrees(np.arctan2(s.mid[:, 0], -(s.mid[:, 1] - MID[1])))); S.LINE = TEMPLE; low = S.over(s.mid)
        out = lambda least: lambda A, E: least + .0026 * soft((A - 57) / 12) * soft((90 - A) / 9) * soft((E + 18) / 6)   # full before the ear: from the front it covers where the ear begins
        only = lambda lo, hi, most=4: np.where((A > 40) & (A < 80) & (low > lo) & (low < hi) & (s.over < most), low - lo + .01, -1)
        s.back(.0032, 170, (.35, .9), .0046, [2, 3, 4, 7], m=10, only=only(3, 40), reach=(.22, .5), tone=tone * 1.6, rise=.35, root=.95, up=out(.0014), thin=.2)
        s.back(.0026, 190, (.7, 1.0), .0024, [6, 7], m=10, only=only(1, 40, 8), wave=.8, reach=(.2, .55), tone=tone, rise=.35, root=.9, up=out(.0019), thin=.12)
        S.LINE = np.where((TEMPLE[:, :1] > 41) & (TEMPLE[:, :1] < 58) & [[True, False]], TEMPLE - [3.4, 0], TEMPLE); low = S.over(s.mid)
        s.back(.0021, 230, (.3, .9), .0007, [6], m=8, only=only(-1, 16, 3), wave=1.6, reach=(.10, .30), tone=tone, rise=.5, root=.9, up=.0010, thin=.2); S.LINE = front
    def wisps(s, n):
        """Single hairs that rise a little out of the hair and lie down again."""
        rng = np.random.default_rng(91); p, go, nn = s.top; i, r = rng.integers(0, p.shape[0], n), rng.integers(2, p.shape[1] - 7, n); ok = p[i, r, 2] > 1.625; i, r = i[ok], r[ok]; n = len(i); t = np.linspace(0, 1, 8)[None]; q, g, v = p[i, r], go[i, r], nn[i, r]; sd = np.cross(g, v); long = rng.uniform(.045, .100, n)[:, None]; up = rng.uniform(.0010, .0050, n)[:, None] * rng.random(n)[:, None] ** .5
        x = q[:, None] + g[:, None] * (long * (t - .12 * t ** 2))[..., None] + v[:, None] * (up * np.sin(np.pi * t * rng.uniform(.55, 1., n)[:, None]) - .5 * long ** 2 / .085 * t ** 2)[..., None] + sd[:, None] * (rng.normal(0, .007, n)[:, None] * t ** 1.6 + .0012 * np.sin(5 * t + rng.uniform(0, 6, n)[:, None]))[..., None]
        s.cards(x, .00042 * np.interp(t, [0, .3, 1], [.8, 1, .5]) * rng.uniform(.6, 1.2, n)[:, None], np.full(n, 6), .8, normal=np.broadcast_to(v[:, None], x.shape).copy())
    def fall(s, sg, n):
        """Fine loose hairs before the ears, on the ways they have in the portrait, short ones at the temple."""
        from scipy.interpolate import PchipInterpolator as Way; rng = np.random.default_rng(60 + sg); t = np.linspace(0, 1, 20); mm = lambda *q: np.array(q, float) / 1000
        at = lambda A, up, off: tuple(S.put(s.skull, np.array([np.radians(sg * A)]), np.radians(np.array([np.interp(A, S.LINE[:, 0], S.LINE[:, 1]) + up])), np.array([off]))[0] * 1000); x = lambda q: tuple(np.array(q) * [sg, 1, 1])
        ways = (mm(at(56, 5, .004), at(61, 2, .0065), x((76, -36, 1634)), x((80.5, -28, 1622)), x((79.5, -20, 1607)), x((74, -18.5, 1590)), x((66, -24, 1574)), x((57, -31, 1562))), mm(at(54, 4, .003), at(58, 0, .005), x((73, -42, 1622)), x((72, -39, 1602)), x((70, -39, 1586))), mm(at(62, 5, .004), at(67, 3, .007), x((80, -27, 1623)), x((82, -20, 1605))), mm(x((65.2, -44, 1660)), x((67.4, -39.5, 1648)), x((69.3, -37.5, 1634)), x((69.8, -35.5, 1618)), x((68.8, -33, 1602))), mm(x((66.5, -37, 1656)), x((68.6, -33, 1645)), x((70.8, -31, 1632)), x((71.5, -28.5, 1618))), mm(x((64, -48, 1660)), x((66, -45, 1646)), x((67.6, -43.5, 1632)), x((67.8, -42, 1616))))
        for g, (many, spread, wide) in zip(ways, ((6, .0009, .0008), (4, .0016, .0006), (3, .0018, .0005), (8, .0032, .0005), (8, .0030, .0005), (5, .0026, .0004))):
            g = np.asarray(g) - 0; u = np.r_[0, np.cumsum(np.linalg.norm(np.diff(g, axis=0), axis=1))]; u = u / u[-1]; x = np.stack([Way(u, g[:, k])(t) for k in range(3)], -1)[None]; f, a, b = rng.uniform(0, 6.3, (3, many, 1)); own = rng.normal(0, 1, (many, 1, 3)) * [1, 1.3, .6] * spread * t[None, :, None] ** .8; wave = .0021 * t[None] ** .6
            x = x + own + np.stack([wave * np.sin(9 * t[None] + a), wave * np.sin(8 * t[None] + b), 0 * t[None] * f], -1); stop = rng.uniform(.70, 1., (many, 1)); k = t[None] * stop * 19; i = np.clip(k.astype(int), 0, 18); w = (k - i)[..., None]; x = np.take_along_axis(x, i[..., None].repeat(3, 2), 1) * (1 - w) + np.take_along_axis(x, i[..., None].repeat(3, 2) + 1, 1) * w
            s.cards(x, wide * np.interp(t, [0, .3, 1], [.9, 1, .4])[None] * rng.uniform(.6, 1.2, many)[:, None], np.full(many, 6), 1., normal=np.broadcast_to(unit(np.array([sg * .7, -.7, 0.])), x.shape).copy())
    def knot(s):
        super().knot(); s.out.pop(); rng = np.random.default_rng(31); c = S.put(s.skull, np.array([np.pi]), np.array([np.arcsin(S.KNOT[2])]), np.array([.017]))[0]; ax = unit(S.KNOT * [1, 1, .6]); u = unit(np.cross(ax, [0, 0, 1.])); v = np.cross(u, ax)
        n, m = 26, 14; t = np.linspace(0, 1, m)[None]; f = rng.uniform(0, 2 * np.pi, n)[:, None] + t * rng.uniform(.6, 1.8, n)[:, None]; w = np.cos(f)[..., None] * u + np.sin(f)[..., None] * v
        x = c + w * (.030 + .010 * np.sin(np.pi * t) * rng.uniform(.2, 1.2, n)[:, None] + .012 * t ** 2 * rng.random(n)[:, None])[..., None] + ax * (.010 + .008 * np.sin(3 * t + rng.uniform(0, 3, n)[:, None]))[..., None] + np.stack([0 * f, 0 * f, -.014 * t ** 2 * rng.random(n)[:, None]], -1)
        s.cards(x, .0050 * (1 - .4 * t), np.full(n, 7), 1.0, normal=w)
def tube(M, name, mid, a, b, ra, rb, u0, u1, shade, n=14, rough=.05, seed=1, turn=1.6, v=(0, 1)):
    """A closed strand of hair round the line `mid`: a, b across it, ra, rb how far; soft locks run round it."""
    m = len(mid); L = np.linspace(0, 1, m); g = np.linspace(0, 2 * np.pi, n + 1)[:, None] + turn * L[None]; k = 1 + rough * (noise(g - turn * L[None] * .4, 5, seed) + .6 * noise(g, 9, seed + 7)); x = mid[None] + (np.cos(g) * k * ra)[..., None] * a[None] + (np.sin(g) * k * rb)[..., None] * b[None]; x[-1] = x[0]
    go = unit(np.gradient(x, axis=1)); ar = np.empty_like(x); ar[1:-1] = x[2:] - x[:-2]; ar[0] = ar[-1] = x[1] - x[-2]; nor = unit(np.cross(ar, go)); nor = nor * np.sign((nor * (x - mid[None])).sum(-1, keepdims=True) + 1e-12); F, UV = [], []
    for i in range(n):
        for j in range(m - 1): F.append([i * m + j, (i + 1) * m + j, (i + 1) * m + j + 1, i * m + j + 1]); U_ = [u0 + (u1 - u0) * q / n for q in (i, i + 1)]; V_ = [v[0] + (v[1] - v[0]) * L[q] for q in (j, j + 1)]; UV.append([[U_[0], V_[0]], [U_[1], V_[0]], [U_[1], V_[1]], [U_[0], V_[1]]])
    P = x.reshape(-1, 3); p = J.Piece(name, P, F, np.broadcast_to(M.w, (len(P), len(M.w))).copy(), M.n); p.uv = [np.array(q) for q in UV]; p.normal = nor.reshape(-1, 3); p.colour = go.reshape(-1, 3) * .5 + .5; p.shade = shade(x, nor).ravel(); M.out.append(p); return x, nor
def plait_picture(dst, W=1536, H=2048):
    """Drawn hair along the strands of the braid: three strands side by side, then the tail (its end runs out in tips)."""
    import cv2; rng = np.random.default_rng(12); w = lambda n, r: mass.waves(rng, H, W, n, r); yy, xx = np.mgrid[0:H, 0:W].astype(np.float32); bend = 10 * w(26, 7) + 5 * w(90, 11); way = lambda q: cv2.remap(q.astype(np.float32), (xx + bend) % (W - 1), yy, cv2.INTER_LINEAR)
    tone = way(.22 * w(40, 7) + .30 * w(150, 9) + .34 * w(480, 12) + .34 * w(1100, 16)); c = np.array([.0050, .0045, .0045]) * np.exp(1.1 * tone)[..., None]; warm = soft((way(w(60, 6)) - .3) / 1.2)[..., None]; c = c * (1 + warm * np.array([.35, .05, 0])); al = np.ones((H, W), np.float32)
    tip = xx > W * .75; t = yy / H; al = np.where(tip, soft((1.0 - .55 * np.abs(way(w(420, 2))) - .16 * np.abs(way(w(70, 2))) - t) / .10), al); cv2.imwrite(f'{dst}/braid_col.png', np.dstack([mass.srgb(c)[..., ::-1].clip(0, 1) * 255, al * 255]).astype(np.uint8))
def crown(s, C, phase, turns_mm=.078, m=32):
    """The top of the braid: the same three strands go on upwards over the back of the head and sink into the hair, and wide locks run in from both sides. The way of the braid below stays as it is."""
    from scipy.spatial import cKDTree
    p, _, nn = s.top; tree = cKDTree(p.reshape(-1, 3)); N_ = nn.reshape(-1, 3); a0, g0 = C['at'], C['go']; up = np.linspace(0, .080, m); to = S.put(s.skull, np.radians(np.array([182.])), np.radians(np.array([14.])), np.array([.012]))[0]; mid = np.empty((m, 3)); mid[0] = a0; d = -g0
    for i in range(1, m): w = soft(up[i] / .030); x = mid[i - 1] + unit(d * (1 - w) + unit(to - mid[i - 1]) * w) * (up[1] - up[0]); mid[i] = x
    near = lambda x: (lambda q: (p.reshape(-1, 3)[q[1]].mean(1), unit(N_[q[1]].mean(1))))(tree.query(x, 6)); sit = np.interp(up, [0, .014, .040, .060, .080], [0, .0060, .0040, -.0010, -.0130]); w = soft(up / .016)[:, None]
    for _ in range(3): f, n = near(mid); mid = mid + w * ((n * (f - mid)).sum(1, keepdims=True) + sit[:, None]) * n; mid[1:-1] = (mid[:-2] + 2 * mid[1:-1] + mid[2:]) / 4
    go = -unit(np.gradient(mid, axis=0)); out = unit(near(mid)[1] * w + C['out'] * (1 - w)); out = unit(out - go * (out * go).sum(1, keepdims=True)); side = unit(np.cross(go, out)); big = np.interp(up, [0, .02, .055, .080], [C['big'], 1.0, 1.10, .6]); L = -up / turns_mm; R = []
    for k in range(3): f = 2 * np.pi * (L + k / 3 + phase); R.append(mid + side * (.0128 * big * np.sin(f))[:, None] + out * (.0062 * big * np.sin(2 * f))[:, None])
    for k, c in enumerate(R):
        c = c[::-1]; way = unit(np.gradient(c, axis=0)); o = out[::-1]; a = unit(np.cross(way, o)); b = np.cross(a, way); b = b * np.sign((b * o).sum(1, keepdims=True)); sq = big[::-1] * np.interp(np.linspace(0, 1, m), [0, .2, 1], [.7, 1, C['sq']]); rest = [q[::-1] for j, q in enumerate(R) if j != k]
        def shade(x, nor): under = np.min([np.linalg.norm(x[:, :, None] - q[None, None, ::2], axis=-1).min(-1) for q in rest], 0) / (.0098 * big[::-1])[None]; high = ((x - mid[::-1][None]) * o[None]).sum(-1) / (.0135 * big[::-1])[None]; return (.34 + .72 * soft((under - .62) / .62)) * np.interp(high, [-1, 0, .7], [.55, .85, 1.05])
        tube(s, 'braid', c, a, b, .0106 * sq, .0080 * sq, k / 4, (k + 1) / 4, shade, seed=30 + k, n=12, v=(.0, .32))
    rng = np.random.default_rng(83); n = 84; m2 = 10; P, G = p[:, 3:-5].reshape(-1, 3), s.top[1][:, 3:-5].reshape(-1, 3); far = np.linalg.norm(P[:, None] - mid[None, ::3], axis=-1).min(1); ok = np.where((P[:, 1] > .030) & (far > .024) & (far < .062) & (P[:, 2] > 1.605))[0]; i = rng.choice(ok, n); x0, g1 = P[i], G[i]   # hair from both sides and from above runs into the braid
    low = np.interp(x0[:, 2] - .026 - .10 * np.abs(x0[:, 0] - mid[0, 0]), mid[:, 2], np.arange(m)).clip(0, m - 5); q = np.stack([np.interp(low, np.arange(m), mid[:, j]) for j in range(3)], 1) + np.sign(x0[:, :1] - mid[0, 0]) * [.0050, 0, 0]; long = np.linalg.norm(q - x0, axis=1)[:, None]; k = x0 + unit(g1) * long * .55; t = np.linspace(0, 1, m2)[None, :, None]; x = x0[:, None] * (1 - t) ** 2 + 2 * k[:, None] * t * (1 - t) + q[:, None] * t ** 2; t = t[..., 0]
    f, nn2 = (lambda d: (p.reshape(-1, 3)[d[1]].mean(-2), unit(N_[d[1]].mean(-2))))(tree.query(x, 5)); x = x + (((f - x) * nn2).sum(-1) + np.interp(t, [0, .35, .75, 1], [.0002, .0012, .0022, .0030]) * rng.uniform(.6, 1.3, n)[:, None])[..., None] * nn2; x[:, 1:-1] = (x[:, :-2] + 2 * x[:, 1:-1] + x[:, 2:]) / 4
    s.cards(x, rng.uniform(.0034, .0066, n)[:, None] * np.interp(t, [0, .45, .8, 1], [.03, 1, .9, .6]), rng.choice([0, 1, 2, 3], n), rng.uniform(.70, .95, n)[:, None] * np.interp(t, [0, .75, 1], [1, 1, .45]), normal=nn2, far=np.linspace(.10, .6, m2)[None] * np.ones((n, 1)))
def plait(s):
    """One braid that begins behind her left ear, comes forward over the shoulder and ends in a tie, as in the portrait. Three strands, x = a sin(t), z = b sin(2t), a third of a turn apart."""
    from scipy.interpolate import PchipInterpolator as Way; plait_picture(os.environ['TEX']); w = np.load(os.environ.get('WAY', '/tmp/w/h3/braid_way.npy')); d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(w, axis=0), axis=1))]; long = d[-1]; m = 84; L = np.linspace(0, 1, m); mid = Way(d / long, w)(L)
    for _ in range(4): mid[1:-1] = mid[1:-1] * .5 + (mid[2:] + mid[:-2]) * .25
    go = unit(np.gradient(mid, axis=0)); q = soft((L - .40) / .45)[:, None]; out = unit((mid - [0, .025, 0]) * [1, 1, 0]); out = unit((out + [0, 0, .25]) * (1 - q) + np.array([.28, -.95, .05]) * q); out = unit(out - go * (out * go).sum(1, keepdims=True)); side = unit(np.cross(go, out)); py = mass.cam(mid)[:, 1]
    big = np.interp(py, [1040, 1165, 1310, 1440, 1560, 1690, 1775, 1815, 1840], [34, 36, 42, 50, 48, 44, 38, 24, 17]) / 45; turns, phase = long / .078, float(os.environ.get('PHASE', '0.15')); C = []
    for k in range(3): f = 2 * np.pi * (turns * L + k / 3 + phase); C.append((mid + side * (.0128 * big * np.sin(f))[:, None] + out * (.0062 * big * np.sin(2 * f))[:, None], f))
    def shade(x, nor):
        high = ((x - mid[None]) * out[None]).sum(-1) / (.0135 * big)[None]; wide = np.abs(((x - mid[None]) * side[None]).sum(-1)) / (.0225 * big)[None]; near = np.min([np.linalg.norm(x[:, :, None] - c[None, None, ::3], axis=-1).min(-1) for c, _ in C if np.abs(x.mean(0) - c).max() > .002], 0) / (.0098 * big)[None]; return (.30 + .75 * soft((near - .62) / .62)) * np.interp(np.maximum(high, wide - .35), [-1, 0, .7], [.55, .82, 1.05]) * np.interp(L, [0, .06], [.55, 1])[None]
    crown(s, dict(at=mid[0], go=go[0], out=out[0], big=big[0], sq=.8), phase); rng = np.random.default_rng(44)
    for k, (c, f) in enumerate(C):
        way = unit(np.gradient(c, axis=0)); a = unit(np.cross(way, out)); b = np.cross(a, way); b = b * np.sign((b * out).sum(1, keepdims=True)); sq = big * np.interp(L, [0, .05, .95, 1], [.8, 1, 1, .7]); x, nor = tube(s, 'braid', c, a, b, .0104 * sq, .0082 * sq, k / 4, (k + 1) / 4, shade, seed=30 + k)
        n = 13; g = rng.uniform(0, 2 * np.pi, n)[:, None] + 1.7 * L[None]; no = np.cos(g)[..., None] * a[None] + np.sin(g)[..., None] * b[None]; y = c[None] + (np.cos(g) * .0108 * sq)[..., None] * a[None] + (np.sin(g) * .0086 * sq)[..., None] * b[None] + no * (.0009 + .0016 * np.maximum(np.sin(L[None] * rng.uniform(15, 40, n)[:, None] + rng.uniform(0, 6, n)[:, None]), 0) * rng.random(n)[:, None])[..., None]
        s.cards(y[:, ::2], .0030 * rng.uniform(.6, 1.3, n)[:, None] * np.ones(m // 2)[None], np.where(rng.random(n) < .5, 6, 7), .95 * np.clip(shade(y, no), .3, 1.1)[:, ::2], normal=no[:, ::2])
    n, mm = 34, 9; i = rng.integers(14, m - 6, n); t = np.linspace(0, 1, mm)[None]; g = rng.uniform(0, 2 * np.pi, n)[:, None]; no = np.cos(g) * side[i] + np.sin(g) * out[i] * .8; st = rng.uniform(.012, .034, n)[:, None]   # short hairs that stand off
    y = mid[i][:, None] + no[:, None] * (big[i][:, None] * .0195 + .009 * np.sin(np.pi * t * .8) * rng.uniform(.3, 1.3, n)[:, None])[..., None] + go[i][:, None] * (t * st)[..., None] + side[i][:, None] * (rng.normal(0, .004, n)[:, None] * t ** 2)[..., None]; s.cards(y, .0011 * np.interp(t, [0, .3, 1], [.6, 1, .4]), np.full(n, 6), 1., normal=np.broadcast_to(no[:, None], y.shape).copy())
    e, w0, a0, b0 = mid[-1], go[-1], side[-1], out[-1]; tl = np.linspace(-.0045, .0045, 6); ring = np.array([.0066, .0082, .0086, .0086, .0082, .0066]); one = lambda v: np.repeat(v[None], len(tl), 0); tube(s, 'braid', e + w0 * tl[:, None], one(a0), one(b0), ring, ring * .86, .02, .10, lambda x, nn: np.full(x.shape[:2], .16), n=16, rough=.04, seed=90, turn=0)
    mt = 14; t = np.linspace(0, 1, mt); down = unit(w0 * .8 + np.array([.02, .10, -.55])); c = e + w0 * .004 + np.cumsum(unit(w0[None] * (1 - t[:, None]) + down[None] * t[:, None]), 0) * (.052 / mt); wy = unit(np.gradient(c, axis=0)); a = unit(np.cross(wy, b0[None])); b = np.cross(a, wy); r = np.interp(t, [0, .12, .4, .8, 1], [.0058, .0085, .0108, .0088, .0050]); tube(s, 'braid', c, a, b, r, r * .72, .76, .99, lambda x, nn: np.broadcast_to(np.interp(t, [0, .15, 1], [.55, .95, 1.0]), x.shape[:2]).copy(), n=16, rough=.10, seed=77, turn=.5)
    n = 16; g = rng.uniform(0, 2 * np.pi, n)[:, None]; no = np.cos(g)[..., None] * a[None] + np.sin(g)[..., None] * b[None]; y = c[None] + no * (r * (1.02 + .35 * t * rng.random(n)[:, None]))[..., None] + wy[None] * (t[None] * rng.uniform(-.006, .012, n)[:, None])[..., None]; s.cards(y, .0044 * np.interp(t, [0, .3, 1], [.7, 1, .5])[None] * np.ones((n, 1)), rng.choice([4, 5, 7], n), 1., normal=no)
Make.plait = plait
def make(kind, h):
    M = Make(h.tree, h.p, h.faces, h.rigid, h.names); M.pulled(); getattr(M, kind)(); return M.out
