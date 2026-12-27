# Downloads the open data for Band-e Amir: python -I tools/geo/amir_fetch.py <raw>      (needs rasterio; 260 MB)
import concurrent.futures as cf, sys, urllib.request
from pathlib import Path
import rasterio
from rasterio.enums import Resampling
from rasterio.warp import transform_bounds
from rasterio.windows import from_bounds
S2 = "https://sentinel-cogs.s3.us-west-2.amazonaws.com/sentinel-s2-l2a-cogs/42/S/UD/"
DAYS = {"20200723": "2020/7/S2B_42SUD_20200723_1_L2A", "20200918": "2020/9/S2B_42SUD_20200918_2_L2A", "20201021": "2020/10/S2B_42SUD_20201021_1_L2A"}
NEAR, WIDE, RING = (67.10, 34.77, 67.34, 34.92), (66.90, 34.59, 67.52, 35.08), (67.085, 34.735, 67.36, 34.935)
FILES = {"osm/lakes.osm": "https://api.openstreetmap.org/api/0.6/map?bbox=67.10,34.75,67.36,34.95", "chm/123013133.tif": "https://dataforgood-fb-data.s3.amazonaws.com/forests/v1/alsgedi_global_v6_float/chm/123013133.tif",
         **{f"cop/{n}.tif": f"https://copernicus-dem-30m.s3.amazonaws.com/Copernicus_DSM_COG_10_{n}_DEM/Copernicus_DSM_COG_10_{n}_DEM.tif" for n in ("N34_00_E066_00", "N34_00_E067_00", "N35_00_E066_00", "N35_00_E067_00")}}
def cut(raw: Path, day: str, band: str, box: tuple, step: int, name: str) -> str:
    f = raw / "s2" / f"{name}_{band}.tif"
    if f.exists(): return f"have {f.name}"
    with rasterio.Env(GDAL_DISABLE_READDIR_ON_OPEN="EMPTY_DIR"), rasterio.open(f"{S2}{DAYS[day]}/{band}.tif") as r:
        w = from_bounds(*transform_bounds("EPSG:4326", r.crs, *box), r.transform).round_offsets().round_lengths(); n = (int(w.height // step), int(w.width // step))
        a = r.read(1, window=w, out_shape=n, resampling=Resampling.average, boundless=False); t = r.window_transform(w) * rasterio.Affine.scale(w.width / n[1], w.height / n[0]); p = dict(driver="GTiff", dtype=a.dtype, count=1, width=n[1], height=n[0], crs=r.crs, transform=t, compress="deflate")
    with rasterio.open(f, "w", **p) as o: o.write(a, 1)
    return f"{f.name} {a.shape}"
def main() -> None:
    raw = Path(sys.argv[1])
    for d in ("osm", "cop", "chm", "s2"): (raw / d).mkdir(parents=True, exist_ok=True)
    def get(q: tuple) -> str:
        f = raw / q[0]
        if not f.exists(): urllib.request.urlretrieve(q[1], f)
        return f"{q[0]} {f.stat().st_size}"
    jobs = [(raw, d, b, NEAR, 1, d) for d in DAYS for b in ("B02", "B03", "B04", "B08")] + [(raw, d, b, WIDE, 5, "wide" + d) for d in DAYS for b in ("B02", "B03", "B04")] + [(raw, d, b, RING, 1, "ring" + d) for d in DAYS for b in ("B02", "B03", "B04", "B08")]
    with cf.ThreadPoolExecutor(8) as x:
        for m in [*x.map(get, FILES.items()), *x.map(lambda j: cut(*j), jobs)]: print(m, flush=True)
if __name__ == "__main__": main()
