"""Her hair for the sketch, made of the strips and drawn strands of Jan's hair (tools/characters/jan/hair.py): tied to a knot, to a braid, or cut at the jaw."""
import numpy as np, hair as J
from hair import soft, unit, strips, spread, MID
LINE = np.array([[0, 21.5], [10, 22.5], [20, 22.5], [30, 21.5], [40, 19], [48, 15], [55, 10], [62, 3], [68, -4], [75, -13], [84, -8], [92, 5], [100, 5], [107, -4], [113, -18], [122, -30], [136, -38], [155, -43], [180, -45]])
def polar(p):
    d = p - MID; return np.arctan2(d[:, 0], -d[:, 1]), np.arctan2(d[:, 2], np.hypot(d[:, 0], d[:, 1]))
def over(p):
    a, e = np.degrees(polar(p)); return e - np.interp(np.abs(a), LINE[:, 0], LINE[:, 1])
def put(skull, a, e, h):
    a = (a + np.pi) % (2 * np.pi) - np.pi; sh = a.shape; r = skull.radius(a.ravel(), e.ravel()).reshape(sh) + h
    if hasattr(skull, "deep"): return MID + np.stack([np.sin(a) * np.cos(e) * r, -np.cos(a) * np.cos(e) * r, np.sin(e) * r], -1)
    p = np.stack([np.sin(a) * np.cos(e) * r, -np.cos(a) * np.cos(e) * r, np.sin(e) * r], -1); lo = np.radians(-18); rl = skull.radius(a.ravel(), np.full(a.size, lo)).reshape(sh); z = rl * np.tan(e) * np.cos(lo); inn = .020 * soft((-z - .035) / .05); f = rl * np.cos(lo) - inn + h
    return MID + np.where((e < lo)[..., None], np.stack([np.sin(a) * f, -np.cos(a) * f, z], -1), p)
AT = np.radians([170, -17]); KNOT = np.array([np.sin(AT[0]) * np.cos(AT[1]), -np.cos(AT[0]) * np.cos(AT[1]), np.sin(AT[1])])   # low at the back, a little to her left, where the braid begins (side view)
class Deep(J.Skull):
    """The head without ears down to the nape, measured on the rays from its middle."""
    deep = True
    def __init__(s, tree):
        from mathutils import Vector
        s.a, s.e = np.radians(np.arange(-180, 181, 5)), np.radians(np.arange(-70, 91, 4)); r = np.zeros((len(s.a), len(s.e)))
        for i, a in enumerate(s.a):
            for j, e in enumerate(s.e):
                d = Vector((np.sin(a) * np.cos(e), -np.cos(a) * np.cos(e), np.sin(e))); out = .16 if e < -.3 else .3; hit = tree.ray_cast(Vector(MID) + d * out, -d)[3]; r[i, j] = out - hit if hit else np.nan
        A, E = np.abs(np.degrees(s.a)), np.degrees(s.e); ear = np.ix_((A > 66) & (A < 112), (E < 6) & (E > -46)); keep = r.copy(); keep[ear] = np.nan
        for j in range(len(s.e)): ok = ~np.isnan(keep[:, j]); r[:, j] = np.interp(s.a, s.a[ok], keep[ok, j]) if ok.any() else .06
        for _ in range(2): r[1:-1] = (r[:-2] + 2 * r[1:-1] + r[2:]) / 4
        from scipy.interpolate import RegularGridInterpolator as G; s.r = r; s.at = G((s.a, s.e), r, bounds_error=False, fill_value=None)
    def radius(s, a, e): a, e = np.asarray(a, float), np.asarray(e, float); return s.at(np.stack([np.clip((a + np.pi) % (2 * np.pi) - np.pi, s.a[0], s.a[-1]).ravel(), np.clip(e, s.e[0], s.e[-1]).ravel()], -1)).reshape(a.shape)
class Make:
    def __init__(s, tree, points, faces, weights, names):
        s.skull, s.p, s.f, s.w, s.n = Deep(tree), points, faces, weights, names; s.mid = points[faces].mean(1); s.over = np.where(s.mid[:, 2] > 1.53, over(s.mid), -1); s.out = []; s.k = 0
    def roots(s, gap, most, only=None):
        s.k += 1; s.rng = np.random.default_rng([8, s.k]); return spread(s.p, s.f, s.over if only is None else only, gap, s.rng, most)
    def cards(s, line, width, kind, shade, normal=None, far=None, name='lock'):
        n, m = line.shape[:2]; far = np.tile(np.linspace(0, 1, m), (n, 1)) if far is None else far; way = unit(np.gradient(line, axis=1))
        if normal is None: normal = unit(line - MID) if True else None
        normal = unit(normal - way * (normal * way).sum(-1, keepdims=True)); side = unit(np.cross(way, normal)); normal = unit(np.cross(side, way))
        s.out.append(strips(s.skull, name, line, far, side, normal, way, np.broadcast_to(width, (n, m)), np.asarray(kind), np.broadcast_to(shade, (n, m)), s.w, s.n))
    def back(s, gap, most, h, wide, kinds, m=20, only=None, reach=1.0, wave=.0, tone=1.0, lift=.0):
        """Hair combed over the skull to the knot."""
        q = s.roots(gap, most, only); n, rng = len(q), s.rng; d0 = unit(q - MID); d1 = unit(KNOT + rng.normal(0, .035, (n, 3))); t = np.linspace(0, 1, m)[None] * (reach if np.isscalar(reach) else reach[0] + (reach[1] - reach[0]) * rng.random(n)[:, None])
        w = np.arccos(np.clip((d0 * d1).sum(1), -1, 1))[:, None]; d = (np.sin((1 - t) * w) / np.sin(w))[..., None] * d0[:, None] + (np.sin(t * w) / np.sin(w))[..., None] * d1[:, None]
        a, e = np.arctan2(d[..., 0], -d[..., 1]), np.arctan2(d[..., 2], np.hypot(d[..., 0], d[..., 1])); aa = np.abs(np.degrees(a))
        e = e + wave * rng.normal(0, 1, n)[:, None] * np.sin(np.pi * t) * .10 + wave * .035 * np.sin(t * rng.uniform(5, 11, n)[:, None] + rng.uniform(0, 6, n)[:, None])
        lowest = np.radians(10.5) * np.exp(-((aa - 93) / 19.) ** 2) - np.radians(60) * (1 - np.exp(-((aa - 93) / 26.) ** 2)); e = np.where((aa > 50) & (aa < 140) & (d0[:, 2:3] > -.02), np.maximum(e, lowest), e)
        hh = h[0] + (h[1] - h[0]) * rng.random(n)[:, None]; hh = hh * soft(t / .14 + .12) * (1 + .9 * np.sin(np.pi * np.clip(t, 0, 1)) * soft((e - .5) / .5)) + lift * np.sin(np.pi * t) * rng.random(n)[:, None]
        line = put(s.skull, a, e, hh + .0012); own = rng.uniform(.72, 1.2, n)[:, None] * tone
        s.cards(line, wide * rng.uniform(.75, 1.25, n)[:, None] * np.interp(t, [0, .1, .8, 1], [.75, 1, .85, .55]), rng.choice(kinds, n), own * np.interp(t, [0, .1, .85, 1], [.8, 1, .95, .55]) * np.interp(hh, [.001, .006], [.72, 1.05]))
    def pulled(s):
        s.back(.0100, 330, (.0014, .0026), .0165, [0, 1], tone=.75); s.back(.0078, 420, (.0030, .0056), .0110, [0, 1, 2, 3], wave=.35); s.back(.0125, 170, (.0050, .0082), .0075, [2, 3, 4], wave=.7)
        s.back(.0032, 620, (.0005, .0016), .0048, [6], m=8, only=np.where((s.over > 0) & (s.over < 9), s.over, -1), reach=(.12, .30), tone=.85); s.back(.017, 60, (.006, .010), .0045, [7], wave=1.3, lift=.007)
        for sg in (-1, 1): s.fall(sg, 5 if sg < 0 else 4)
    def fall(s, sg, n):
        """A few strands that came loose at the temple."""
        rng = np.random.default_rng(40 + sg); a = np.radians(sg * rng.uniform(45, 57, n)); e = np.radians(np.interp(np.abs(np.degrees(a)), LINE[:, 0], LINE[:, 1]) + 3); m = 22; t = np.linspace(0, 1, m); r0 = put(s.skull, a, e, np.full(n, .001)); long = rng.uniform(.085, .150, n)
        x = r0[:, None] + np.stack([sg * (.020 * np.sin(np.pi * np.clip(t * .9, 0, 1)) ** .8)[None] * rng.uniform(.7, 1.2, n)[:, None] + .003 * np.sin(t * 7 + rng.uniform(0, 6, n)[:, None]), -.012 * np.sin(np.pi * t)[None] * rng.uniform(.6, 1.3, n)[:, None] + .012 * t[None], -long[:, None] * (t ** 1.25)[None] + .006 * np.sin(np.pi * np.clip(t * 3, 0, 1))[None]], -1)
        s.cards(x, .0062 * np.interp(t, [0, .3, 1], [.8, 1, .5])[None] * rng.uniform(.7, 1.2, n)[:, None], rng.choice([4, 5, 7], n), .95, normal=np.broadcast_to(np.array([sg * .8, -.6, 0.]), x.shape).copy())
    def knot(s):
        """A loose low knot."""
        rng = np.random.default_rng(77); c = put(s.skull, np.array([np.pi]), np.array([np.arcsin(KNOT[2])]), np.array([.017]))[0]; ax = unit(KNOT * [1, 1, .6]); u = unit(np.cross(ax, [0, 0, 1.])); v = np.cross(u, ax)
        for n, R, r, wide, tone in ((60, .0150, .0150, .0150, .55), (90, .0185, .0185, .0120, .95), (42, .0200, .0205, .0070, 1.1)):
            m = 22; t = np.linspace(0, 1, m)[None]; f = rng.uniform(0, 2 * np.pi, n)[:, None] + t * rng.uniform(2.2, 4.2, n)[:, None]; q = rng.uniform(-.9, 3.6, n)[:, None] + t * rng.normal(.5, .7, n)[:, None]
            rr = r * (1 + .10 * np.sin(2 * f + 1) + rng.normal(0, .05, n)[:, None]); RR = R * (1 + .12 * np.cos(f - .6)); ring = np.cos(f)[..., None] * u + np.sin(f)[..., None] * v * .92; nor = ring * np.cos(q)[..., None] + ax * np.sin(q)[..., None]
            s.cards(c + ring * RR[..., None] + nor * rr[..., None] * [1, .85, 1], wide * rng.uniform(.8, 1.2, n)[:, None] * np.interp(t, [0, .15, .85, 1], [.5, 1, 1, .4]), rng.choice([0, 1, 2, 3], n), tone * rng.uniform(.75, 1.2, n)[:, None] * np.interp(np.sin(q), [-1, .2, 1], [.5, .85, 1.05]), normal=nor)
        n, m = 13, 10; t = np.linspace(0, 1, m)[None]; f = rng.uniform(-2.6, .3, n)[:, None]; w = np.cos(f)[..., None] * u + np.sin(f)[..., None] * v; x = c + w * (.026 + .030 * t * rng.uniform(.5, 1.1, n)[:, None])[..., None] + ax * (.012 + .006 * np.sin(3 * t))[..., None] + np.stack([0 * t, 0 * t, -.012 * t ** 2], -1)
        s.cards(x, .0065 * (1 - .5 * t), rng.choice([4, 5, 7], n), 1.0, normal=np.broadcast_to(ax, x.shape).copy())
    def braid(s):
        """One braid down the back."""
        rng = np.random.default_rng(5); m = 120; L = np.linspace(0, 1, m); z = 1.618 - .385 * L; y = np.interp(z, [1.23, 1.30, 1.38, 1.45, 1.50, 1.54, 1.58, 1.62], [.158, .164, .165, .158, .146, .130, .117, .100]); mid = np.stack([.010 * np.sin(L * 2.4), y, z], 1)
        big = np.interp(L, [0, .06, .2, .8, 1], [.75, 1, 1.05, .82, .62]); turns = 7.2
        for k in range(3):
            f = 2 * np.pi * (turns * L + k / 3); c = mid + np.stack([.0135 * big * np.sin(f), .0068 * big * np.sin(2 * f), 0 * f], 1); way = unit(np.gradient(c, axis=0)); a = unit(np.cross(way, [0, 1., 0])); b = np.cross(a, way)
            for n, r, wide, tone in ((9, .0086, .0085, .85), (7, .0092, .0045, 1.1)):
                g = np.linspace(0, 2 * np.pi, n, endpoint=False)[:, None] + rng.normal(0, .15, n)[:, None] + 1.2 * L[None] * rng.normal(1, .3); nor = np.cos(g)[..., None] * a[None] + np.sin(g)[..., None] * b[None]; x = c[None] + nor * (r * big)[None, :, None] * np.array([1.12, .92, 1.0])
                hide = np.interp(((x - mid[None]) * nor).sum(-1), [-.004, .010], [.35, 1.05])
                s.cards(x, (wide * big)[None], rng.choice([0, 1, 2, 3], n), tone * hide * rng.uniform(.8, 1.15, n)[:, None], normal=nor, far=np.broadcast_to(.12 + .5 * L[None] , (n, m)), name='braid')
        n = 26; m = 12; t = np.linspace(0, 1, m)[None]; g = rng.uniform(0, 2 * np.pi, n)[:, None]; o = np.concatenate([np.cos(g), .7 * np.sin(g), 0 * g], 1); x = mid[-1] + [0, 0, .006] + o[:, None] * (.0055 + .0075 * np.sin(np.pi * np.clip(t * .8, 0, 1)))[..., None] + np.stack([.004 * t * np.sin(9 * g), 0 * t + 0 * g, -t * rng.uniform(.045, .075, n)[:, None]], -1)
        s.cards(x, .0085 * np.interp(t, [0, .3, 1], [.7, 1, .5]), rng.choice([2, 3, 4, 5], n), rng.uniform(.7, 1.1, n)[:, None], normal=np.broadcast_to(o[:, None] + 1e-6, x.shape).copy())
    def side(s):
        """One braid laid forward over the shoulder."""
        rng = np.random.default_rng(5); m = 120; L = np.linspace(0, 1, m); way_ = np.array([[.000, .100, 1.612], [.024, .110, 1.580], [.048, .098, 1.548], [.066, .062, 1.527], [.077, .010, 1.512], [.083, -.050, 1.478], [.084, -.100, 1.410], [.082, -.126, 1.320], [.080, -.134, 1.230]]); q_ = np.linspace(0, 1, len(way_)); mid = np.stack([np.interp(L, q_, way_[:, i]) for i in range(3)], 1)
        for _ in range(60): mid[1:-1] = mid[1:-1] * .5 + (mid[2:] + mid[:-2]) * .25
        big = np.interp(L, [0, .06, .2, .8, 1], [.75, 1, 1.05, .82, .62]); turns = 7.2
        for k in range(3):
            f = 2 * np.pi * (turns * L + k / 3); c = mid + np.stack([.0135 * big * np.sin(f), .0068 * big * np.sin(2 * f), 0 * f], 1); way = unit(np.gradient(c, axis=0)); a = unit(np.cross(way, [0, 1., 0])); b = np.cross(a, way)
            for n, r, wide, tone in ((9, .0086, .0085, .85), (7, .0092, .0045, 1.1)):
                g = np.linspace(0, 2 * np.pi, n, endpoint=False)[:, None] + rng.normal(0, .15, n)[:, None] + 1.2 * L[None] * rng.normal(1, .3); nor = np.cos(g)[..., None] * a[None] + np.sin(g)[..., None] * b[None]; x = c[None] + nor * (r * big)[None, :, None] * np.array([1.12, .92, 1.0])
                hide = np.interp(((x - mid[None]) * nor).sum(-1), [-.004, .010], [.35, 1.05])
                s.cards(x, (wide * big)[None], rng.choice([0, 1, 2, 3], n), tone * hide * rng.uniform(.8, 1.15, n)[:, None], normal=nor, far=np.broadcast_to(.12 + .5 * L[None] , (n, m)), name='braid')
        n = 26; m = 12; t = np.linspace(0, 1, m)[None]; g = rng.uniform(0, 2 * np.pi, n)[:, None]; o = np.concatenate([np.cos(g), .7 * np.sin(g), 0 * g], 1); x = mid[-1] + [0, 0, .006] + o[:, None] * (.0055 + .0075 * np.sin(np.pi * np.clip(t * .8, 0, 1)))[..., None] + np.stack([.004 * t * np.sin(9 * g), 0 * t + 0 * g, -t * rng.uniform(.045, .075, n)[:, None]], -1)
        s.cards(x, .0085 * np.interp(t, [0, .3, 1], [.7, 1, .5]), rng.choice([2, 3, 4, 5], n), rng.uniform(.7, 1.1, n)[:, None], normal=np.broadcast_to(o[:, None] + 1e-6, x.shape).copy())
    def jaw(s):
        """Straight hair cut at the jaw, parted at the side, on her left behind the ear."""
        def lay(gap, most, h, wide, kinds, tone, m=26, rough=1.0, only=None):
            q = s.roots(gap, most, only); n, rng = len(q), s.rng; a, e = polar(q); part = .020; sg = np.where(q[:, 0] > part, 1., -1.); A = np.abs(np.degrees(a)); same = np.sign(a) == sg; A = np.where(same, A, 0)
            top = soft((np.degrees(e) - 28) / 45); aim = 66 + 114 * soft((q[:, 1] + .055) / .135); to = np.where(A < 60, np.maximum(66, aim * top + 66 * (1 - top)), A * (1 - top) + aim * top) + rng.normal(0, 5, n); tuck = (sg > 0) & (to < 121); to = np.where(tuck, 121 + (to - 66) * .25, to).clip(62, 180)
            a1 = np.radians(to) * sg; e1 = np.radians(np.where(tuck, 14, 4)); d0, d1 = unit(q - MID), np.stack([np.sin(a1) * np.cos(e1), -np.cos(a1) * np.cos(e1), np.sin(e1)], 1); t = np.linspace(0, 1, 15)[None]; w = np.arccos(np.clip((d0 * d1).sum(1), -1, 1))[:, None].clip(.05)
            d = (np.sin((1 - t) * w) / np.sin(w))[..., None] * d0[:, None] + (np.sin(t * w) / np.sin(w))[..., None] * d1[:, None]; aa, ee = np.arctan2(d[..., 0], -d[..., 1]), np.arctan2(d[..., 2], np.hypot(d[..., 0], d[..., 1]))
            hh = (h[0] + (h[1] - h[0]) * rng.random(n))[:, None]; one = put(s.skull, aa, ee, .0015 + hh * soft(t / .12 + .15) * (1 + .5 * t * (1 - .8 * tuck[:, None])))
            last = one[:, -1]; end = float(__import__('os').environ.get('ENDZ', '1.537')) + .010 * rng.normal(size=n) + .010 * (to < 90) * (sg < 0) * 0 - .006 * (to > 150); u = np.linspace(0, 1, 13)[None, 1:]; fall = (last[:, 2] - end)[:, None]; o = unit(last - MID) * [1, 1, 0]; o = unit(o)
            swing = (.0045 * np.sin(np.pi * u) - .010 * u ** 2.2 * (1 + .5 * tuck[:, None]))[..., None] * o[:, None] + (rough * .0035 * rng.normal(size=n)[:, None] * np.sin(u * rng.uniform(2, 5, n)[:, None]))[..., None] * np.stack([-o[:, 1], o[:, 0], 0 * o[:, 0]], 1)[:, None]
            two = last[:, None] + swing + np.stack([0 * u + 0 * fall, 0 * u + 0 * fall, -fall * u], -1); line = np.concatenate([one, two], 1); 
            for _ in range(3): line[:, 1:-1] = line[:, 1:-1] * .5 + (line[:, 2:] + line[:, :-2]) * .25
            far = np.linspace(0, 1, line.shape[1])[None]; nor = unit(line - MID) * np.where(np.arange(line.shape[1]) < 15, 1, 0)[None, :, None] + o[:, None] * np.where(np.arange(line.shape[1]) < 15, 0, 1)[None, :, None]
            bare = ((np.abs(line[..., 0]) < .060) & (line[..., 1] < -.050) & (line[..., 2] < 1.672)).any(1); ok = ~bare
            s.cards(line[ok], wide * rng.uniform(.75, 1.25, n)[ok, None] * np.interp(far, [0, .1, .8, 1], [1.05, 1, .95, .6]), rng.choice(kinds, n)[ok], tone * rng.uniform(.75, 1.2, n)[ok, None] * np.interp(far, [0, .12, 1], [.95, 1, .95]) * np.interp(hh, [.002, .012], [.6, 1.08])[ok], normal=nor[ok])
        lay(.0095, 340, (.0020, .0050), .0170, [0, 1], .8); lay(.0085, 380, (.0060, .0100), .0125, [0, 1, 2, 3], 1.0); lay(.0125, 170, (.0095, .0135), .0080, [2, 3, 4], 1.05, rough=1.6); lay(.019, 50, (.012, .017), .0045, [7], 1.05, rough=3)
        near = np.where((np.abs(s.mid[:, 0] - .020) < .024) & (s.mid[:, 1] < .05) & (s.mid[:, 2] > 1.70), s.over, -1); lay(.0036, 190, (.0022, .0062), .0095, [0, 1, 2], .95, only=near); lay(.0050, 90, (.0060, .0100), .0070, [2, 3, 4], 1.05, only=near)
        s.back(.0034, 260, (.0005, .0016), .0046, [6], m=8, only=np.where((s.over > 0) & (s.over < 7), s.over, -1), reach=(.10, .22), tone=.8)
def make(kind, h):
    M = Make(h.tree, h.p, h.faces, h.rigid, h.names)
    if kind == 'jaw': M.jaw()
    else: M.pulled(); getattr(M, kind)()
    return M.out
