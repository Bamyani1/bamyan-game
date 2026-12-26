"""Lays the face shapes of a Rocketbox head onto one of our heads: python3 fit.py <head.glb, unpacked> <shapes.npz> <out.npz>
Both heads share one layout of the texture, so each of our points finds its triangle there; of several (both eyeballs lie on one spot) the nearest in space counts."""
import os, sys, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from glb import G
from scipy.spatial import cKDTree
def similar(X, Y):
    mx, my = X.mean(0), Y.mean(0); u, s, vt = np.linalg.svd((Y - my).T @ (X - mx)); D = np.diag([1, 1, np.sign(np.linalg.det(u @ vt))])
    R = u @ D @ vt; k = (s * np.diag(D)).sum() / ((X - mx) ** 2).sum(); return k, R, my - k * R @ mx
def bary(uv, tri, p):
    a, b, c = (uv[tri[..., k]] for k in range(3)); v0, v1, v2 = b - a, c - a, p[:, None] - a
    d = v0[..., 0] * v1[..., 1] - v1[..., 0] * v0[..., 1]; d = np.where(abs(d) < 1e-12, 1e-12, d)
    q = (v2[..., 0] * v1[..., 1] - v1[..., 0] * v2[..., 1]) / d; r = (v0[..., 0] * v2[..., 1] - v2[..., 0] * v0[..., 1]) / d
    return np.stack([1 - q - r, q, r], -1)
def main(glb, npz, out):
    z = np.load(npz); T, uv, lv, S, M = z['T'], z['uv'], z['lv'], z['S'], z['M']; mat = [i for i, m in enumerate(z['mats']) if 'head' in m.lower()][0]
    Th = T[T[:, 3] == mat][:, :3]; world = lambda a: a @ M[:3, :3].T + M[:3, 3]; B = world(S[0])
    h = [m for m in G(glb).meshes() if 'head' in m['name'].lower()][0]; P, u = h['P'], h['UV'].copy(); u[:, 1] = 1 - u[:, 1]
    near = Th[cKDTree(uv[Th].mean(1)).query(u, k=48)[1]]; W = bary(uv, near, u); inside = W.min(-1); k = np.arange(len(u)); pos = np.einsum('vjk,vjkd->vjd', np.clip(W, 0, 1), B[lv[near]])
    j = inside.argmax(1); lim = 9
    for _ in range(4):
        p = pos[k, j]; good = inside[k, j] > -.02
        if lim < 9: good &= np.linalg.norm(p @ (sc * R).T + t - P, axis=1) < lim
        sc, R, t = similar(p[good], P[good]); lim = .03
        j = (np.linalg.norm(pos @ (sc * R).T + t - P[:, None], axis=2) + np.where(inside > -.02, 0, 10 - inside)).argmin(1)
    w = np.clip(W[k, j], 0, 1); w /= w.sum(1, keepdims=True); tri = near[k, j]; ok = inside[k, j] > -.02
    D = np.stack([np.einsum('vk,vkd->vd', w, (world(s) - B)[lv[tri]]) @ (sc * R).T for s in S]).astype(np.float32)
    e = np.linalg.norm(pos[k, j] @ (sc * R).T + t - P, axis=1)[ok] * 1000
    print(f'{os.path.basename(glb)}: {ok.mean():.1%} of the points found, scale {sc:.3f}, the two heads differ by {np.median(e):.1f} mm (95 %: {np.percentile(e, 95):.1f})')
    np.savez_compressed(out, P=P, D=D, names=z['names'], ok=ok)
if __name__ == '__main__': main(*sys.argv[1:4])
