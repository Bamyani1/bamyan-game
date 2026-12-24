# Straight-sided plots: cuts the open farmland of cover3.py again, into polygons that lie along the nearest road, ditch or terrace, as in the satellite picture.
# python -I tools/geo/plots4.py <public/data>      (after cover3.py; needs numpy, scipy, pillow)
# Crops stay where Sentinel-2 saw them: every new plot takes the crop most of its ground had. Tree stands, lawns and the plots of the missions keep their old shape. Rewrites splat_b.png red (crop * 40 + tone) and green (metres to the plot edge / 6).
# cut_plots() and edges() can be used for any other square of ground.
# Runs once for each cover3 run: a note inside splat_b.png remembers it.
import json, sys
import numpy as np
from PIL import Image, ImageDraw, PngImagePlugin
from scipy.ndimage import distance_transform_edt as edt, gaussian_filter as gf, label
SIZE = 1500.   # square metres of one plot
STRIP = 2.1    # how much longer than wide a plot is
def cut_plots(land, gap, crop, red, H, seed=5, size=SIZE):
    """Cuts open farmland into straight-sided plots. All arguments are square pictures with 2 m cells: land (bool, what may be cut), gap (bool: roads, water, yards), crop (0..5), red (crop * 40 + tone), H (metres).
    Returns the number of the plot of every cell (0 none), and for each plot its crop and its tone."""
    N = len(land); R = np.random.default_rng(seed); v = np.arange(N) * 2. - (N - 1); X, Z = np.meshgrid(v, v)
    d = np.minimum(edt(~gap) * 2, 60).astype(np.float32); gz, gx = np.gradient(gf(d, 2)); w = np.exp(-d / 28); hz, hx = np.gradient(gf(H, 6))
    txx, txz, tzz = (gf(w * a + 1.2 * b, 24) for a, b in ((gx * gx, hx * hx), (gx * gz, hx * hz), (gz * gz, hz * hz))); th = .5 * np.arctan2(2 * txz, txx - tzz)   # across the plot edges
    # ---- plots as heirs divide them: land is halved by nearly straight lines, again and again, where the crop changes if it does. Lines end at older lines, as real banks do.
    noise = lambda s: (lambda q: q / q.std())(gf(R.normal(size=(N, N)).astype(np.float32), s)); bend = 5.; PX, PZ = X + bend * noise(28), Z + bend * noise(28)
    iz, ix = np.nonzero(land); P = np.c_[PX[iz, ix], PZ[iz, ix]]; C2 = np.stack([np.cos(2 * th), np.sin(2 * th)], -1)[iz, ix]; kind = crop[iz, ix]; want = (SIZE * np.exp(.38 * noise(40)))[iz, ix]; lab = np.zeros((N, N), int); mark = np.zeros(len(P), int); nxt = 0
    first = label(land)[0][iz, ix]; o = np.argsort(first, kind="stable"); todo = [(q, None) for q in np.split(o, np.nonzero(np.diff(first[o]))[0] + 1)]
    def impure(t):   # ground that is not of the main crop
        return t.sum(-1) - t.max(-1)
    while todo:
        q, way = todo.pop(); area = len(q) * 4.; goal = want[q].mean() * R.uniform(.7, 1.5); u = q if len(q) < 1500 else q[R.integers(0, len(q), 1500)]; p = P[u]; votes = np.eye(6)[kind[u]]; mixed = impure(votes.sum(0)) / len(u)
        if area < goal * 1.45 and not (mixed > .22 and area > 900) or area < 700: nxt += 1; mark[q] = nxt; continue
        # A patch of up to 2.6 hectares shares one direction: its plots are strips side by side, cut only along and across. Lines that turn a little at every cut leave triangles, and real plots are hardly ever triangles.
        if way is None or area > 26000: c2 = C2[u].mean(0); across = .5 * np.arctan2(c2[1], c2[0]); way = np.array([np.cos(across), np.sin(across)])
        side = np.array([-way[1], way[0]]); wide_, long_ = (np.subtract(*np.percentile(p @ n, [97, 3])) for n in (way, side)); base = [way, side] if wide_ * STRIP > long_ else [side, way]
        best = None
        for z, nb in enumerate(base):
            for j in (-.03, .03):
                j += R.normal(0, .015); nn = np.array([nb[0] * np.cos(j) - nb[1] * np.sin(j), nb[0] * np.sin(j) + nb[1] * np.cos(j)]); h = p @ nn; lo, hi = np.percentile(h, [2, 98]); wide = hi - lo
                for f in (.3, .38, .45, .5, .55, .62, .7):
                    cut = lo + wide * (f + R.normal(0, .015)); g = h < cut; k = g.mean()
                    if min(k, 1 - k) < .2: continue
                    cost = (impure(votes[g].sum(0)) + impure(votes[~g].sum(0))) / len(u) * 3 + abs(k - .5) * .7 + abs(j) * .6 + .5 * z + R.uniform(0, .16)
                    if best is None or cost < best[0]: best = (cost, nn, cut)
        if best is None: nxt += 1; mark[q] = nxt; continue
        g = P[q] @ best[1] < best[2]; todo += [(q[g], way), (q[~g], way)]
    lab[iz, ix] = mark
    # roads and water cut plots in two; slivers join the neighbour they touch most
    same = lambda q, ax: np.take(q, range(1, N), ax) == np.take(q, range(N - 1), ax)
    from scipy.sparse import coo_matrix
    from scipy.sparse.csgraph import connected_components
    def pieces(lab):
        ids = np.arange(N * N).reshape(N, N); h, u = same(lab, 1) & (lab[:, 1:] > 0), same(lab, 0) & (lab[1:] > 0); i, j = np.r_[ids[:, 1:][h], ids[1:][u]], np.r_[ids[:, :-1][h], ids[:-1][u]]; q = connected_components(coo_matrix((np.ones(len(i), np.int8), (i, j)), (N * N, N * N)), directed=False)[1].reshape(N, N) + 1; return np.unique(np.where(lab > 0, q, 0), return_inverse=True)[1].reshape(N, N)
    lab = pieces(lab)
    for turns in range(3):
        size = np.bincount(lab.ravel()); small = size * 4 < 260; small[0] = False; k = lab.max() + 1; I, K = [], []
        for p, q in ((lab[:, 1:], lab[:, :-1]), (lab[1:], lab[:-1])): m = (p != q) & (p > 0) & (q > 0); I += [p[m], q[m]]; K += [q[m], p[m]]
        I, K = np.concatenate(I), np.concatenate(K); m = small[I]; u, n = np.unique(I[m].astype(np.int64) * k + K[m], return_counts=True); go = np.arange(k); best = np.zeros(k, int)
        for e, f, g in zip(u // k, u % k, n):
            if g > best[e] and not (small[f] and f > e): best[e] = g; go[e] = f
        lab = np.unique(go[lab], return_inverse=True)[1].reshape(N, N)
    # ---- the crop most of the ground had; tone is the mean of that crop's ground
    k = lab.max() + 1; f = lab.ravel(); votes = np.stack([np.bincount(f, ((crop == q) & land).ravel(), k) for q in range(6)], 1); votes[:, 0] = votes[:, 5] = 0; new = votes.argmax(1); new[new == 0] = 3; hit = (crop == new[lab]) & land; tone = np.bincount(f, (hit * (red - crop * 40)).ravel(), k) / np.maximum(np.bincount(f, hit.ravel(), k), 1)
    return lab, new, tone

def edges(full):
    """Metres to the plot edge (0 to 6) from the numbers of the plots, stair steps rounded off."""
    N = len(full); up = np.repeat(np.repeat(full, 2, 0), 2, 1)[:-1, :-1]; bd = np.zeros((2 * N - 1,) * 2, bool); bd[:, 1:] |= up[:, 1:] != up[:, :-1]; bd[1:] |= up[1:] != up[:-1]; return np.clip(gf(edt(~bd).astype(np.float32), .8)[::2, ::2] - .4, 0, 6)
def main():
    D = next(a for a in sys.argv[1:] if a[0] != "-"); J = json.load(open(D + "/world.json"))
    if Image.open(D + "/splat_b.png").info.get("plots") and "--again" not in sys.argv: sys.exit("plots are cut already")
    A = np.asarray(Image.open(D + "/splat_a.png").convert("RGB")); B = np.asarray(Image.open(D + "/splat_b.png").convert("RGB")).copy(); N = A.shape[0]; HALF = 2048.; R = np.random.default_rng(5)
    v = np.linspace(-HALF, HALF, N); X, Z = np.meshgrid(v, v); red = B[..., 0].astype(int); crop = np.round(red / 40).astype(int)
    if "--crops" in sys.argv:   # the splat_b.png of cover3.py, to see the crops as the satellite did and not as the last cutting left them
        C = np.asarray(Image.open(sys.argv[sys.argv.index("--crops") + 1]).convert("RGB"))[..., 0].astype(int); k = np.round(C / 40).astype(int); use = (crop > 0) & (crop < 5) & (k > 0) & (k < 5); red = np.where(use, C, red); crop = np.round(red / 40).astype(int)
    field = A[..., 0] > 60
    def shape(P):
        im = Image.new("L", (N, N)); d = ImageDraw.Draw(im)
        for p in P: d.polygon([((a + HALF) / 2, (b + HALF) / 2) for a, b in zip(p[::2], p[1::2])], fill=1)
        return np.asarray(im) > 0
    fixed = shape([k["p"] for k in J.get("areas", []) if len(k["p"]) > 5]) | (np.hypot(X + 250, Z - 257) < 15); mission = np.hypot(X - 629, Z - 511) < 16
    stand = crop == 5; land = field & ~stand & ~fixed; gap = ~(field | stand)   # roads, water, yards
    H = np.fromfile(D + "/height.bin", "<u2").reshape(N, N).astype(np.float32) * ((J["height"]["max"] - J["height"]["min"]) / 65535)
    lab, new, tone = cut_plots(land, gap, crop, red, H)
    at = lab[int(511 / 2 + 1024), int(629 / 2 + 1024)]; new[at] = 1 if at else new[at]; out = np.where(lab > 0, new[lab] * 40 + np.clip(tone, -12, 12)[lab].round().astype(int), red); out[mission & field] = 40
    kept = np.where(field & (lab == 0), 100000 + red, 0); full = np.where(lab > 0, lab, np.where(field, kept, -1)); edge = edges(full); old = np.bincount(crop[land], minlength=6) / land.sum(); now = np.bincount(np.round(out / 40).astype(int)[land], minlength=6) / land.sum()
    area = np.bincount(lab.ravel())[1:] * 4; print("plots", lab.max(), "m2 10/50/90 %", np.percentile(area, [10, 50, 90]).round(), "\nshare before", old.round(3), "\nshare after ", now.round(3))
    B[..., 0] = out; B[..., 1] = np.where(field | stand, np.clip(edge / 6 * 255, 0, 255), B[..., 1]).astype(np.uint8); note = PngImagePlugin.PngInfo(); note.add_text("plots", "4"); Image.fromarray(B).save(D + "/splat_b.png", optimize=True, pnginfo=note)

if __name__ == "__main__": main()
