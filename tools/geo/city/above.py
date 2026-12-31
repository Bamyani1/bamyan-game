# What Sentinel-2 saw of a city through one year (sky.py): fields with their crops, gardens and lawns, and the colour of the open ground in the months of the json (above.colour).
# The rules and numbers of valley_cover.py, without a town beside it. The dates of sowing and harvest are those of the warm lowlands and of Kabul, not of Bamyan.
import math, warnings
from pathlib import Path
import numpy as np, shapely
from PIL import Image
from rasterio.warp import transform
from scipy.ndimage import distance_transform_edt, map_coordinates, maximum_filter
from cover3 import GAIN, SAT
from valley_cover import Soft, chunks, edt_near, flood, line_distance, plot_look, recut, whole
from valley_houses import raster
from valley_lib import C, F32, blur, each, say, ss, stretch, strips, tilt
from frame import Frame
from lines import rows

LAWN = ("park", "grass", "garden", "cemetery", "pitch", "stadium", "village_green", "school", "university", "hospital", "religious")
FAR_TONE = np.array([.5, .5, .45], F32)      # light of far_color.jpg against macro.jpg in Bamyan: the two are drawn by different shaders
u8 = lambda a: np.clip(a * 255, 0, 255).astype(np.uint8)
def srgb(o: np.ndarray) -> np.ndarray: return np.where(o < .0031, o * 12.92, 1.055 * np.maximum(o, 1e-6)**(1 / 2.4) - .055)

class Year:
    """the pictures of one year; a cell under a cloud takes the days before and after"""
    def __init__(self, g: Frame, raw: Path) -> None:
        S = np.load(raw / "s2.npz"); self.colour = g.city["above"]["colour"]; self.months = np.array([int(str(d)[5:7]) for d in S["days"]]); bad = maximum_filter(np.isin(S["scl"], [0, 1, 3, 8, 9, 10]), (1, 5, 5)) | (S["red"] == 0); self.bad = bad; self.S = {b: S[b].astype(F32) for b in ("red", "green", "blue", "nir")}
        r, n = self.S["red"], self.S["nir"]; v = np.where(bad, np.nan, (n - r) / np.maximum(n + r, 1)); t = np.arange(len(v)); gap = np.isnan(v)
        for d in t[gap.any((1, 2))]:
            near = sorted(set(t) - {d}, key=lambda q: abs(q - d))[:6]; m = gap[d]; fill = np.full(m.sum(), np.nan, F32)
            for q in near: w = v[q][m]; fill = np.where(np.isnan(fill) & ~gap[q][m], w, fill)
            v[d][m] = np.nan_to_num(fill)
        self.green = v; w, n = S["grid"]; a, b = np.arange(g.xs[0] - 200, g.xs[-1] + 401, 200.), np.arange(g.zs[0] - 200, g.zs[-1] + 401, 200.); A, B = np.meshgrid(a, b); lo, la = g.lonlat(A.ravel(), B.ravel()); e, no = (np.array(q).reshape(A.shape) for q in transform("EPSG:4326", str(S["zone"]), lo, la))
        r, c = (g.zs - b[0]) / 200, (g.xs - a[0]) / 200; self.rc = stretch((n - no) / 10 - .5, r, c), stretch((e - w) / 10 - .5, r, c)
    def up(self, a: np.ndarray, order: int = 1) -> np.ndarray:
        """a 10 m picture on the 2 m grid"""
        out = np.empty(self.rc[0].shape, F32)
        for s in strips(len(out)): map_coordinates(a, (self.rc[0][s], self.rc[1][s]), order=order, mode="nearest", output=out[s])
        return out
    def of(self, *months: int) -> np.ndarray: return self.green[np.isin(self.months, months)]
    def ground(self, band: str) -> np.ndarray:
        """the middle of the clear days of the chosen months, or of the whole year where those had none"""
        a, m = np.where(self.bad, np.nan, self.S[band]), np.isin(self.months, self.colour)
        with warnings.catch_warnings(): warnings.simplefilter("ignore", RuntimeWarning); v, w = np.nanmedian(a[m], 0), np.nanmedian(a, 0)
        v = np.where(np.isnan(v), w, v); return np.where(np.isnan(v), np.nanmedian(v), v).astype(F32)

def crops(y: Year, low_trees: np.ndarray, lawn: np.ndarray) -> np.ndarray:
    """1 crop of the summer in rows, 2 wheat, 3 clover and grass, 4 fallow, 5 orchard, for every cell"""
    a, ju, d, hi = y.of(3, 4, 5).max(0), np.median(y.of(6, 7), 0), y.of(8, 9).max(0), np.sort(y.green, 0)[-2]; c = np.full(a.shape, 3, F32); c[(a < .5) & (d > .42) & (d > a + .12)] = 1; c[(a > .36) & (ju < a - .2) & (ju < .42)] = 2; c[hi < .34] = 4
    out = y.up(c, 0).round().astype(np.int32); out[low_trees > .16] = 5; out[lawn] = 3; return out

def cover(g: Frame, raw: Path, H: np.ndarray, R: list[dict], W: list[dict], ring: list[np.ndarray], built: np.ndarray, by_hand: list[dict], top_field: float = np.inf) -> dict[str, np.ndarray]:
    """field, road, wet, crop, edge, urban, kind, dir, rnd and colour of the ground on the 2 m grid; top_field: no water reaches higher, what is green there in spring is no field"""
    y = Year(g, raw); every = np.ones(g.shape, bool); rd = line_distance(g, [(r["w"] / 2, r["q"]) for r in R], 14, every); rv = line_distance(g, [(r["w"] / 2, r["p"]) for r in W], 16, every); im = raster(g, ring, 2); hd = edt_near(im); pad = im[::2, ::2] > 0; del im
    tree = g.picture(raw / "canopy.tif", g.xs, g.zs); low = blur(((tree > 1.8) & (tree < 6.5)).astype(F32), 5); wood = blur(tree, .7) > 2.6; top = y.up(np.sort(y.green, 0)[-3], 3); Hb = blur(H, 2.5); slope = np.empty(g.shape, F32)
    for r in strips(g.h): slope[r] = np.hypot(*tilt(Hb, r, C))
    L = [q for q in g.shapes([t for _, t, c in rows(raw / "land_use.parquet", "id, g, class", "g LIKE '%POLYGON%'") if c in LAWN])]; lawn = raster(g, [np.array(p.exterior.coords) for q in L for p in getattr(q, "geoms", [q]) if p.geom_type == "Polygon"]) > 0 if L else np.zeros(g.shape, bool)
    can = (blur(top, 1) > .3) & (rd > .4) & (rv > .8) & ~pad & (slope < .385) & (H < top_field) & (raster(g, [np.array(p["q"].exterior.coords) for p in by_hand]) == 0); whole(can, slope); crop = crops(y, low, lawn); july = y.up(sum(y.ground(b) for b in ("red", "green", "blue")) / 3); tone = np.zeros(g.shape, np.int32)
    for k in range(1, 6):
        m = can & (crop == k)
        if m.any(): tone[m] = np.clip(np.rint((july[m] - np.median(july[m])) / max(july[m].std(), 1) * 8), -12, 12)
    share = np.bincount(crop[can], minlength=6) / max(1, can.sum()); say("green ground", round(float(can.mean()), 3), "of it summer crop %.2f wheat %.2f clover and grass %.2f fallow %.2f orchard %.2f" % tuple(share[1:]))
    n = 126; kind = np.repeat(np.arange(6), 25)[24:]; shade = np.tile(np.arange(-12, 13), 6)[24:]; kind[0] = shade[0] = 0      # a number for each crop with each tone, 0 for none
    lab = np.where(can, (crop - 1) * 25 + tone + 13, 0).astype(np.int32); red = np.r_[0, kind[1:n] * 40 + shade[1:n]].astype(np.uint8); own = can & (crop != 5) & ~lawn
    if own.sum() > 250: lab, red = recut(lab, kind[:n].astype(np.uint8), red, own, H, g)
    cr = red[lab]; cr[can & wood] = 200; n = len(red)
    edge = np.empty(g.shape, np.uint8); mix = np.where(can, np.where(wood, n + 5, np.where(lawn | (cr // 40 == 5), n + 6, lab)), -1).astype(np.int32)
    for a, b, c in chunks(g.h, 200, 24): q = np.repeat(np.repeat(mix[a], 2, 0), 2, 1)[:-1, :-1]; bd = np.zeros(q.shape, bool); bd[:, 1:] |= q[:, 1:] != q[:, :-1]; bd[1:] |= q[1:] != q[:-1]; edge[c] = u8(np.clip(blur(np.minimum(distance_transform_edt(~bd), 40).astype(F32), 1.)[::2, ::2] - .45, 0, 6)[b] / 6)
    field = each(lambda a, rd, rv, hd, s: np.clip(a * 2 - .5, 0, 1) * np.clip(rd / 1.8, 0, 1) * np.clip((rv - .5) / 3, 0, 1) * np.clip((hd - 1.2) / 1.5, 0, 1) * (1 - ss((s - .33) / .07)), blur(can.astype(F32), .8), rd, rv, hd, slope)
    out = dict(field=each(u8, field, kind=np.uint8), road=each(lambda a: u8(1 - (a - .3) / 2.2), rd, kind=np.uint8), wet=each(lambda a: u8(1 - a / 5), rv, kind=np.uint8), crop=cr.astype(np.uint8), edge=edge, urban=each(u8, np.clip(built * 3.2, 0, 1), kind=np.uint8))
    pid, S = flood(out["field"], out["crop"], out["edge"], out["urban"], 2**30); S = list(S); look = plot_look(S, g.x0 / C, g.z0 / C); say("plots", len(S), "field share", round(float((field > .5).mean()), 3))
    for j, k in enumerate(("kind", "dir", "rnd")): out[k] = look[:, j][pid]
    out["kind"] = np.where(pid > 0, out["kind"], np.floor(cr / 40 + .5)).astype(np.uint8); out["color"] = colour(g, y, H, top, rd, hd, rv); return out

def colour(g: Frame, y: Year, H: np.ndarray, top: np.ndarray, rd: np.ndarray, hd: np.ndarray, rv: np.ndarray) -> np.ndarray:
    """light of open ground without the light on the slopes; plants, roads and roofs are filled from around, but never with marble or a tin roof: what is much brighter than its surroundings colours only its own place"""
    sun = np.radians([64., 125.]); Hb = blur(H, 4); wide = [4, 14, 50, 160]; open_ = (maximum_filter(top, 9) < .2) & (rd > 4) & (hd > 5) & (rv > 9); bright = y.up(sum(y.ground(b) for b in ("red", "green", "blue"))); wt = blur(open_.astype(F32), 1.5) * open_ * (bright < 1.25 * blur(bright, 60)) + 1e-5; m = np.clip(blur(open_.astype(F32), 2) * 2 - 1, 0, 1); out = np.empty((*g.shape, 3), F32); den = [Soft(lambda r: wt[r], g.shape, q) for q in wide]; light = np.empty(g.shape, F32)
    for r in strips(g.h): gz, gx = tilt(Hb, r, 2.); k = 1 / np.sqrt(1 + gx**2 + gz**2); light[r] = np.clip(1 + .8 * (k * (math.sin(sun[0]) + math.cos(sun[0]) * (-gx * math.sin(sun[1]) + gz * math.cos(sun[1]))) / math.sin(sun[0]) - 1), .55, 1.4)
    for j, b in enumerate(("red", "green", "blue")):
        a = y.up(y.ground(b)) / light; v_ = [Soft(lambda r: a[r] * wt[r], g.shape, q) for q in wide]
        for r in strips(g.h):
            acc, got = np.zeros(a[r].shape, F32), np.zeros(a[r].shape, F32)
            for e, w in zip(den, v_): d = e(r); v = w(r) / np.maximum(d, 1e-9); k = np.clip(d * 5, 0, 1) * (1 - got); acc += v * k; got += k
            out[r, :, j] = a[r] * m[r] + (acc + v * (1 - got)) * (1 - m[r])
    for r in strips(g.h): o = out[r]; l = o.mean(-1, keepdims=True); out[r] = srgb(np.clip((l + (o - l) * SAT) / 10000 * GAIN, 0, 1))
    say("open ground seen from above", round(float(open_.mean()), 3), "mean colour", (out.mean((0, 1)) * 255).round()); return each(u8, out, kind=np.uint8)

def far_picture(raw: Path) -> Image.Image:
    """far_color.jpg: the land all round, north up, as wide as far_height.bin"""
    A = np.load(raw / "wide.npz")["rgb"].astype(F32); A[A == 0] = np.nan; v = np.nanmedian(A, 0).transpose(1, 2, 0); hole = np.isnan(v).any(-1)
    if hole.any(): i = distance_transform_edt(hole, return_distances=False, return_indices=True); v = v[tuple(i)]; say("far colour, cells without a picture", round(float(hole.mean()), 4))
    l = v.mean(-1, keepdims=True); return Image.fromarray(u8(srgb(np.clip((l + (v - l) * SAT) / 10000 * GAIN * FAR_TONE, 0, .9))))
