"""Laila's hair for the game: combed back in locks to a loose low knot. Built on the strips and drawn strands of Arman's hair (hair.py) and the sketch (hair2.py)."""
import numpy as np, hair as J, hair2 as S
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
    lock = .0026 * noise(f + .10 * np.sin(np.radians(near) * 3), 34, 3) + .0014 * noise(f + .5 * np.radians(near), 90, 4); return (h + lock * soft(ov / 12) * (.6 + .6 * top)) * (.62 + .38 * soft((near - 8) / 34))
class Make(S.Make):
    def back(s, gap, most, h, wide, kinds, m=13, only=None, reach=1., wave=.0, tone=1., rise=.16, lift=0., root=.35):
        q = s.roots(gap, most, only); n, rng = len(q), s.rng; d0 = unit(q - MID); d1 = unit(S.KNOT + rng.normal(0, .035, (n, 3))); t = np.linspace(0, 1, m)[None] ** 1.1 * (reach if np.isscalar(reach) else reach[0] + (reach[1] - reach[0]) * rng.random(n)[:, None])
        w = np.arccos(np.clip((d0 * d1).sum(1), -1, 1))[:, None].clip(.05); d = (np.sin((1 - t) * w) / np.sin(w))[..., None] * d0[:, None] + (np.sin(t * w) / np.sin(w))[..., None] * d1[:, None]
        a, e = np.arctan2(d[..., 0], -d[..., 1]), np.arctan2(d[..., 2], np.hypot(d[..., 0], d[..., 1])); aa = np.abs(np.degrees(a))
        e = e + wave * (rng.normal(0, 1, n)[:, None] * np.sin(np.pi * t) * .07 + .025 * np.sin(t * rng.uniform(5, 11, n)[:, None] + rng.uniform(0, 6, n)[:, None]))
        lowest = np.radians(6.5) * np.exp(-((aa - 95) / 15.) ** 2) - np.radians(60) * (1 - np.exp(-((aa - 95) / 22.) ** 2)); e = np.where((aa > 60) & (aa < 140) & (d0[:, 2:3] > -.02), np.maximum(e, lowest), e).clip(-.95, 1.55)
        k = h[0] + (h[1] - h[0]) * rng.random(n)[:, None]; hh = full(a, e) * (k * soft(t / rise + .10)) + lift * np.sin(np.pi * t) * rng.random(n)[:, None]; line = S.put(s.skull, a, e, hh + .0008)
        # the strips lie flat on the locks: which way is out is read from the hair a little to both sides
        go = unit(np.gradient(line, axis=1)); d2 = np.stack([np.sin(a) * np.cos(e), -np.cos(a) * np.cos(e), np.sin(e)], -1); sd = unit(np.cross(go, d2)); P = []
        for sg in (1, -1):
            v = unit(d2 + sg * .055 * sd); b, c = np.arctan2(v[..., 0], -v[..., 1]), np.arctan2(v[..., 2], np.hypot(v[..., 0], v[..., 1])); P.append(S.put(s.skull, b, c, full(b, c) * k * soft(t / rise + .10)))
        nor = unit(np.cross(P[0] - P[1], go)); nor = nor * np.sign((nor * d2).sum(-1, keepdims=True)); nor = unit(nor + .35 * d2); own = rng.uniform(.80, 1.12, n)[:, None] * tone
        s.cards(line, wide * rng.uniform(.75, 1.25, n)[:, None] * np.interp(t, [0, .1, .8, 1], [.8, 1, .85, .5]), rng.choice(kinds, n), own * np.interp(t, [0, .06, .2, .85, 1], [root, .5 + .5 * root, 1, .95, .5]) * np.interp(k, [.4, 1.], [.55, 1.08]), normal=nor)
    def shell(s, nf=176, m=20):
        """The mass of the hair as one closed surface from the hairline to the knot, with the locks as soft ridges; the strips only lie on it as fine strands."""
        rng = np.random.default_rng(21); f = np.linspace(0, 2 * np.pi, nf + 1)[:-1]; near = np.radians(np.linspace(4, 178, 500)); d = np.cos(near)[None, :, None] * S.KNOT + np.sin(near)[None, :, None] * (np.sin(f)[:, None, None] * U + np.cos(f)[:, None, None] * R)
        a, e = np.arctan2(d[..., 0], -d[..., 1]), np.arctan2(d[..., 2], np.hypot(d[..., 0], d[..., 1])); ov = np.degrees(e) - np.interp(np.abs(np.degrees(a)), S.LINE[:, 0], S.LINE[:, 1])
        ov = ov - np.interp(np.abs(np.degrees(a)), [40, 60, 150, 170], [6.5, 3, 2, 3]); end = np.array([near[np.where(o < 0)[0][0]] if (o < 0).any() else near[-1] for o in ov]); wide = np.concatenate([end[-9:], end, end[:9]]); end = np.minimum(end, np.array([np.sort(wide[k:k + 19])[7] for k in range(nf)]) + .10)
        for _ in range(3): end = (np.roll(end, 1) + 2 * end + np.roll(end, -1)) / 4
        t = np.linspace(0, 1, m) ** 1.15; q = end[:, None] * (1 - t) + np.radians(5) * t; d = np.cos(q)[..., None] * S.KNOT + np.sin(q)[..., None] * (np.sin(f)[:, None, None] * U + np.cos(f)[:, None, None] * R)
        a, e = np.arctan2(d[..., 0], -d[..., 1]), np.arctan2(d[..., 2], np.hypot(d[..., 0], d[..., 1])); aa = np.abs(np.degrees(a)); lowest = np.radians(6.) * np.exp(-((aa - 95) / 15.) ** 2) - np.radians(60) * (1 - np.exp(-((aa - 95) / 22.) ** 2)); e = np.where((aa > 60) & (aa < 135), np.maximum(e, lowest), e).clip(-.95, 1.55)
        h = full(a, e) * (.18 + .76 * soft(t / .20))[None]; p = S.put(s.skull, a, e, h + .0006); sm = lambda x: (np.roll(x, 2, 0) + np.roll(x, -2, 0) + np.roll(x, 4, 0) + np.roll(x, -4, 0) + x) / 5; ridge = np.clip((h - sm(h)) / .0016, -1, 1)
        go = unit(np.gradient(p, axis=1)); across = np.roll(p, -1, 0) - np.roll(p, 1, 0); n = unit(np.cross(across, go)); n = n * np.sign((n * (p - MID)).sum(-1, keepdims=True))
        P, F, UV, C, N, H = [], [], [], [], [], []; kinds = rng.integers(0, 2, nf); flip = rng.random(nf) < .5; at = rng.uniform(.06, .16, nf)
        for k in range(0, nf, 2):   # two cells share one drawn strip
            c = [(k + o) % nf for o in (0, 1, 2)]; base = len(P) * 3 * m; P.append(p[c]); N.append(n[c]); C.append(go[c]); H.append(.80 + .26 * ridge[c]); uu = (kinds[k] + (np.array([.90, .5, .10]) if flip[k] else np.array([.10, .5, .90]))) / J.KINDS; vv = at[k] + .30 * t
            for g in range(2):
                for r in range(m - 1): F.append([base + g * m + r, base + (g + 1) * m + r, base + (g + 1) * m + r + 1, base + g * m + r + 1]); UV.append([[uu[g], vv[r]], [uu[g + 1], vv[r]], [uu[g + 1], vv[r + 1]], [uu[g], vv[r + 1]]])
        P = np.concatenate(P).reshape(-1, 3); x = J.Piece('shell', P, F, np.broadcast_to(s.w, (len(P), len(s.w))).copy(), s.n); x.uv = [np.array(q) for q in UV]; x.normal = np.concatenate(N).reshape(-1, 3); x.colour = np.concatenate(C).reshape(-1, 3) * .5 + .5; x.shade = (np.concatenate(H) * np.interp(t, [0, .12, .85, 1], [.9, 1, .9, .55])).ravel(); s.out.append(x)
    def pulled(s):
        s.shell(); band = lambda lo, hi: np.where((s.over > lo) & (s.over < hi) & (s.mid[:, 2] > 1.585), s.over - lo + .01, -1)
        s.back(.0054, 230, (.985, 1.02), .0066, [2, 3], m=14, only=band(2, 12), wave=.5, tone=1., rise=.25, root=.9)
        s.back(.0060, 130, (1.0, 1.05), .0046, [3, 6, 6], m=15, only=band(1, 9), wave=1.1, tone=1.1, rise=.24, root=.95)
        s.back(.0034, 520, (.55, 1.04), .0085, [6], m=7, only=band(-1, 9), reach=(.22, .65), tone=1., rise=.4, root=1.)
        s.back(.0034, 380, (.2, .9), .0080, [7], m=7, only=band(-5, 4), reach=(.14, .55), tone=1., rise=.5, root=1.)
        s.back(.012, 90, (1.0, 1.2), .0045, [7], m=18, wave=1.6, lift=.006); s.back(.02, 14, (1.0, 1.06), .0038, [2, 3], m=20, only=band(2, 16), wave=1.8, lift=.005)
        for sg in (-1, 1): s.fall(sg, 5 if sg < 0 else 4)
    def fall(s, sg, n):
        """Loose strands from the temple, lightly curled, and short ones before the ear."""
        rng = np.random.default_rng(60 + sg)
        for n, wide, lo, hi, out, kinds, A in ((3, .0042, .080, .130, .015, [6, 3], (47, 57)), (n + 3, .0036, .060, .135, .022, [7], (44, 60)), (8, .0040, .022, .045, .004, [6, 7], (60, 71))):
            a = np.radians(sg * rng.uniform(*A, n)); e = np.radians(np.interp(np.abs(np.degrees(a)), S.LINE[:, 0], S.LINE[:, 1]) + 3); m = 16; t = np.linspace(0, 1, m); r0 = S.put(s.skull, a, e, np.full(n, .0012)); long = rng.uniform(lo, hi, n)[:, None]; f, g = rng.uniform(0, 6, (2, n, 1))
            curl = .0045 * long / .1 * t ** .8; x = r0[:, None] + np.stack([sg * (out * np.sin(np.pi * np.clip(t * .85, 0, 1)) ** .8)[None] * rng.uniform(.6, 1.2, n)[:, None] + curl * np.sin(t * 8 + f), -.55 * out * np.sin(np.pi * t)[None] * rng.uniform(.5, 1.3, n)[:, None] + .016 * t[None] * long / .1 + curl * np.sin(t * 7 + g), -long * (t ** 1.2)[None] + .3 * out * np.sin(np.pi * np.clip(t * 3, 0, 1))[None]], -1)
            s.cards(x, wide * np.interp(t, [0, .3, 1], [.8, 1, .45])[None] * rng.uniform(.6, 1.2, n)[:, None], rng.choice(kinds, n), 1., normal=np.broadcast_to(np.array([sg * .8, -.6, 0.]), x.shape).copy())
def make(kind, h):
    M = Make(h.tree, h.p, h.faces, h.rigid, h.names); M.pulled(); getattr(M, kind)(); return M.out
