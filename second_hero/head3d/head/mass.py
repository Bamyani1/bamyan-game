"""The mass of Laila's hair: its outline and its picture come from the approved portrait and the views made from it, the rest is drawn to match."""
import os, numpy as np, cv2
from scipy.spatial.transform import Rotation
from scipy.ndimage import gaussian_filter1d
soft = lambda x: (lambda y: y * y * (3 - 2 * y))(np.clip(x, 0, 1)); unit = lambda v: v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)
Z = np.load(os.environ.get('FRONT', '/tmp/w/h3/front.npz')); VIEWS = {n: np.load(f'/tmp/w/h3/view_{n}.npz') for n in os.environ.get('SIDES', 'side turn back').split() if os.path.exists(f'/tmp/w/h3/view_{n}.npz')}; lin = lambda c: np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)
srgb = lambda c: np.where(c <= .0031308, c * 12.92, 1.055 * np.clip(c, 1e-9, 1) ** (1 / 2.4) - .055)
def cam(x, Z=Z):
    y = (x - Z['c']) @ Rotation.from_rotvec(Z['q'][:3]).as_matrix().T + Z['q'][3:6]; return y[..., :2] / y[..., 2:] * np.exp(Z['q'][6]) + Z['mid']
def outline(p, n, Z=Z):
    """How much higher the hair has to stand at every point, so that it has the outline of the picture (metres)."""
    s = cam(p.reshape(-1, 3), Z) - Z['at']; th, r = np.arctan2(s[:, 0], -s[:, 1]), np.hypot(*s.T); have = np.full(len(Z['th']), np.nan)
    for i, a in enumerate(Z['th']):
        k = np.abs(th - a) < .05; have[i] = r[k].max() if k.any() else np.nan
    d = (Z['r'] - have) / float(Z['size']); ends = soft((np.radians(93) - np.abs(Z['th'])) / .14) if 'lo' not in Z else soft((Z['th'] - Z['th'][0]) / .15) * soft((Z['th'][-1] - Z['th']) / .15); d = np.where(np.isnan(d), 0, d) * ends; d = np.convolve(np.pad(d, 3, 'edge'), [0, .03, .22, .5, .22, .03, 0], 'valid').clip(-.010, .020)
    v = unit(Z['eye'] - p.reshape(-1, 3)); flat = 1 - np.abs((v * n.reshape(-1, 3)).sum(1)); return (np.interp(th, Z['th'], d, left=0, right=0) * (.25 + .75 * soft((flat - .25) / .6))).reshape(p.shape[:2]), d
def waves(rng, h, w, many, rows, turn=True):
    """Random tones across the hair, `many` in one turn, that change slowly along it."""
    a = rng.normal(size=(rows, many)).astype(np.float32); a = np.concatenate([a[:, -4:], a, a[:, :4]], 1); b = cv2.resize(a, (int(w * (many + 8) / many), h), interpolation=cv2.INTER_CUBIC); o = int(w * 4 / many); return b[:, o:o + w]
def blur(a, r):
    """Round the head there is no edge."""
    k = int(3 * r); b = np.concatenate([a[:, -k:], a, a[:, :k]], 1).astype(np.float32); f = max(1, int(r / 6)); s = cv2.resize(b, None, fx=1 / f, fy=1 / f, interpolation=cv2.INTER_AREA) if f > 1 else b; s = cv2.GaussianBlur(s, (0, 0), r / f); return cv2.resize(s, b.shape[1::-1], interpolation=cv2.INTER_LINEAR)[:, k:-k]
def picture(p, n, over, dst, W=4096, H=1024, seed=3):
    """p, n: the surface (around, along); over: degrees above the hairline. Writes mass_col.png: along from top to bottom, around from left to right."""
    rng = np.random.default_rng(seed); gx, gy = np.meshgrid((np.arange(W, dtype=np.float32) + .5) / W * (p.shape[0] - 1), (np.arange(H, dtype=np.float32) + .5) / H * (p.shape[1] - 1)); big = lambda a: np.dstack([cv2.remap(a[..., i].T.astype(np.float32), gx, gy, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE) for i in range(a.shape[-1])])
    P, N, O = big(p), unit(big(n)), big(over[..., None]); O = O.reshape(H, W); yy, xx = np.mgrid[0:H, 0:W].astype(np.float32); L3 = np.array([.3, .55, .15], np.float32)
    bend = 26 * waves(rng, H, W, 34, 4) + 9 * waves(rng, H, W, 120, 7) + 3 * waves(rng, H, W, 500, 12); way = lambda a: cv2.remap(a.astype(np.float32), (xx + bend) % (W - 1), yy, cv2.INTER_LINEAR)
    tone = way(.20 * waves(rng, H, W, 60, 5) + .22 * waves(rng, H, W, 210, 6) + .30 * waves(rng, H, W, 700, 8) + .34 * waves(rng, H, W, 2000, 10)); arc = np.concatenate([np.zeros((p.shape[0], 1)), np.cumsum(np.linalg.norm(np.diff(p, axis=1), axis=-1), 1)], 1); t = big(arc[..., None]).reshape(H, W) / .27   # how far from the hairline, 1 for a way over the whole head
    G = []
    for name, V in dict(front=Z, **VIEWS).items():
        q = cam(P.reshape(-1, 3), V).reshape(H, W, 2).astype(np.float32); q = q + cv2.remap(V['move'], q[..., 0] + 4, q[..., 1] + 4, cv2.INTER_LINEAR); clean = f'/tmp/w/views/clean_{name}.png'; im = lin(cv2.imread(clean if os.path.exists(clean) else str(V['pic']))[:, :, ::-1].astype(np.float32) / 255).astype(np.float32); px = float(V['size']) / 5700; hm = V['hair'].astype(np.float32)
        if name == 'back': hm = cv2.GaussianBlur(cv2.erode(hm, np.ones((41, 41))), (0, 0), 14)
        if name == 'side': hm[405:, 742:] = 0   # there the braid hangs before the hair
        got = cv2.remap(im, q[..., 0], q[..., 1], cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE).clip(.0035, 1); hair = cv2.remap(cv2.GaussianBlur(hm, (0, 0), 4 * px), q[..., 0], q[..., 1], cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT); cos = (unit(V['eye'] - P) * N).sum(-1); lum = got @ L3
        far = cv2.GaussianBlur(cv2.erode(((hair > .55) & (lum < .28)).astype(np.float32), np.ones((9, 9))), (0, 0), 8); face = soft((cos - .10) / .22); seen = face * soft((far - .25) / .5); rim = face * soft((.34 - t) / .10)
        if name == 'back': seen = soft(blur(seen.astype(np.float32), 60) * 2.2 - .9) * seen
        G.append((got, seen, rim, cos, np.log(got).astype(np.float32), name)); print(name, 'sees', round(float((seen > .5).mean()), 2))
    pri = lambda n: dict(front=2.4, back=.7).get(n, 1.); w = [(np.maximum(s, .8 * r) * np.clip(c, 0, 1) ** 3 * pri(n)) for _, s, r, c, _, n in G]; own = soft((G[0][3] - .42) / .20) * soft((.36 - t) / .10) * soft((G[0][1] + G[0][2] - .3) / .4); w = [w[0]] + [x * (1 - .985 * own) for x in w[1:]]; best = np.max(w, 0); sharp = [blur((x >= best - 1e-6) * (x > .02) * 1., 9) for x in w]; tot = np.maximum(sum(sharp), 1e-4)[..., None]; wide = [blur(x, 46) for x in w]; tw = np.maximum(sum(wide), 1e-4)[..., None]
    seen = np.clip(np.max([g[1] for g in G], 0), 0, 1); mids = [np.median(g[4][g[1] > .8], 0) for g in G]; base = []; fine = []
    for (got, s, r, c, lg, n), x, y, m in zip(G, sharp, wide, mids):
        k = np.maximum(s, 1e-4)[..., None]; low = blur(lg * k, 44) / np.maximum(blur(k[..., 0], 44), 1e-4)[..., None]; rest = blur((lg * np.maximum(np.maximum(s, r), 1e-4)[..., None]), 44) / np.maximum(blur(np.maximum(np.maximum(s, r), 1e-4), 44), 1e-4)[..., None]; h = soft((.30 - t) / .16)[..., None]; low = low * (1 - h) + rest * h; fine.append((lg - low) * x[..., None]); base.append((low - (1 - h) * .9 * (m - mids[0])) * y[..., None])
    fine, base = sum(fine) / tot, sum(base) / tw; got = np.exp(base + fine); lum = got @ L3; edge = soft((lum - .20) / .20)   # skin or wall between the hairs
    mean = np.median(base[seen > .8], 0); near = soft((.30 - t) / .18)[..., None]; flat = np.exp(mean + .30 * (base - mean) + 1.0 * fine) * float(os.environ.get('FAR', '.62')); flat = flat ** (1 - near) * (got * float(os.environ.get('NEAR', '.56'))) ** near
    drawn = np.array([.0235, .0200, .0180]) * np.exp(tone)[..., None]; drawn = drawn * (np.median(flat[(seen > .8) & (O > 10)], 0) / np.median(drawn.reshape(-1, 3), 0)); s = (seen * (1 - .85 * edge * soft((t - .15) / .2)))[..., None]; c = np.exp(np.log(flat) * s + np.log(drawn) * (1 - s))
    start = .010 + .034 * np.abs(way(waves(rng, H, W, 2300, 2))) + .016 * np.abs(way(waves(rng, H, W, 260, 2))); ragged = soft((t - start * .8) / .030); dark = .92 * soft((.15 - lum) / .10); zone = np.clip(np.max([np.maximum(g[1], g[2] * soft((g[3] - .15) / .2)) for g in G], 0), 0, 1) * soft((.20 - t) / .06)
    a = ragged * (1 - zone) + zone * np.maximum(dark * soft(t / .03), soft((t - .15) / .14)); a = np.maximum(a, soft((O - 8.5) / 4)) * soft((t - .004 - .003 * np.abs(way(waves(rng, H, W, 1500, 2))) - .004 * np.abs(way(waves(rng, H, W, 240, 2)))) / .048) ** zone; a[:, :2] = a[:, 2:3]; print('seen in the pictures', round(float((seen > .5).mean()), 2), 'mean tone', np.median(c.reshape(-1, 3), 0).round(4))
    thin = way(waves(rng, H, W, 1900, 3)) * .30 + way(waves(rng, H, W, 760, 4)) * .26; c = c * np.exp(thin * soft((t - .10) / .22) * (1 - .5 * soft((t - .85) / .1)))[..., None]   # single strands, finer than the photos show them
    fix = '/tmp/w/h3/hair_fix.npy'; c = c * (cv2.resize(np.load(fix), (W, H), interpolation=cv2.INTER_LINEAR)[..., None] if os.path.exists(fix) else 1)
    cv2.imwrite(f'{dst}/mass_col.png', np.dstack([srgb(c)[..., ::-1].clip(0, 1) * 255, a * 255]).astype(np.uint8)); np.savez('/tmp/w/h3/mass_at.npz', P=P[::4, ::4].astype(np.float32), N=N[::4, ::4].astype(np.float32), seen=seen[::4, ::4])
def column(rng, W, H, many, rows, amp=1.):
    """Tones that differ from strand to strand and change slowly along it."""
    return amp * waves(rng, H, W, many, rows)
def drawn(p, along, dst, W=4096, H=1024, seed=5):
    """Her hair drawn strand by strand along the way it is combed: dark, smooth, with soft gaps between the locks. along: 1 where a column runs along the ear. Writes mass_col.png."""
    rng = np.random.default_rng(seed); n, m = p.shape[:2]; gx, gy = np.meshgrid((np.arange(W, dtype=np.float32) + .5) / W * (n - 1), (np.arange(H, dtype=np.float32) + .5) / H * (m - 1)); big = lambda a: cv2.remap(a.T.astype(np.float32), gx, gy, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
    arc = np.concatenate([np.zeros((n, 1)), np.cumsum(np.linalg.norm(np.diff(p, axis=1), axis=-1), 1)], 1) * 1000; far = big(arc); round_ = np.linalg.norm(np.roll(p[:-1], -1, 0) - p[:-1], axis=-1).sum(0) * 1000; mm = np.interp(np.arange(H) / H * (m - 1), np.arange(m), round_)[:, None] / W   # how wide one column is
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32); sway = (1 - .85 * soft((yy / H - .55) / .3)) * (16 * waves(rng, H, W, 11, 3) + 9 * waves(rng, H, W, 40, 5) + 4 * waves(rng, H, W, 150, 6)); way = lambda a: cv2.remap(np.concatenate([a, a[:, :8]], 1).astype(np.float32), (xx + sway) % W, yy, cv2.INTER_LINEAR)
    tone = .42 * waves(rng, H, W, 3400, 5) + .30 * waves(rng, H, W, 1500, 5) + .12 * waves(rng, H, W, 520, 4) + .10 * waves(rng, H, W, 90, 3)
    for many, deep, wide in ((56, .70, 4.), (140, .42, 2.5), (380, .30, 1.6)):   # the gaps between the locks come and go along the way
        at = (np.arange(many) + rng.uniform(-.38, .38, many)) * W / many; d = np.min(np.abs((np.arange(W)[:, None] - at[None] + W / 2) % W - W / 2), 1); here = soft(.45 + .9 * waves(rng, H, W, many, 5)); tone = tone - deep * np.exp(-(d / wide) ** 2)[None] * here
    c = np.array([.0110, .0103, .0102]) * np.exp(way(tone))[..., None]; c = c * (1 + .10 * way(waves(rng, H, W, 700, 3))[..., None] * np.array([1., .2, -.4]))
    a_ = np.abs(np.degrees(np.arctan2(p[:, 0, 0], -p[:, 0, 1]))); front = np.interp(np.arange(W) / W * (n - 1), np.arange(n), soft((62 - a_) / 14))[None]
    temple = np.interp(np.arange(W) / W * (n - 1), np.arange(n), soft((a_ - 38) / 6) * soft((86 - a_) / 14))[None]
    nape = np.interp(np.arange(W) / W * (n - 1), np.arange(n), soft((a_ - 100) / 12))[None]
    ear = np.interp(np.arange(W) / W * (n - 1), np.arange(n), gaussian_filter1d(along * soft((a_ - 58) / 14), 1.5))[None]; own = lambda f_, t_, n_, e_: (f_ + (t_ - f_) * temple + (n_ - f_) * nape) * (1 - ear) + e_ * ear
    start = np.abs(way(waves(rng, H, W, 2300, 2))) * own(12, 6, 5, 2) + way(np.broadcast_to(rng.exponential(1, W).astype(np.float32), (H, W)).copy()) * own(2.5, 4.5, 1.5, 1) + np.abs(way(waves(rng, H, W, 300, 2))) * own(3.5, 2.5, 3.5, 2) - .5; a = soft((far - start) / own(5, 7, 2.5, 1.5) + .10); a[:, :2] = a[:, 2:3]
    cv2.imwrite(f'{dst}/mass_col.png', np.dstack([srgb(c)[..., ::-1].clip(0, 1) * 255, a * 255]).astype(np.uint8)); print('hair drawn, middle tone', np.median(c.reshape(-1, 3), 0).round(4), 'columns mm', (round_.max() / W).round(3))
