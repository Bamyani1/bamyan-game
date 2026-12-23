# Fields, crops, wet ground, built-up ground and the summer ground colour from Sentinel-2 (2019 + 2020) and the Meta/WRI 1 m canopy map.
# uv run --with numpy --with scipy --with pillow --with rasterio python -I tools/geo/cover3.py <public/data> <geo folder>
# splat_b red = crop * 40 + tone of the plot (-12 dark .. 12 pale, from the real July picture); round(red / 40) is the crop as before.
# Needs height.bin, world.json, buildings.json. Writes splat_a.png, splat_b.png, macro.jpg and <geo>/cover3.npz (for trees3.py). Missing satellite files are fetched into <geo>/s2 and <geo>/chm.
import json, math, os, sys, time, urllib.request
import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import distance_transform_edt as edt, find_objects, gaussian_filter as gf, label, map_coordinates, maximum_filter, minimum_filter, watershed_ift
from scipy.spatial import cKDTree
LAT0, LON0 = 34.8230, 67.8290; MX, MZ = 111320 * math.cos(math.radians(LAT0)), 110940; N, HALF = 2049, 2048.
CHM = "https://dataforgood-fb-data.s3.amazonaws.com/forests/v1/alsgedi_global_v6_float/chm/123102022.tif"
PERIODS = [("04-15", "05-08"), ("05-10", "05-31"), ("06-05", "06-16"), ("06-20", "07-06"), ("07-10", "07-26"), ("07-30", "08-15"), ("08-18", "09-04"), ("09-08", "09-20"), ("09-22", "10-09"), ("10-13", "10-28")]
FARM, POTATO = (-250, 257, 11), (629, 511, 14)  # the ploughed plot of the farm work, the potato field of the second mission: x, z, radius
t0 = time.time()
def say(*a): print("%5.1f" % (time.time() - t0), *a, flush=True)

def fetch_s2(D):
    import rasterio
    from concurrent.futures import ThreadPoolExecutor
    from rasterio.warp import transform_bounds
    from rasterio.windows import from_bounds
    os.makedirs(D, exist_ok=True); os.environ.update(GDAL_DISABLE_READDIR_ON_OPEN="EMPTY_DIR", GDAL_HTTP_USERAGENT="game-research/1.0", CPL_VSIL_CURL_ALLOWED_EXTENSIONS=".tif", GDAL_HTTP_MAX_RETRY="3")
    q = dict(collections=["sentinel-2-l2a"], bbox=[67.805, 34.803, 67.853, 34.843], datetime="2019-03-01T00:00:00Z/2020-11-30T00:00:00Z", query={"eo:cloud_cover": {"lt": 20}}, limit=200)
    r = urllib.request.Request("https://earth-search.aws.element84.com/v1/search", json.dumps(q).encode(), {"content-type": "application/json", "User-Agent": "game-research/1.0"}); pick = {}
    for f in json.load(urllib.request.urlopen(r, timeout=60))["features"]:
        p = f["properties"]; d = p["datetime"][:10]
        if p.get("earthsearch:boa_offset_applied") and "04" <= d[5:7] <= "10" and p.get("s2:nodata_pixel_percentage", 0) < 60: pick[d] = f
    B = ["blue", "green", "red", "nir", "rededge1", "swir16", "scl"]; b = transform_bounds("EPSG:4326", "EPSG:32642", 67.803, 34.801, 67.855, 34.845)
    b = [np.floor(b[0] / 20) * 20, np.floor(b[1] / 20) * 20, np.ceil(b[2] / 20) * 20, np.ceil(b[3] / 20) * 20]; W, H = int((b[2] - b[0]) / 10), int((b[3] - b[1]) / 10)
    def get(a):
        try:
            with rasterio.open(pick[a[0]]["assets"][a[1]]["href"]) as s: return a, s.read(1, window=from_bounds(*b, s.transform), out_shape=(H, W))
        except Exception as e: say("skipped", a, str(e)[:120]); return a, None
    with ThreadPoolExecutor(12) as ex: out = dict(ex.map(get, [(d, k) for d in sorted(pick) for k in B]))
    days = [d for d in sorted(pick) if all(out[d, k] is not None for k in B)]; np.savez_compressed(D + "/stack.npz", days=np.array(days), bounds=np.array(b), **{k: np.stack([out[d, k] for d in days]) for k in B})

u8 = lambda k: np.clip(k * 255, 0, 255).astype(np.uint8)

def folders():
    """The two arguments in either order: <public/data> holds height.bin, the other one is the geo folder."""
    return sorted(sys.argv[1:3], key=lambda p: not os.path.exists(p + "/height.bin"))

def canopy(G, step=1.):
    """Canopy height in metres on the local grid, one value every `step` metres from -2048 to 2048."""
    import rasterio
    f = G + "/chm/chm.tif"
    if not os.path.exists(f): os.makedirs(G + "/chm", exist_ok=True); open(f, "wb").write(urllib.request.urlopen(urllib.request.Request(CHM, headers={"User-Agent": "game-research/1.0"}), timeout=300).read())
    v = np.arange(-HALF, HALF + step / 2, step); lon, lat = LON0 + v / MX, LAT0 - v / MZ
    with rasterio.open(f) as s:
        T = s.transform; c = (np.radians(lon) * 6378137 - T.c) / T.a - .5; r = (6378137 * np.arcsinh(np.tan(np.radians(lat))) - T.f) / T.e - .5; r0, c0 = int(r.min()) - 3, int(c.min()) - 3
        a = s.read(1, window=((r0, int(r.max()) + 4), (c0, int(c.max()) + 4))).astype(np.float32)
    return map_coordinates(a, np.meshgrid(r - r0, c - c0, indexing="ij"), order=1).astype(np.float32)

def lines_distance(L, X, Z, reach):
    """Metres to the edge of the nearest line (negative on it). L: [(half width, points n x 2)]."""
    out = np.full(X.shape, 99., np.float32); q = np.c_[X.ravel(), Z.ravel()]; by = {}
    for h, p in L: by.setdefault(h, []).append(p)
    for h, ps in by.items():
        pts = []
        for p in ps:
            s = np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))]; u = np.linspace(0, s[-1], max(2, int(s[-1]) + 1)); pts.append(np.c_[np.interp(u, s, p[:, 0]), np.interp(u, s, p[:, 1])])
        d = cKDTree(np.concatenate(pts)).query(q, workers=4, distance_upper_bound=reach + h)[0].reshape(X.shape); out = np.minimum(out, np.where(np.isfinite(d), d - h, 99))
    return out

def straighten(lab, X, Z, near=9):
    """Gives every cell to the plot it fits best, each plot seen as an even oblong: borders become simple lines and wide curves."""
    m = lab > 0; f = lab[m]; n = lab.max() + 1; x, z = X[m], Z[m]; c = np.maximum(np.bincount(f, minlength=n), 1); mx, mz = np.bincount(f, x, n) / c, np.bincount(f, z, n) / c
    a, b, d = np.bincount(f, x * x, n) / c - mx**2 + 3, np.bincount(f, x * z, n) / c - mx * mz, np.bincount(f, z * z, n) / c - mz**2 + 3; det = np.maximum(a * d - b * b, 1); ok = np.nonzero(np.bincount(f, minlength=n) > 20)[0]; ok = ok[ok > 0]
    out = np.empty(len(f), lab.dtype); kd = cKDTree(np.c_[mx[ok], mz[ok]])
    for s in range(0, len(f), 200000):
        t = slice(s, s + 200000); i = ok[kd.query(np.c_[x[t], z[t]], k=near, workers=4)[1]]; dx, dz = x[t][:, None] - mx[i], z[t][:, None] - mz[i]; out[t] = i[np.arange(len(i)), ((d[i] * dx * dx - 2 * b[i] * dx * dz + a[i] * dz * dz) / det[i] + np.log(det[i])).argmin(1)]
    r = np.zeros_like(lab); r[m] = out; return r

def soft(a, s):
    """Wide blur, done on a small copy."""
    k = max(1, int(s // 5)); n = -(-N // k); q = np.pad(a, ((0, n * k - N),) * 2, mode="edge").reshape(n, k, n, k).mean((1, 3)); v = (np.arange(N) + .5) / k - .5; return map_coordinates(gf(q, s / k), np.meshgrid(v, v, indexing="ij"), order=1, mode="nearest").astype(np.float32)

def polys(P, up=1):
    n = (N - 1) * up + 1; k = (n - 1) / 4096; im = Image.new("L", (n, n)); d = ImageDraw.Draw(im)
    for p in P:
        if len(p) > 5: d.polygon([((a + HALF) * k, (b + HALF) * k) for a, b in zip(p[::2], p[1::2])], fill=1)
    return np.asarray(im)

def season(G):
    """Greenness of ten times of the year in 2019 and 2020 and the July 2020 colour, on the 2 m grid."""
    v = np.linspace(-HALF, HALF, N); X, Z = np.meshgrid(v, v); keep = G + "/s2/season2m.npz"
    if os.path.exists(keep): q = np.load(keep); return q["F"].astype(np.float32), q["C"].astype(np.float32), X, Z
    from rasterio.warp import transform
    if not os.path.exists(G + "/s2/stack.npz"): fetch_s2(G + "/s2")
    q = np.load(G + "/s2/stack.npz"); days = [str(d) for d in q["days"]]; b = q["bounds"]; red, nir = q["red"].astype(np.float32), q["nir"].astype(np.float32); bad = np.isin(q["scl"], [3, 8, 9, 10]); nd = (nir - red) / np.maximum(nir + red, 1); nd[bad] = np.nan
    pick = lambda y, a, c: [i for i, d in enumerate(days) if d[:4] == y and a <= d[5:] <= c and d not in ("2020-08-19", "2020-05-06")]
    F = np.stack([np.nanmedian(nd[pick(y, *p)], 0) for y in ("2019", "2020") for p in PERIODS]); j = pick("2020", "07-01", "07-30") + pick("2019", "07-01", "07-30"); C = np.stack([np.median(q[k][j].astype(np.float32), 0) for k in ("red", "green", "blue")])
    c = np.linspace(-HALF, HALF, 9); cx, cz = np.meshgrid(c, c); e, n = transform("EPSG:4326", "EPSG:32642", (LON0 + cx / MX).ravel(), (LAT0 - cz / MZ).ravel()); A = np.c_[np.ones(81), cx.ravel(), cz.ravel(), cx.ravel() * cz.ravel() / 1e3]
    g = np.stack([np.ones_like(X), X, Z, X * Z / 1e3]); E, M = (np.tensordot(np.linalg.lstsq(A, np.array(w), rcond=None)[0], g, 1) for w in (e, n)); c = [(b[3] - M) / 10 - .5, (E - b[0]) / 10 - .5]
    up = lambda a, o: np.stack([map_coordinates(np.nan_to_num(k), c, order=o, mode="nearest").astype(np.float32) for k in a]); F, C = up(F, 3), up(C, 1); np.savez(keep, F=F.astype(np.float16), C=C.astype(np.uint16)); return F, C, X, Z

def merge(lab, F, g, small=300, t=.055):
    """Joins neighbouring regions that look the same all season, and tiny ones with their most alike neighbour."""
    n = lab.max() + 1; f = lab.ravel(); size = np.bincount(f, minlength=n).astype(float); S = np.stack([np.bincount(f, k.ravel(), n) for k in F], 1); root = np.arange(n)
    pa, pb, pg = [], [], []
    for a, b, h in ((lab[:, :-1], lab[:, 1:], g[:, 1:]), (lab[:-1], lab[1:], g[1:])): m = (a != b) & (a > 0) & (b > 0); pa.append(a[m]); pb.append(b[m]); pg.append(h[m])
    a, b, h = map(np.concatenate, (pa, pb, pg)); key = np.minimum(a, b).astype(np.int64) * n + np.maximum(a, b); u, ix = np.unique(key, return_inverse=True); cnt = np.bincount(ix); bg = np.bincount(ix, h) / cnt; a, b = u // n, u % n
    def find(i):
        while root[i] != i: root[i] = root[root[i]]; i = root[i]
        return i
    for turn in range(14):
        ra, rb = (np.array([find(i) for i in q]) for q in (a, b)); m = S / np.maximum(size, 1)[:, None]; d = np.sqrt(((m[ra] - m[rb])**2).mean(1)); tiny = np.minimum(size[ra], size[rb]) * 4 < small; cost = d + .25 * bg - .12 * tiny; joined = 0; used = set()
        for i in np.argsort(cost):
            if not (cost[i] < t or tiny[i]) or cost[i] > .3: continue
            p, q = ra[i], rb[i]
            if p == q or p in used or q in used or (size[p] + size[q]) * 4 > 9000: continue
            used.update((p, q)); root[q] = p; S[p] += S[q]; size[p] += size[q]; joined += 1
        if not joined: break
    r = np.array([find(i) for i in range(n)]); r[0] = 0; return np.unique(r[lab], return_inverse=True)[1].reshape(lab.shape)

def split(lab, X, Z, step, seed=3):
    """Cuts regions too large for one plot across their long side, with slightly bent lines along the terrace steps where there are any."""
    R = np.random.default_rng(seed); out = lab.copy(); nxt = lab.max() + 1; wob = gf(R.normal(size=lab.shape).astype(np.float32), 14) * 14 * 3.5 * 3
    for i, s in enumerate(find_objects(lab)):
        if s is None: continue
        m = lab[s] == i + 1; area = m.sum() * 4
        if area < 3600: continue
        x, z = X[s][m], Z[s][m]; c = np.array([x.mean(), z.mean()]); d = np.c_[x, z] - c; ax = np.linalg.eigh(d.T @ d)[1][:, 1]; w = wob[s][m]; a, b = d @ ax + w, d @ [-ax[1], ax[0]] + w; L, W = np.ptp(np.percentile(a, [3, 97])), np.ptp(np.percentile(b, [3, 97]))
        na, nb = max(1, round(L / R.uniform(48, 68))), max(1, round(W / R.uniform(38, 52)))
        if na * nb < 2: continue
        ia = np.clip(((a - a.min()) / max(np.ptp(a), 1) * na).astype(int), 0, na - 1); ib = np.clip(((b - b.min()) / max(np.ptp(b), 1) * nb).astype(int), 0, nb - 1); k = ia * nb + ib; q = out[s]; q[m] = np.where(k == 0, i + 1, nxt + k); nxt += na * nb
    return out

def ground(D, H, C, top, rd, hd, rv):
    """macro.jpg: July reflectance of open ground, slope light taken out; plants, roads and roofs filled from around."""
    sun = np.radians([66., 118.]); gz, gx = np.gradient(gf(H, 4), 2.); k = 1 / np.sqrt(1 + gx**2 + gz**2); cosi = k * (np.sin(sun[0]) + np.cos(sun[0]) * (-gx * np.sin(sun[1]) + gz * np.cos(sun[1])))
    open_ = (maximum_filter(top, 9) < .2) & (rd > 5) & (hd > 7) & (rv > 9); L = C.mean(0); sel = open_ & (k > .75); rel = L / np.maximum(soft(L * sel, 90) / np.maximum(soft(sel.astype(np.float32), 90), 1e-3), 1); y = cosi / np.sin(sun[0]) - 1; b = max(0., float((y[sel] * (rel[sel] - 1)).sum() / (y[sel]**2).sum())); say("light slope", round(b, 2)); C = C / np.clip(1 + b * y, .55, 1.4)
    wt = gf(open_.astype(np.float32), 1.5) * open_ + 1e-5; out = []
    for ch in C:
        acc = np.zeros((N, N), np.float32); got = np.zeros((N, N), np.float32)
        for r in (4, 14, 50, 160):
            den = soft(wt, r); v = soft(ch * wt, r) / np.maximum(den, 1e-9); a = np.clip(den * 5, 0, 1) * (1 - got); acc += v * a; got += a
        acc += v * (1 - got); m = np.clip(gf(open_.astype(np.float32), 2) * 2 - 1, 0, 1); out.append(ch * m + acc * (1 - m))
    C = np.stack(out, -1); lum = C.mean(-1, keepdims=True); C = lum + (C - lum) * SAT; C = np.clip(C / 10000 * GAIN, 0, 1); C = np.where(C < .0031, C * 12.92, 1.055 * C**(1 / 2.4) - .055)
    old = [int(v) for v in (C[::8, ::8].reshape(-1, 3).mean(0) * 255)]; Image.fromarray(u8(C)).resize((2048, 2048), Image.LANCZOS).save(D + "/macro.jpg", quality=91); say("ground colour", old)

def main(D, G):
    J = json.load(open(D + "/world.json")); B = json.load(open(D + "/buildings.json")); F, C, X, Z = season(G); say("season")
    H = np.fromfile(D + "/height.bin", "<u2").reshape(N, N) * ((J["height"]["max"] - J["height"]["min"]) / 65535) + J["height"]["min"]; c1 = canopy(G, 1.); say("canopy")
    # ---- roads, water, houses
    rd = lines_distance([(r["w"] / 2, np.array(r["p"]).reshape(-1, 3)[:, ::2]) for r in J["roads"]], X, Z, 14); rv = lines_distance([(r["w"] / 2, np.array(r["p"]).reshape(-1, 2)) for r in J["rivers"]], X, Z, 14)
    pad = polys([b["p"] for b in B], 2)[::2, ::2].astype(np.float32); hd = edt(polys([b["p"] for b in B], 2) == 0)[::2, ::2]; urban = np.clip(gf(pad, 5) * 3.2, 0, 1); cl = np.array(J["cliff"]["pts"]).reshape(-1, 2); nr = np.array(J["cliff"]["normal"]).reshape(-1, 2)
    q, i = cKDTree(cl).query(np.c_[X.ravel(), Z.ravel()], workers=4, distance_upper_bound=90); i = np.where(np.isfinite(q), i, 0); w = np.c_[X.ravel(), Z.ravel()] - cl[i]; inn = np.where(np.isfinite(q), -(w * nr[i]).sum(1), -99).reshape(N, N); keep = ~((inn > -4) & (inn < 60)); say("lines")
    # ---- plots: regions of one season curve, cut by trees, roads and water
    wood = gf(np.maximum.reduceat(np.maximum.reduceat(np.pad(c1, ((0, 1), (0, 1))), np.arange(0, 4098, 2), 0), np.arange(0, 4098, 2), 1).astype(np.float32), .7) > 2.6
    vmax = np.maximum(F[:10], F[10:]); top = np.sort(vmax, 0)[-3]; green = gf(top, 1) > .36; can = green & keep & (rd > .4) & (rv > .8) & (pad < .2) & ~(inn > -10)
    land = can & ~wood; g = np.sqrt(sum(np.hypot(*np.gradient(k)) ** 2 for k in F) / len(F)) * 5; g = gf(g, .8)  # change of greenness per 10 m
    if os.path.exists(G + "/terrace.npy"): t = np.load(G + "/terrace.npy"); st = np.zeros((N, N), bool); st[1:] |= t[1:] != t[:-1]; st[:, 1:] |= t[:, 1:] != t[:, :-1]; g = g + .035 * gf(st.astype(np.float32), .8)
    q = np.where(land, np.clip(g * 400, 0, 250), 255).astype(np.uint8); low = gf(g, 1.2); mk, n = label((minimum_filter(low, 7) == low) & land); mk = np.where(land, mk, n + 1).astype(np.int32); lab = watershed_ift(q, mk); lab = np.where(land & (lab <= n), lab, 0); say("first regions", n)
    lab = merge(lab, F, g); say("joined", lab.max()); lab = split(lab, X, Z, None); raw = lab; lab = straighten(lab, X, Z); say("cells that changed plot %.2f" % (lab != raw)[land].mean()); lab = np.unique(lab, return_inverse=True)[1].reshape(N, N); n = lab.max() + 1
    f = lab.ravel(); size = np.bincount(f, minlength=n); M = np.stack([np.bincount(f, k.ravel(), n) / np.maximum(size, 1) for k in F], 1); say("plots", n - 1, "median m2", np.median(size[1:]) * 4, "90%", np.percentile(size[1:], 90) * 4)
    # ---- crop from the 2020 season: May, June, middle of July, early August, late August, September
    a, ju, c, d, e, s = M[:, 11], M[:, 12:14].max(1), M[:, 14], M[:, 15], M[:, 16], M[:, 17]; hi = M[:, 11:18].max(1)
    crop = np.full(n, 3, np.uint8)                                                            # green from spring to autumn: clover, meadow
    crop[(a < .5) & (d > .5) & (d > a + .2)] = 1                                                  # bare in May, full in August: potato
    crop[(ju > .4) & (e < ju - .22) & (e < .55)] = 2                                           # green early, dry in August: wheat, barley
    crop[hi < .36] = 4                                                                       # green in 2019 only: fallow
    # orchards: small round crowns 2-6 m high standing apart on a plot
    low = gf(((c1 > 1.8) & (c1 < 6.5)).astype(np.float32), 5)[::2, ::2]; tall = gf((c1 > 6.5).astype(np.float32), 5)[::2, ::2]; mean = lambda k: np.bincount(f, k.ravel(), n) / np.maximum(size, 1); crop[(mean(low) > .16) & (mean(tall) < .08) & (size * 4 > 500)] = 5
    crop[0] = 5; july = np.bincount(f, C.mean(0).ravel(), n) / np.maximum(size, 1); tone = np.zeros(n)   # how much brighter a plot is in July than others of its crop
    for k in range(1, 6): q = np.nonzero((crop == k) & (size > 60))[0]; tone[q] = np.clip((july[q] - np.median(july[q])) / max(july[q].std(), 1), -1.5, 1.5) * 8 if len(q) > 3 else 0
    cr = crop[lab]; cr[can & wood] = 5; share = np.bincount(cr[land], minlength=6) / land.sum(); say("share of plots: potato %.2f wheat %.2f clover %.2f fallow %.2f orchard %.2f" % tuple(share[1:]))
    for k in J.get("areas", []):
        if k["k"] in ("grass", "park"): cr[polys([k["p"]]) > 0] = 3
        if k["k"] in ("pitch", "parking", "fuel"): can &= polys([k["p"]]) == 0
    for (x, z, r), v in ((FARM, 4), (POTATO, 1)):
        h = np.hypot(X - x, Z - z); k = lab[int(round((z + HALF) / 2)), int(round((x + HALF) / 2))]; cr[(h < r) | ((lab == k) & (k > 0) & (v == 1))] = v; can |= (h < r) & (rd > .4) & (pad < .2); lab = np.where((h < r) & (v == 4), n + 1, lab)
    can &= ~((X > 8) & (X < 62) & (Z > -364) & (Z < -326))  # football pitch
    # ---- metres to the plot edge; round off the 2 m stair steps
    full = np.where(can, np.where(wood & (lab == 0), n + 5, lab), -1); bd = np.zeros((2 * N - 1,) * 2, bool); up = np.repeat(np.repeat(full, 2, 0), 2, 1)[:-1, :-1]; bd[:, 1:] |= up[:, 1:] != up[:, :-1]; bd[1:] |= up[1:] != up[:-1]
    edge = np.clip(gf(edt(~bd).astype(np.float32), 1.)[::2, ::2] - .45, 0, 6); clear = np.clip(rd / 1.8, 0, 1) * np.clip((rv - .5) / 3, 0, 1) * np.clip((hd - 1.2) / 1.5, 0, 1); field = np.clip(gf(can.astype(np.float32), .8) * 2 - .5, 0, 1) * clear * keep
    road = np.clip(1 - (rd - .3) / 2.2, 0, 1) * keep; wet = np.clip(1 - rv / 5, 0, 1)
    Image.fromarray(np.dstack([u8(field), u8(road), u8(wet)])).save(D + "/splat_a.png"); Image.fromarray(np.dstack([(cr * 40. + np.where(cr == crop[np.minimum(lab, n - 1)], tone[np.minimum(lab, n - 1)], 0)).round().astype(np.uint8), u8(edge / 6), u8(urban)])).save(D + "/splat_b.png"); say("field share", float((field > .5).mean()))
    ground(D, H, C, top, rd, hd, rv)
    np.savez_compressed(G + "/cover3.npz", field=field.astype(np.float16), top=top.astype(np.float16), spring=np.maximum(F[1], F[11]).astype(np.float16), rd=rd.astype(np.float16), rv=rv.astype(np.float16), hd=hd.astype(np.float16), crop=cr, lab=lab.astype(np.int32), edge=edge.astype(np.float16)); say("done")
GAIN, SAT = 1.49, 1.12  # the ground shader is tuned for a picture this bright; it takes some colour out again
if __name__ == "__main__": main(*folders())
