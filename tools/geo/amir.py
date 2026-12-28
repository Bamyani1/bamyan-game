# Band-e Amir, the second place of the game (docs/BAND_E_AMIR.md): ground, lakes, natural dams, roads, houses, trees and colours from open data, as tiles in the format of the valleys (docs/BIGGER_MAP.md).
# python -I tools/geo/amir.py <raw> <public/data/amir>      (numpy, scipy, pillow, shapely, rasterio, pyproj, numba; about 4 minutes)
# raw/osm/lakes.osm   OpenStreetMap, api.openstreetmap.org/api/0.6/map?bbox=67.10,34.75,67.36,34.95
# raw/cop/*.tif       Copernicus GLO-30, tiles N34 and N35, E066 and E067
# raw/s2/<day>_<band>.tif   Sentinel-2 L2A cut to 67.10-67.34 E, 34.77-34.92 N (amir_fetch.py), days 20200723, 20200918, 20201021
# raw/chm/123013133.tif     canopy heights by Meta and WRI, 1 m
import io, json, math, struct, sys, zlib, xml.etree.ElementTree as ET
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
import numpy as np, rasterio
from PIL import Image, ImageDraw
from pyproj import Transformer
from scipy.ndimage import distance_transform_edt as edt, gaussian_filter, gaussian_filter1d, map_coordinates, maximum_filter, minimum_filter
from scipy.spatial import cKDTree
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union
from shapely import STRtree, contains_xy, distance as away, points as dots
import valley
from amir_gully import erode, seed
from valley_ground import fall as valley_fall, smooth, spread
from valley_houses import solid, square
from valley_roads import segs as valley_segs
from valley_lib import C, CURVE, F32, HALF, PAD, T, Grid, blur, dense, say, ss, stretch
from valley_trees import chance
from plots4 import cut_plots, edges

# The place has its own spot on the plane, 15 km south of the town, where the game never draws both at once. OX, OZ is LAT0, LON0.
LAT0, LON0, Y0, OX, OZ = 34.834, 67.2125, 2490.0, 2560.0, 17408.0
MX, MZ = 111320 * math.cos(math.radians(LAT0)), 110940
TILES = [(i, k) for k, r in {16: range(4, 9), 17: range(3, 9), 18: range(2, 9), 19: range(0, 9), 20: range(0, 9), 21: range(0, 8)}.items() for i in r]
PADC = PAD / C
KNOT, FARN, FARC = 128., 1025, 50.          # lines of the far ground beside the tiles; far picture: samples and spacing
# Lakes from the east to the west as the water runs. way: outline in OpenStreetMap; deep: metres. Zulfiqar 28 m: Encyclopaedia Iranica, "Band-e Amir"; the others are "very shallow pools" or "tens of metres" there.
# Names: Encyclopaedia Iranica gives the order Zu'l-feqar, Pudena, Panir, Haybat, Qanbar, Golaman. The map calls Haybat by an older misreading, Kaybulat.
LAKES = [dict(way="101201532", n="Band-e Zulfiqar", d="بند ذوالفقار", deep=28.), dict(way="1446876871", n="Band-e Pudina", d="بند پودینه", deep=2.6), dict(way="1446876870", n="Band-e Panir", d="بند پنیر", deep=4.5), dict(way="101201528", n="Band-e Haibat", d="بند هیبت", deep=34.), dict(way="101201530", n="Band-e Ghulaman", d="بند غلامان", deep=9.)]
QANBAR = "1446876880"                       # a marsh now, no lake
WID = dict(primary=9, secondary=8, tertiary=6, unclassified=4.6, residential=4.2, service=4.5, track=3.2, path=1.8, footway=1.8)

def xz(lat, lon): return (np.asarray(lon) - LON0) * MX + OX, -(np.asarray(lat) - LAT0) * MZ + OZ
def ll(x, z): return LAT0 - (np.asarray(z) - OZ) / MZ, LON0 + (np.asarray(x) - OX) / MX
def bend(x, z): return ((x - OX)**2 + (z - OZ)**2) * CURVE

class Osm:
    def __init__(self, f: Path) -> None:
        r = ET.parse(f).getroot(); tag = lambda e: {t.get("k"): t.get("v") for t in e.findall("tag")}
        self.at = {n.get("id"): tuple(float(v) for v in xz(float(n.get("lat")), float(n.get("lon")))) for n in r.iter("node")}
        self.nodes = {n.get("id"): t for n in r.iter("node") if (t := tag(n))}; self.ways = {w.get("id"): ([q.get("ref") for q in w.findall("nd") if q.get("ref") in self.at], tag(w)) for w in r.iter("way")}
    def line(self, w: str) -> np.ndarray: return np.array([self.at[n] for n in self.ways[w][0]])

class Height:
    def __init__(self, d: Path) -> None: self.r = [rasterio.open(p) for p in sorted(d.glob("*.tif"))]
    def grid(self, xs: np.ndarray, zs: np.ndarray, order: int = 3) -> np.ndarray:
        la, lo = ll(xs, zs)[1], ll(xs, zs)[0]; lo, la = ll(xs, 0 * xs)[1], ll(0 * zs, zs)[0]; out = np.zeros((len(zs), len(xs)), F32); done = np.zeros(out.shape, bool)
        for r in self.r:
            b = r.bounds; i, j = (la <= b.top) & (la > b.bottom), (lo >= b.left) & (lo < b.right)
            if not i.any() or not j.any(): continue
            t = r.transform; R, S = (la[i] - t.f) / t.e - .5, (lo[j] - t.c) / t.a - .5; r0, c0 = max(0, int(R.min()) - 20), max(0, int(S.min()) - 20); w = r.read(1, window=((r0, min(r.height, int(R.max()) + 22)), (c0, min(r.width, int(S.max()) + 22)))).astype(np.float64) - Y0
            out[np.ix_(i, j)] = stretch(w, R - r0, S - c0, order); done[np.ix_(i, j)] = True
        assert done.all(), "heights are missing"; return out - bend(xs[None], zs[:, None]).astype(F32)

class Sentinel:
    def __init__(self, d: Path) -> None: self.d = d; self.t = Transformer.from_crs(4326, 32642, always_xy=True)
    def read(self, xs: np.ndarray, zs: np.ndarray, day: str, bands: str) -> list[np.ndarray]:
        a, b = np.arange(xs[0] - 200, xs[-1] + 401, 200.), np.arange(zs[0] - 200, zs[-1] + 401, 200.); A, B = np.meshgrid(a, b); la, lo = ll(A, B); e, n = self.t.transform(lo, la); o = []
        for q in bands.split():
            with rasterio.open(self.d / f"{day}_{q}.tif") as r: t = r.transform; f = r.read(1).astype(F32)
            rc = [stretch(v, (zs - b[0]) / 200, (xs - a[0]) / 200) for v in ((n - t.f) / t.e - .5, (e - t.c) / t.a - .5)]; o.append(map_coordinates(f, rc, order=1, mode="nearest", output=F32))
        return o

def side(g: Grid) -> tuple[np.ndarray, None]:
    """points every 2 m on the sides of the tiles that touch no other tile"""
    S = set(g.tiles); a = np.arange(0, T + 1, C); o = []
    for i, k in g.tiles:
        x, z = -HALF + T * i, -HALF + T * k
        for n, p in (((i - 1, k), (x + 0 * a, z + a)), ((i + 1, k), (x + T + 0 * a, z + a)), ((i, k - 1), (x + a, z + 0 * a)), ((i, k + 1), (x + a, z + T + 0 * a))):
            if n not in S: o.append(np.c_[p])
    return np.unique(np.concatenate(o), axis=0), None
def raster(g: Grid, polys: list, up: int = 1) -> np.ndarray:
    im = Image.new("L", ((g.w - 1) * up + 1, (g.h - 1) * up + 1)); d = ImageDraw.Draw(im); k = up / C
    for P in polys:
        for q in getattr(P, "geoms", [P]):
            if q.is_empty: continue
            d.polygon([((x - g.x0) * k, (z - g.z0) * k) for x, z in q.exterior.coords], fill=1)
            for h in q.interiors: d.polygon([((x - g.x0) * k, (z - g.z0) * k) for x, z in h.coords], fill=0)
    return np.asarray(im) > 0
def signed(g: Grid, P: Polygon) -> np.ndarray:
    """metres to the outline of P, below zero inside"""
    m = raster(g, [P]); d = (edt(~m) - edt(m)).astype(F32) * C - np.where(m, -1, 1).astype(F32); q = np.flatnonzero(np.abs(d) < 80); X, Z = g.xs[q % g.w], g.zs[q // g.w]          # near the outline exact, so that the shore does not run in steps from cell to cell
    e = cKDTree(dense(np.array(P.exterior.coords), .5)[0]).query(np.c_[X, Z], workers=4)[0]; k = 1 - ss((e - 60) / 16); d.ravel()[q] = d.ravel()[q] * (1 - k) + np.where(contains_xy(P, X, Z), -e, e) * k; return d
def noise(g: Grid, s: float, n: int) -> np.ndarray:
    """even noise, s metres wide, spread 1"""
    k = max(1, int(s / C / 3)); q = gaussian_filter(np.random.default_rng(n).standard_normal((g.h // k + 3, g.w // k + 3)), s / C / k / 2); return stretch(q / q.std(), np.arange(g.h) / k, np.arange(g.w) / k)

def relief(g: Grid, S: Sentinel, top: Height, H: np.ndarray, green: np.ndarray) -> np.ndarray:
    """relief between 20 and 90 m read from the light of two days with different sun, as valley_base.ground does it"""
    xs, zs = np.arange(g.xs[0], g.xs[-1] + 9, 10.), np.arange(g.zs[0], g.zs[-1] + 9, 10.); a, b = (sum(S.read(xs, zs, d, "B02 B03 B04")) for d in ("20200723", "20201021")); HS = top.grid(xs, zs).astype(np.float64); hp = lambda q: q - blur(q, 5)
    sun = lambda el, az: np.array([math.sin(math.radians(az)), -math.cos(math.radians(az))]) / math.tan(math.radians(el)); u = sun(42.6, 159.) - sun(69.1, 130.5)
    r = hp(np.log(np.maximum(b, 1) / np.maximum(a, 1))); gz, gx = np.gradient(HS, 10.); p = hp(-(gx * u[0] + gz * u[1])); m = (np.hypot(gx, gz) > .15) & (b > 1500) & (a > 1500); gain = (r[m] * p[m]).sum() / (p[m]**2).sum(); cc = np.corrcoef(r[m], p[m])[0, 1]
    r = np.clip(r, *np.percentile(r[m], [1, 99])) * blur(m.astype(F32), 1); kx, kz = np.meshgrid(np.fft.fftfreq(len(xs), 10.) * 2 * np.pi, np.fft.fftfreq(len(zs), 10.) * 2 * np.pi); D = -1j * (kx * u[0] + kz * u[1]); K = np.hypot(kx, kz)
    det = np.clip(np.real(np.fft.ifft2(np.fft.fft2(r / max(gain, .25)) * np.conj(D) / (np.abs(D)**2 + (.35 * K)**2 + .02**2) * (1 - np.exp(-(K / (2 * np.pi / 75))**4)))), -5, 5); say("relief: agreement with the radar", round(float(cc), 2), "gain", round(float(gain), 2)); return stretch(det, (g.zs - zs[0]) / 10, (g.xs - xs[0]) / 10, 3)

def cliffs(g: Grid, H: np.ndarray, wet: np.ndarray) -> np.ndarray:
    """The radar sees a wall as a 45 degree slope. The upper part of every high step becomes an upright limestone wall with buttresses and clefts, the lower part stays scree, as on the photographs."""
    h2 = blur(H, 2)[::4, ::4]; big = lambda a: stretch(blur(a, 5), np.arange(g.h) / 4, np.arange(g.w) / 4); hi, lo = big(maximum_filter(h2, 21)), big(minimum_filter(h2, 21)); rel = hi - lo; gz, gx = np.gradient(blur(H, 3), C); sl = np.hypot(gx, gz)
    f = np.clip((H - lo) / np.maximum(rel, 1), 0, 1); s8 = blur(maximum_filter(sl[::4, ::4], 9), 3); k = ss((stretch(s8, np.arange(g.h) / 4, np.arange(g.w) / 4) - .62) / .28) * ss((rel - 32) / 22) * (1 - wet)
    rib = 1 - np.abs(noise(g, 13, 3)).clip(0, 1.6) / .8; at = .60 + .035 * rib + .03 * noise(g, 34, 4) + .05 * noise(g, 160, 5); wide = .085      # where the wall stands, in parts of the step
    up = ss((f - at) / wide + .5); new = np.where(f < at, f * .93, 1 - (1 - f) * .55); new = f * .86 * (1 - up) + (1 - (1 - f) * .4) * up; return ((new - f) * rel * k).astype(F32), (k * up * (1 - up) * 4).astype(F32)

def shape(g, S, top, H, green, near, SD, P, up, s3, s4, w1, w2, boats) -> tuple[np.ndarray, np.ndarray, list[dict]]:
    """hills, lake beds and natural dams"""
    det = relief(g, S, top, H, green); dry = ss((near - 6) / 30) * (1 - green); gz, gx = np.gradient(blur(H, 5), C); hill = ss((np.hypot(gx, gz) - .10) / .12) * dry; H += det * hill * .8
    add, wall = cliffs(g, H, 1 - ss((near + 2) / 14)); H += add; say("cliffs: share", round(float((wall > .5).mean()), 4), "largest change", round(float(np.abs(add).max()), 1)); del add
    h4 = H[::2, ::2].astype(np.float64); k4 = (blur(hill.astype(F32), 3) * (1 - blur(maximum_filter(wall, 5), 2)).clip(0, 1))[::2, ::2]; b4 = h4.copy(); rng = np.random.default_rng(34); h4 += (blur(rng.standard_normal(h4.shape), 1.2) * 1.6 + blur(rng.standard_normal(h4.shape), 4) * 5) * k4; seed(5); h4 = erode(h4, k4, np.flatnonzero(g.near(200)[::2, ::2]), 26, .016, .24, 4.)
    dd = (h4 - b4).astype(F32); dd -= blur(dd, 7); H += stretch(np.clip(dd, -3.5, 2.5), np.arange(g.h) / 2, np.arange(g.w) / 2, 3) * ss(hill * 1.5); say("gullies"); del h4, b4, k4, dd

    # ---- shores, beds and dams
    shallow = up(np.clip((s3 - 60) / 420, 0, 1) + np.clip((s4 - 30) / 300, 0, 1) * .6); bed = np.zeros(g.shape, F32); dams = []; low0 = H.copy()
    for n, (l, p, sd) in enumerate(zip(LAKES, P, SD)):
        ins = sd < 0; d = -sd[ins]; edge = np.clip(5 + 2.2 * w1[ins] + 3 * w2[ins], 1.5, 14); big = l["deep"] > 6                                                                  # a white ledge just under the water, then the drop
        y = .12 + .07 * np.minimum(d, edge) + (fall_ := np.maximum(0, d - edge)) * (1.35 * ss(fall_ / 7 + .08) if big else .22); y = np.minimum(y, l["deep"] * (.9 + .06 * w2[ins])); sh = ss((blur(shallow * ins, 2)[ins] / np.maximum(blur(ins.astype(F32), 2)[ins], .05) - .3) / .5) * .5; wide = ss((d - 45) / 16); y = np.where(d > 45, y * (1 - wide) + np.minimum(y, .5 + l["deep"] * (1 - ss(sh / .5))**2) * wide, y) if big else y;     # the outline and the picture lie up to 40 m apart: what is bright nearer than that is the shore itself
        full_ = np.zeros(g.shape, F32); full_[ins] = y; y = np.where(d > 1.5, blur(full_, 1.6)[ins] / np.maximum(blur(ins.astype(F32), 1.6)[ins], .05), y)          # no teeth where the ledge breaks off, the water is clear there
        H[ins] = l["y"] - np.maximum(y, .1); bed[ins] = np.maximum(y, .1)
        # where the ground outside falls away the lake is held by a dam it has built itself: a crest just above the water, then an upright wall
        crest = p.buffer(9, join_style="round"); c = np.array(crest.exterior.coords); q, _, _ = dense(c, 2.); tn = np.gradient(q, axis=0); tn /= np.maximum(np.hypot(*tn.T), 1e-6)[:, None]; nr = np.c_[tn[:, 1], -tn[:, 0]]; nr *= np.sign(((q + nr * 3) * nr).sum(1) - (q * nr).sum(1))[:, None]; out_ = np.array([not crest.contains(Point(a)) for a in q + nr * 2]); nr[~out_] *= -1
        toe = np.min([g.at(low0, *(q + nr * r).T) for r in (14, 22, 30)], 0); toe = gaussian_filter1d(toe, 4, mode="wrap"); drop = l["y"] - toe; on = gaussian_filter1d((drop > 2.2).astype(float), 5, mode="wrap") > .5
        for m, lk in enumerate(LAKES):
            if m != n: toe = np.where(g.at(SD[m], *(q + nr * 14).T) < 6, np.maximum(toe, lk["y"] - .6), toe)
        l["crest"] = (q, nr, toe, on)
    allw = np.min(SD, 0)
    for n, (l, sd) in enumerate(zip(LAKES, SD)):
        q, nr, toe, on = l["crest"]; other = np.min([s for m, s in enumerate(SD) if m != n], 0); land = (sd >= 0) & (other >= 0) & (sd < 60)
        D, I = g.reach(q, 60, land); far = D < 60; hold = on[I] & far & land; rim = land & (sd <= 9.) & on[I]; H[rim] = l["y"] + .14 + .10 * np.clip(w1[rim], -1, 1) + .012 * sd[rim]
        under = hold & (sd > 9.); t = toe[I[under]]; k = 1 - ss((sd[under] - 9) / 34); H[under] = np.minimum(H[under], t + np.maximum(0, H[under] - t) * (1 - k)) ; H[under] = np.maximum(H[under], np.minimum(t, l["y"]) - .4 - 60 * ss((sd[under] - 22) / 38))
        shore = land & ~on[I] & (sd < 14); H[shore] = np.maximum(H[shore], l["y"] + .1 + sd[shore] * .05)                                                                       # everywhere else the ground starts at the water
        i = np.flatnonzero(on); parts = np.split(i, np.flatnonzero(np.diff(i) > 1) + 1) if len(i) else []
        if len(parts) > 1 and parts[0][0] == 0 and parts[-1][-1] == len(q) - 1: parts[0] = np.r_[parts.pop(), parts[0]]
        for a in parts:
            if len(a) > 8: dams.append(dict(lake=n, y=l["y"], p=np.round(q[a], 1).ravel().tolist(), t=np.round(toe[a], 1).tolist())); say("dam of", l["n"], len(a) * 2, "m long, wall m", np.percentile(l["y"] - toe[a], [10, 50, 90]).round(1), "middle", q[a].mean(0).round())
    # along the water runs a level terrace of lime, wide where the boats lie, and only behind it the slope begins
    near = np.min(SD, 0); m = (near >= 0) & (near < 60); d = near[m]; X, Z = np.meshgrid(g.xs, g.zs); at = np.min([np.hypot(X[m] - x, Z[m] - z) for x, z in boats] or [d * 0 + 999], 0); at = 1 - ss((at - 25) / 60); lv = np.array([l["y"] for l in LAKES], F32)[np.argmin(SD, 0)[m]]
    wide = np.clip(4.5 + 2 * w1[m] + 2.5 * w2[m], 2, 11) + at * 11; cap = lv + .16 + .1 * np.clip(w1[m], -1, 1) + .04 * np.minimum(d, wide) + np.maximum(0, d - wide) * (2.3 - 1.2 * at); say("terrace: lowered cells", int((H[m] > cap + .1).sum()), "most m", round(float((H[m] - cap).max()), 1)); H[m] = np.minimum(H[m], cap)
    e = np.maximum(np.maximum(836 - X, X - 868), np.maximum(18733. - Z, Z - 18760)); q = (e < 14) & (Z > 18733.5); H[q] = np.minimum(H[q], 415.77 + .9 * np.maximum(0, e[q]))          # the quay before the terrace of src/world/amir/shrine.ts is level
    return H, bed, dams

def main() -> None:
    raw, out = Path(sys.argv[1]), Path(sys.argv[2]); out.mkdir(parents=True, exist_ok=True); g = Grid(TILES); O = Osm(raw / "osm/lakes.osm"); top = Height(raw / "cop"); S = Sentinel(raw / "s2"); say("grid", g.shape, len(TILES), "tiles")
    H = top.grid(g.xs, g.zs); xs, zs = np.arange(g.xs[0], g.xs[-1] + 9, 10.), np.arange(g.zs[0], g.zs[-1] + 9, 10.); up = lambda a, o=1: stretch(a, (g.zs - zs[0]) / 10, (g.xs - xs[0]) / 10, o)
    j2, j3, j4, j8 = S.read(xs, zs, "20200723", "B02 B03 B04 B08"); s2, s3, s4, s8 = S.read(xs, zs, "20200918", "B02 B03 B04 B08"); nd = (j8 - j4) / np.maximum(j8 + j4, 1); green = np.clip(up(ss((nd - .16) / .14)), 0, 1)

    # ---- the lakes: outline from the map, level from the radar, which sees water as a flat plate
    P = [Polygon(O.line(l["way"])).buffer(0) for l in LAKES]; SD = [signed(g, p) for p in P]; near = np.min(SD, 0); water = near < 0
    for l, sd in zip(LAKES, SD): l["y"] = round(float(np.median(H[sd < -12] if (sd < -12).any() else H[sd < 0])), 2); say(l["n"], "level", l["y"], "ha", round((sd < 0).sum() * 4e-4, 1))
    marsh = Polygon(O.line(QANBAR)).buffer(0); swamp = raster(g, [marsh])

    kept = Path("/tmp/amir_ground.npz"); w1, w2 = noise(g, 9, 11), noise(g, 40, 12)          # --kept: take hills, lake beds and dams of the last run
    if "--kept" in sys.argv and kept.exists(): z = np.load(kept); H, bed = z["H"], z["bed"]; dams = json.loads(str(z["dams"]))
    else: H, bed, dams = shape(g, S, top, H, green, near, SD, P, up, s3, s4, w1, w2, [O.at[n] for n, t in O.nodes.items() if t.get("amenity") == "boat_rental"]); np.savez(kept, H=H, bed=bed, dams=json.dumps(dams))
    full = unary_union([p.buffer(26) for p in P]); dam_zone = unary_union([LineString(np.array(d["p"]).reshape(-1, 2)).buffer(20) for d in dams])

    # ---- the outer edge ends on straight lines between the knots of the far ground
    area = g.area; q, _ = side(g); a = np.floor((q - [OX, OZ]) / KNOT); f = (q - [OX, OZ]) / KNOT - a; kx = np.unique(np.r_[a[:, 0], a[:, 0] + 1]); kz = np.unique(np.r_[a[:, 1], a[:, 1] + 1]); F = np.array([[v for v in top.grid(np.array([x * KNOT + OX, x * KNOT + OX + 1]), kz * KNOT + OZ, 1)[:, 0]] for x in kx]).T
    n = lambda e, d: F[np.searchsorted(kz, a[:, 1] + d), np.searchsorted(kx, a[:, 0] + e)]; line = (n(0, 0) * (1 - f[:, 0]) + n(1, 0) * f[:, 0]) * (1 - f[:, 1]) + (n(0, 1) * (1 - f[:, 0]) + n(1, 1) * f[:, 0]) * f[:, 1]
    do = g.reach(q, 154, None, False)[0]; w = 1 - ss(do / 150); m = w > 0; f_, p_ = g.points(m); H.ravel()[f_] += (spread(p_, do.ravel()[f_].astype(float), q, line - g.at(H, *q.T)) * w.ravel()[f_]).astype(F32); say("outer edge")

    # ---- streams and the river
    RV = []; lakes_and = unary_union([p.buffer(9.5) for p in P] + [dam_zone])
    for w_, (nd_, t) in O.ways.items():
        if t.get("waterway") not in ("stream", "river") or t.get("intermittent") or t.get("tunnel") or len(nd_) < 2: continue
        for v in valley_segs(LineString(O.line(w_)).intersection(area.buffer(-3)).difference(lakes_and)):
            if v.length > 60: RV.append([5. if t["waterway"] == "river" else 3., dense(np.array(v.coords), 6.)[0]])
    Hs = blur(H, 3); rivers, Q = [], []
    for wd, p in RV:
        y = gaussian_filter1d(g.at(Hs, *p.T), 4, mode="nearest"); p, y = (p[::-1], y[::-1]) if y[-1] > y[0] else (p, y); y = np.minimum.accumulate(valley_fall(y, np.ones(len(y)))) - .55; rivers.append(dict(w=wd, p=np.round(p, 2).ravel().tolist(), y=np.round(y, 2).tolist())); c, u, v = dense(p, 1.5); Q.append(np.c_[c, np.interp(u, v, y), np.full(len(c), wd / 2)])
    Q = np.concatenate(Q); rv, I = g.reach(Q[:, :2], 26, near >= 0); m = rv < 24; lv, hw = Q[I[m], 2], Q[I[m], 3]; e = rv[m] - hw; bank = np.where(e < 0, lv - .5 * (1 - (rv[m] / hw)**2) - .02, lv + .1 + e * .35); H[m] = np.where(e < 0, bank, np.minimum(H[m], bank + np.maximum(0, H[m] - bank) * ss(e / 16))); say("streams", len(rivers))

    # ---- roads
    use: dict[str, int] = {}; W_ = {w_: v for w_, v in O.ways.items() if v[1].get("highway") in WID and len(v[0]) > 1 and any(area.contains(Point(O.at[n])) for n in v[0])}
    for nd_, _ in W_.values():
        for n in nd_: use[n] = use.get(n, 0) + 1
        for n in (nd_[0], nd_[-1]): use[n] += 1
    R, nodes, nid = [], [], {}; inside = area.buffer(-3, join_style="mitre")
    def node(x: float, z: float) -> int:
        k = (round(x), round(z))
        if k not in nid: nid[k] = len(nodes); nodes.append([round(x, 2), 0., round(z, 2)])
        return nid[k]
    for w_, (nd_, t) in W_.items():
        c = t["highway"]; wd = float(t["width"]) if t.get("width", "").replace(".", "").isdigit() else WID[c]; cut = [0, *[i for i in range(1, len(nd_) - 1) if use[nd_[i]] > 1], len(nd_) - 1]
        for a, b in zip(cut, cut[1:]):
            for v in valley_segs(LineString([O.at[n] for n in nd_[a:b + 1]]).intersection(inside)):
                if v.length < 6: continue
                p = dense(np.array(v.coords), 5.)[0]; R.append(dict(cls=c, w=wd, paved=t.get("surface") == "asphalt", oneway=False, name=t.get("name", ""), a=node(*p[0]), b=node(*p[-1]), q=p, **({"d": t["name"]} if t.get("name") else {}), **({"s": t["surface"]} if t.get("surface") in ("asphalt", "gravel", "dirt") else {})))
    HR, H5 = blur(H, 3), blur(H, 6); pts = []
    for n in nodes: n[1] = round(float(g.at(H5, n[0], n[2])[0]), 2)
    steep = []
    for r in R:
        q, u, v = dense(r["q"], 2.); y = smooth(g.at(HR, *q.T), 14 if r["w"] >= 4.5 else 4) if len(q) > 40 else g.at(HR, *q.T); e0, e1 = 1 - ss(u / min(30, u[-1])), 1 - ss((u[-1] - u) / min(30, u[-1])); y = y + (nodes[r["a"]][1] - y[0]) * e0 + (nodes[r["b"]][1] - y[-1]) * e1; pts.append(np.c_[q, y, np.full(len(q), r["w"] / 2)]); r["y"] = np.interp(v, u, y); steep.append((float(np.abs(np.diff(y) / 2).max()) if len(y) > 1 else 0., r["cls"]))
    say("roads", len(R), "steepest of the wide ones", sorted([s for s in steep if s[1] in ("tertiary", "unclassified")])[-3:])
    Z = np.concatenate(pts); rd, _ = g.reach(Z[:, :2], 26, None); m = np.flatnonzero((rd < 24) & (near > 1)); D, I = cKDTree(Z[:, :2]).query(np.c_[g.xs[m % g.w], g.zs[m // g.w]], k=8, distance_upper_bound=26, workers=4); ok = np.isfinite(D); I = np.where(ok, I, 0); hw = Z[I, 3]; ed = np.where(ok, D - hw, 99); wg = np.where(ok, hw / (np.maximum(ed, 0) + .35)**3, 0); yy = (wg * Z[I, 2]).sum(1) / np.maximum(wg.sum(1), 1e-9); e = ed.min(1)
    h0 = H.ravel()[m]; soft = np.clip(3 + np.abs(yy - h0) * 2.2, 3, 20); w = (1 - ss((e - 1.2) / soft)) * np.where(hw[:, 0] < 1.4, .6, 1); H.ravel()[m] = h0 * (1 - w) + yy * w; road = np.zeros(g.shape, F32); road.ravel()[m] = np.clip(.5 - e, 0, 1) if False else 1 - ss((e + .6) / 1.8); redge = np.full(g.shape, 99., F32); redge.ravel()[m] = e

    # ---- houses
    RB = unary_union([LineString(r["q"]).buffer(r["w"] / 2 + .8) for r in R] + [LineString(np.array(r["p"]).reshape(-1, 2)).buffer(r["w"] / 2 + 2) for r in rivers] + [p.buffer(3) for p in P] + [LineString(np.array(d["p"]).reshape(-1, 2)).buffer(6) for d in dams]); B, yurts, taken, lots = [], [], [], []
    for w_, (nd_, t) in sorted(O.ways.items()):
        b = t.get("building")
        if not b or len(nd_) < 4 or nd_[0] != nd_[-1]: continue
        p = solid(O.line(w_))
        if p.area < 7 or not inside.contains(p): continue
        c = p.centroid
        if b == "ger": yurts.append(dict(k="yurt", x=round(c.x, 1), z=round(c.y, 1), n="")); continue
        p = square(p)
        if p.intersects(RB): p = max(getattr(p.difference(RB), "geoms", [p.difference(RB)]), key=lambda v: v.area)
        if p.geom_type != "Polygon" or p.area < 8 or any(p.intersects(o) for o in taken if o.distance(c) < 40): continue
        s = zlib.crc32(w_.encode()) / 2**32; k, kc, h = ("mosque", "mosque", 5.) if t.get("amenity") == "place_of_worship" else ("civic", "school", 3.8) if b == "school" or t.get("amenity") == "school" else ("mud", "ruin", 1.6 + s) if b == "ruins" else ("civic", "hotel", 3.8) if t.get("tourism") else ("mud", "shed", 2.3 + s * .4) if p.area < 20 else ("mud", "compound", 3.3 + s * .8) if p.area > 170 else ("mud", "house", 3. + s * .8)
        v = np.array((p if not p.exterior.is_ccw else Polygon(p.exterior.coords[::-1])).exterior.coords)[:-1]; y = g.at(H, *v.T)
        if np.ptp(y) > 6: continue
        taken.append(p); lots.append((p, v, y, dict(k=k, h=round(h, 1), p=np.round(v, 2).ravel().tolist(), s=round(s, 4), n="", c=kc)))
    # a house on a steep slope stands on a shelf dug into it, not on a wall: level under the house, then slopes as steep as loose ground holds
    cut = 0
    for p, v, y, b in lots:
        if np.ptp(y) < 2: continue
        x0, z0, x1, z1 = p.buffer(16).bounds; i0, i1, j0, j1 = (int(np.clip(q, 0, n)) for q, n in (((z0 - g.zs[0]) / C, g.h), ((z1 - g.zs[0]) / C + 1, g.h), ((x0 - g.xs[0]) / C, g.w), ((x1 - g.xs[0]) / C + 1, g.w))); s = (slice(i0, i1), slice(j0, j1)); X, Z = np.meshgrid(g.xs[s[1]], g.zs[s[0]])
        e = np.maximum(0, away(p, dots(X, Z)) - 2.4); lv = float(y.min()) + .25 * float(np.ptp(y)); ok = (near[s] > 6) & (redge[s] > .5) & (e < 13); H[s] = np.where(ok, np.clip(H[s], lv - .75 * e, lv + 1.5 * e), H[s]); cut += 1
    for p, v, _, b in lots:
        if b["k"] == "mosque": continue          # src/world/amir/shrine.ts builds it on its shelf
        y = g.at(H, *v.T); B.append(dict(b, y=round(max(float(y.mean()), float(y.max()) - b["h"] * .5), 2), lo=round(float(y.min()), 2)))
    say("shelves for houses on slopes", cut)
    say("houses", len(B), "yurts", len(yurts)); hs = raster(g, taken); hd = edt(~hs).astype(F32) * C; urban = np.clip(blur(hs.astype(F32), 9) * 3.2, 0, 1)

    # ---- fields, meadows and their plots
    gz, gx = np.gradient(blur(H, 4), C); flat = np.hypot(gx, gz) < .2; veg = blur(green, 2); farm = (veg > .42) & flat & (near > 12) & (rv > 3) & (redge > 1.2) & (hd > 2.5); wild = farm & (maximum_filter(swamp, 9) | (near < 70) | ((g.xs > 1600) & (g.xs < 2650))[None] & ((g.zs > 17000) & (g.zs < 17850))[:, None]);          # meadows and marsh, no fields: on the shores and between the upper lakes
    land = farm & ~wild; ns = up((s8 - s4) / np.maximum(s8 + s4, 1)); late, early = blur(ns, 3), blur(up(nd), 3)
    crop = np.where(late > .34, 1, np.where(early - late > .16, 2, 3)); lab = np.zeros(g.shape, np.int64); n0 = 0; new_ = [0]
    held = Path("/tmp/amir_plots.npz")
    if ("--kept" in sys.argv or "--plots" in sys.argv) and held.exists(): z = np.load(held); lab, new_ = z["lab"] * land, z["new"].tolist(); n0 = len(new_) - 1
    else:
        N = 1024
        for r0 in range(0, g.h, N):                      # plots are cut in squares of 2 km
            for c0 in range(0, g.w, N):
                s = (slice(r0, r0 + N), slice(c0, c0 + N)); q = np.zeros((N, N), bool); sub = land[s]; q[:sub.shape[0], :sub.shape[1]] = sub
                if q.sum() < 200: continue
                pad = lambda a, v=0: np.pad(a, ((0, N - a.shape[0]), (0, N - a.shape[1])), constant_values=v); cr = pad(crop[s]); l_, k_, _ = cut_plots(q, ~q, cr, cr * 40, pad(H[s])); l_ = l_[:sub.shape[0], :sub.shape[1]]; lab[s] = np.where(l_ > 0, l_ + n0, 0); new_ += k_[1:].tolist(); n0 = len(new_) - 1
        np.savez(held, lab=lab, new=new_)
    lab[wild & (lab == 0)] = n0 + 1; new_.append(3); new_ = np.array(new_); edge = edges(np.pad(np.where(lab > 0, lab, -1), ((0, g.w - g.h), (0, 0)), constant_values=-1))[:g.h]; field = np.clip(blur((lab > 0).astype(F32), .8) * 1.15, 0, 1) * (1 - road); crop_ = np.where(lab > 0, new_[lab], 0)
    f_ = lab.ravel(); n = len(new_); cnt = np.maximum(np.bincount(f_, minlength=n), 1); ZZ, XX = np.divmod(np.arange(f_.size), g.w); mean = lambda a: np.bincount(f_, a.astype(float), n) / cnt; mx, mz = mean(XX), mean(ZZ); sx, sz, sxz = mean(XX * XX) - mx**2, mean(ZZ * ZZ) - mz**2, mean(XX * ZZ) - mx * mz; th = .5 * np.arctan2(2 * sxz, sx - sz) % np.pi; rn = chance(mx, mz, 3); kind = np.where((new_ == 3) & (rn < .45), 6, np.where((new_ == 2) & (rn < .3), 8, new_)); kind[-1] = 3; kind[0] = 0
    say("plots", n - 2, "share of the ground", round(float((lab > 0).mean()), 4), "crops", np.bincount(new_, minlength=5))

    # ---- the colour from above, with the sunlight taken out; the lake beds are white where they are shallow
    col = np.stack([.5 * (up(a) + up(b)) for a, b in ((j4, s4), (j3, s3), (j2, s2))], -1); Hb = blur(H, 6); gz, gx = np.gradient(Hb, C); el, az = math.radians(61), math.radians(141); cosi = (math.sin(el) + math.cos(el) * (-gx * math.sin(az) + gz * math.cos(az))) / np.sqrt(1 + gx**2 + gz**2) / math.sin(el); col /= np.clip(cosi, .55, 1.45)[..., None]**.7
    white = np.array([3900., 3750., 3300.]); mud = np.array([1500., 1900., 1750.]); wb = ss(bed / 5)[..., None]; col = np.where((near < 4)[..., None], (white * (1 + .07 * w1[..., None] + .08 * w2[..., None])) * (1 - wb) + mud * wb, col); rim = (near < 9.5) & (near >= 4); col[rim] = col[rim] * .5 + white * .42
    lum = col.mean(-1, keepdims=True); col = np.clip((lum + (col - lum) * 1.12) / 10000 * 1.49, 0, 1); col = np.where(col < .0031, col * 12.92, 1.055 * col**(1 / 2.4) - .055); say("colour", (col.mean((0, 1)) * 255).round())

    # ---- trees and willow bushes that the 1 m canopy map has
    T_ = []
    with rasterio.open(raw / "chm/123013133.tif") as r:
        t = r.transform; mer = lambda x, z: ((np.radians(ll(x, z)[1]) * 6378137 - t.c) / t.a - .5, (6378137 * np.arcsinh(np.tan(np.radians(ll(x, z)[0]))) - t.f) / t.e - .5)
        for i, k in g.tiles:
            x0, z0 = -HALF + T * i, -HALF + T * k; x, z = x0 + np.arange(-8, T + 8), z0 + np.arange(-8, T + 8); c_, r_ = mer(x, z); r0, c0 = int(r_.min()) - 3, int(c_.min()) - 3; a = r.read(1, window=((r0, int(r_.max()) + 4), (c0, int(c_.max()) + 4)), boundless=True, fill_value=0).astype(F32); a = map_coordinates(a, np.meshgrid(r_ - r0, c_ - c0, indexing="ij"), order=1); X, Y = np.meshgrid(x, z); v = a + (chance(X, Y, 1) * .02).astype(F32)
            for lo, hi, rad in ((1.2, 5, 3), (5, 30, 5)): m = (maximum_filter(v, rad) == v) & (a >= lo) & (a < hi); T_.append(np.c_[X[m] + .4 * (chance(X[m], Y[m], 5) - .5), Y[m] + .4 * (chance(X[m], Y[m], 6) - .5), a[m]])
    T_ = np.concatenate(T_); x, z = T_[:, 0], T_[:, 1]; got = lambda a: g.at(a.astype(F32), x, z); ok = (got(near) > .8) & (got(redge) > 1.) & (got(hd) > 1.6) & (got(rv) > 1.6) & (got(blur(green, 3)) > .12) & np.array([inside.contains(Point(p)) for p in T_[:, :2]]); T_ = T_[ok]; o = np.argsort(-T_[:, 2], kind="stable"); T_ = T_[o]; tr_, keep = cKDTree(T_[:, :2]), np.ones(len(T_), bool)
    for n, near_ in enumerate(tr_.query_ball_point(T_[:, :2], 2.4)):
        if keep[n]: keep[[q for q in near_ if q > n]] = False
    T_ = T_[keep]; h = T_[:, 2] * 1.12 + .6; kd = np.where((h > 7) & (chance(T_[:, 0], T_[:, 1], 12) < .7), 0, np.where(h < 5.5, 3, 1)); tr = np.c_[T_[:, :2], kd, np.where(kd == 0, np.clip(h / 15.3, .42, 1.45), np.where(kd == 3, np.clip(h / 3.1, .5, 1.75), np.clip(h / 7.4, .28, 1.5))), chance(T_[:, 0], T_[:, 1], 11), h]; say("trees", len(tr), "poplars", int((kd == 0).sum()))

    # ---- waterfalls: where the map has them, over the nearest dam
    falls = []; W0 = [np.array(O.at[n]) for n, t in O.nodes.items() if t.get("waterway") == "waterfall"] + [O.line(w_).mean(0) for w_, (nd_, t) in O.ways.items() if t.get("waterway") == "waterfall"]; names_ = {n: t.get("name") for n, t in O.nodes.items() if t.get("waterway") == "waterfall"}
    for v in W0:
        d = [(float(np.hypot(*(np.array(e["p"]).reshape(-1, 2) - v).T).min()), j) for j, e in enumerate(dams)]; d, j = min(d)
        if d < 60: falls.append(dict(dam=j, at=int(np.hypot(*(np.array(dams[j]["p"]).reshape(-1, 2) - v).T).argmin()), w=14))
        say("waterfall", v.round(), "to the dam", round(d))
    # willow bushes stand in clumps along the crests, as the photos show; the open data has no single ones, so their exact spots are a guess
    bush = []
    for j, e in enumerate(dams):
        q = np.array(e["p"]).reshape(-1, 2); t = np.gradient(q, axis=0); t /= np.maximum(np.hypot(*t.T), 1e-6)[:, None]; nr = np.c_[t[:, 1], -t[:, 0]]; m = np.arange(len(q)); rnd = lambda k: chance(q[:, 0], q[:, 1], k); nr *= np.where(g.at(near, *(q + nr * 4).T) < g.at(near, *(q - nr * 4).T), 1, -1)[:, None]
        free = np.min([np.abs(m - f["at"]) for f in falls if f["dam"] == j] or [m + 99], 0) > 5; clump = np.sin(m * .21 + j) + np.sin(m * .083 + 2 * j)          # belts two or three bushes deep, with gaps to walk through
        for row in range(3): on = (clump + 1.6 * (rnd(41 + 10 * row) - .5) > (-.75, -.35, .35)[row]) & (rnd(42 + 10 * row) < .8) & free; v = (q + nr * (1.2 + 2.1 * row + 1.6 * rnd(43 + 10 * row))[:, None])[on]; h = (1.8 + 2.9 * rnd(44 + 10 * row)**1.6)[on]; bush.append(np.c_[v, np.full(len(v), 3.), h / 3.1, rnd(45 + 10 * row)[on], h])
    bush = np.concatenate(bush); tr = np.concatenate([tr, bush]); say("willow bushes on the dams", len(bush))

    # how far the ground stands out in front of a dam at a tenth, three, five, seven and nine tenths of its height, in decimetres: the wall in the game has to cover that
    for e in dams:
        q = np.array(e["p"]).reshape(-1, 2); t_ = np.gradient(q, axis=0); t_ /= np.maximum(np.hypot(*t_.T), 1e-6)[:, None]; nr = np.c_[t_[:, 1], -t_[:, 0]]; nr *= np.where(g.at(near, *(q + nr * 4).T) < g.at(near, *(q - nr * 4).T), -1, 1)[:, None]; foot = np.array(e["t"]); outs = np.arange(0, 6.01, .1)
        hh = np.stack([g.at(H, *(q + nr * f).T) for f in outs]); need = np.stack([outs[np.argmax(np.vstack([hh, np.full(len(q), -1e9)]) < foot + (e["y"] - foot) * v, 0).clip(0, len(outs) - 1)] for v in (.1, .3, .5, .7, .9)], 1); need = np.max([np.roll(need, s, 0) for s in (-2, -1, 0, 1, 2)], 0); e["o"] = np.rint(need * 10).astype(int).ravel().tolist()
        say("ground in front of the crest, m", need.mean(0).round(1), "most", need.max(0))

    # ---- files
    q8 = lambda a: np.clip(np.rint(a * 255), 0, 255).astype(np.uint8); cm = np.rint(H.astype(np.float64) * 100).astype(np.int64); wet = np.where(rv < 90, 1 - ss((rv - 1.2) / 3.5), 0) * (near >= 0)
    W = dict(field=q8(field), road=q8(road), wet=q8(wet), crop=(crop_ * 40).astype(np.uint8), edge=np.clip(np.where(lab > 0, edge, 0) / 6 * 255, 0, 255).astype(np.uint8), urban=q8(urban), kind=kind[lab].astype(np.uint8), dir=(th / np.pi * 255).astype(int)[lab].astype(np.uint8), rnd=(rn * 255).astype(np.uint8)[lab], color=q8(col))
    cen = np.array([Polygon(np.array(b["p"]).reshape(-1, 2)).centroid.coords[0] for b in B]); where = np.floor((cen + HALF) / T).astype(int); reach = np.array([[min(b["p"][::2]), min(b["p"][1::2]), max(b["p"][::2]), max(b["p"][1::2])] for b in B]); done = {}
    for f in out.glob("*_*.bin"): f.unlink()
    for t in g.tiles: b, head, low = valley.pack(g, t, cm, W, tr, B, where, reach); valley.put(out / f"{t[0]}_{t[1]}.bin", b); done[t] = (head, low)
    valley.put(out / "light.bin", valley.light(g, done, cm, B, where)); say("tiles MB", round(sum(f.stat().st_size for f in out.glob("*.bin")) / 1e6, 1))
    # depth of the water every 4 m, as the square root, and the ring where wading ends
    dp = np.sqrt(np.clip(bed / 36, 0, 1))[int(PADC):-int(PADC) or None:2, int(PADC):-int(PADC) or None:2]; Image.fromarray(q8(dp)).save(out / "depth.png", optimize=True); lakes = []
    # what the water mirrors: heights from 370 m up in steps of 1.6 m, and colours, both every 12 m over the same square
    s = tuple(slice(int(PADC) + 3, int(PADC) + int(T * n / C), 6) for n in (6, 9)); Image.fromarray(np.clip(np.rint((blur(H, 2)[s] - 370) / 1.6), 0, 255).astype(np.uint8)).save(out / "mirror_h.png", optimize=True); Image.fromarray(q8(np.stack([blur(col[..., c], 2)[s] for c in range(3)], -1))).save(out / "mirror.webp", quality=80)
    for l, p in zip(LAKES, P): lakes.append(dict(n=l["n"], d=l["d"], y=l["y"], p=np.round(np.array(p.buffer(2.5).simplify(.4).exterior.coords)[:-1], 1).ravel().tolist(), shore=np.round(np.array(max(getattr(q := p.buffer(-4.5 if p.area > 1e5 else -6.5), "geoms", [q]), key=lambda v: v.area).simplify(.3).exterior.coords)[:-1], 1).ravel().tolist()))
    pt = lambda n: O.at[n]; places = [dict(n=l["n"], d=l["d"], x=round(p.representative_point().x), z=round(p.representative_point().y), t={"natural": "water"}, src="osm:way/" + l["way"] + "; iranicaonline.org Band-e Amir") for l, p in zip(LAKES, P)] + [dict(n="Band-e Qanbar", d="بند قنبر", x=round(marsh.representative_point().x), z=round(marsh.representative_point().y), t={"natural": "wetland"}, src="osm:way/" + QANBAR + "; iranicaonline.org Band-e Amir")]
    points = yurts + [dict(k=t.get("tourism") or t.get("amenity") or t.get("natural"), x=round(O.at[n][0], 1), z=round(O.at[n][1], 1), n=t.get("name:en") or t.get("name") or "") for n, t in O.nodes.items() if (t.get("tourism") == "viewpoint" or t.get("amenity") in ("boat_rental", "bus_station") or t.get("natural") in ("spring", "stone") or t.get("tourism") == "camp_site") and area.contains(Point(O.at[n]))]
    J = dict(tiles=[done[t][0] for t in g.tiles], nodes=nodes, roads=[{**{k: v for k, v in r.items() if k not in ("q", "y")}, "p": np.round(np.c_[r["q"][:, 0], r["y"], r["q"][:, 1]], 2).ravel().tolist()} for r in R], rivers=rivers, bridges=[], points=points, walls=[], places=places, lakes=lakes, dams=dams, falls=falls, depth=dict(x=-HALF, z=float(-HALF + T * 16), w=T * 9, h=T * 6, max=36.)); (out / "amir.json").write_text(json.dumps(J, ensure_ascii=False, separators=(",", ":"))); say("amir.json kB", (out / "amir.json").stat().st_size // 1000)
    far(out, raw, top); np.savez_compressed("/tmp/amir_stage.npz", H=H, bed=bed, col=q8(col))

def far(out: Path, raw: Path, top: Height) -> None:
    """hills to 25 km: heights every 50 m, and their colour"""
    v = (np.arange(FARN) - FARN // 2) * FARC; h = blur(top.grid(v + OX, v + OZ, 1), .8); lo, hi = float(h.min()), float(h.max()); q = np.rint((h - lo) / (hi - lo) * 65535).astype("<u2").astype(np.int64); p = np.zeros((FARN + 1, FARN + 1), np.int64); p[1:, 1:] = q; r = ((p[1:, 1:] - p[1:, :-1] - p[:-1, 1:] + p[:-1, :-1]) % 65536).astype("<u2")
    (out / "far.bin").write_bytes(zlib.compress(struct.pack("<ff", lo, hi) + (r & 255).astype(np.uint8).tobytes() + (r >> 8).astype(np.uint8).tobytes(), 9)); t = Transformer.from_crs(4326, 32642, always_xy=True); X, Z = np.meshgrid(v + OX, v + OZ); la, lo_ = ll(X, Z); e, n = t.transform(lo_, la); c = []
    for b in ("B04", "B03", "B02"):
        with rasterio.open(raw / f"s2/wide20200723_{b}.tif") as s: a = s.transform; c.append(map_coordinates(s.read(1).astype(F32), [(n - a.f) / a.e - .5, (e - a.c) / a.a - .5], order=1, mode="nearest"))
    c = np.stack(c, -1); l = c.mean(-1, keepdims=True); c = np.clip((l + (c - l) * 1.12) / 10000 * 1.49, 0, 1); c = np.where(c < .0031, c * 12.92, 1.055 * c**(1 / 2.4) - .055); Image.fromarray((c * 255).astype(np.uint8)).save(out / "far.webp", quality=84, method=6); say("far kB", (out / "far.bin").stat().st_size // 1000, (out / "far.webp").stat().st_size // 1000)

if __name__ == "__main__": main()
