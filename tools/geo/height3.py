"""Near heights of the v3 map: Copernicus GLO-30, sharpened with real 10 m relief read from two Sentinel-2 pictures, plus water-cut
gullies, field terraces, river banks, graded roads and bridges. Always starts from the fixed inputs, so it can run any number of times.
uv run --with numpy --with scipy --with rasterio --with numba --with pillow python -I tools/geo/height3.py <geo dir> <public/data>
geo dir: cop/N34E067.tif, s2/near_*.npz, fixed/{world.json,height.bin,splat_a.png,splat_b.png} (the v2 map), fixed/roads_plan.json (optional, newer lines)."""
import json, math, os, sys, time
import numpy as np, rasterio
from numba import njit
from PIL import Image, ImageDraw
from rasterio.warp import transform
from scipy.ndimage import distance_transform_edt, gaussian_filter, gaussian_filter1d, map_coordinates, maximum_filter, median_filter, minimum_filter, zoom
from scipy.spatial import cKDTree
GEO, OUT = sys.argv[1], sys.argv[2]; F = GEO + "/fixed/"; t0 = time.time(); say = lambda *a: print(f"[{time.time()-t0:5.1f}s]", *a, flush=True)
LAT0, LON0, Y0 = 34.8230, 67.8290, 2490.; MX, MZ = 111320 * math.cos(math.radians(LAT0)), 110940; N, C = 2049, 2.0
J = json.load(open(F + "world.json")); PLAN = json.load(open(F + "roads_plan.json")) if os.path.exists(F + "roads_plan.json") else J
lo, hi = J["height"]["min"], J["height"]["max"]; old = lo + (hi - lo) / 65535 * np.fromfile(F + "height.bin", "<u2").reshape(N, N).astype(np.float64)
g = np.arange(N) * C - 2048; X, Z = np.meshgrid(g, g); P2 = np.c_[X.ravel(), Z.ravel()]
ss = lambda t: (lambda t: t * t * (3 - 2 * t))(np.clip(t, 0, 1)); G = gaussian_filter
def at(a, x, z): return map_coordinates(a, [(np.atleast_1d(z) + 2048) / C, (np.atleast_1d(x) + 2048) / C], order=1, mode="nearest")
def slope(a, s): return np.hypot(*np.gradient(G(a, s) if s else a, C))
def dense(p, step):
    s = np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))]; k = max(2, int(math.ceil(s[-1] / step)) + 1); u = np.linspace(0, s[-1], k); return np.c_[np.interp(u, s, p[:, 0]), np.interp(u, s, p[:, 1])], u, s
def reach(q, far):  # distance to a dense line and its nearest point
    d, i = cKDTree(q).query(P2, distance_upper_bound=far, workers=4); ok = np.isfinite(d); return np.where(ok, d, 9e3).reshape(N, N), np.where(ok, i, 0).reshape(N, N)

# ---- the measured surface
with rasterio.open(GEO + "/cop/N34E067.tif") as d: a, t = d.read(1).astype(np.float64), d.transform
def cop(x, z, order=3): return map_coordinates(a, [((LAT0 - z / MZ) - t.f) / t.e - .5, ((LON0 + x / MX) - t.c) / t.a - .5], order=order, mode="nearest") - Y0
H = cop(X, Z); say("Copernicus", H.min().round(1), H.max().round(1), "| over the height range:", (H > hi - 1).mean().round(5))
A = np.asarray(Image.open(F + "splat_a.png").convert("RGB")).astype(float) / 255; B = np.asarray(Image.open(F + "splat_b.png").convert("RGB")).astype(float) / 255
M = 400; W_ = 3200.; q = np.linspace(-W_ + 5, W_ - 5, int(2 * W_ / 10)); XS, ZS = np.meshgrid(q, q); e_, n_ = transform("EPSG:4326", "EPSG:32642", (LON0 + XS / MX).ravel().tolist(), (LAT0 - ZS / MZ).ravel().tolist()); e_, n_ = np.array(e_).reshape(XS.shape), np.array(n_).reshape(XS.shape)
def s2(day, b): f = np.load(f"{GEO}/s2/near_42SUD_{day}_1_L2A_{b}.npz"); v, k = f["a"].astype(float), f["t"]; return map_coordinates(v, [(n_ - k[3]) / k[2] - .5, (e_ - k[1]) / k[0] - .5], order=1, mode="nearest")
up = lambda a: map_coordinates(a, [(Z - q[0]) / 10, (X - q[0]) / 10], order=3, mode="nearest")
jul = sum(s2("20200705", b) for b in ("B02", "B03", "B04")); nov = sum(s2(d, b) for d in ("20201102", "20201107") for b in ("B02", "B03", "B04")) / 2; red, nir = s2("20200705", "B04"), s2("20200705", "B08"); green = up(ss(((nir - red) / (nir + red) - .16) / .14))
# the flat floor: a radar surface also holds trees and roofs, take those lumps off but keep the plateau edges
c4 = median_filter(H[::8, ::8], 17); Hm = map_coordinates(G(c4, 1.2), [(Z + 2048) / 16, (X + 2048) / 16], order=3, mode="nearest"); st = slope(H, 6); flat = 1 - ss((st - .10) / .10)
calm = 1 - ss((slope(Hm, 8) - .055) / .035); lump = calm * ss((H - Hm - .3) / 1.) * np.clip(green + .25, 0, 1); lump = np.clip(G(lump, 5) * 1.8, 0, 1)  # groves stand on calm ground and rise above it
H = H * (1 - lump) + Hm * lump; k = flat * ss((3.5 - np.abs(Hm - H)) / 2); H = H * (1 - k) + Hm * k; H = H * (1 - flat) + G(H, 5) * flat
say("floor cleaned")

# ---- plateau bluffs: the photos show a steep earth face with a talus foot below a flat top; 30 m data rounds it off
town = ss((B[..., 2] - .1) / .3); h2 = H[::2, ::2]; mx, mn = G(maximum_filter(h2, 19), 5), G(minimum_filter(h2, 19), 5); mx, mn = (map_coordinates(v, [(Z + 2048) / 4, (X + 2048) / 4], order=1, mode="nearest") for v in (mx, mn)); rel = mx - mn
top = ss(G(((slope(H, 4) < .07) & (H > mx - 5) & (rel > 9)).astype(float), 11) * 7); bluff = top * ss((rel - 9) / 6) * (1 - ss((rel - 48) / 15)) * (1 - town * .8); f = np.clip((H - mn) / np.maximum(rel, 1), 0, 1); H += (ss((f - .56) / .60 + .5) - f) * rel * bluff * .7
say("bluffs", (bluff > .5).mean().round(4), "steepest", np.percentile(slope(H, 0)[(bluff > .6) & (f > .3) & (f < .8)], [50, 90]).round(2))

# ---- relief between 20 and 90 m on the bare hills: a slope that turns to the low November sun is brighter there than in July
bare = np.maximum(1 - green, bluff * .8) * ss((slope(H, 5) - .10) / .12) * (1 - ss((B[..., 2] - .1) / .3)); HS = cop(XS, ZS); hp = lambda a: a - G(a, 5)
sun = lambda el, az: np.array([math.sin(math.radians(az)), -math.cos(math.radians(az))]) / math.tan(math.radians(el)); u = sun(37.9, 163.4) - sun(69.7, 121.2)
r = hp(np.log(nov / jul)); gz, gx = np.gradient(HS, 10.); p = hp(-(gx * u[0] + gz * u[1])); m = (np.hypot(gx, gz) > .15) & (nir < red * 1.4); gain = (r[m] * p[m]).sum() / (p[m]**2).sum(); cc = np.corrcoef(r[m], p[m])[0, 1]
r = np.clip(r, *np.percentile(r[m], [1, 99])) * m; n = len(q); kx, kz = np.meshgrid(np.fft.fftfreq(n, 10.) * 2 * np.pi, np.fft.fftfreq(n, 10.) * 2 * np.pi); D = -1j * (kx * u[0] + kz * u[1]); K = np.hypot(kx, kz)
band = 1 - np.exp(-(K / (2 * np.pi / 75))**4); R = np.fft.fft2(r / max(gain, .25)) * np.conj(D) / (np.abs(D)**2 + (.35 * K)**2 + .02**2) * band; det = np.real(np.fft.ifft2(R)); det = np.clip(det, -5, 5)
H += up(det) * bare * .8; say("relief from the pictures, agreement with the radar:", round(float(cc), 2), "gain", round(float(gain), 2), "size m", np.std(det[m]).round(2))

# ---- water-cut gullies below that, on a 4 m grid
@njit(cache=False)
def erode(h, k, base, steps, kf, diff, cell):
    np.random.seed(5)
    n, m = h.shape; dx = (-1, -1, -1, 0, 0, 1, 1, 1); dz = (-1, 0, 1, -1, 1, -1, 0, 1)
    for s in range(steps):
        order = np.argsort(-h.ravel()); area = np.full(n * m, cell * cell); f = h.ravel()
        cut = np.zeros(n * m)
        for o in order:
            i, j = o // m, o % m
            if i == 0 or j == 0 or i == n - 1 or j == m - 1: continue
            best, b = 0., -1
            for e in range(8):
                w = (i + dx[e]) * m + j + dz[e]; sl = (f[o] - f[w]) / (cell * (1.4142 if dx[e] and dz[e] else 1.)) * (.75 + .5 * np.random.random())
                if sl > best: best, b = sl, w
            if b >= 0: area[b] += area[o]; cut[o] = min(kf * k[i, j] * min(area[o], 6000.)**.5 * best, best * cell * .3)
        g = f.copy().reshape(n, m)
        for i in range(1, n - 1):
            for j in range(1, m - 1): h[i, j] = g[i, j] - cut[i * m + j] + diff * k[i, j] * (g[i - 1, j] + g[i + 1, j] + g[i, j - 1] + g[i, j + 1] - 4 * g[i, j]) * .25
    return h
h4 = H[::2, ::2].copy(); k4 = G(bare, 3)[::2, ::2]; rng = np.random.default_rng(34); b4 = h4.copy(); h4 += (G(rng.standard_normal(h4.shape), 1.2) * 1.6 + G(rng.standard_normal(h4.shape), 4) * 5) * k4; h4 = erode(h4, k4, b4, 26, .016, .24, 4.); dd = h4 - b4; dd -= G(dd, 7); dd = np.clip(dd, -3.5, 2.5)
H += map_coordinates(dd, [(Z + 2048) / 4, (X + 2048) / 4], order=3, mode="nearest") * ss(bare * 1.5); say("gullies", "std on the hills", dd[k4 > .5].std().round(2), "deepest", dd.min().round(1))

# ---- runway, apron and pitch planes, on the measured level
def box(x0, z0, ax, az, a0, a1, b0, b1): a, b = (X - x0) * ax + (Z - z0) * az, -(X - x0) * az + (Z - z0) * ax; return np.hypot(np.maximum(np.maximum(a0 - a, a - a1), 0), np.maximum(np.maximum(b0 - b, b - b1), 0)), a
L = math.hypot(2019, 731); dr, s = box(-2040, 1893, 2019 / L, -731 / L, 0, L, -18, 18); kn = np.array([0, 700, 1400, L]); on = np.linspace(0, L, 400); v = at(G(H, 8), -2040 + on * 2019 / L, 1893 - on * 731 / L)
T = np.array([np.interp(on, kn, np.eye(4)[i]) for i in range(4)]).T; ky = np.linalg.lstsq(T, v, rcond=None)[0]; yr = np.interp(np.clip(s, 0, L), on, gaussian_filter1d(np.interp(on, kn, ky), 12, mode="nearest"))
da, _ = box(-65.7, 1183.4, -.939, -.343, 0, 90, -36, 32); dt = np.hypot(np.maximum(np.maximum(-134 - X, X + 88), 0), np.maximum(np.maximum(1076 - Z, Z - 1106), 0)); ya = float(np.median(H[da <= 0])); ya = float(yr[(da < 60) & (dr < 1)].mean()) - .1 if abs(ya - yr[(da < 60) & (dr < 1)].mean()) < 2 else ya
wt = 1 - ss((dt - 3) / 30); yt = float(np.median(H[dt <= 0])); H = H * (1 - wt) + yt * wt; w = (1 - ss((da - 2.9) / 40)) * ss(dt / 10); H = H * (1 - w) + ya * w; w = 1 - ss((dr - 2.9) / 40); H = H * (1 - w) + yr * w
dp = np.hypot(np.maximum(np.maximum(11 - X, X - 59), 0), np.maximum(np.maximum(-361 - Z, Z + 329), 0)); yp = float(np.median(H[dp <= 0])); w = 1 - ss((dp - 2.9) / 14); H = H * (1 - w) + yp * w; LEVEL = (dr < 6) | (da < 6) | (dt < 4) | (dp < 6)
say("runway", ky.round(1), "apron", round(ya, 1), "terminal", round(yt, 1), "pitch", round(yp, 1))

# ---- the ground the cliff and Gholghola meshes stand on stays; the step beside it is spread out
CL = np.array(J["cliff"]["pts"]).reshape(-1, 2); im = Image.new("1", (N, N)); ImageDraw.Draw(im).polygon([((x + 2048) / C, (z + 2048) / C) for x, z in np.array(J["gholghola"]).reshape(-1, 2)], fill=1)
dc = reach(dense(CL, 2)[0], 260)[0]; dg = distance_transform_edt(~np.array(im)) * C; hold = np.maximum(1 - ss((dc - 74) / 110), 1 - ss((dg - 4) / 70)); FIX = (dc <= 74) | (dg <= 4)

# ---- roads and rivers: where they run
RV = PLAN["rivers"]; RD = PLAN["roads"]; BR = PLAN["bridges"]; rl = [np.array(r["p"], float).reshape(-1, 2) for r in RV]; rq = np.concatenate([dense(p, 1.5)[0] for p in rl]); dv = reach(rq, 90)[0]
wide = [np.array(r["p"], float).reshape(-1, 3)[:, [0, 2]] for r in RD]; allr = np.concatenate([dense(p, 1.5)[0] for p in wide]); dw = reach(allr, 60)[0]

# ---- terraces: level steps along the slope where fields lie on sloping ground, broken at the edges of field groups; every step keeps its mean height
Hb = G(H, 9); sl = slope(Hb, 4); fld = green * (1 - ss((B[..., 2] - .12) / .3)); k = fld * ss((sl - .028) / .015) * (1 - ss((sl - .10) / .05)) * ss((dw - 6) / 8) * ss((dv - 10) / 10) * ss((dc - 190) / 40) * ss((dg - 80) / 40) * ~LEVEL
sd = rng.uniform(-2048, 2048, (900, 2)); wob = [G(rng.standard_normal((N, N)), 20) for _ in range(3)]; wob = [w / w.std() for w in wob]; pid = cKDTree(sd).query(np.c_[(X + wob[0] * 9).ravel(), (Z + wob[1] * 9).ravel()], workers=4)[1].reshape(N, N)
step = np.where(at(sl, *sd.T) > .055, 1.3, .8)[pid]; ph = (H + wob[2] * .15) / step + rng.random(len(sd))[pid]; fr = ph - np.floor(ph); wd = np.clip(1.6 * sl * C / step, .08, .5); edge = ss((fr - .5) / wd + .5); lift = G((np.floor(ph) + edge - ph) * step, .7) * G(k, 2); H += lift
ter = np.where(k > .4, (np.floor(ph + .5).astype(np.int64) * 31 + pid * 977) % 32000 + 1, 0); np.save(GEO + "/terrace.npy", ter.astype(np.int16)); say("terraced share", (k > .4).mean().round(3), "largest lift", np.abs(lift).max().round(2))
H = H * (1 - hold) + old * hold

# ---- rivers: water level from the ground beside them, always falling, then a bed with a cut bank outside a bend and a bar inside
Hs = G(H, 3); wat = []; RL = []
for r, p in zip(RV, rl):
    tn = np.gradient(p, axis=0); tn /= np.maximum(np.hypot(*tn.T), 1e-6)[:, None]; nr = np.c_[-tn[:, 1], tn[:, 0]]; hw = r["w"] / 2; bank = np.min([np.max([at(Hs, *(p + sgn * nr * (hw + d)).T) for d in (2, 6, 10)], 0) for sgn in (1, -1)], 0)
    y = gaussian_filter1d(bank, 4, mode="nearest"); down = y[:8].mean() > y[-8:].mean(); y = np.minimum.accumulate(y) if down else np.minimum.accumulate(y[::-1])[::-1]; y = gaussian_filter1d(y, 5, mode="nearest") - (.9 if hw > 4 else .55); y = np.minimum(y, bank - .25); y = np.minimum.accumulate(y) if down else np.minimum.accumulate(y[::-1])[::-1]
    wat.append(y); th = np.unwrap(np.arctan2(tn[:, 1], tn[:, 0])); cv = gaussian_filter1d(np.gradient(th) / 6, 3) * hw * 2; q_, u_, s_ = dense(p, 1.0); f = lambda v: np.interp(u_, s_, v); RL.append(np.c_[q_, f(y), np.full(len(q_), hw), f(tn[:, 0]), f(tn[:, 1]), f(np.clip(cv, -.8, .8))])
JOIN = []
for a_, b_ in [(i, j) for i in range(len(rl)) for j in range(len(rl)) if i != j]:  # a side stream does not end above or below the river it meets
    for e in (0, -1):
        dd_ = np.hypot(*(rl[b_] - rl[a_][e]).T)
        if dd_.min() < 25 and RV[a_]["w"] < RV[b_]["w"] + (a_ > b_): JOIN.append((a_, e, b_, dd_.argmin())); say("stream", a_, "meets", b_, "levels", wat[a_][e].round(2), wat[b_][dd_.argmin()].round(2))
for a_, e, b_, m_ in sorted(JOIN, key=lambda j: j[0]):
    n_ = len(wat[a_]); w = 1 - ss((np.arange(n_) if e == 0 else np.arange(n_)[::-1]) / min(12, n_ / 2)); wat[a_] = wat[a_] + (wat[b_][m_] - wat[a_][e]) * w
for r_, p, y in zip(RL, rl, wat): u_ = dense(p, 1.0)[1:]; r_[:, 2] = np.interp(u_[0], u_[1], y)
Q = np.concatenate(RL); d, i = reach(Q[:, :2], 40); lv, hw = Q[i, 2], Q[i, 3]; side = np.sign((X - Q[i, 0]) * -Q[i, 5] + (Z - Q[i, 1]) * Q[i, 4]) * Q[i, 6]  # > 0 inside of the bend
RIV = (d, lv, hw, side); say("rivers cut lines", len(Q))

# ---- roads: a smooth line along each one, level across, soft sides
HR = G(H, 2.5); nodes = {}; prof = []
for r, p in zip(RD, wide): nodes.setdefault(r["a"], p[0]); nodes.setdefault(r["b"], p[-1])
ids = list(nodes); ny = dict(zip(ids, at(G(H, 5), *np.array([nodes[k] for k in ids]).T)))
deck, skip = [], []
for b in BR:
    j = np.hypot(Q[:, 0] - b["x"], Q[:, 1] - b["z"]).argmin(); f = np.array([math.sin(b["yaw"]), math.cos(b["yaw"])]); e = [at(HR, b["x"] + s * f[0] * (b["len"] / 2 + 4), b["z"] + s * f[1] * (b["len"] / 2 + 4))[0] for s in (1, -1)]; deck.append(max(float(np.mean(e)), Q[j, 2] + (1.7 if Q[j, 3] > 4 else 1.0 if b.get("v3") else 1.3) if math.hypot(Q[j, 0] - b["x"], Q[j, 1] - b["z"]) < b["len"] / 2 + 3 else -99) + .05); lone = abs(e[0] - e[1]) > 5 and math.hypot(Q[j, 0] - b["x"], Q[j, 1] - b["z"]) > b["len"] / 2 + 3; skip.append(lone); say("bridge", b["x"], b["z"], "deck", round(deck[-1], 2), "water", Q[j, 2].round(2), "was", b.get("y"))
def pull(x, z, y):  # roads rise to the deck of a bridge and lie level on it
    for b, h, no in zip(BR, deck, skip):
        if no: continue  # a culvert on a slope, nothing to level
        dx, dz = x - b["x"], z - b["z"]; s, c = math.sin(b["yaw"]), math.cos(b["yaw"]); al, ac = np.abs(dx * s + dz * c), np.abs(dx * c - dz * s); k = (1 - ss((al - b["len"] / 2 - 1) / 30)) * (1 - ss((ac - b["w"] / 2 - 2) / 8)); y = y * (1 - k) + (h - .05) * k
    return y
for k_ in ids: ny[k_] = float(pull(np.array([nodes[k_][0]]), np.array([nodes[k_][1]]), np.array([ny[k_]]))[0])
pts = []
for r, p in zip(RD, wide):
    q_, u_, s_ = dense(p, 2.0); y = at(HR, *q_.T); sg = 12 if r["paved"] or r["w"] >= 7 else 7 if r["w"] >= 4 else 3; L_ = u_[-1]; y0, y1 = ny[r["a"]], ny[r["b"]]
    y = gaussian_filter1d(np.r_[2 * y[0] - y[::-1], y, 2 * y[-1] - y[::-1]], sg / 2)[len(y):2 * len(y)]; w0, w1 = (1 - ss(u_ / min(30, L_))), (1 - ss((L_ - u_) / min(30, L_))); y = y + (y0 - y[0]) * w0 + (y1 - y[-1]) * w1; y = pull(q_[:, 0], q_[:, 1], y); prof.append(np.interp(s_, u_, y)); pts.append(np.c_[q_, y, np.full(len(q_), r["w"] / 2), np.full(len(q_), float(r["w"] >= 3))])
R_ = np.concatenate(pts); near = np.flatnonzero(dw.ravel() < 34); num, den, cov = (np.zeros(len(near)) for _ in range(3)); D6, I6 = cKDTree(R_[:, :2]).query(P2[near], k=12, distance_upper_bound=34, workers=4); ok = np.isfinite(D6); I6 = np.where(ok, I6, 0)
hwid = R_[I6, 3]; ed = np.where(ok, D6 - hwid, 99); wg = np.where(ok, 1 / (np.maximum(ed, 0) + .35)**3 * hwid, 0); yy = (wg * R_[I6, 2]).sum(1) / np.maximum(wg.sum(1), 1e-9); e = ed.min(1); ed_ = np.full(N * N, 99.); ed_[near] = e; ed_ = ed_.reshape(N, N); yf = H.copy().ravel(); yf[near] = yy; yf = yf.reshape(N, N)
diff = np.abs(yf - H); soft = np.clip(3 + G(diff, 3) * 2.2, 3, 22); nar = np.zeros(N * N); nar[near] = np.where(hwid[np.arange(len(near)), ed.argmin(1)] < 1.4, .6, 1); w = (1 - ss((ed_ - 1.2) / soft)) * np.where(ed_ < 90, nar.reshape(N, N), 0); H0 = H.copy(); H = H * (1 - w) + yf * w
paved = np.concatenate([dense(p, 2.)[0] for r, p in zip(RD, wide) if r["w"] >= 5 and r["paved"]]); say("roads", len(RD), "largest cut or fill on a road", np.abs(H - H0)[ed_ < 0].max().round(1), "p95", np.percentile(np.abs(H - H0)[ed_ < 0], 95).round(2))
w = (dr < 6) | (da < 6); H = np.where(w, H0, H)
def rect(x, z, a, ha, hb): u, v = (X - x) * a[0] + (Z - z) * a[1], (Z - z) * a[0] - (X - x) * a[1]; return np.hypot(np.maximum(np.abs(u) - ha, 0), np.maximum(np.abs(v) - hb, 0))
H = np.where(rect(-335, 140, (.857, -.515), 34, 34) <= 0, np.minimum(H, 51.), H)  # the cultural centre is dug into the plateau edge
w = 1 - ss((rect(-115, 1122, (.943, -.333), 62, 18) - 1.5) / 8); H = H * (1 - w) + float(np.median(H[w > .99])) * w  # apron in front of the terminal; H = np.where(FIX, old, H)

# ---- cut the rivers last, tracks keep their fords
d, lv, hw, side = RIV; deep = np.where(hw > 4, .95, .6); off = d / np.maximum(hw, .1); bed = lv - deep * (1 - ss((off - .3 + np.clip(side, 0, .6) * .5) / .75)); outb = np.maximum(d - hw - .3, 0); rise = np.where(side > .12, .10 + .0 * d, np.where(side < -.12, .75, .38)); top = lv + .05 + outb * rise; aim = np.where(d <= hw + .3, bed, top)
use = d < hw + np.where(side > .12, 9, 6); ford = np.zeros((N, N), bool); tr = [dense(p, 1.5)[0] for r, p in zip(RD, wide) if r["w"] < 4.5]
if tr: ford = reach(np.concatenate(tr), 8)[0] < 2.2
under = np.zeros((N, N), bool); H1 = H.copy(); cut = use & ~FIX; H = np.where(cut, np.where(ford, np.minimum(H, np.maximum(aim, lv - .25)), np.minimum(H, aim)), H)
low = cut & (d < hw + 5) & (H < lv + .15) & (d > hw + .3); H = np.where(low, np.minimum(lv + .15 + outb * .08, np.maximum(H, lv + .15)), H)  # no ground below the water outside the channel
H = np.where(FIX, old, H)
H = np.where(H > hi - 12, hi - 12 + 11.9 * np.tanh((H - hi + 12) / 11.9), H); H = np.maximum(H, lo + .01)
q16 = np.clip(np.round((H - lo) / (hi - lo) * 65535), 0, 65535).astype("<u2"); q16[FIX] = np.fromfile(F + "height.bin", "<u2").reshape(N, N)[FIX]; q16.tofile(OUT + "/height.bin.new"); os.replace(OUT + "/height.bin.new", OUT + "/height.bin")
json.dump(dict(rivers=[[round(float(v), 2) for v in y] for y in wat], bridges=[round(v, 2) for v in deck], roads=[[round(float(v), 2) for v in y] for y in prof], nodes={str(k): round(v, 2) for k, v in ny.items()}, pitch=round(yp, 2)), open(GEO + "/height3_out.json", "w"), separators=(",", ":"))
b = np.abs(np.concatenate([(lambda y: y[4:] + y[:-4] - 2 * y[2:-2])(at(H, *dense(p, 1.)[0].T)) for r, p in zip(RD, wide) if r["paved"] and len(dense(p, 1.)[0]) > 9])); say("done. lumps on paved roads over 4 m, cm: p50 p90 p99", np.percentile(b * 100, [50, 90, 99]).round(1), "| change against v2 p5 p50 p95", np.percentile(H - old, [5, 50, 95]).round(1))

# ---- the far ground: 41 km each way, lowered by the curve of the earth; odd values mark ground that can be seen from the play area
FR, FH, FLO, FHI = 2049, 40960., -1100., 2600.; fg = np.linspace(-FH, FH, FR); FX, FZ = np.meshgrid(fg, fg); FY = np.full((FR, FR), np.nan)
for k in ("N34E067", "N34_00_E068", "N35_00_E067", "N35_00_E068"):
    with rasterio.open(f"{GEO}/cop/{k}.tif") as d: a, t = G(d.read(1).astype(np.float64), .4), d.transform
    i, j = ((LAT0 - FZ / MZ) - t.f) / t.e - .5, ((LON0 + FX / MX) - t.c) / t.a - .5; m = (i > -.6) & (j > -.6) & (i < a.shape[0] - .4) & (j < a.shape[1] - .4); FY[m] = map_coordinates(a, [i[m], j[m]], order=1, mode="nearest") - Y0
assert not np.isnan(FY).any(); FY -= (FX**2 + FZ**2) * .87 / (2 * 6371000)
@njit(parallel=False)
def viewshed(f, vx, vz, vy, half, cell, inner):
    n = f.shape[0]; seen = np.zeros((n, n), np.uint8)
    for v in range(len(vx)):
        for a in range(2000):
            s, c = np.sin(a * np.pi / 1000), -np.cos(a * np.pi / 1000); best = -9.; d = 60.
            while True:
                x = vx[v] + s * d; z = vz[v] + c * d; i = int((x + half) / cell + .5); j = int((z + half) / cell + .5)
                if i < 1 or j < 1 or i >= n - 1 or j >= n - 1: break
                e = (f[j, i] - vy[v]) / d
                if e > best - .0025: seen[j, i] = 1
                if e > best: best = e
                d += max(30., d * .0032)
    return seen
vg = np.linspace(-1990, 1990, 9); vx, vz = (a.ravel() for a in np.meshgrid(vg, vg)); SE = viewshed(FY, vx, vz, at(H, vx, vz) + 40, FH, 2 * FH / (FR - 1), 2048.)
q = np.clip(np.round((FY - FLO) / (FHI - FLO) * 65535 / 2) * 2, 0, 65534).astype("<u2") | SE.astype("<u2"); q.tofile(OUT + "/far_height.bin.new"); os.replace(OUT + "/far_height.bin.new", OUT + "/far_height.bin"); say("far ground", FY.min().round(), FY.max().round(), "seen from the play area", SE.mean().round(3))

# ---- far colour: Sentinel-2 of 5 July 2020 (tiles 42SUD and 42SVD), snow only where the picture has it
if os.path.exists(GEO + "/s2/far_VD_SCL.npz"):
    CR = 2048; cg = (np.arange(CR) + .5) / CR * 2 * FH - FH; CX, CZ = np.meshgrid(cg, cg); ce, cn = transform("EPSG:4326", "EPSG:32642", (LON0 + CX / MX).ravel().tolist(), (LAT0 - CZ / MZ).ravel().tolist()); ce, cn = np.array(ce).reshape(CR, CR), np.array(cn).reshape(CR, CR)
    im = np.zeros((CR, CR, 3)); sc = np.zeros((CR, CR)); got = np.zeros((CR, CR), bool)
    for tile in ("UD", "VD"):
        def rd(b, order, s=0): f = np.load(f"{GEO}/s2/far_{tile}_{b}.npz"); v, k = f["a"].astype(float), f["t"]; v = G(v, s) if s else v; c = [(cn - k[3]) / k[2] - .5, (ce - k[1]) / k[0] - .5]; return map_coordinates(v, c, order=order, mode="constant", cval=0)
        px = np.dstack([rd(b, 1, .8) for b in ("B04", "B03", "B02")]); m = (px.min(2) > 0) & ~got & (rd("B04", 0) > 0); im[m] = px[m]; sc[m] = (rd("SCL", 0) == 11)[m]; got |= m
    say("far colour covers", got.mean().round(3)); miss = distance_transform_edt(~got, return_indices=True)[1]; im = im[miss[0], miss[1]]
    lum = im.mean(2); snow = np.clip(G(((sc > 0) & (lum > 3000) | (lum > 3600) & (im[..., 2] > .86 * im[..., 0])).astype(float), .7) * 1.4, 0, 1) * ss((map_coordinates(FY, [(CZ + FH) / 40, (CX + FH) / 40], order=1) - 1300) / 200)
    v = np.clip(im / 10000, 0, 1); v = np.where(v <= .0031308, v * 12.92, 1.055 * np.maximum(v, 1e-6)**(1 / 2.4) - .055); ref = np.asarray(Image.open(F + "far_color.jpg").convert("RGB")).astype(float) / 255; mid = np.abs(cg) < 20480; a_, b_ = ref.reshape(-1, 3), v[np.ix_(mid, mid)].reshape(-1, 3); v = (v - b_.mean(0)) * np.clip(a_.std() / b_.std(), .6, 1.4) + a_.mean(0)
    wood = np.clip(G(ss((v[..., 1] - v[..., 0] * 1.01) / .025), .6), 0, 1)[..., None] * .9; v = v * (1 - wood) + (np.array([.45, .475, .27]) + (v - np.stack([G(v[..., q] * wood[..., 0], 8) / (G(wood[..., 0], 8) + 1e-3) for q in range(3)], 2)) * wood) * wood  # irrigated ground: as light as the near fields (measured in the game at the map edge), the field pattern stays
    v = np.clip(v, .02, .6) * (1 - snow[..., None]) + np.array([.93, .95, .97]) * snow[..., None]; Image.fromarray((v * 255).round().astype(np.uint8)).save(OUT + "/far_color.jpg", quality=90); say("far colour: snow share", snow.mean().round(4))
