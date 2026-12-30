"""Ears as high, as long and as far out as in the portrait: ears.py <in folder> <out folder>"""
import sys, os, shutil, numpy as np
I, O = sys.argv[1:3]; os.makedirs(O, exist_ok=True); soft = lambda x: (lambda y: y * y * (3 - 2 * y))(np.clip(x, 0, 1)); z = dict(np.load(I + '/body.npz')); q = z['points']; p = np.c_[q[:, 0], -q[:, 2], q[:, 1]]; x, y, h = np.abs(p[:, 0]), p[:, 1], p[:, 2]
w = soft((x - .050) / .013) * soft((y + .054) / .022) * soft((.062 - y) / .022); up = np.interp(h, [1.535, 1.555, 1.585, 1.647, 1.665, 1.700], [0, .0035, .0109, .0046, .0025, 0]) * w
new = p.copy(); new[:, 2] += up; new[:, 0] += np.sign(p[:, 0]) * .0031 * w * soft((x - .0705) / .012) * soft((h - 1.575) / .01) * soft((1.665 - h) / .01); print('moved', (up > 1e-4).sum(), 'points, most mm', (up.max() * 1000).round(1))
z['points'] = np.c_[new[:, 0], new[:, 2], -new[:, 1]].astype(q.dtype); np.savez(O + '/body.npz', **z); shutil.copy(I + '/face3.npz', O)
