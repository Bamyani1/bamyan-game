# Takes flyovers out of the ground: the satellite that measured the heights took them for hills. Works on the finished files of a city; run roadform.py and shops.mjs after it.
# python -I tools/geo/city/hump.py kabul public/data [--look]   (what tops.py needs)
# Inside each outline under "ground" in cities/<name>_decks.json the ground is stretched like a skin from rim to rim. A second run finds nothing left to do.
import argparse, json, sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent)); sys.path.insert(1, str(Path(__file__).resolve().parents[1]))
import numpy as np, shapely
from scipy.sparse import coo_matrix
from scipy.sparse.linalg import spsolve
from frame import load
from tops import keep, read
from valley_lib import C, say

def skin(H: np.ndarray, on: np.ndarray) -> np.ndarray:
    """the heights inside, each the mean of the four around it"""
    k, i = np.nonzero(on); no = np.full(on.shape, -1); no[k, i] = np.arange(len(k)); b = np.zeros(len(k)); r, c, v = [np.arange(len(k))], [np.arange(len(k))], [np.full(len(k), 4.)]
    for dk, di in ((0, 1), (0, -1), (1, 0), (-1, 0)): n = no[k + dk, i + di]; w = n >= 0; r.append(np.flatnonzero(w)); c.append(n[w]); v.append(np.full(w.sum(), -1.)); b[~w] += H[k[~w] + dk, i[~w] + di]
    return spsolve(coo_matrix((np.concatenate(v), (np.concatenate(r), np.concatenate(c)))).tocsr(), b)

def main() -> None:
    a = argparse.ArgumentParser(); a.add_argument("name"); a.add_argument("out", type=Path); a.add_argument("--look", action="store_true"); a = a.parse_args(); _, g = load(a.name, False); D = a.out / a.name; J = json.loads((D / "valley.json").read_text()); H, raw = read(g, D); old = H.copy()
    for o in json.loads((Path(__file__).resolve().parents[1] / "cities" / f"{a.name}_decks.json").read_text())["ground"]:
        q = shapely.Polygon(o["p"]); x0, z0, x1, z1 = q.bounds; i, k = np.meshgrid(np.arange(g.ix(x0), g.ix(x1) + 1), np.arange(g.iz(z0), g.iz(z1) + 1)); on = np.zeros(H.shape, bool); on[k, i] = shapely.contains_xy(q, g.xs[i], g.zs[k]); H[on] = skin(H, on); d = (H - old)[on]; say("ground", round(on.sum() * C * C / 1e4, 1), "ha, down by at most", round(-float(d.min()), 2), "up by", round(float(d.max()), 2))
    H = np.rint(H * 100) / 100; moved = np.abs(H - old) > .02
    if not a.look and np.abs(H - old).max() > .1: keep(g, D, J, raw, H, moved)

if __name__ == "__main__": main()
