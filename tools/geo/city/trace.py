# Houses that OpenStreetMap lacks, traced from the open satellite picture (Satellogic 2022, 1 m): in Kabul's Old City the map outlines only a third of the ground that is under roofs.
#   python tools/geo/city/trace.py kabul <work> <picture.tif> <sam2.1_hiera_large.pt> --box 5200,650,5800,1300      -> cities/kabul_traced.json
# SAM 2.1 (Meta, Apache 2.0; pip install sam2) draws the roof round points between the known houses. What is lit, straight and has its shadow on the north side is a roof; a yard has it inside, on the south side.
# Where a lit patch between houses shows no inner walls it is cut into houses of about 10 m: their walls are a guess, that they are roofs is not. Dark or browner ground stays open.
import argparse, json, pickle, subprocess
from multiprocessing import get_context
from pathlib import Path
import cv2, numpy as np, shapely
from shapely import STRtree, affinity
from shapely.geometry import LineString, Point, Polygon, box
from frame import Frame, load      # first: it knows where the shared tools are
import houses, kinds

W, STEP, S = 200, 180, 5                                                    # a square of the picture, how far to the next, pixels a metre for SAM
OPEN = {"kabul": [(4536, 930, 4581, 1078), (4566, 1108, 4592, 1138), (4842, 890, 4862, 916)]}       # crowds and stalls at the roundabout of Jada-e Maiwand and a car park that look like roofs

def one(q: object) -> Polygon | None: return max((p for p in shapely.get_parts(q) if p.geom_type == "Polygon" and not p.is_empty), key=lambda p: p.area, default=None)
def paint(M: np.ndarray, q: object, x: float, z: float, s: float, v: int) -> None:
    for p in shapely.get_parts(q):
        if p.geom_type == "Polygon" and not p.is_empty:
            for ring, u in [(p.exterior, v)] + [(r, 1 - v) for r in p.interiors]: cv2.fillPoly(M, [np.round((np.array(ring.coords) - (x, z)) * s).astype(np.int32)], u)

class Pic:
    """a square of the picture, `s` pixels a metre"""
    def __init__(self, g: Frame, f: Path, x: float, z: float, w: int, s: int) -> None:
        import rasterio
        from rasterio.transform import from_origin
        from rasterio.warp import Resampling, reproject
        self.x, self.z, self.s = x, z, s; lo, la = g.lonlat(np.array([x]), np.array([z])); at = from_origin(lo[0], la[0], 1 / g.mx / s, 1 / g.mz / s); self.raw = np.zeros((3, w * s, w * s), np.uint8)
        with rasterio.open(f) as r:
            for b in range(3): reproject(rasterio.band(r, b + 1), self.raw[b], dst_transform=at, dst_crs="EPSG:4326", resampling=Resampling.bilinear)
        self.raw = np.moveaxis(self.raw, 0, -1); a = self.raw.astype(np.float32); self.lum = a.mean(2); self.green = a[..., 1] - a[..., [0, 2]].mean(2)
    def under(self, q: object, f: np.ndarray | None = None) -> np.ndarray:
        M = np.zeros(self.lum.shape, np.uint8); paint(M, q, self.x, self.z, self.s, 1); v = (self.lum if f is None else f)[M > 0]; return v if len(v) else np.zeros(1)
    def look(self, p: Polygon) -> dict:
        v = self.under(p); m = float(v.mean()); out = p.buffer(.4); side = lambda d: float((self.under(affinity.translate(p, 0, d).difference(out)) < .68 * m).mean())
        return dict(rect=p.area / max(p.minimum_rotated_rectangle.area, 1e-6), lum=m, sd=float(v.std()), north=side(-2.5), south=side(2.5), edge=float(self.under(p.buffer(2).difference(out)).mean()) / m, green=float(self.under(p, self.green).mean()))

class Town:
    """what is known of the place: outlines and roads"""
    def __init__(self, g: Frame, P: np.ndarray, roads: list[dict], open_: list, where: object, hand: object) -> None:
        self.g, self.P, self.where, self.hand = g, P, where, hand; shapely.prepare([where, hand]); self.R = np.array([LineString(np.array(r["p"]).reshape(-1, 3)[:, [0, 2]]).buffer((r.get("w") or 3) / 2 + .3) for r in roads], object); self.T, self.RT = STRtree(P), STRtree(self.R)
        self.main = shapely.union_all([LineString(np.array(r["p"]).reshape(-1, 3)[:, [0, 2]]).buffer(r["w"] / 2 + (9 if r["w"] >= 9 else 4)) for r in roads if (r.get("w") or 3) >= 5]); self.open = shapely.union_all([box(*b) for b in open_])      # cars and stalls stand along main roads
    def houses(self, q: object) -> list: return list(self.P[self.T.query(q, predicate="intersects")])
    def dense(self, p: Polygon, more: list = []) -> bool:
        """among houses: an eighth of the ground within 20 m is under known roofs or those in `more`; not a park or a car park"""
        q = p.buffer(20); return self.where.contains(p.centroid) and not self.hand.intersects(p) and shapely.area(shapely.intersection([*self.P[self.T.query(q)], *more], q)).sum() > .125 * q.difference(p).area
    def roads(self, q: object) -> list: return list(self.R[self.RT.query(q, predicate="intersects")])

def blots(t: Town, f: Path, sam: object, x: float, z: float) -> list[tuple[Polygon, float]]:
    """the shapes that SAM sees round points on free, lit ground, 4 m apart"""
    import torch
    I = Pic(t.g, f, x, z, W, S); B = box(x, z, x + W, z + W); free = np.ones((W, W), np.uint8); out = []
    for q in [h.buffer(.6) for h in t.houses(B)] + t.roads(B): paint(free, q, x, z, 1, 0)
    far = cv2.distanceTransform(free, cv2.DIST_L2, 3); lum = I.lum[S // 2::S, S // 2::S]; at = np.array([(u, v) for u in range(2, W, 4) for v in range(2, W, 4) if far[v, u] >= 1.5 and lum[v, u] > 62], float).reshape(-1, 2) * S + S / 2
    with torch.inference_mode():
        sam.set_image(I.raw); sam._orig_hw = [(W * 2, W * 2)]                 # masks of half a metre: five times as fast as at the picture's size
        for a in range(0, len(at), 64):
            q = at[a:a + 64] / S * 2; M, score, _ = sam.predict(point_coords=q[:, None], point_labels=np.ones((len(q), 1)), multimask_output=True); M, score = M.reshape(-1, *M.shape[-2:]).astype(np.uint8), score.ravel()
            for m, s in zip(M, score):
                if not 10 < m.sum() / 4 < 1200 or s < .6: continue
                c = max(cv2.findContours(m, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)[0], key=cv2.contourArea)[:, 0]
                if len(c) > 3 and (p := one(shapely.make_valid(Polygon(c / 2 + (x + .25, z + .25))))): out.append((p, float(s)))
    return out

def thin(p: Polygon) -> bool: c = np.array(p.minimum_rotated_rectangle.exterior.coords); a, b = sorted(np.hypot(*(c[i + 1] - c[i])) for i in (0, 1)); return a < 2.6 or b > 6 * a or a < 4 and b > 4.5 * a
def straight(p: Polygon) -> Polygon:
    r = p.minimum_rotated_rectangle; k = (p.area / r.area) ** .5; return affinity.scale(r, k, k) if k * k > .8 else p.simplify(1.2)
def rest_of(p: Polygon, Q: list, gap: float) -> Polygon | None: return one((p.difference(shapely.union_all(Q).buffer(gap)) if Q else p).buffer(-.8).buffer(.8, join_style="mitre"))

def likely(t: Town, f: Path, x: float, z: float, B: list) -> list[tuple[float, Polygon]]:
    """the shapes of one square that look like roofs, with a mark"""
    I = Pic(t.g, f, x - 10, z - 10, W + 76, 2); C = []
    for p, s in B:
        p = one(p.buffer(-.7).buffer(.7)); p = p and rest_of(p, t.houses(p) + t.roads(p), .3)
        if not p or not 13 < p.area < 900 or p.area < 110 and p.intersection(t.main).area > .35 * p.area or not t.dense(p): continue
        v = I.look(p); side = 1 - v["edge"]
        if v["rect"] < .62 or v["lum"] < 88 or v["green"] > 1.5 or v["north"] < .12 and side < .12 or p.area > 260 and v["north"] < .45 or p.area > 180 and v["rect"] < .76 or p.area > 60 and v["sd"] > 45: continue
        C.append((s + .8 * v["rect"] + .5 * v["north"] + .4 * side - .15 * v["south"] - v["sd"] / 120 + .25 * min(p.area, 120) / 120, straight(p)))
    return C

def spread(job: object, todo: list) -> list:
    """one job a square, on all processors"""
    with get_context("fork").Pool(initializer=JOB.append, initargs=(job,)) as pool: return sum(pool.map(run, todo, 1), [])
JOB: list = []
def run(a: tuple) -> list: return JOB[-1](*a)

def roofs(t: Town, f: Path, seen: dict) -> list[Polygon]:
    """the best of the overlapping shapes"""
    C, done = spread(lambda x, z, B: likely(t, f, x, z, B), [(*q, B) for q, B in seen.items()]), []
    for _, p in sorted(C, key=lambda c: -c[0]):
        near = [q for q in done if q.intersects(p)]
        if near and p.intersection(shapely.union_all(near)).area > .35 * p.area: continue
        p = rest_of(p, near, .2) if near else p
        if p and p.area > 13: done.append(p)
    return [p for p in done if not thin(p) and p.intersection(t.open).area < .3 * p.area]

def cells(t: Town, p: Polygon) -> list[Polygon]:
    """a lit patch as houses of about 10 m, turned like the houses round it"""
    r = p.minimum_rotated_rectangle
    if p.area > 200:
        turn = 0
        for h in t.houses(p.buffer(15)): c = np.array(h.minimum_rotated_rectangle.exterior.coords); v = max(c[1] - c[0], c[2] - c[1], key=lambda v: np.hypot(*v)); turn += np.exp(4j * np.arctan2(v[1], v[0])) * h.area / (3 + h.distance(p))
        d = np.degrees(np.angle(turn)) / 4; r = affinity.rotate(affinity.rotate(p, -d, origin=(0, 0)).envelope, d, origin=(0, 0))
    c = np.array(r.exterior.coords)[:4]; u, v = c[1] - c[0], c[3] - c[0]; n, m = (max(1, round(np.hypot(*q) / 10)) for q in (u, v)); out = []
    for i in range(n):
        for j in range(m):
            q = Polygon([c[0] + u * a / n + v * b / m for a, b in ((i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1))]); w = q.intersection(p)
            if w.area > max(16, .5 * q.area): out.append(one(w))
    return out

def gaps(t: Town, f: Path, done: list[Polygon], x: float, z: float, w: int) -> list[Polygon]:
    """lit patches that are left between the houses"""
    I = Pic(t.g, f, x, z, w, 2); B = box(x, z, x + w, z + w); K = t.houses(B); R = t.roads(B); D = [q for q in done if q.intersects(B)]; M = np.zeros(I.lum.shape, np.uint8); out = []
    if len(K) < 4: return []
    lum = np.array([(q.centroid.x, q.centroid.y, m) for q in K if B.contains(q) and (m := np.median(I.under(q))) > 90]).reshape(-1, 3)
    for q in [q.buffer(.3) for q in K + R] + [q.buffer(.2) for q in D] + [t.open]: paint(M, q, x, z, 2, 1)
    lit = ((M == 0) & (cv2.GaussianBlur(I.lum, (0, 0), 1.2) > 100) & (I.green < 1.5)).astype(np.uint8); lit = cv2.morphologyEx(cv2.morphologyEx(lit, cv2.MORPH_CLOSE, np.ones((3, 3), np.uint8)) & (M == 0), cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (7, 7))); known = shapely.union_all(K + R + D).buffer(.3)
    for c in cv2.findContours(lit, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)[0]:
        if len(c) < 4 or (p := shapely.make_valid(Polygon(c[:, 0] / 2 + (x + .25, z + .25))).difference(known)).area < 18: continue
        for q in cells(t, p):
            q = one(q.buffer(-1.4).buffer(1.4, join_style="mitre"))
            if not q or q.area < 18 or q.area < .8 * q.convex_hull.area or thin(q) or not B.buffer(-3).contains(q): continue
            v = I.look(q); near = lum[np.argsort(np.hypot(lum[:, 0] - q.centroid.x, lum[:, 1] - q.centroid.y))[:6], 2] if len(lum) else 130
            if v["lum"] < .78 * np.median(near) or q.area > 160 and v["south"] > v["north"] + .2 or v["sd"] > 38 or q.area < 60 and q.distance(t.main) < 1 or not t.houses(q.buffer(3)) and all(d.distance(q) > 3 for d in D): continue
            out.append((q.area * v["rect"], q))
    return out

def trace(t: Town, f: Path, seen: dict) -> list[Polygon]:
    done = roofs(t, f, seen); print("roofs", len(done)); C = spread(lambda x, z: gaps(t, f, done, x - 6, z - 6, W + 12), list(seen))
    for _, p in sorted(C, key=lambda c: -c[0]):
        p = straight(p); p = rest_of(p, t.houses(p) + t.roads(p) + [q for q in done if q.intersects(p)], .15)
        if p and p.area > 15 and not thin(p) and p.intersection(t.open).area < .3 * p.area and t.dense(p, [q for q in done if q.distance(p) < 20]): done.append(p)
    done = [p for p in done if p.area > 18]; print("with the gaps", len(done)); return done

if __name__ == "__main__":
    a = argparse.ArgumentParser(); [a.add_argument(k) for k in ("name", "work", "picture", "sam")]; a.add_argument("--box", type=lambda s: tuple(map(float, s.split(",")))); a.add_argument("--zones", default="OLD,BAZAAR"); a.add_argument("--data", type=Path, default=Path("public/data")); a = a.parse_args()
    city, g = load(a.name, False); P, _ = houses.outlines(g, Path(a.work) / "raw", a.name); f = kinds.HERE / f"{a.name}_zones.json"; near = [shapely.make_valid(g.shapes([z["wkt"]])[0]) for z in json.loads(f.read_text()) if z["id"] in a.zones.split(",")] + ([box(*a.box)] if a.box else [])
    hand = shapely.union_all([shapely.make_valid(Polygon(np.array(o["p"]).reshape(-1, 2))).buffer(3) for o in json.loads(subprocess.run(["node", str(Path(__file__).parent / "byhand.mjs"), a.name], capture_output=True, check=True).stdout)])      # hand-built places with their courts and gardens
    t = Town(g, P, json.loads((a.data / a.name / "valley.json").read_text())["roads"], OPEN.get(a.name, []), shapely.union_all(near), hand); c = np.array([p.centroid.coords[0] for p in P]); c = c[shapely.contains_xy(shapely.union_all(near), c)]; k, n = np.unique((c // STEP).astype(int), axis=0, return_counts=True); todo = [(i * STEP - 10, j * STEP - 10) for (i, j), m in zip(k.tolist(), n) if m > 5]
    keep = Path(a.work) / "blots.pkl"; seen = pickle.loads(keep.read_bytes()) if keep.exists() else {}      # SAM needs about a minute a square on a processor: what is done stays
    if [q for q in todo if tuple(q) not in seen]:
        import torch; torch.jit.script = lambda q, *_, **__: q                                          # gone from newer versions, SAM still asks for it
        from sam2.build_sam import build_sam2
        from sam2.sam2_image_predictor import SAM2ImagePredictor
        sam = SAM2ImagePredictor(build_sam2("configs/sam2.1/sam2.1_hiera_l.yaml", a.sam, device="cuda" if torch.cuda.is_available() else "cpu"))
        for q in todo:
            if q not in seen: seen[q] = blots(t, Path(a.picture), sam, *q); print(q, len(seen[q]), flush=True); keep.write_bytes(pickle.dumps(seen))
    H = [[round(v, 1) for v in np.array(p.simplify(.2).exterior.coords)[:-1].ravel().tolist()] for p in trace(t, Path(a.picture), {tuple(q): seen[tuple(q)] for q in todo})]
    head = {"about": "Houses that the map lacks, traced from Satellogic EarthView (2022, CC BY 4.0) by trace.py: x, z in the city's metres. Good to 1 or 2 m; how a roof is shared among houses is often a guess."}
    (kinds.HERE / f"{a.name}_traced.json").write_text(json.dumps(head)[:-1] + ',\n"houses": [\n' + ",\n".join(json.dumps(h, separators=(",", ":")) for h in sorted(H)) + "\n]}\n")
