# The city from above: Sentinel-2 pictures of one year (10 m), as clear as they come, one for each fortnight or so, and a wide one of the land all round.
# A square of Sentinel-2 may touch the city and yet miss most of it (Kabul: 42SVD): only squares that hold all of it count.
import concurrent.futures as cf, json, urllib.request
from datetime import date
from pathlib import Path
import numpy as np, rasterio
from shapely.geometry import box as rectangle, shape as shape_of
from rasterio.enums import Resampling
from rasterio.warp import reproject, transform_bounds
from rasterio.transform import from_bounds as grid_of
from rasterio.windows import from_bounds

FIND = "https://earth-search.aws.element84.com/v1/search"
BANDS = {"red": 1, "green": 1, "blue": 1, "nir": 1, "scl": 2}
GAP = 9                                      # days between two pictures at least

def search(box: tuple, a: str, b: str, cloud: int) -> list[dict]:
    """the pictures made before the format of 2022, whose numbers need no correction"""
    q = dict(collections=["sentinel-2-l2a"], bbox=box, datetime=f"{a}T00:00:00Z/{b}T23:59:59Z", limit=100, query={"eo:cloud_cover": {"lt": cloud}}); F: list[dict] = []
    while q:                                 # more than 100 at once and the server breaks off (Herat has 308)
        J = json.load(urllib.request.urlopen(urllib.request.Request(FIND, json.dumps(q).encode(), {"content-type": "application/json"}), timeout=60)); F += J["features"]; q = next((v["body"] for v in J["links"] if v["rel"] == "next"), None)
    return [f for f in F if float(f["properties"].get("s2:processing_baseline") or 9) < 4 and f["assets"]["red"]["href"].startswith("https")]

def read(url: str, crs: object, t: object, shape: tuple[int, int], how: Resampling) -> np.ndarray:
    """a picture on the net laid onto our grid; only the pieces and the size that are needed are sent"""
    west, north, step = t.c, t.f, t.a; box = (west, north - shape[0] * step, west + shape[1] * step, north)
    with rasterio.Env(GDAL_DISABLE_READDIR_ON_OPEN="EMPTY_DIR", GDAL_HTTP_MAX_RETRY=4, GDAL_HTTP_RETRY_DELAY=2), rasterio.open(url) as r:
        w = from_bounds(*transform_bounds(crs, r.crs, *box), r.transform).intersection(rasterio.windows.Window(0, 0, r.width, r.height)).round_offsets().round_lengths(); k = max(1, int(step / r.res[0]))
        a = r.read(1, window=w, out_shape=(max(1, int(w.height // k)), max(1, int(w.width // k))), resampling=Resampling.nearest if how == Resampling.nearest else Resampling.average); s = r.window_transform(w) * rasterio.Affine.scale(w.width / a.shape[1], w.height / a.shape[0]); src = r.crs
    out = np.zeros(shape, a.dtype); reproject(a, out, src_transform=s, src_crs=src, dst_transform=t, dst_crs=crs, src_nodata=0, dst_nodata=0, resampling=how); return out

def seasons(raw: Path, year: int, box: tuple) -> None:
    """s2.npz: days, one stack for each band (day, row, column), and where the grid lies"""
    if (f := raw / "s2.npz").exists(): return
    F = [q for q in search(box, f"{year}-01-15", f"{year}-11-15", 12) if shape_of(q["geometry"]).contains(rectangle(*box))]; best: list[dict] = []
    for q in sorted(F, key=lambda q: q["properties"]["eo:cloud_cover"]):
        d = date.fromisoformat(q["properties"]["datetime"][:10])
        if all(abs((d - date.fromisoformat(p["properties"]["datetime"][:10])).days) >= GAP for p in best): best.append(q)
    best.sort(key=lambda q: q["properties"]["datetime"]); days = [q["properties"]["datetime"][:10] for q in best]; zone = best[0]["properties"].get("proj:code") or f"EPSG:{best[0]['properties']['proj:epsg']}"
    w, s, e, n = transform_bounds("EPSG:4326", zone, *box); w, n = w // 10 * 10, n // 10 * 10; shape = (int((n - s) / 10) + 1, int((e - w) / 10) + 1); t = rasterio.Affine(10, 0, w, 0, -10, n)
    with cf.ThreadPoolExecutor(12) as x: got = {b: list(x.map(lambda q: read(q["assets"][b]["href"], zone, t, shape, Resampling.nearest), best)) for b in BANDS}
    np.savez_compressed(f, days=np.array(days), grid=np.array([w, n]), zone=zone, ids=np.array([q["id"] for q in best]), **{b: np.stack(v) for b, v in got.items()}); print("fetched", f.name, days, shape, flush=True)

def wide(raw: Path, year: int, box: tuple, size: int, days: tuple = ("07-01", "09-20", 5)) -> None:
    """wide.npz: red, green, blue of a clear day in all pictures that touch the box, `size` points a side, in degrees; days: from, to and the most clouds (%)"""
    f = raw / "wide.npz"
    if f.exists() and np.allclose(np.load(f)["box"], box): return
    best: dict[str, dict] = {}
    for q in sorted(search(box, f"{year}-{days[0]}", f"{year}-{days[1]}", days[2]), key=lambda q: (round(q["properties"].get("s2:nodata_pixel_percentage", 0)), q["properties"]["eo:cloud_cover"])): best.setdefault(q["properties"].get("grid:code"), []).append(q)
    pick = [q for v in best.values() for q in v[:2]]; t = grid_of(*box, size, size); jobs = [(q, b) for q in pick for b in ("red", "green", "blue")]
    def one(j: tuple) -> np.ndarray:
        q, b = j
        with rasterio.Env(GDAL_DISABLE_READDIR_ON_OPEN="EMPTY_DIR"), rasterio.open(q["assets"][b]["href"]) as r: a = r.read(1, out_shape=(r.height // 8, r.width // 8), resampling=Resampling.average); s = r.transform * rasterio.Affine.scale(r.width / a.shape[1], r.height / a.shape[0]); src = r.crs
        out = np.zeros((size, size), np.float32); reproject(a.astype(np.float32), out, src_transform=s, src_crs=src, dst_transform=t, dst_crs="EPSG:4326", src_nodata=0, dst_nodata=0, resampling=Resampling.bilinear); return out
    with cf.ThreadPoolExecutor(8) as x: A = np.stack(list(x.map(one, jobs))).reshape(len(pick), 3, size, size)
    np.savez_compressed(f, box=np.array(box), rgb=A.astype(np.uint16), ids=np.array([q["id"] for q in pick])); print("fetched", f.name, [q["id"] for q in pick], flush=True)
