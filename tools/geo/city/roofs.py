# What the open 1 m pictures of Satellogic say of each house: the colour of its roof, and its height where the shadow shows it. Only for a city with "roofs" in cities/<name>.json, and only when the pictures or the outlines change:
# uv run --with numpy --with scipy --with pillow --with shapely --with rasterio --with numba --with duckdb --with pyproj --with requests python -I tools/geo/city/roofs.py kabul <work> <public/data>
# <work> as for city.py; about 1.5 GB of pictures come into <work>/sat once. The bare ground is read from the finished tiles in <public/data>/<name>.
# Writes cities/<name>_roofs.npz: id (crc32 of the outline's id), rgb (0 0 0: not seen), dm (height in decimetres, 0: not seen well enough).
# Height: on the picture a shadow of length L ends where the sun passes the edge of the roof, so height = L / f + (ground or roof it falls on), f from the angles of the sun and the satellite.
import json, math, re, struct, sys, warnings, zlib
import xml.etree.ElementTree as ET
from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent)); sys.path.insert(1, str(Path(__file__).resolve().parents[1]))
import numpy as np, pyproj, rasterio, requests
from numba import njit, prange
from PIL import Image, ImageDraw
from scipy.ndimage import gaussian_filter, map_coordinates, percentile_filter, zoom
import fetch, grounds, houses, kinds, lines, names
from frame import Frame, load
from valley_lib import say

BUCKET = "https://satellogic-earthview.s3.us-west-2.amazonaws.com"
CRC = 2**32

def pieces(work: Path, box: tuple, utm: str) -> tuple[dict, tuple]:
    """the pieces of 384 m that touch the box, by pass: angles and files; files that are there stay"""
    f = work / "items.json"; S = requests.Session(); t = pyproj.Transformer.from_crs(4326, 32600 + int(utm[:2]), always_xy=True); q = [t.transform(x, y) for x in box[::2] for y in box[1::2]]; e0, e1, n0, n1 = (h(v[k] for v in q) for k in (0, 1) for h in (min, max))
    def listing(prefix: str, cut: str = "") -> list[str]:
        out, more = [], None
        while True:
            r = S.get(BUCKET + "/", params={"list-type": "2", "prefix": prefix} | ({"delimiter": cut} if cut else {}) | ({"continuation-token": more} if more else {}), timeout=60); r.raise_for_status(); x = ET.fromstring(re.sub(r' xmlns="[^"]+"', "", r.text, count=1))
            out += [k.text for k in x.iterfind("CommonPrefixes/Prefix" if cut else "Contents/Key")]; more = x.findtext("NextContinuationToken")
            if not more: return out
    with ThreadPoolExecutor(12) as pool:
        if not f.exists():
            near = [p for p in listing(f"data/json/zone={utm}/region=", "/") if (m := re.search(r"region=(\d+)_(\d+)/$", p)) and e0 - 384 <= int(m[1]) <= e1 + 384 and n0 - 384 <= int(m[2]) <= n1 + 384]
            f.write_text(json.dumps(dict(items=[dict(note=j) for j in pool.map(lambda k: S.get(f"{BUCKET}/{k}", timeout=60).json(), sum(pool.map(listing, near), []))])))
        out = defaultdict(list); (work / "analytic").mkdir(exist_ok=True)
        for i in json.loads(f.read_text())["items"]: p = i["note"]["properties"]; out[f"{p['datetime'][:10]}_{p['platform']}"].append((work / "analytic" / f"{i['note']['id']}.tif", i["note"]["assets"]["analytic"]["href"], [p[k] for k in ("view:azimuth", "view:off_nadir", "view:sun_azimuth", "view:sun_elevation")]))
        def get(v: tuple) -> None:
            if not v[0].exists(): r = S.get(v[1], timeout=120); r.raise_for_status(); v[0].with_suffix(".part").write_bytes(r.content); v[0].with_suffix(".part").rename(v[0])
        list(pool.map(get, sum(out.values(), [])))
    return {k: ([v[0] for v in w], np.mean([v[2] for v in w], 0)) for k, w in out.items()}, (math.floor(e0), math.ceil(n1), math.ceil(e1 - e0), math.ceil(n1 - n0))

def paste(files: list[Path], at: tuple) -> np.ndarray:
    """one picture of a pass, 1 m a pixel: red, green, blue, near infrared; reflectance x 10000, 0 where there is none"""
    x0, y0, w, h = at; a = np.zeros((h, w, 4), np.uint16)
    for f in sorted(files):
        with rasterio.open(f) as r: v = np.moveaxis(r.read(), 0, -1); x = round(r.transform.c - x0); y = round(y0 - r.transform.f)
        i0, j0, i1, j1 = max(x, 0), max(y, 0), min(x + v.shape[1], w), min(y + v.shape[0], h)
        if i1 > i0 and j1 > j0: p = v[j0 - y:j1 - y, i0 - x:i1 - x]; ok = p.any(2); a[j0:j1, i0:i1][ok] = p[ok]
    return a

def ground(D: Path, g: Frame) -> np.ndarray:
    """the bare ground of the finished tiles, every 2 m"""
    n, m = g.city["size"]; N = 577; S = N * N; G = np.zeros((m * 512 + 1, n * 512 + 1), np.float32)
    for i in range(n):
        for k in range(m): b = zlib.decompress((D / f"{g.i0 + i}_{g.k0 + k}.bin").read_bytes()); o = 8 + struct.unpack("<I", b[4:8])[0]; low, high = (np.frombuffer(b, np.uint8, S, o + s).astype(np.int64) for s in (0, S)); G[k * 512:k * 512 + 513, i * 512:i * 512 + 513] = (((low + (high << 8)).reshape(N, N).cumsum(0).cumsum(1) & 0xffff) / 100 + json.loads(b[8:o])["base"])[32:545, 32:545]
    return G

@njit
def at(a, x, y):
    x -= .5; y -= .5
    if x < 0 or y < 0 or x >= a.shape[1] - 1 or y >= a.shape[0] - 1: return 0.
    i = int(x); k = int(y); u = x - i; v = y - k
    return (a[k, i] * (1 - u) + a[k, i + 1] * u) * (1 - v) + (a[k + 1, i] * (1 - u) + a[k + 1, i + 1] * u) * v

@njit(parallel=True)
def shadows(a, dark, P, start, s, lean, f, top, own, low, move, out, count):
    """from each metre of the walls away from the sun: where the shadow begins (within 4 m of the outline) and ends; out: median and quarters of the heights, count: rays that found both, all rays"""
    st = .25
    for b in prange(len(start) - 1):
        o = start[b]; n = start[b + 1] - o; L = np.zeros(400); c = 0; t = 0
        for i in range(n):
            x0, y0 = P[o + i]; x1, y1 = P[o + (i + 1) % n]; l = math.hypot(x1 - x0, y1 - y0)
            if l < 1: continue
            face = ((y1 - y0) * s[0] - (x1 - x0) * s[1]) / l
            if face < .45: continue
            m = max(1, int(l * face))
            for q in range(m):
                u = (q + .5) / m; X = x0 + (x1 - x0) * u; Y = y0 + (y1 - y0) * u
                if t >= 400: break
                t += 1; d = -4.; lim = at(dark, X, Y); last = at(a, X + d * s[0], Y + d * s[1]); v = last; s0 = -99.; e = -99.
                if last <= 0: continue
                while d < 4.:
                    d += st; v = at(a, X + d * s[0], Y + d * s[1])
                    if v < lim <= last: s0 = d - st * (lim - v) / (last - v)
                    elif v >= lim and s0 > -90 and d - s0 > 1.: break
                    last = v
                if s0 < -90 or v >= lim: continue
                while d < 80.:
                    d += st; v = at(a, X + d * s[0], Y + d * s[1])
                    if v >= lim: e = d - st * (v - lim) / (v - last); break
                    last = v
                if e < -90: continue
                h = 0.
                for _ in range(3):                                          # what the shadow falls on leans too
                    i_ = int(X + move[0] + e * s[0] - h * lean[0]); k_ = int(Y + move[1] + e * s[1] - h * lean[1])
                    if i_ < 0 or k_ < 0 or i_ >= top.shape[1] or k_ >= top.shape[0]: break
                    h = top[k_, i_] - low[b] if own[k_, i_] != b else 0.
                L[c] = h + (e - s0) / f; c += 1
        count[b, 0] = c; count[b, 1] = t
        if c: w = np.sort(L[:c]); out[b, 0] = w[int(c * .5)]; out[b, 1] = w[int(c * .25)]; out[b, 2] = w[min(c - 1, int(c * .75))]

@njit(parallel=True)
def colours(a, P, start, shift, out, share):
    """middle colour of the lit points of each roof, at least 0.9 m inside its edge; share: how much of the roof is lit and not green"""
    for b in prange(len(start) - 1):
        o = start[b]; n = start[b + 1] - o; Q = P[o:o + n] + shift[b]; x0 = Q[:, 0].min(); x1 = Q[:, 0].max(); y0 = Q[:, 1].min(); y1 = Q[:, 1].max(); st = max(.5, math.sqrt((x1 - x0) * (y1 - y0) / 1500)); V = np.zeros((4000, 5)); c = 0; y = y0 + st / 2
        while y < y1:
            x = x0 + st / 2
            while x < x1:
                ins = False; near = 1e9
                for i in range(n):
                    ax, ay = Q[i]; bx, by = Q[(i + 1) % n]; dx = bx - ax; dy = by - ay
                    if (ay > y) != (by > y) and x < dx * (y - ay) / dy + ax: ins = not ins
                    t = min(1., max(0., ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy + 1e-9))); near = min(near, math.hypot(ax + t * dx - x, ay + t * dy - y))
                i_ = int(x); k_ = int(y)
                if ins and near > .9 and c < 4000 and 0 <= i_ < a.shape[1] and 0 <= k_ < a.shape[0] and a[k_, i_, 0] > 0:
                    for j in range(4): V[c, j] = a[k_, i_, j]
                    V[c, 4] = V[c, 0] + V[c, 1] + V[c, 2]; c += 1
                x += st
            y += st
        if c < 6: continue
        v = V[:c]; bright = np.sort(v[:, 4])[int(c * .7)]; ok = (v[:, 4] > .62 * bright) & (v[:, 3] < 1.75 * v[:, 0]); share[b] = ok.mean()
        if ok.sum() > 4:
            for j in range(3): out[b, j] = np.median(v[ok, j])

def sure(R: dict, order: list[list[str]]) -> np.ndarray:
    """heights that two passes with different suns agree on, or one pass shows very clearly; 0 for all others. Passes with nearly the same angles count as one."""
    V = []
    for g in order:
        h = np.array([np.where((R[k]["n"][:, 0] >= 4) & (R[k]["n"][:, 0] > .35 * R[k]["n"][:, 1]), R[k]["h"][:, 0], np.nan) for k in g]); s = np.array([(R[k]["h"][:, 2] - R[k]["h"][:, 1]) / np.maximum(R[k]["h"][:, 0], 3) for k in g]); s = np.where(np.isnan(h), 9, s); b = s.argmin(0); j = np.arange(h.shape[1]); V.append((h[b, j], s[b, j], np.array([R[k]["n"][:, 0] for k in g])[b, j]))
    h, s, n = (np.array([v[i] for v in V]) for i in range(3)); ok = np.isfinite(h) & (s < .6); c = ok.sum(0); h = np.where(ok, h, np.nan)
    with warnings.catch_warnings(): warnings.simplefilter("ignore"); m = np.nanmedian(h, 0); wide = (np.nanmax(h, 0) - np.nanmin(h, 0)) / np.maximum(m, 4)
    return np.where((c >= 2) & (wide < .35) | (c == 1) & (ok & (n >= 9) & (s < .3)).any(0), np.clip(m, 2, 90), 0.)

def measure(g: Frame, city: dict, work: Path, data: Path, P: list, tag: list[dict]) -> dict[str, np.ndarray]:
    set_ = city["roofs"]; sat, grid = pieces(work, g.degrees(200), set_["utm"]); x0, y0, w, h = grid; to = pyproj.Transformer.from_crs(4326, 32600 + int(set_["utm"][:2]), always_xy=True); back = pyproj.Transformer.from_crs(32600 + int(set_["utm"][:2]), 4326, always_xy=True); keep = [i for i, p in enumerate(P) if p is not None and p.area >= 7]; ring, start = [], [0]
    for i in keep: p = np.array(P[i].exterior.coords if P[i].exterior.is_ccw else P[i].exterior.coords[::-1])[:-1]; e, n = to.transform(*g.lonlat(p[:, 0], p[:, 1])); ring.append(np.c_[e - x0, y0 - n]); start.append(start[-1] + len(p))     # with the clock on the picture
    im = Image.new("I", (w, h)); d = ImageDraw.Draw(im); [d.polygon([tuple(q) for q in p], fill=i + 1) for i, p in enumerate(ring)]; own = np.asarray(im).astype(np.int32) - 1; Q, start = np.concatenate(ring), np.array(start); mid = np.array([p.mean(0) for p in ring]).astype(int)
    k, i = np.mgrid[0:h:8, 0:w:8]; lo, la = back.transform(x0 + i.ravel() + .5, y0 - k.ravel() - .5); p = g.xz(np.c_[lo, la]); f = map_coordinates(ground(data, g), [(p[:, 1] - g.wz) / 2, (p[:, 0] - g.wx) / 2], order=1, mode="nearest").reshape(k.shape); bare = zoom(f, (h / f.shape[0], w / f.shape[1]), order=1).astype(np.float32); low = bare[np.clip(mid[:, 1], 0, h - 1), np.clip(mid[:, 0], 0, w - 1)]
    see = {}; high = np.full(len(ring), 3.5); order = [[k for k in sat if any(k.endswith(q) for q in s)] for s in set_["order"]]
    for k in sum(order, []):
        a = paste(sat[k][0], grid); va, vo, sa, se = np.radians(sat[k][1]); nir = a[..., 3].astype(np.float32); m = np.where(nir[::8, ::8] == 0, np.nan, nir[::8, ::8]); m = np.nan_to_num(m, nan=np.nanmedian(m)); d = percentile_filter(m, 3, 31); d = gaussian_filter(d + .42 * (percentile_filter(m, 55, 31) - d), 4)
        s, lean = (np.array([math.sin(t + math.pi), -math.cos(t + math.pi)]) for t in (sa, va)); lean = lean * math.tan(vo); see[k] = dict(a=a, nir=nir, dark=zoom(d, (h / d.shape[0], w / d.shape[1]), order=1).astype(np.float32), s=s, lean=lean, f=1 / math.tan(se) - lean @ s, move=np.array(set_["move"].get(k) or set_["move"][k.split("_")[1]], float))
    for _ in range(2):                                                      # the second time with the neighbours as high as the first time says
        top = bare.copy(); m = own >= 0; top[m] = (low + high)[own[m]]; R = {}
        for k, v in see.items(): out, count = np.zeros((len(ring), 3)), np.zeros((len(ring), 2), np.int64); shadows(v["nir"], v["dark"], Q - v["move"], start, v["s"], v["lean"], v["f"], top, own, low, v["move"], out, count); R[k] = dict(h=out, n=count)
        tall = sure(R, order); high = np.where(tall > 0, np.clip(tall, 2.5, 60), 3.5)
    say("heights seen", int((tall > 0).sum()), "of", len(ring), "over 9 m", int((tall > 9).sum()), "over 15 m", int((tall > 15).sum())); C = []
    for k, v in see.items():
        out, share = np.zeros((len(ring), 3)), np.zeros(len(ring)); colours(v["a"], Q - v["move"], start, high[:, None] * v["lean"], out, share); haze = np.array([np.percentile(v["a"][::4, ::4, j][v["a"][::4, ::4, 0] > 0], .3) for j in range(3)]); out = np.where((share > .35)[:, None] & (out[:, :1] > 0), np.maximum(out - haze * .92, 1), np.nan); C.append(out); say(k, "haze", haze, "roofs", int(np.isfinite(out[:, 0]).sum()))
    for j in range(1, len(C)): C[j] = C[j] * np.nanmedian(np.concatenate(C[:1]) / C[j], 0)
    with warnings.catch_warnings(): warnings.simplefilter("ignore"); c = np.nanmedian(np.array(C), 0) / 10000 * set_["gain"]
    grey = c @ [.3, .59, .11]; c = np.clip(grey[:, None] + (c - grey[:, None]) * 1.2, 0, 1); rgb = np.where(c < .0031, 12.92 * c, 1.055 * np.maximum(c, 1e-6) ** (1 / 2.4) - .055) * 255
    return dict(id=np.array([round(tag[i]["s"] * CRC) for i in keep], np.uint32), rgb=np.where(np.isnan(rgb), 0, np.maximum(rgb, 1)).round().astype(np.uint8), dm=np.rint(tall * 10).astype(np.uint16))

if __name__ == "__main__":
    name, work, data = sys.argv[1], Path(sys.argv[2]), Path(sys.argv[3]); city, g = load(name, False); raw = work / "raw"; fetch.fetch(raw, city, g.degrees(700)); (work / "sat").mkdir(exist_ok=True); by_hand = grounds.places(name, g)
    P, tag = houses.outlines(g, raw, name); P = houses.split(name, P, tag); grounds.houses(by_hand, P, tag); R, _ = grounds.ways(by_hand, *lines.roads(g, raw, P, 0, names.ways(name)), 0); [r.update(w=city["widths"][r["name"]]) for r in R if r["name"] in city.get("widths", {})]; P = houses.clear(P, R, lines.rivers(g, raw))
    m = measure(g, city, work / "sat", data / name, P, tag); o = np.argsort(m["id"]); np.savez_compressed(kinds.HERE / f"{name}_roofs.npz", **{k: v[o] for k, v in m.items()})
