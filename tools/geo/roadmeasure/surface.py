"""What the side streets are paved with, from the 1 m pictures of two seasons; writes surf (asphalt, concrete, unpaved) and sby into <city>_roads.json. Run it after grey.py.
It learns from the streets whose surface the open map names (tar, concrete, earth) how their colour differs, then looks at all the others. sby: tag the map says so, colour the picture shows it clearly,
near the picture can't tell, and the street takes what the streets round it in the same district have: a guess. grey.py stays for the main streets.
usage: python -I surface.py <city> <folder of pictures> <second folder of pictures> [--look map.png] [--new: streets that have a surface keep it]   (numpy, Pillow, shapely). Prints how well it guesses streets of other quarters than it learned from."""
import argparse, gzip, json, math
from collections import Counter, defaultdict
from pathlib import Path
import numpy as np, shapely
from PIL import Image

CITIES = Path(__file__).resolve().parent.parent / "cities"; SIDE = {"residential", "unclassified", "service", "living_street", "track"}
DARK, LEAF = 75, .025                                 # darker is shade, greener is a tree over the street
NEAR, SURE = 260., 1.1                                # metres to the streets round it; log odds from which the picture alone decides
KIND = dict(asphalt=0, paved=0, concrete=1, paving_stones=1, sett=1)
sig = lambda v: 1 / (1 + np.exp(-v))

def fit(V: np.ndarray, t: np.ndarray, hold: float = 3.) -> np.ndarray:
    """logistic regression; both kinds weigh the same however many there are"""
    V = np.c_[V, np.ones(len(V))]; w = np.where(t > 0, .5 / t.mean(), .5 / (1 - t.mean())); b = np.zeros(V.shape[1]); R = hold * np.eye(len(b)); R[-1, -1] = 0
    for _ in range(30): p = sig(V @ b); b += np.linalg.solve((V * (w * p * (1 - p))[:, None]).T @ V + R, V.T @ (w * (t - p)) - R @ b)
    return b

class City:
    def __init__(self, name: str, pics: list[str]) -> None:
        c = json.loads((CITIES / f"{name}.json").read_text()); self.la, self.lo = c["corner"]; self.mx, self.mz = 111320 * math.cos(math.radians(self.la)), 110940
        self.W = json.loads(gzip.decompress((CITIES / f"{name}_ways.json.gz").read_bytes()))["ways"]; self.f = CITIES / f"{name}_roads.json"; self.D = json.loads(self.f.read_text())["stretches"]; self.on = [i for i, s in enumerate(self.D) if s["cls"] in SIDE and str(s["way"]) in self.W]
        T = np.array([[*map(int, p.stem.split("_"))] for p in Path(pics[0]).glob("*_*.jpg")]); i0, k0 = T.min(0); nx, nz = T.max(0) - T.min(0) + 1; self.M = []; self.lo += 1024 * i0 / self.mx; self.la -= 1024 * k0 / self.mz      # metres from the corner of the first picture
        for d in pics:
            m = np.zeros((nz * 1024, nx * 1024, 3), np.uint8)
            for p in Path(d).glob("*_*.jpg"): i, k = np.array([*map(int, p.stem.split("_"))]) - [i0, k0]; m[k * 1024:k * 1024 + 1024, i * 1024:i * 1024 + 1024] = np.asarray(Image.open(p).convert("RGB"))
            self.M.append(m)
        self.X, self.at, self.len = self.features(); z = json.loads((CITIES / f"{name}_zones.json").read_text()); P = shapely.points(np.c_[self.at[:, 0] / self.mx + self.lo, self.la - self.at[:, 1] / self.mz]); self.zone = np.array([""] * len(P), object)
        for q in z: self.zone[(self.zone == "") & shapely.contains(shapely.from_wkt(q["wkt"]), P)] = q["id"]
        # what the map says: sby tag; a track is earth
        self.y = np.array([-1 if (s := self.D[i]).get("sby") != "tag" else KIND.get(s["surf"].split(":")[0], 2) for i in self.on]); self.y[[k for k, i in enumerate(self.on) if self.D[i]["cls"] == "track"]] = 2

    def line(self, way: int) -> np.ndarray: q = np.cumsum(np.array(self.W[str(way)][2], float).reshape(-1, 2), 0) / 1e6; return np.c_[(q[:, 0] - self.lo) * self.mx, (self.la - q[:, 1]) * self.mz]
    def features(self) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
        out, at = [], []; base = []
        for m in self.M:                              # the colour of everything lit round a place, in squares of 128 m
            v = m[::2, ::2].astype(np.float32); b = v.mean(2); w = np.where(b > DARK, (v[..., 0] - v[..., 2]) / (b + 1), np.nan); b = np.where(b > DARK, b, np.nan); sq = lambda a: np.nanmedian(a.reshape(a.shape[0] // 64, 64, a.shape[1] // 64, 64).transpose(0, 2, 1, 3).reshape(a.shape[0] // 64, a.shape[1] // 64, -1), 2); base.append((np.nan_to_num(sq(w)), np.nan_to_num(sq(b), nan=120.)))
        for i in self.on:
            s = self.D[i]; p = self.line(s["way"]); d = np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))]; m = np.arange(s["a"] + 1, max(s["b"], s["a"] + 2)); j = np.clip(np.searchsorted(d, m), 1, len(d) - 1); u = (p[j] - p[j - 1]) / np.maximum(d[j] - d[j - 1], 1e-6)[:, None]; q = p[j - 1] + u * (m - d[j - 1])[:, None]; n = np.c_[-u[:, 1], u[:, 0]]; o = s.get("off") or 0; h = max(.6, (s["w"] - 1.6) / 2); f = []
            for M, (bw, bb) in zip(self.M, base):
                def look(e: np.ndarray) -> list[float]:
                    a = np.floor(q[:, None] + n[:, None] * np.asarray(e)[None, :, None]).astype(int).reshape(-1, 2); a = a[((a >= 0) & (a < [M.shape[1], M.shape[0]])).all(1)]; v = M[a[:, 1], a[:, 0]].astype(float); b = v.mean(1); ok = (b > DARK) & ((2 * v[:, 1] - v[:, 0] - v[:, 2]) / (b + 1) < LEAF); v, b = v[ok], b[ok]
                    return [float(np.median((v[:, 0] - v[:, 2]) / (b + 1))), float(np.median(b)), float(b.std()), len(v) / max(1, len(a))] if len(v) > 9 else [np.nan, np.nan, np.nan, 0.]
                t, e = look(o + np.linspace(-h, h, max(3, int(2 * h) + 1))), look([o - s["w"] / 2 - 1.5, o + s["w"] / 2 + 1.5]); x, z = np.clip((q.mean(0) // 128).astype(int), 0, [bw.shape[1] - 1, bw.shape[0] - 1]); f += [*t, t[0] - bw[z, x], t[1] - bb[z, x], t[0] - e[0], t[1] - e[1]]
            out.append([*f, s["w"]]); at.append(q.mean(0))
        return np.array(out), np.array(at), np.array([self.D[i]["b"] - self.D[i]["a"] for i in self.on])

    def guess(self, know: np.ndarray, y: np.ndarray) -> tuple[np.ndarray, np.ndarray, np.ndarray, np.ndarray]:
        """log odds of paved and of tar, learned from the streets in `know`: by the picture alone, and with the streets round it"""
        mu, sd = np.nanmean(self.X[know], 0), np.nanstd(self.X[know], 0) + 1e-9; V = np.nan_to_num(np.clip((self.X - mu) / sd, -3, 3)); one = lambda c: np.c_[V, np.ones(len(V))] @ c
        seen = np.nanmax(self.X[:, [3, 11]], 1); paved, tar = one(fit(V[know], (y[know] < 2).astype(float))), one(fit(V[k := know[y[know] < 2]], (y[k] == 0).astype(float)))
        group = defaultdict(list); [group[self.D[i]["way"], self.D[i]["a"] // 200].append(k) for k, i in enumerate(self.on)]      # pieces of one street in a row are one street
        out = []
        for v, lo, hi in ((paved, 2, 2), (tar, 0, 1)):
            w = self.len * np.minimum(1, seen * 2.5) + .1; v = v.copy()
            for g in group.values(): v[g] = (v[g] * w[g]).sum() / w[g].sum()
            mark = v.copy(); mark[know] = np.where(y[know] == 2, -2.5, 2.5) if lo == 2 else np.where(y[know] == 0, 2.5, np.where(y[know] == 1, -2.5, 0)); wm = w.copy(); wm[know] = self.len[know] * 1.5; near = np.zeros(len(v)); tree = shapely.STRtree(shapely.points(self.at)); a, b = tree.query(shapely.points(self.at), predicate="dwithin", distance=NEAR); same = (self.zone[a] == self.zone[b]) & (a != b); a, b = a[same], b[same]; d = np.hypot(*(self.at[a] - self.at[b]).T); u = wm[b] * (1 - d / NEAR / 1.3)
            near = np.bincount(a, u * np.clip(mark[b], -2.5, 2.5), len(v)) / (np.bincount(a, u, len(v)) + 400); prior = np.zeros(len(v))
            for z in set(self.zone): n = [self.len[know][(self.zone[know] == z) & m].sum() + 1500 for m in ((y[know] < hi, y[know] == lo) if lo == 2 else (y[know] == 0, y[know] == 1))]; prior[self.zone == z] = .6 * math.log(n[0] / n[1])      # what the map knows of the district
            out += [v, v * np.minimum(1, seen * 2.5) + 1.1 * near + prior]
        return out[0], out[1], out[3], seen

    def check(self) -> None:
        know = np.flatnonzero(self.y >= 0); block = (self.at // 700).astype(int) @ [1, 100]; Q = np.unique(block[know]); alone, both, tar = (np.zeros(len(self.y)) for _ in range(3))
        for part in np.array_split(np.random.default_rng(1).permutation(Q), 8): out = np.isin(block, part); a, b, t, _ = self.guess(know[~out[know]], self.y); k = know[out[know]]; alone[k], both[k], tar[k] = a[k], b[k], t[k]
        y, L = self.y[know], self.len[know]; share = lambda m, k: round(float(L[m & k].sum() / L[k].sum()), 2)
        for n, v in (("picture alone", alone[know]), ("with the streets round it", both[know])): print(f"{n}: of paved streets found paved {share(v > 0, y < 2)}, of earth streets taken for paved {share(v > 0, y == 2)}")
        print("of tar found tar", share(tar[know] > 0, y == 0), "of concrete found concrete", share(tar[know] <= 0, y == 1), "| km known", {k: round(L[y == i].sum() / 1000, 1) for i, k in enumerate(("tar", "concrete", "earth"))})

    def write(self, look: str | None, new: bool) -> None:
        know = np.flatnonzero(self.y >= 0); a, b, t, seen = self.guess(know, self.y); km = Counter(); got = []
        for k, i in enumerate(self.on):
            s = self.D[i]
            if new and s.get("sby") not in (None, "tag"): got.append(KIND.get(s["surf"].split(":")[0], 2) if s.get("surf") else 2); continue
            if self.y[k] >= 0: got.append(int(self.y[k])); km["tag", got[-1]] += self.len[k]; continue
            kind = 2 if b[k] <= 0 else 0 if t[k] > 0 else 1; s["surf"] = ("asphalt", "concrete", "unpaved")[kind]; s["sby"] = "colour" if abs(a[k]) > SURE and seen[k] > .2 and (a[k] > 0) == (b[k] > 0) else "near"; got.append(kind); km[s["sby"], kind] += self.len[k]
        print("km", {f"{w} {('tar', 'concrete', 'earth')[k]}": round(v / 1000, 1) for (w, k), v in sorted(km.items())}); km = defaultdict(Counter)
        for k, g in enumerate(got): km[self.zone[k]][g] += self.len[k] / 1000
        print({z: [round(c[q], 1) for q in range(3)] for z, c in km.items()})
        rows = self.f.read_text().split("\n"); no = len(rows) - 2 - len(self.D); self.f.write_text("\n".join(json.dumps(self.D[i - no], ensure_ascii=False, separators=(",", ":")) + r[len(r.rstrip(",")):] if 0 <= i - no < len(self.D) else r for i, r in enumerate(rows)))
        if look:
            from PIL import ImageDraw
            im = Image.fromarray(self.M[0][::4, ::4] // 2); d = ImageDraw.Draw(im)
            for k, i in enumerate(self.on): s = self.D[i]; p = self.line(s["way"]); g = np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))]; m = np.linspace(s["a"], s["b"], 6); d.line([(x / 4, z / 4) for x, z in zip(np.interp(m, g, p[:, 0]), np.interp(m, g, p[:, 1]))], fill=((70, 140, 255), (235, 235, 235), (255, 130, 20))[got[k]] if s.get("sby") != "near" else ((40, 80, 150), (140, 140, 140), (150, 75, 10))[got[k]], width=2)
            im.save(look)

if __name__ == "__main__": a = argparse.ArgumentParser(); a.add_argument("city"); a.add_argument("pics", nargs=2); a.add_argument("--look"); a.add_argument("--new", action="store_true"); a = a.parse_args(); C = City(a.city, a.pics); C.check(); C.write(a.look, a.new)
