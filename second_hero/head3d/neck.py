"""One tone over the seam of the skin picture at the neck: the low part of the colour is averaged in space instead of in the picture"""
import numpy as np, cv2
from scipy.spatial import cKDTree
def even(P, on, c, far=.030, wide=.012):
    size = on.shape[0]; n = 384; at = (np.arange(n) + .5) * size / n; I, J = np.meshgrid(at.astype(int), at.astype(int), indexing='ij'); ok = on[I, J] & (P[I, J][..., 2] < 1.60); i, j = np.where(ok); p = P[I[i, j], J[i, j]]; uv = np.c_[i, j] / n; lc = np.log(np.maximum(cv2.GaussianBlur(c.astype(np.float32), (0, 0), size / n), 1e-4))[I[i, j], J[i, j]]
    t = cKDTree(p); d, k = t.query(p, 160, distance_upper_bound=.04); k = np.minimum(k, len(p) - 1); w = np.exp(-(d / wide) ** 2 / 2); w[~np.isfinite(d)] = 0; other = np.linalg.norm(uv[k] - uv[:, None], axis=-1) > .15; near = np.where(other & np.isfinite(d), d, 9).min(1); k2 = np.clip(1 - near / far, 0, 1); k2 = k2 * k2 * (3 - 2 * k2)
    mean = lambda w: (lc[k] * w[..., None]).sum(1) / np.maximum(w.sum(1), 1e-6)[:, None]; fix = np.zeros((n, n, 3), np.float32); has = np.zeros((n, n), np.float32); fix[i, j] = (mean(w) - mean(w * ~other)) * k2[:, None]; has[i, j] = 1; b = lambda a: cv2.GaussianBlur(a, (0, 0), .8); fix = b(fix) / np.maximum(b(has), .05)[..., None]
    print('neck seam', int((near < .004).sum()), 'texels, off by up to', np.abs(fix).max().round(2)); return c * np.exp(cv2.resize(fix, (size, size), interpolation=cv2.INTER_LINEAR))
