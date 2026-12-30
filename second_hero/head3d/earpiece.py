"""New ears for the head: a clean mesh that runs along the traced folds (earmodel.py), as far out as the old ears, which were set by the portrait. make(points, used, sg) -> points, faces, uv, normals."""
import sys; sys.path[:0] = ['/tmp/w/janpy', '/tmp/w/h3', '/tmp/w/h3/head']; import numpy as np, mass, earmodel as E; from scipy.interpolate import RBFInterpolator
S = mass.VIEWS['side']; soft = lambda x: (lambda y: y * y * (3 - 2 * y))(np.clip(x, 0, 1)); unit = lambda v: v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-12)
RECT = np.array([24, 690, 122, 815.]) / 1024; SEE = np.array([60, 80, 920, 1180.])   # room in the skin picture (scalp that the hair always covers) and the part of the crop that lies there
EDGE = [(205, 1050), (150, 985), (122, 880), (112, 740), (112, 600), (128, 470), (180, 365), (290, 265), (420, 200)]   # where the new ear ends on the cheek
crop = lambda p, sg=1: (mass.cam(np.asarray(p) * [sg, 1, 1], S) - [450, 405]) * 6.667
uv = lambda q: RECT[:2] + (np.clip(q, SEE[:2] + 4, SEE[2:] - 4) - SEE[:2]) / (SEE[2:] - SEE[:2]) * (RECT[2:] - RECT[:2])
def place(q, x):
    """Crop places at the depth x (her left side) -> y, z."""
    y = np.full(len(q), -.01); z = np.full(len(q), 1.62); f = lambda y, z: crop(np.c_[x, y, z])
    for _ in range(6): a = f(y, z); J = np.stack([(f(y + 1e-4, z) - a) / 1e-4, (f(y, z + 1e-4) - a) / 1e-4], -1); d = np.linalg.solve(J, (q - a)[..., None])[..., 0]; y, z = y + d[:, 0], z + d[:, 1]
    return np.c_[y, z]
def line(p, n):
    p = np.array(p, float); p = np.concatenate([p[:1], p, p[-1:]]); t = np.r_[0, np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]; from scipy.interpolate import PchipInterpolator as W; k = np.r_[True, np.diff(t) > 0]; f = W(t[k], p[k]); s = np.linspace(0, t[-1], 400); q = f(s)
    for _ in range(12): q[1:-1] = (q[:-2] + 2 * q[1:-1] + q[2:]) / 4
    d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(q, axis=0), axis=1))]; return np.stack([np.interp(np.linspace(0, d[-1], n), d, q[:, i]) for i in (0, 1)], 1)
def make(r, used, sg, nr=60, nf=16):
    x = r[:, 0] * sg; e = np.hypot(*((r[:, 1:] - [-.012, 1.617]) / [.030, .045]).T); L = used & (x > .03); ring = L & (e > 1.15) & (e < 1.9) & (x > .045); base = RBFInterpolator(r[ring][:, 1:], x[ring], kernel='thin_plate_spline', smoothing=1e-5); k = np.where(L & (e < 1.3))[0]; old = k[x[k] - base(r[k][:, 1:]) > .0015]
    q = crop(r[old], sg); vv = np.linspace(100, 1160, 40); wide = np.array([x[old][np.abs(q[:, 1] - v) < 60].max() if (np.abs(q[:, 1] - v) < 60).any() else np.nan for v in vv]); ok = ~np.isnan(wide); wide = np.interp(vv, vv[ok], wide[ok]); wide = np.convolve(np.pad(wide, 4, 'edge'), np.ones(9) / 9, 'valid')   # how far out the old ear stands at every height
    front = [(205, 1050), (222, 960), (250, 860), (275, 760), (290, 660), (296, 560), (318, 470), (352, 390), (384, 300), (420, 200)]; rim = line(E.OUT, nr); fr = line(front, nf)[1:-1]; B = np.r_[rim, line(EDGE, nf)[1:-1]]; n = len(B); isrim = np.r_[soft((np.arange(nr) + .5) / 7) * soft((nr - .5 - np.arange(nr)) / 6), np.zeros(nf - 2)]; isrim = np.convolve(np.r_[isrim[-2:], isrim, isrim[:2]], [.15, .2, .3, .2, .15], 'valid')
    m0, m1 = np.array([575., 330.]), np.array([455., 900.]); t = np.clip(((B - m0) @ (m1 - m0)) / ((m1 - m0) @ (m1 - m0)), 0, 1); t = np.round(t * 14) / 14; K = m0 + t[:, None] * (m1 - m0); K = K + unit(K - B) * 5; far = np.linalg.norm(B - K, axis=1)
    off = np.array([0, 13, 30, 49, 68, 88, 110, 134, 160, 188, 218, 250, 284, 1e9]); T = off[None] / far[:, None]; T = np.where(T >= .97, np.nan, T)
    for i in range(n):
        j = np.where(np.isnan(T[i]))[0][0]; T[i, j:] = np.linspace(T[i, j - 1], 1, len(off) - j + 1)[1:]
    Q = B[:, None] + (K - B)[:, None] * T[..., None]; H = E.height(Q) / 1000
    xf = np.array([base(place(np.array([[u, v]]), np.array([.070])))[0] for u, v in fr[::-1]]); f_at = lambda v: np.interp(v, fr[::-1][:, 1], xf); u_f = lambda v: np.interp(v, np.r_[100, fr[::-1][:, 1]], np.r_[470, fr[::-1][:, 0]]); u_b = lambda v: np.interp(v, rim[6:-4][:, 1], rim[6:-4][:, 0] - 55)
    def ref(q): v = q[..., 1]; a = f_at(v) + .0034; b = np.interp(v, vv, wide) - .0004; b = b - (b - a) * (.20 * soft((v - 900) / 200) + .62 * (1 - np.sqrt(1 - np.clip((v - 960) / 186, 0, .999) ** 2))); w = np.clip((q[..., 0] - u_f(v)) / np.maximum(u_b(v) - u_f(v), 60), -.2, 1.15); return a + (b - a) * np.where(w > 0, np.sin(np.clip(w, 0, 1) * np.pi / 2) * .35 + w * .65, w)
    def solid(q, x): f = q.reshape(-1, 2); w = x.reshape(-1); return np.c_[w, place(f, w)].reshape(*q.shape[:-1], 3)
    X = ref(Q) + H; gone = np.linalg.norm(Q - B[:, None], axis=-1); sink = (1 - isrim)[:, None] * (1 - soft((gone - 40) / 185)); surf = base(place(Q.reshape(-1, 2), X.reshape(-1))).reshape(X.shape); low = (1 - isrim)[:, None] * (1 - soft(gone / 45)); X = X * (1 - sink) + surf * sink - .0010 * low + .0004 * sink * (1 - low); P = solid(Q, X)
    # the back: from the edge round to the side of the head
    inn = unit(K - B); bo = np.array([10, 30, 70, 120, 175, 235.]); lim = np.minimum(1, .8 * far / 235)[:, None]; QB = B[:, None] + inn[:, None] * (bo[None] * lim)[..., None] * isrim[:, None, None]; sk = np.array([base(place(q, np.full(len(q), .068))) for q in QB]) - .0025; deep = np.array([.0014, .0034, .0062, .0095, .014, 1.]); XB = np.maximum(np.minimum(X[:, :1] - deep, E.height(QB) / 1000 + ref(QB) - .0022), sk); XB[:, -1] = sk[:, -1]; XB = XB * isrim[:, None] + (X[:, :1] - .002) * (1 - isrim[:, None]); PB = solid(QB, XB)
    allp = np.concatenate([PB[:, ::-1], P], 1); m = allp.shape[1]; nb = PB.shape[1]; pts = allp.reshape(-1, 3) * [sg, 1, 1]; F, UV = [], []; U = np.concatenate([np.stack([np.linspace(80, 180, nb)[None].repeat(n, 0), np.linspace(600, 960, n)[:, None].repeat(nb, 1)], -1), Q + unit(K - B)[:, None] * np.clip(11 - .6 * np.array(off), 0, 11)[None, :, None] * isrim[:, None, None]], 1)
    for i in range(n):
        i2 = (i + 1) % n
        for j in range(m - 1):
            f = [i * m + j, i2 * m + j, i2 * m + j + 1, i * m + j + 1]; t = uv(np.array([U[i, j], U[i2, j], U[i2, j + 1], U[i, j + 1]])) if i2 or j >= nb else uv(np.array([U[i, j], U[i, j], U[i, j + 1], U[i, j + 1]]))
            if j == nb - 1: t = uv(np.array([U[i, nb], U[i2, nb], U[i2, nb], U[i, nb]]))
            if sg < 0: f, t = f[::-1], t[::-1]
            F.append(f); UV.append(t)
    a = np.zeros_like(pts); fa = np.array(F); c = np.cross(pts[fa[:, 2]] - pts[fa[:, 0]], pts[fa[:, 3]] - pts[fa[:, 1]]); out = np.sign((c * ([sg, 0, 0])).sum(1)[np.arange(len(F)) % (m - 1) >= nb + 2].sum()); [np.add.at(a, fa[:, i], c * out) for i in range(4)]; N = unit(a)
    if out < 0: F = [f[::-1] for f in F]; UV = [t[::-1] for t in UV]
    full = lambda q: solid(q, ref(q) + E.height(q) / 1000); du = full(Q + [6, 0]) - full(Q - [6, 0]); dv = full(Q + [0, 6]) - full(Q - [0, 6]); own = unit(np.cross(du, dv)); own = own * np.sign(own[..., :1]) * [sg, 1, 1]; k = soft((np.array(off) - 6) / 24)[None, :, None] * np.ones((n, 1, 1)); N = N.reshape(n, m, 3); N[:, nb:] = unit(N[:, nb:] * (1 - k) + own * k); N = N.reshape(-1, 3)
    # at the cheek the new ear takes the direction of the skin, so that no edge shows
    g = np.concatenate([np.zeros((n, nb)), sink], 1).reshape(-1); d = 1e-3; yz = allp.reshape(-1, 3)[:, 1:]; sl = np.stack([(base(yz + [d, 0]) - base(yz - [d, 0])) / 2 / d, (base(yz + [0, d]) - base(yz - [0, d])) / 2 / d], 1); nb_ = unit(np.c_[np.ones(len(yz)), -sl]) * [sg, 1, 1]; N = unit(N * (1 - g[:, None]) + nb_ * g[:, None])
    return pts, F, UV, N, old, base
def press(x, sg, base):
    """The old ear of the finer mesh drawn together and sunk into the head, under the new one."""
    import cv2; p = x.points; e = np.hypot(*((p[:, 1:] - [-.012, 1.617]) / [.030, .045]).T); s = p[:, 0] * sg; k = np.where((s > .045) & (e < 1.4) | (s > .03) & (e < .5))[0]; b = base(p[k][:, 1:]); up = s[k] - b; w = np.maximum(soft((up - .0004) / .0012), soft((1.0 - e[k]) / .16)) * soft((1.4 - e[k]) / .22) * np.maximum(soft((s[k] - .045) / .008), soft((1.05 - e[k]) / .2))
    q = crop(p[k], sg); m0, m1 = np.array([560., 330.]), np.array([440., 900.]); t = np.clip(((q - m0) @ (m1 - m0)) / ((m1 - m0) @ (m1 - m0)), 0, 1); ins = cv2.remap(cv2.distanceTransform(E.inside(), cv2.DIST_L2, 5), q[:, 0:1].astype(np.float32), q[:, 1:2].astype(np.float32), cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT)[:, 0]; f = .8 * soft((up - .0012) / .003) * soft((q[:, 0] - 200) / 120); q = q + (m0 + t[:, None] * (m1 - m0) - q) * f[:, None]
    d = cv2.remap(cv2.distanceTransform(E.inside(), cv2.DIST_L2, 5), q[:, 0:1].astype(np.float32), q[:, 1:2].astype(np.float32), cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT)[:, 0]; yz = np.where(f[:, None] > 0, place(q, s[k]), p[k][:, 1:]); b = base(yz); p[k, 1:] = yz; cover = np.zeros((1400, 1001), np.uint8); cv2.fillPoly(cover, [np.array(E.OUT + EDGE[1:-1], np.int32)], 1); d2 = cv2.remap(cv2.distanceTransform(cover, cv2.DIST_L2, 5), q[:, 0:1].astype(np.float32), q[:, 1:2].astype(np.float32), cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT)[:, 0]; w = np.maximum(w, soft((d2 - 30) / 40)); p[k, 0] = sg * (s[k] * (1 - w) + (b - .0006 - .0022 * soft((d2 - 45) / 50) - .013 * soft((d - 105) / 60)) * w); return int((w > .5).sum())
def picture(T=1.):
    """The ear of the side view without the strand that hangs before it, in the shape of RECT: linear light."""
    import cv2; o = cv2.imread('/tmp/w/views/head_left_braid_t4.png'); c = cv2.imread('/tmp/w/views/clean_side.png'); n = 4; cut = lambda i: cv2.resize(i[400:610, 440:600], None, fx=n, fy=n, interpolation=cv2.INTER_CUBIC); o, c = cut(o), cut(c); at = lambda p: ((np.array(p, float) / 6.667 + [10, 5]) * n).round().astype(np.int32)
    m = np.zeros(o.shape[:2], np.uint8)
    for p, w in (([(1000-1000, 470), (120, 535), (215, 605), (290, 715), (338, 830), (362, 940), (366, 1040), (350, 1180), (330, 1300)], 46), ([(325, 760), (330, 880), (338, 1000), (322, 1180), (300, 1300)], 26), ([(396, 800), (404, 930)], 12), ([(395, 950), (430, 1000)], 10), ([(120, 990), (205, 1070), (225, 1130)], 16), ([(880, 540), (915, 740), (880, 860), (720, 915)], 14)): cv2.polylines(m, [at(p)], False, 255, int(w * n / 6.667 * 1.0))
    m = cv2.dilate(m, np.ones((5, 5), np.uint8)); o = cv2.inpaint(o, m, 7, cv2.INPAINT_TELEA); s = cv2.GaussianBlur(o, (0, 0), 7); k = cv2.GaussianBlur(m.astype(np.float32) / 255, (0, 0), 4)[..., None]; o = o * (1 - k) + s * k
    xx = np.mgrid[0:o.shape[0], 0:o.shape[1]][1] / n * 6.667 - 66.67; yy = np.mgrid[0:o.shape[0], 0:o.shape[1]][0] / n * 6.667 - 33.3; b = soft((xx - 190 + .0 * yy) / 90)[..., None]; b = np.maximum(b, soft((yy - 960) / 80)[..., None]); return mass.lin((o * b + c * (1 - b))[:, :, ::-1].clip(0, 255) / 255).astype(np.float32), at
def paint(size):
    """Lays the ear into its room of the skin picture, in the tone of the cheek beside it."""
    import cv2; im, _ = picture(); x0, y0, x1, y1 = np.round(RECT * size).astype(int); pad = 3; x0, y0, x1, y1 = x0 - pad, y0 - pad, x1 + pad, y1 + pad; to = lambda a, i: (np.arange([x0, y0][i], [x1, y1][i]) + .5) / size; u = SEE[0] + (to(0, 0) - RECT[0]) / (RECT[2] - RECT[0]) * (SEE[2] - SEE[0]); v = SEE[1] + (to(0, 1) - RECT[1]) / (RECT[3] - RECT[1]) * (SEE[3] - SEE[1]); get = lambda q: cv2.remap(im, ((q[..., 0] / 6.667 + 10) * 4).astype(np.float32), ((q[..., 1] / 6.667 + 5) * 4).astype(np.float32), cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
    U, V = np.meshgrid(u, v); return (slice(y0, y1), slice(x0, x1)), get(np.stack([U, V], -1)), get
def lay(col, normal, rough, H):
    """Puts the ear into the finished skin pictures (red first, 0..1; rough = thin, rough, rough), in the tone of the cheek beside it."""
    size = col.shape[0]; room, im, get = paint(size); q = crop(H.P.reshape(-1, 3)).reshape(size, size, 2); k = H.on & (H.P[..., 0] > .05) & (q[..., 0] > 60) & (q[..., 0] < 200) & (q[..., 1] > 520) & (q[..., 1] < 960) & (H.N[..., 0] > .5)
    have = np.median(mass.lin(col[k]), 0); want = np.median(get(q[k][None]).reshape(-1, 3), 0); gain = have / want; print('ear picture', im.shape, 'cheek texels', int(k.sum()), 'tone', gain.round(3)); old = H.on & (np.abs(H.P[..., 0]) > .068) & (H.P[..., 1] > -.036) & (H.P[..., 1] < .012) & (H.P[..., 2] > 1.575) & (H.P[..., 2] < 1.66)
    col[room] = mass.srgb((im * gain).clip(0, 1)); normal[room] = [.5, .5, 1.]; rough[room] = [np.median(rough[old][:, 0]) if old.any() else 0, .60, .60]; return col, normal, rough
if __name__ == '__main__':   # earpiece.py <fit folder>: only the ear, into pictures that are there already
    import bpy, sys, cv2; sys.path[:0] = ['/tmp/w/janpy', '/tmp/w/h3']; import linesher, skin; W = sys.argv[1]; H = skin.Head(f'{W}/body.npz', f'{W}/face3.npz', 2048); rd = lambda n: cv2.imread(f'{W}/face_{n}.jpg')[:, :, ::-1] / 255.; r = rd('rough')[:, :, ::-1].copy(); c, n, r = lay(rd('col').copy(), rd('nor').copy(), r, H); w = lambda n, q: cv2.imwrite(f'{W}/face_{n}.jpg', (np.clip(q, 0, 1) * 255).astype(np.uint8), [cv2.IMWRITE_JPEG_QUALITY, 95]); w('col', c[:, :, ::-1]); w('nor', n[:, :, ::-1]); w('rough', r)
