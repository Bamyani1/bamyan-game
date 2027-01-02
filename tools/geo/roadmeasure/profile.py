"""How wide the tar of a street is and where it lies, read off the two 1 m pictures. Learns from the streets of a city that were measured with more care (Neon, mask: combine.py) and measures those of another one.
usage: python -I profile.py check <city> <pictures> <tiles>                                             how far off it is on streets of quarters it did not learn from
       python -I profile.py write <city> <pictures> <tiles> <new city> <pictures> <tiles> <tags.json>   writes cities/<new city>_roads.json in the form of combine.py
<pictures> holds tiles_bare and tiles_leaves (city/imagery.py), <tiles> the finished tiles with the houses, <tags.json> the open map's tags by way. (numpy, pillow, shapely, scikit-learn.) Then grey.py and surface.py."""
import gzip, json, struct, sys, time, zlib
from collections import Counter, defaultdict
from pathlib import Path
sys.path[:0] = [str(Path(__file__).resolve().parents[1] / "city"), str(Path(__file__).resolve().parents[1])]
import numpy as np, shapely
from PIL import Image, ImageDraw
from sklearn.ensemble import HistGradientBoostingClassifier
from frame import load

CITIES = Path(__file__).resolve().parents[1] / "cities"; MAIN = {"trunk": 3, "primary": 3, "secondary": 2, "tertiary": 1}; SIDE = {"residential": 0, "unclassified": 0, "living_street": -1, "service": -1}
REACH, STEP = {1: 24., 0: 11.}, .5; LIMIT = dict(residential=(2.5, 9.), unclassified=(3., 10.), living_street=(2., 7.), service=(2.5, 8.))
base = lambda c: c.replace("_link", "")

class Place:
    def __init__(self, name: str, pics: str, tiles: str) -> None:
        self.city, self.g = load(name, False); J = json.loads(gzip.decompress((CITIES / f"{name}_ways.json.gz").read_bytes()))["ways"]
        self.way = {int(w): (c, ring, self.g.xz(np.cumsum(np.array(p, float).reshape(-1, 2), 0) / 1e6)) for w, (c, ring, p) in J.items() if base(c) in MAIN or c in SIDE}
        i0, k0 = self.g.i0, self.g.k0; n, m = self.city["size"]; self.x0, self.z0 = 1024 * i0 - 2048, 1024 * k0 - 2048; self.M = []
        for d in ("tiles_bare", "tiles_leaves"):
            a = np.zeros((m * 1024, n * 1024, 3), np.uint8)
            for f in Path(pics, d).glob("*_*.jpg"):
                i, k = map(int, f.stem.split("_")); i, k = i - i0, k - k0
                if 0 <= i < n and 0 <= k < m: a[k * 1024:k * 1024 + 1024, i * 1024:i * 1024 + 1024] = np.asarray(Image.open(f).convert("RGB"))
            self.M.append(a)
        im = Image.new("L", (n * 1024, m * 1024)); d = ImageDraw.Draw(im)
        for f in Path(tiles, name).glob("*_*.bin"):
            if not f.stem.translate({45: "", 95: ""}).isdigit(): continue
            b = zlib.decompress(f.read_bytes()); q = struct.unpack("<I", b[4:8])[0]
            for h in json.loads(b[8:8 + q])["own"]: d.polygon([(x - self.x0, z - self.z0) for x, z in np.reshape(h["p"], (-1, 2))], fill=1)
        self.H = np.asarray(im); L, of, u = [], [], []
        for w, (c, _, p) in self.way.items():
            if base(c) not in MAIN: continue
            for a, b in zip(p, p[1:]):
                if (l := np.hypot(*(b - a))) > .2: L.append(shapely.linestrings([a, b])); of.append(w); u.append((b - a) / l)
        self.L, self.of, self.u, self.tree = np.array(L, object), np.array(of), np.array(u), shapely.STRtree(L)

    def look(self, w: int, a: float, b: float, main: int) -> tuple[np.ndarray, np.ndarray, list]:
        """what each offset from the mapped line shows along the stretch; metres to the first house and to the other carriageway, left and right"""
        c, _, p = self.way[w]; d = np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))]; s = np.arange(a + 1, max(b, a + 2), 2.); q = np.c_[np.interp(s, d, p[:, 0]), np.interp(s, d, p[:, 1])]; t = np.c_[np.interp(s + 3, d, p[:, 0]), np.interp(s + 3, d, p[:, 1])] - np.c_[np.interp(s - 3, d, p[:, 0]), np.interp(s - 3, d, p[:, 1])]; t /= np.maximum(np.hypot(*t.T), 1e-6)[:, None]; n = np.c_[-t[:, 1], t[:, 0]]
        R = REACH[main]; e = np.arange(-R, R + .1, STEP); at = np.floor(q[:, None] + n[:, None] * e[None, :, None] - [self.x0, self.z0]).astype(int); X, Z = at[..., 0].clip(0, self.H.shape[1] - 1), at[..., 1].clip(0, self.H.shape[0] - 1); F = []
        for M in self.M:
            v = M[Z, X].astype(np.float32); B = v.mean(2); W = (v[..., 0] - v[..., 2]) / (B + 9); G = (2 * v[..., 1] - v[..., 0] - v[..., 2]) / (B + 9); mid = np.abs(e) < 2.5; b_, w_, g_ = (np.median(k, 0) for k in (B, W, G)); lo, hi = np.percentile(B, (20, 80), 0); far = lambda k, r: np.interp(e + r, e, k)
            F += [b_, w_, g_, lo, hi, B.std(0), b_ - np.median(b_[mid]), w_ - np.median(w_[mid]), *(far(k, r) for k in (b_, w_) for r in (-5, -2.5, -1, 1, 2.5, 5))]
        h = self.H[Z, X] > 0; share = h.mean(0); F += [share, *(np.interp(e + r, e, share) for r in (-3, -1.5, 1.5, 3))]; wall, twin = [], []
        for sg in (-1, 1):
            o = np.flatnonzero(e * sg >= 0); o = o if sg > 0 else o[::-1]; on = h[:, o]; first = np.where(on.any(1), np.abs(e[o])[on.argmax(1)], np.inf); wall.append(float(np.median(first)) if np.isfinite(first).mean() > .5 else None)
            ray = shapely.linestrings(np.stack([q[::3], q[::3] + n[::3] * sg * 36], 1)); i, j = self.tree.query(ray, predicate="intersects"); ok = (self.of[j] != w) & (np.abs((self.u[j] * t[::3][i]).sum(1)) > .94); i, j = i[ok], j[ok]; z = np.full(len(ray), np.inf)
            if len(i): x = shapely.distance(shapely.points(q[::3][i]), shapely.intersection(ray[i], self.L[j])); k = x > 2.5; np.minimum.at(z, i[k], x[k])
            twin.append(float(np.median(z[np.isfinite(z)])) if np.isfinite(z).mean() > .6 else None)
        side = (e > 0).astype(int); hw, tw = (np.array([99. if k is None else k for k in y])[side] for y in (wall, twin)); F += [np.abs(e), hw, hw - np.abs(e), tw, tw / 2 - np.abs(e), np.array([99. if k is None else k for k in wall])[1 - side], np.full(len(e), {**MAIN, **SIDE}[base(c)], float), np.array([99. if k is None else k for k in twin])[1 - side]]
        return e, np.array(F, np.float32).T, [*wall, *twin]

def read(e: np.ndarray, p: np.ndarray, least: float, most: float, hem: list) -> tuple[float, float]:
    """the piece with the best odds of being tar; it ends at the houses and halfway to the other carriageway"""
    v = np.log(np.clip(p, .01, .99) / (1 - np.clip(p, .01, .99))); s = np.r_[0, np.cumsum(v)]; n = len(e); lo, hi = np.arange(n)[:, None], np.arange(n)[None]; w = e[hi] - e[lo] + STEP; lim = [min([9e9] + [k for k in (hem[q], hem[2 + q] and hem[2 + q] / 2) if k]) for q in (0, 1)]
    ok = (w >= least) & (w <= most) & (e[lo] < 2) & (e[hi] > -2) & (e[lo] >= -max(lim[0], 1) - .3) & (e[hi] <= max(lim[1], 1) + .3); t = np.where(ok, s[hi + 1] - s[lo], -1e9); a, b = np.unravel_index(t.argmax(), t.shape); return float(e[a] - STEP / 2), float(e[b] + STEP / 2)

def lesson(P: Place, name: str, main: int) -> tuple[list[dict], list, np.ndarray]:
    S = [s for s in json.loads((CITIES / f"{name}_roads.json").read_text())["stretches"] if s["way"] in P.way and s["src"] == "m" and (base(s["cls"]) in MAIN) == bool(main) and ("n" in s["by"] if main else s["by"] == "k") and s["b"] - s["a"] > 15]
    if not main: S = S[::2]
    V = [P.look(s["way"], s["a"], s["b"], main) for s in S]; mid = []
    for s in S: p = P.way[s["way"]][2]; d = np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))]; mid.append([np.interp((s["a"] + s["b"]) / 2, d, p[:, k]) for k in (0, 1)])
    return S, V, np.array(mid)

def learn(S: list[dict], V: list) -> HistGradientBoostingClassifier:
    X = np.concatenate([v for _, v, _ in V]); y = np.concatenate([np.abs(e - s.get("off", 0)) <= s["w"] / 2 for s, (e, _, _) in zip(S, V)]); w = np.concatenate([np.full(len(e), dict(h=1., m=.8, l=.35).get(s.get("conf"), .7)) for s, (e, _, _) in zip(S, V)])
    return HistGradientBoostingClassifier(max_iter=110, learning_rate=.11, max_leaf_nodes=24, max_bins=96, min_samples_leaf=60, l2_regularization=2., random_state=1).fit(X, y, w)

def span(s: dict, main: int) -> tuple[float, float]: return (4.5, 24.) if main else LIMIT[base(s["cls"])]
def measure(m: HistGradientBoostingClassifier, S: list[dict], V: list, main: int) -> list[tuple[float, float]]:
    p = np.split(m.predict_proba(np.concatenate([v for _, v, _ in V]))[:, 1], np.cumsum([len(e) for e, _, _ in V])[:-1]); return [read(e, q, *span(s, main), h) for s, (e, _, h), q in zip(S, V, p)]

def check(P: Place, name: str) -> None:
    for main in (1, 0):
        t0 = time.time(); S, V, at = lesson(P, name, main); print('read', len(S), round(time.time() - t0), 's', flush=True); block = (at // 800).astype(int) @ [1, 1000]; part = np.random.default_rng(1).permutation(np.unique(block)); part = {b: i % 4 for i, b in enumerate(part)}; fold = np.array([part[b] for b in block]); got = np.zeros((len(S), 2))
        for f in range(4): a, b = np.flatnonzero(fold != f), np.flatnonzero(fold == f); got[b] = measure(learn([S[i] for i in a], [V[i] for i in a]), [S[i] for i in b], [V[i] for i in b], main)
        w, o = got[:, 1] - got[:, 0], got.mean(1); tw, to = np.array([s["w"] for s in S]), np.array([s.get("off", 0) for s in S]); ok = np.array([s.get("conf") != "l" for s in S]); flat = defaultdict(list); [flat[s["cls"]].append(s["w"]) for s in S]; dull = np.array([np.median(flat[s["cls"]]) for s in S])
        q = lambda v: np.percentile(np.abs(v[ok]), (50, 80, 90)).round(1); print("main" if main else "side", len(S), "stretches; width off by (50, 80, 90 %)", q(w - tw), "on the whole", round(float(np.median((w - tw)[ok])), 2), "| middle of the class instead", q(dull - tw), "| place off by", q(o - to), "| alike", round(float(np.corrcoef(w[ok], tw[ok])[0, 1]), 2), flush=True)

PAVED = {"asphalt", "paved", "concrete", "paving_stones", "sett"}
def surf(t: dict) -> str | None: k = (t.get("surface") or "").split(":")[0]; return None if not k else k if k in ("concrete", "asphalt") else "paved" if k in PAVED else "unpaved"
def even(rows: list[dict]) -> None:
    """one stretch can be read wrong (a lorry, a crown, a shadow): each takes the middle value of itself and its two neighbours on either side, on small streets of one"""
    of = defaultdict(list); [of[r["way"]].append(r) for r in rows]
    for L in of.values():
        n = 2 if base(L[0]["cls"]) in MAIN else 1; v = [[float(np.median([r[k] for r in L[max(0, i - n):i + n + 1]])) for k in ("w", "off")] for i in range(len(L))]
        for r, (w, off) in zip(L, v): r.update(w=round(w, 1), off=round(off, 1))

def write(P: Place, name: str, Q: Place, new: str, tags: dict) -> None:
    take = {tuple(t) for t in Q.city.get("take") or Q.g.tiles}; rows = []
    for main in (1, 0):
        S, V, _ = lesson(P, name, main); m = learn(S, V); S = []; size = 50 if main else 100
        for w, (c, ring, p) in Q.way.items():
            if (base(c) in MAIN) != bool(main): continue
            l = float(np.hypot(*np.diff(p, axis=0).T).sum()); n = max(1, round(l / size)); d = np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))]
            for i in range(n):
                a, b = l * i / n, l * (i + 1) / n; x, z = (np.interp((a + b) / 2, d, p[:, k]) for k in (0, 1))
                if l > 3 and (int((x + 2048) // 1024), int((z + 2048) // 1024)) in take: S.append(dict(way=w, a=round(a, 1), b=round(b, 1), cls=c, ring=ring))
        V = [Q.look(s["way"], s["a"], s["b"], main) for s in S]
        for s, (lo, hi), (_, _, (hl, hr, tl, tr)) in zip(S, measure(m, S, V, main), V):
            t = tags.get(str(s["way"]), {}); one = int(t.get("oneway") == "yes" or bool(s.pop("ring"))); w = hi - lo; row = dict(s, w=round(w, 1), off=round((lo + hi) / 2, 1))
            if main:
                twin = [k for k in (tl, tr) if k and one]; n = max(1 if one or w < 5.5 else 2, round((w - 1.5) / 3.6)); k = t.get("lanes", ""); told = k.isdigit() and 2.6 <= w / int(k) <= 6
                row |= dict(lanes=int(k) if told else n, one=one, carr=2 if twin else 1, hl=None if hl is None else round(max(0., hl + lo), 1), hr=None if hr is None else round(max(0., hr - hi), 1), park=0, conf="m")
            else: row |= dict(lanes=1 if w < 5.5 or one else 2, one=one, gap=None if None in (hl, hr) else round(hl + hr, 1))
            k = surf(t); rows.append(row | dict(surf=k, sby="tag" if k else None, src="m", by="p"))
    even(rows); head = {"about": f"Roads of {new}, measured by roadmeasure/profile.py on the pictures of 2022, learned from {name}'s. a to b are metres along the OSM way as mapped; fields as in {name}_roads.json, by p = profile.", "credit": "Contains Satellogic EarthView imagery (2022), CC BY 4.0. (c) OpenStreetMap contributors, ODbL."}
    (CITIES / f"{new}_roads.json").write_text(json.dumps(head)[:-1] + ',\n"stretches": [\n' + ",\n".join(json.dumps({k: v for k, v in r.items() if v is not None}, ensure_ascii=False, separators=(",", ":")) for r in rows) + "\n]}\n")
    for c in (*MAIN, *SIDE): w = [r["w"] for r in rows if base(r["cls"]) == c]; print(c, len(w), np.percentile(w, (10, 50, 90)).round(1) if w else "")

if __name__ == "__main__":
    P = Place(*sys.argv[2:5])
    if sys.argv[1] == "check": check(P, sys.argv[2])
    else: write(P, sys.argv[2], Place(*sys.argv[5:8]), sys.argv[5], json.loads(Path(sys.argv[8]).read_text()))
