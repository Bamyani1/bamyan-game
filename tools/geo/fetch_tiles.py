"""Fetch elevation (Terrarium, open data) and Sentinel-2 cloudless 2016 (EOX, CC BY 4.0) tiles."""
import math, sys, urllib.request, concurrent.futures as cf, pathlib, time
out = pathlib.Path(sys.argv[1]); out.mkdir(parents=True, exist_ok=True)
def tx(lon, z): return (lon + 180) / 360 * 2**z
def ty(lat, z): r = math.radians(lat); return (1 - math.asinh(math.tan(r)) / math.pi) / 2 * 2**z
def rng(z, w, s, e, n): return [(z, x, y) for x in range(int(tx(w, z)), int(tx(e, z)) + 1) for y in range(int(ty(n, z)), int(ty(s, z)) + 1)]
near = (67.785, 34.795, 67.885, 34.855); far = (67.55, 34.58, 68.10, 35.02)
DEM = "https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png"
S2 = "https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless_3857/default/g/{z}/{y}/{x}.jpg"
jobs = [("dem", DEM, t, "png") for t in rng(14, *near) + rng(11, *far)] + [("s2", S2, t, "jpg") for t in rng(14, *near) + rng(11, *far)]
def get(j):
    k, u, (z, x, y), ext = j; p = out / f"{k}_{z}_{x}_{y}.{ext}"
    if p.exists() and p.stat().st_size > 500: return "cached"
    for a in range(2):
        try:
            r = urllib.request.Request(u.format(z=z, x=x, y=y), headers={"User-Agent": "game-research/1.0"})
            p.write_bytes(urllib.request.urlopen(r, timeout=12).read()); return "ok"
        except Exception as e: err = f"{k} {z}/{x}/{y} {e}"; time.sleep(1)
    return err
t = time.time()
with cf.ThreadPoolExecutor(8) as ex: res = list(ex.map(get, jobs))
print(len(jobs), "tiles", round(time.time() - t, 1), "s;", [r for r in res if r not in ("ok", "cached")][:6])
