"""Laila's eyes in another shape than on the photo: a smaller opening, a longer almond, the outer corner higher, a lower and fuller upper lid with a fold over the inner corner.
strength 0: as on the photo, 1: clear, chosen by Bamyani on 30 Dec as E3 (env EYES_SHAPE). The skin keeps the paint of the photo: `back` says which place of the photo a place of the new lids comes from."""
import os, numpy as np
from trace3 import SEE
MM = 5.72; STRENGTH = float(os.environ.get('EYES_SHAPE', 1)); soft = lambda x: (lambda y: y * y * (3 - 2 * y))(np.clip(x, 0, 1)); by = lambda x, *q: np.interp(x, [a for a, _ in q], [b for _, b in q])
def seen(k, t=None):
    """The lines of the eye k, moved. mm round the pupil: x away from the nose, z up."""
    t = STRENGTH if t is None else t; T = SEE[k]
    if not t: return T
    s = 1 if k == 'L' else -1; mid = np.array(T['pupil']); new = dict(T); mm = lambda q: (np.asarray(q, float) - mid) / MM * [s, -1]
    for n in ('up', 'low', 'wet', 'fold'):
        q = mm(T[n]); x, z = q.T; high = 1.5 * soft((x - 1.5) / 10); out = .9 * soft((x - 4) / 7.5); inn = 1.5 * soft((-9.0 - x) / 4.2)
        if n == 'up': d = by(x, (-14, -.1), (-12.6, -1.0), (-11, -1.8), (-9, -2.0), (-6, -1.75), (-2.5, -1.3), (1, -1.05), (4.5, -.8), (8, -.5), (11, 0))
        elif n == 'fold': d = by(x, (-14.2, -2.6), (-13.4, -3.3), (-12.4, -3.7), (-11.2, -3.9), (-9.8, -3.8), (-8, -3.5), (-5, -2.9), (-1, -2.3), (3, -2.1), (7, -2.1), (11, -2.0), (15.2, -1.2)); inn = 1.1 * soft((-9.0 - x) / 4.2)
        else: d = by(x, (-14, -.1), (-11, .2), (-7, .7), (-3, 1.05), (1, 1.15), (5, .85), (9, .25), (11.5, 0))
        q = np.c_[x + t * (out + inn), z + t * (high + d)]
        if n == 'fold': low = mm(T['up'])[-1, 1] + 1.6; q[:, 1] = np.where(q[:, 1] < low + 1, low + 1 - (1 - np.exp(-(low + 1 - q[:, 1]))), q[:, 1])   # the fold ends above the inner corner
        new[n] = q * [s, -1] * MM + mid
    return new
def back(k, ring, t=None):
    """A function from pixels on the new eye to pixels of the photo; nothing moves on the ring and beyond."""
    t = STRENGTH if t is None else t
    if not t: return lambda q: q
    from scipy.interpolate import RBFInterpolator; new = seen(k, t); old = SEE[k]; a = np.concatenate([np.asarray(new[n], float) for n in ('up', 'low', 'fold')]); b = np.concatenate([np.asarray(old[n], float) for n in ('up', 'low', 'fold')]); _, i = np.unique(a.round(1), axis=0, return_index=True); a, b = a[i], b[i]
    mid = ring.mean(0); fix = np.concatenate([ring[::2], mid + (ring[::3] - mid) * 1.18, mid + (ring[::4] - mid) * 1.45]); f = RBFInterpolator(np.r_[a, fix], np.r_[b, fix] - np.r_[a, fix], kernel='thin_plate_spline', smoothing=.4); return lambda q: q + np.concatenate([f(p) for p in np.array_split(q, len(q) // 20000 + 1)])
