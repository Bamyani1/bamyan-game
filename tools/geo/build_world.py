"""Real Bamyan (OSM + DEM + Sentinel-2) -> game world data in public/data. Metres, x east, z south, y = elevation - 2490."""
import sys, json, math, time, zlib
import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import gaussian_filter, gaussian_filter1d, distance_transform_edt, map_coordinates, zoom
from scipy.spatial import cKDTree
from common import *
src, out = sys.argv[1], sys.argv[2]; t0 = time.time(); rng = np.random.default_rng(7)
say = lambda *a: print(f"[{time.time()-t0:5.1f}s]", *a, flush=True)
Y0 = 2490.0; R = 2049; CELL = 2 * HALF / (R - 1)
g = np.linspace(-HALF, HALF, R); X, Z = np.meshgrid(g, g)
O = json.load(open(src + "/osm_merged.json")); N, W = O["nodes"], O["ways"]
pts = lambda nd: [ll2xz(*N[str(i)][:2]) for i in nd if str(i) in N]
def at(a, x, z): return map_coordinates(a, [(np.atleast_1d(z) + HALF) / CELL, (np.atleast_1d(x) + HALF) / CELL], order=1, mode="nearest")
def noise(scale, seed, octv=4):
    r = np.random.default_rng(seed); a = np.zeros((R, R), np.float32); amp = 1.; tot = 0
    for o in range(octv):
        n = max(4, int(2 * HALF / scale * 2**o) + 3); q = r.standard_normal((n, n)).astype(np.float32)
        a += amp * zoom(q, R / n, order=3, grid_mode=True, mode="nearest")[:R, :R]; tot += amp; amp *= .5
    return a / tot
def raster(polys, width=None, up=1):
    im = Image.new("L", (R * up, R * up)); d = ImageDraw.Draw(im)
    for i, p in enumerate(polys):
        q = [((x + HALF) / CELL * up, (z + HALF) / CELL * up) for x, z in p]
        if width is None:
            if len(q) > 2: d.polygon(q, fill=255)
        else: d.line(q, fill=255, width=max(1, round((width[i] if hasattr(width, "__len__") else width) / CELL * up)), joint="curve")
    a = np.asarray(im, np.float32) / 255
    return a.reshape(R, up, R, up).mean((1, 3)) if up > 1 else a
def resample(p, step):
    p = np.asarray(p, float); s = np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))]
    k = max(2, int(s[-1] / step) + 1); u = np.linspace(0, s[-1], k)
    return np.c_[np.interp(u, s, p[:, 0]), np.interp(u, s, p[:, 1])]

H = sample(src, "dem", 14, X, Z, 3).astype(np.float32) - Y0
S = sample(src, "s2", 14, X, Z, 1).astype(np.float32)
Hs = gaussian_filter(H, 9 / CELL); steep = np.hypot(*np.gradient(gaussian_filter(H, 8), CELL))
H = Hs + (gaussian_filter(H, 3) - Hs) * np.clip(steep * 3, 0, 1)
r_, g_, b_ = S[..., 0], S[..., 1], S[..., 2]; exg = (g_ - r_) / (r_ + g_ + b_ + 1)
veg = np.clip((exg + .035) / .06, 0, 1); dark = np.clip((92 - (r_ + g_ + b_) / 3) / 22, 0, 1) * np.clip(1.4 - steep * 6, 0, 1)   # dense groves read as near-black from orbit
veg = np.clip(gaussian_filter(np.maximum(veg, dark), 1.4) * 1.25, 0, 1) * np.clip(1.5 - steep * 4, 0, 1)
say("base", H.min(), H.max(), "veg share", veg.mean())

# ---- cliff: floor level runs 44 m into the rock, then the plateau; the cliff mesh covers the face and the cap
CL = resample(pts(next(w for w in W.values() if w[1].get("natural") == "cliff" or w[1].get("historic") == "cliff" or 0)[0]) if any(w[1].get("natural") == "cliff" for w in W.values()) else pts(W["565058292"][0]), 4)
CL = resample(np.c_[gaussian_filter1d(CL[:, 0], 9, mode="nearest"), gaussian_filter1d(CL[:, 1], 9, mode="nearest")], 4)
tan = np.gradient(CL, axis=0); tan /= np.linalg.norm(tan, axis=1)[:, None]; nor = np.c_[-tan[:, 1], tan[:, 0]]   # +nor = out of the face, to the south
sl = np.r_[0, np.cumsum(np.hypot(*np.diff(CL, axis=0).T))]; L = sl[-1]
kd = cKDTree(CL); dist, ix = kd.query(np.c_[X.ravel(), Z.ravel()], workers=-1, distance_upper_bound=420)
ok = np.isfinite(dist); ix = np.where(ok, ix, 0); v = np.c_[X.ravel(), Z.ravel()] - CL[ix]
d = np.where(ok, -(v * nor[ix]).sum(1), 9e3).reshape(R, R); ix = ix.reshape(R, R); al = np.abs((v * tan[ix.ravel()]).sum(1)).reshape(R, R); near = (al < 6) & ok.reshape(R, R)
foot = np.array([np.median(at(H, *(c + n * np.array([35., 60, 90])[:, None]).T)) for c, n in zip(CL, nor)])
foot = gaussian_filter1d(foot, 14, mode="nearest") + 2.5
back = gaussian_filter1d(np.array([at(H, *(c - n * 95)) for c, n in zip(CL, nor)]).ravel(), 10, mode="nearest")
BIG, SMALL = np.array([-1004., -718.]), np.array([-215., -955.])
sb, ss = sl[kd.query(BIG)[1]], sl[kd.query(SMALL)[1]]
need = 62 + 34 * np.exp(-((sl - sb) / 260)**2) + 20 * np.exp(-((sl - ss) / 230)**2) + 5 * np.sin(sl / 47) + 3 * np.sin(sl / 19 + 1)
ends = np.clip(np.minimum(sl + 10, L - sl + 10) / 90, 0, 1); ends = ends * ends * (3 - 2 * ends)
top = np.maximum(back, foot + need); top = foot + (top - foot) * (.35 + .65 * ends)
fI, tI = foot[ix], top[ix]
tal = np.clip(1 + d / 42, 0, 1)
front = np.where(near & (d <= 0) & (d > -120), H * np.clip(-d / 80, 0, 1) + fI * (1 - np.clip(-d / 80, 0, 1)) + 7.5 * tal**2.2, H)
inside = near & (d > 0) & (d <= 44); behind = near & (d > 44) & (d < 400)
k = np.clip((d - 44) / 210, 0, 1); k = k * k * (3 - 2 * k)
H = np.where(inside, fI + 7.5, front); H = np.where(behind, np.maximum(H, tI) * (1 - k) + H * k, H)
Hc = gaussian_filter(H, 1.0); side = ok.reshape(R, R) & ~near & (dist.reshape(R, R) < 120); H = np.where(side, gaussian_filter(H, 5), H)
H = np.where(near & (np.abs(d - 44) > 6) & (d > -130) & (d < 420), Hc, H).astype(np.float32)
say("cliff len", round(L), "foot", foot.min().round(1), foot.max().round(1), "top", top.min().round(1), top.max().round(1), "big s", round(sb), "small s", round(ss))

# ---- rock and hill detail
steep = np.hypot(*np.gradient(gaussian_filter(H, 3), CELL)); bare = np.clip(1 - veg * 1.6, 0, 1) * np.clip((steep - .08) * 5, 0, 1)
bare *= ~(near & (d > -60) & (d < 60)); rid = 1 - np.abs(noise(110, 3, 5)) * 1.7
H += (rid * 2.6 - 1.3 + noise(22, 4, 3) * .8) * bare + noise(60, 5, 4) * .22 * (1 - bare)

# ---- rivers
RW = {"river": 11., "stream": 5.}; rivers = []
for w, (nd, t) in W.items():
    if t.get("waterway") in RW:
        p = [q for q in pts(nd)]; run = []
        for q in p + [(9e9, 9e9)]:
            if abs(q[0]) < HALF + 60 and abs(q[1]) < HALF + 60: run.append(q)
            else:
                if len(run) > 2: rivers.append((RW[t["waterway"]], resample(run, 6)))
                run = []
rout = []
for wd, p in rivers:
    p = np.c_[gaussian_filter1d(p[:, 0], 1.2, mode="nearest"), gaussian_filter1d(p[:, 1], 1.2, mode="nearest")]
    y = gaussian_filter1d(at(gaussian_filter(H, 4), p[:, 0], p[:, 1]), 6, mode="nearest"); y = np.minimum.accumulate(y) if y[0] > y[-1] else np.minimum.accumulate(y[::-1])[::-1]
    rout.append((wd, p, y - .9))
rp = np.concatenate([np.c_[p, y, np.full(len(p), wd)] for wd, p, y in rout]); rk = cKDTree(rp[:, :2])
rd, ri = rk.query(np.c_[X.ravel(), Z.ravel()], workers=-1, distance_upper_bound=60); rd = rd.reshape(R, R); ri = np.where(np.isfinite(rd), ri.reshape(R, R), 0)
wy, hw = rp[ri, 2], rp[ri, 3] / 2; bed = wy - .9; e = np.clip((rd - hw) / 9, 0, 1); e = e * e * (3 - 2 * e)
RIV = (H, wy, bed, e, rd, hw)
say("rivers", len(rout), "points", len(rp))

# ---- roads
WID = dict(primary=9, secondary=8, tertiary=7, unclassified=5.5, residential=4.6, service=4.5, track=3.2, path=1.8, footway=1.8)
use = {}
ways = [(w, nd, t) for w, (nd, t) in W.items() if t.get("highway") in WID and not t.get("name:en", "").startswith("Construction of")]
for _, nd, _ in ways:
    for j, i in enumerate(nd): use[i] = use.get(i, 0) + (2 if j in (0, len(nd) - 1) else 1)
edges, gnodes = [], {}
def gid(x, z):
    k = (round(x, 1), round(z, 1)); gnodes.setdefault(k, len(gnodes)); return gnodes[k]
for w, nd, t in ways:
    seg = []
    for j, i in enumerate(nd):
        inn = str(i) in N and max(map(abs, ll2xz(*N[str(i)][:2]))) < HALF - 8
        if inn: seg.append(ll2xz(*N[str(i)][:2]))
        if len(seg) > 1 and (not inn or use[i] > 1 or j == len(nd) - 1): edges.append((t, seg)); seg = [seg[-1]] if inn else []
        elif not inn: seg = []
roads = []; acc = np.zeros((R, R)); wt = np.zeros((R, R)); Hg = gaussian_filter(H, 3)
for t, p in edges:
    c = t["highway"]; q = resample(p, 5); 
    if len(q) > 6: m = np.c_[gaussian_filter1d(q[:, 0], 1.3, mode="nearest"), gaussian_filter1d(q[:, 1], 1.3, mode="nearest")]; m[0], m[-1] = q[0], q[-1]; q = m
    roads.append(dict(cls=c, w=WID[c], paved=c in ("primary", "secondary") or t.get("surface") in ("asphalt", "paved"), name=t.get("name:en") or t.get("name") or "", oneway=t.get("oneway") == "yes", p=q, a=gid(*q[0]), b=gid(*q[-1])))
npos = np.array(list(gnodes)); ny = at(gaussian_filter(H, 6), npos[:, 0], npos[:, 1])
for r in roads:
    p = r["p"]; y = at(Hg, p[:, 0], p[:, 1]); n = len(y)
    if n > 4: y = gaussian_filter1d(np.r_[np.full(8, ny[r["a"]]), y, np.full(8, ny[r["b"]])], 3.5 if WID[r["cls"]] > 5 else 2, mode="nearest")[8:-8]
    y[0], y[-1] = ny[r["a"]], ny[r["b"]]; r["y"] = y
order = sorted(roads, key=lambda r: r["w"])
AP = np.concatenate([np.c_[resample(np.c_[r["p"]], 2.0), np.interp(np.linspace(0, 1, len(resample(r["p"], 2.0))), np.linspace(0, 1, len(r["y"])), r["y"]), np.full(len(resample(r["p"], 2.0)), r["w"])] for r in order])
ak = cKDTree(AP[:, :2]); q4, i4 = ak.query(np.c_[X.ravel(), Z.ravel()], k=6, workers=-1, distance_upper_bound=22)
fin = np.isfinite(q4); i4 = np.where(fin, i4, 0); half = AP[i4, 3] / 2; ed = np.where(fin, np.clip(1 - (q4 - half - .8) / 7, 0, 1), 0); wgt = ed**2 / (1 + q4**2 * .2) * AP[i4, 3]; wgt = np.where(fin, wgt, 0)
ry = (wgt * AP[i4, 2]).sum(1) / np.maximum(wgt.sum(1), 1e-9); rb = ed.max(1); rb = rb * rb * (3 - 2 * rb)
keep = ~(near & (d > -4) & (d < 60)); rb = rb.reshape(R, R) * keep; H = H * (1 - rb) + ry.reshape(R, R) * rb
rdist = np.where(fin, q4 - half, 99).min(1).reshape(R, R)
say("roads", len(roads), "graph nodes", len(gnodes))
_, wy, bed, e, rd, hw = RIV; carve = np.where(np.isfinite(rd), 1 - e, 0); H = np.where(np.isfinite(rd), np.minimum(H, bed * carve + H * (1 - carve)), H)
bridges = []; wide = [r for r in roads if r["w"] >= 4.5]
for r in wide:
    p = r["p"]; dd, ii = rk.query(p); inr = dd < rp[ii, 3] / 2
    j = 0
    while j < len(p):
        if inr[j]:
            k2 = j
            while k2 + 1 < len(p) and inr[k2 + 1]: k2 += 1
            m = (j + k2) // 2; a, b = p[max(0, m - 2)], p[min(len(p) - 1, m + 2)]
            y = max(r["y"][m], rp[ii[m], 2] + 1.5)
            twin = next((q for q in bridges if math.hypot(p[m][0] - q["x"], p[m][1] - q["z"]) <= 14), None)
            if twin:  # second lane of the same crossing: one wider deck
                off = (p[m][0] - twin["x"]) * math.cos(twin["yaw"]) - (p[m][1] - twin["z"]) * math.sin(twin["yaw"])
                if abs(off) > 2: twin.update(x=round(twin["x"] + math.cos(twin["yaw"]) * off / 2, 1), z=round(twin["z"] - math.sin(twin["yaw"]) * off / 2, 1), w=round(twin["w"] + abs(off), 1))
            else: bridges.append(dict(x=round(p[m][0], 1), z=round(p[m][1], 1), y=round(float(y), 2), yaw=round(math.atan2(b[0] - a[0], b[1] - a[1]), 3), w=r["w"] + 1.6, len=round(min(40., (k2 - j) * 5 + rp[ii[m], 3] + 10), 1)))
            j = k2
        j += 1

# ---- buildings
bz = np.concatenate([r["p"] for r in roads if r["name"] == "خیابان بازار"]) if any(r["name"] == "خیابان بازار" for r in roads) else np.zeros((1, 2)); bk = cKDTree(bz)
B = []; foots = []
for w, (nd, t) in W.items():
    if "building" not in t: continue
    p = np.array(pts(nd)[:-1])
    if len(p) < 3: continue
    c = p.mean(0)
    if max(abs(c)) > HALF - 12: continue
    area = .5 * abs(np.dot(p[:, 0], np.roll(p[:, 1], 1)) - np.dot(p[:, 1], np.roll(p[:, 0], 1)))
    if area < 7: continue
    if min(math.hypot(p[0][0] + 981, p[0][1] + 672), math.hypot(p[0][0] + 983, p[0][1] + 660)) < 1: continue  # would wall off the walk up to the great niche
    if kd.query(c)[0] < 50 and at(d, *c) > -14: continue
    db = bk.query(c)[0]; rdc = at(rdist, *c); u = zlib.crc32(str(w).encode()) / 2**32
    if rdc < .3 and rdc != 99 and area < 60: continue
    lv = t.get("building:levels"); kind = ("mosque" if t["building"] == "mosque" or t.get("amenity") == "place_of_worship" else "construction" if t["building"] == "construction" else
        "civic" if t["building"] in ("school", "university", "hospital", "hotel", "public") or t.get("amenity") or t.get("tourism") else "shop" if db < 34 and area < 420 else "modern" if (c[1] > 1100 and u < .55) or (db < 150 and u < .4) else "mud")
    h = float(lv.split(";")[0]) * 3.2 if lv and lv[0].isdigit() else dict(mosque=6.5, construction=4, civic=6.6 if u < .5 else 3.6, shop=6.4 if u < .22 else 3.7, modern=6.4 if u < .3 else 3.4, mud=3.1 + u * .9 if u < .9 else 5.8)[kind]
    gy = at(H, p[:, 0], p[:, 1]); B.append(dict(k=kind, h=round(h, 1), y=round(float(gy.mean()), 2), lo=round(float(gy.min()), 2), p=[round(float(q), 1) for q in p.ravel()], s=round(u, 4), n=t.get("name:en") or t.get("name") or ""))
    foots.append(p)
pad = raster(foots); lab = np.zeros((R, R), np.float32); im = Image.new("F", (R, R)); dr = ImageDraw.Draw(im)
for b, p in zip(B, foots): dr.polygon([((x + HALF) / CELL, (z + HALF) / CELL) for x, z in p], fill=b["y"])
py = np.asarray(im); H = np.where(pad > 0, H * .25 + py * .75, H)
urban = np.clip(gaussian_filter(pad, 5) * 3.2, 0, 1)
say("buildings", len(B), {k: sum(b["k"] == k for b in B) for k in ("mud", "shop", "modern", "civic", "mosque", "construction")}, "bridges", len(bridges))

# ---- fields: small irrigated plots, long side downhill to the river
cx, cz = 62., 25.
fs = rng.uniform(-HALF, HALF, (520, 2)); fk = cKDTree(fs); wx, wz = X + noise(120, 12, 2) * 26, Z + noise(120, 13, 2) * 26
fi = fk.query(np.c_[wx.ravel(), wz.ravel()], workers=-1)[1].reshape(R, R)          # patches of plots, each turned across its own slope
Hb = gaussian_filter(H, 45 / CELL); gz_, gx_ = np.gradient(Hb, CELL); fa = np.arctan2(at(gz_, *fs.T), at(gx_, *fs.T)) + np.pi / 2 + rng.normal(0, .12, len(fs)); va = fa[fi]
ca, sa = np.cos(va), np.sin(va); lx, lz = wx - fs[fi, 0], wz - fs[fi, 1]; U, V = (lx * ca + lz * sa) / cx + fi * 13, (-lx * sa + lz * ca) / cz + fi * 7; V = V + .5 * (np.floor(U) % 2)
fu, fv = U - np.floor(U), V - np.floor(V); edge = np.minimum(np.minimum(fu, 1 - fu) * cx, np.minimum(fv, 1 - fv) * cz)
hsh = np.modf(np.abs(np.sin(np.floor(U) * 127.1 + np.floor(V) * 311.7)) * 43758.5453)[0]
crop = np.select([hsh < .42, hsh < .72, hsh < .88, hsh < .95], [1, 2, 3, 4], 5)   # potato, wheat, clover, ploughed, orchard
clear = np.clip(rdist / 2.5, 0, 1) * np.clip((np.where(np.isfinite(rd), rd, 60) - hw - 1) / 4, 0, 1) * (1 - np.clip(urban * 1.6, 0, 1)); F = veg * clear
H = H - .28 * np.exp(-(edge / .9)**2) * np.clip(F * 2 - 1, 0, 1)

# ---- trees
def scatter(n, prob):
    x, z = rng.uniform(-HALF + 6, HALF - 6, (2, n)); return np.c_[x, z][rng.random(n) < at(prob, x, z)]
wet = np.where(np.isfinite(rd), np.exp(-((rd - hw - 5) / 5)**2), 0) * np.clip(rdist / 3, 0, 1) * (1 - pad)
eln = (np.abs(edge - .9) < 1.1) * F * (noise(140, 21, 2) > .02); rowr = np.exp(-((rdist - 2.6) / 1.0)**2) * veg * (1 - pad) * (noise(260, 23, 2) > -.12) * np.where(np.isfinite(rd), rd > hw + 3, 1)
grove = np.clip(gaussian_filter(dark, 1) * 1.5 - .25, 0, 1) * clear * (noise(70, 25, 2) > -.12)
orch = (crop == 5) * (edge > 2.5) * F; yard = np.clip(gaussian_filter(pad, 4) * 2, 0, 1) * (gaussian_filter(pad, 1) < .02) * np.clip(rdist / 3, 0, 1) * np.clip(veg * 2 + .15, 0, 1)
T = [np.c_[q, np.full(len(q), k)] for q, k in ((scatter(900000, grove * .16), 0), (scatter(300000, grove * .05), 1), (scatter(700000, eln * .5), 0), (scatter(900000, rowr * .75), 0), (scatter(160000, wet * .16 * np.clip(veg + .3, 0, 1)), 0), (scatter(160000, wet * .16), 1), (scatter(200000, orch * .09), 2), (scatter(200000, yard * .035), 2), (scatter(200000, yard * .03), 0))]
T = np.concatenate(T); T = T[(at(H, T[:, 0], T[:, 1]) < 70) & ~((kd.query(T[:, :2])[0] < 70) & (at(d, T[:, 0], T[:, 1]) > -45))]
pr = cKDTree(T[:, :2]).query_pairs(1.7, output_type="ndarray"); T = np.delete(T, np.unique(pr[:, 1]), 0) if len(pr) else T
tr = np.c_[T[:, 0], at(H, T[:, 0], T[:, 1]), T[:, 1], T[:, 2], rng.uniform(.7, 1.25, len(T)), rng.uniform(0, 6.283, len(T))].astype("<f4"); tr.tofile(out + "/trees.bin")
say("trees", len(tr), [int((T[:, 2] == k).sum()) for k in (0, 1, 2)])

# ---- write
lo, hi = float(H.min()) - 1, float(H.max()) + 1; np.round((H - lo) / (hi - lo) * 65535).astype("<u2").tofile(out + "/height.bin")
slope = np.clip(np.hypot(*np.gradient(H, CELL)), 0, 2) / 2
u8 = lambda a: np.clip(a * 255, 0, 255).astype(np.uint8)
from PIL import ImageDraw, ImageFilter
def bare_hill(size):  # Shahr-e Gholghola is a dry ruin mound: no fields on it
    im = Image.new("L", (size, size)); k = size / 4096; ImageDraw.Draw(im).polygon([((x + 2048) * k, (z + 2048) * k) for x, z in pts(W["827884415"][0])], fill=255); return np.asarray(im.filter(ImageFilter.GaussianBlur(2)), float) / 255
F = F * (1 - bare_hill(F.shape[0]))
road8 = np.clip(1 - (rdist - .3) / 2.2, 0, 1) * keep; Image.fromarray(np.dstack([u8(F), u8(road8), u8(np.where(np.isfinite(rd), np.clip(1 - (rd - hw) / 5, 0, 1), 0))])).save(out + "/splat_a.png")
Image.fromarray(np.dstack([(crop * 40).astype(np.uint8), u8(np.clip(edge / 6, 0, 1)), u8(urban)])).save(out + "/splat_b.png")
wB = np.clip(1 - gaussian_filter(np.maximum(veg, dark), 3) * 2.5, 0, 1) + 1e-4; C = np.stack([gaussian_filter(S[..., i] * wB, 22) / gaussian_filter(wB, 22) for i in range(3)], -1); C = (C * (1 - np.clip(wB, 0, 1)[..., None]) + S * np.clip(wB, 0, 1)[..., None]) / 255; lum = C.mean(-1, keepdims=True); C = lum + (C - lum) * .72; C = C**1.25 * np.array([.86, .88, 1.0]); Image.fromarray(u8(gaussian_filter(C, (1.2, 1.2, 0)))).resize((2048, 2048)).save(out + "/macro.jpg", quality=90)
FR, FH = 1025, 20480.; fg = np.linspace(-FH, FH, FR); fx, fz = np.meshgrid(fg, fg); far = sample(src, "dem", 11, fx, fz, 3) - Y0; flo, fhi = float(far.min()), float(far.max())
np.round((far - flo) / (fhi - flo) * 65535).astype("<u2").tofile(out + "/far_height.bin"); fc = sample(src, "s2", 11, fx, fz) / 255; fl = fc.mean(-1, keepdims=True); fc = (fl + (fc - fl) * .72)**1.25 * np.array([.86, .88, 1.]); Image.fromarray(u8(fc)).save(out + "/far_color.jpg", quality=90)
rr = lambda a, n=2: [round(float(q), n) for q in np.asarray(a).ravel()]
world = dict(origin=dict(lat=LAT0, lon=LON0, y0=Y0), half=HALF, height=dict(res=R, min=lo, max=hi), far=dict(res=FR, half=FH, min=flo, max=fhi),
    cliff=dict(pts=rr(CL, 1), normal=rr(nor, 3), foot=rr(foot + 7.5), top=rr(top), depth=44, big=dict(s=round(float(sb), 1), x=float(BIG[0]), z=float(BIG[1])), small=dict(s=round(float(ss), 1), x=float(SMALL[0]), z=float(SMALL[1]))),
    gholghola=rr(pts(W["827884415"][0]), 1), rivers=[dict(w=w, p=rr(p, 1), y=rr(y)) for w, p, y in rout], bridges=bridges,
    nodes=[[round(float(a), 1), round(float(y), 2), round(float(b), 1)] for (a, b), y in zip(npos, ny)],
    roads=[dict(cls=r["cls"], w=r["w"], paved=bool(r["paved"]), oneway=r["oneway"], name=r["name"], a=r["a"], b=r["b"], p=rr(np.c_[r["p"][:, 0], r["y"], r["p"][:, 1]])) for r in roads],
    places=[dict(n=v[2].get("name:en") or v[2]["name"], x=round(ll2xz(*v[:2])[0]), z=round(ll2xz(*v[:2])[1]), t={k: q for k, q in v[2].items() if k in ("amenity", "shop", "tourism", "historic", "place")}) for v in N.values() if v[2].get("name") and max(map(abs, ll2xz(*v[:2]))) < HALF])
json.dump(world, open(out + "/world.json", "w"), ensure_ascii=False, separators=(",", ":")); json.dump(B, open(out + "/buildings.json", "w"), ensure_ascii=False, separators=(",", ":"))
gy, gx = np.gradient(H, CELL); sh = np.clip(.62 + .5 * (-gx * .6 - gy * .6), .1, 1.1)[..., None]
pv = np.where(F[..., None] > .4, np.array([[60, 90, 40], [70, 110, 45], [170, 150, 70], [90, 130, 60], [120, 95, 70], [70, 100, 50]])[crop], C * 255); pv = pv * (1 - road8[..., None]) + 120 * road8[..., None]; pv = np.where((np.isfinite(rd) & (rd < hw))[..., None], [60, 110, 150], pv); pv = np.where(pad[..., None] > 0, [205, 160, 120], pv) * sh
im = Image.fromarray(np.clip(pv, 0, 255).astype(np.uint8)); dr = ImageDraw.Draw(im)
for x, _, z, k, *_ in tr[::1]: dr.point(((x + HALF) / CELL, (z + HALF) / CELL), fill=(20, 60, 20))
for b in bridges: x, z = (b["x"] + HALF) / CELL, (b["z"] + HALF) / CELL; dr.ellipse((x - 5, z - 5, x + 5, z + 5), outline=(255, 0, 0))
im.save(src + "/preview.png"); say("done")
