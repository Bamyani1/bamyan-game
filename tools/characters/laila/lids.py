"""How every point of her lids and lashes goes with the two joints of a blink: lids.py <scripts of the head> <her face: eyes.pkl> <out.npz>. into_game.py reads it."""
import pickle, sys
src, face, out = sys.argv[1:4]; sys.path[:0] = [src, src + '/head']
import numpy as np
import eyeblink, lash
S, L = [], []
for r in pickle.load(open(f'{face}/eyes.pkl', 'rb')).values():
    e = r['eye']; q = eyeblink.Lids(e, r); S.append(np.c_[e.back(r['points']) / 1000, np.stack(q.patch(), 1)]); l, _, _, root = lash.sheets(e, r); L.append(np.c_[e.back(l) / 1000, np.stack(q.lash(l, root), 1)])
S, L = np.concatenate(S), np.concatenate(L); most = max(S[:, 3].max(), 1e-6); S[:, 3] /= most; L[:, 3] = np.minimum(L[:, 3] / most, 1.35)
np.savez(out, skin=S, lash=L, down=eyeblink.DOWN * most / 1e3, forward=eyeblink.OUT * most / 1e3); print('upper lid goes down', round(eyeblink.DOWN * most, 2), 'mm, forward', round(eyeblink.OUT * most, 2), 'lashes up to', L[:, 3].max().round(2), 'lower', S[:, 4].max().round(2), len(S), len(L))
