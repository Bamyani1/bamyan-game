"""Remembers for every drawn point of finish.py which place of which finely draped garment it is, so that dress.py can give it bones."""

import numpy as np

kept = []


def watch(m):
    class Kept(m.Cloth):
        def __init__(self, *a):
            super().__init__(*a)
            kept.append(self)

    m.Cloth = Kept


def write(m, out):
    clothes = {c.name: c for c in kept}
    names = list(clothes)
    save = {"names": names}
    for n, c in clothes.items():
        save.update({f"{n}_x": c.film[0], f"{n}_tris": c.tris, f"{n}_of": c.of, f"{n}_pieces": c.names, f"{n}_flat": c.flat, f"{n}_weld": c.weld, f"{n}_corners": c.corners, f"{n}_piece": c.piece})
    for sheet, members in m.SHEETS.items():
        G, I = [], []
        for n in members:
            c = clothes[n]
            for k in range(len(c.names)):
                low = c.low[c.piece[c.low[:, 0]] == k]
                if not len(low):
                    continue
                lip = m.edges_of(c.low, c.weld)
                lip = lip[c.rim[c.weld[lip]].all(1)]
                lip = np.unique(lip[c.piece[lip[:, 0]] == k])
                at = np.r_[np.unique(low), np.tile(lip, 3 if len(lip) else 0)].astype(int)
                I.append(at)  # places on the flat pattern; weld gives the one in space
                G.append(np.full(len(at), names.index(n)))
        save[f"{sheet}_garment"], save[f"{sheet}_at"] = np.concatenate(G), np.concatenate(I)
    np.savez(f"{out}/places.npz", **save)
