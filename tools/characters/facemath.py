"""Face landmarks and warps shared by the texture and mesh stages (numpy only)."""
import numpy as np
def matidx(d, k): return [i for i, m in enumerate(d['mats']) if str(m).split('.')[0].endswith(k)][0]
GROUPS = ('LEyeBlinkTop', 'REyeBlinkTop', 'LEyeBlinkBottom', 'REyeBlinkBottom', 'MNose', 'LMouthCorner', 'RMouthCorner', 'MUpperLip', 'MBottomLip', 'LCheek', 'RCheek', 'LOuterEyebrow', 'ROuterEyebrow', 'LInnerEyebrow', 'RInnerEyebrow')
def islands(uvt): return (uvt[:, :, 0].mean(1) < .36) & (uvt[:, :, 1].mean(1) < .42)     # mouth and eyeball charts
def marks(d, k='head'):
    vg = [str(x) for x in d['vg']]; mi = matidx(d, k); tl, tr = d['tl'][d['mat'] == mi], d['tri'][d['mat'] == mi]; out = {}
    vuv = np.full((len(d['co']), 2), np.nan); s = ~islands(d['uv'][tl]); vuv[tr[s].ravel()] = d['uv'][tl[s].ravel()]
    for g in GROUPS:
        w = (d['W'][:, vg.index('Bip01_' + g)] * ~np.isnan(vuv[:, 0])) ** 2
        if w.sum() > .05: out[g] = (np.nan_to_num(vuv).T @ w / w.sum(), d['co'].T @ w / w.sum())
    return out
def tps(P, Q, lam=1e-3):
    U = lambda r2: np.where(r2 > 0, r2 * np.log(r2 + 1e-12), 0); n = len(P); K = U(((P[:, None] - P[None]) ** 2).sum(-1)) + lam * np.eye(n); X = np.c_[np.ones(n), P]
    c = np.linalg.solve(np.block([[K, X], [X.T, np.zeros((3, 3))]]), np.r_[Q, np.zeros((3, 2))]); return lambda Z: U(((Z[:, None] - P[None]) ** 2).sum(-1)) @ c[:n] + np.c_[np.ones(len(Z)), Z] @ c[n:]
def pairs(a, b): k = [g for g in a if g in b]; return [np.array([m[g][i] for g in k]) for i in (0, 1) for m in (a, b)]
def similarity(P, Q):
    """Scale + shift taking P to Q (faces already share orientation)."""
    p, q = P.mean(0), Q.mean(0); s = np.sqrt(((Q - q) ** 2).sum() / ((P - p) ** 2).sum()); return lambda X: (X - p) * s + q
def charts(T):
    """Label UV islands: triangles that share a UV corner belong together."""
    _, k = np.unique(np.round(T.reshape(-1, 2) * 8192).astype(int), axis=0, return_inverse=True); k = k.reshape(-1, 3); lab = np.arange(k.max() + 1)
    while True:
        m = lab[k].min(1); n = lab.copy(); np.minimum.at(n, k.ravel(), np.repeat(m, 3)); n = n[n]
        if (n == lab).all(): return lab[k[:, 0]]
        lab = n
def turban_phase(t, v):
    """Which wrap of the turban a point belongs to; shared by mesh ridges and painted creases."""
    tw = abs(((t / np.pi + 1) % 2) - 1); return 4.6 * v + 1.25 * tw + .16 * np.sin(3 * t) + .10 * np.sin(5 * t + 2)
SHOE = [(.2, .855, .385, 1), (.615, .855, .8, 1), (.235, .72, .305, .86), (.695, .72, .765, .86)]
def shoes(uvt):
    """Triangles of the shoe charts (whole islands, so tunic edges are never caught)."""
    lab = charts(uvt); c = uvt.mean(1); r = np.zeros(len(uvt), bool)
    for l in np.unique(lab):
        m = lab == l; x, y = c[m, 0].mean(), 1 - c[m, 1].mean(); r[m] = any(a < x < e and b < y < f for a, b, e, f in SHOE) and not m.sum() > 500
    return r
