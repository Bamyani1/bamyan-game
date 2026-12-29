# Gives the slopes round the lakes the shape the photographs show: long smooth fans of debris with straight rills, and upright walls with buttresses on top of them. Reads finished tiles, changes heights and adds willow bushes, writes them again.
# python -I tools/geo/amir_shape.py <raw> <tiles as amir.py wrote them> <public/data/amir>      (about 2 minutes; then amir_ring.py and amir_ring_sight.py)
import io, json, math, struct, sys, zlib
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
import numba as nb
import numpy as np
from scipy.ndimage import distance_transform_edt as edt, gaussian_filter, map_coordinates, maximum_filter, minimum_filter
import valley
from amir import HALF, T, Height, ss
from PIL import Image
from valley_lib import C, F32, PAD, Grid, blur, say, stretch
M = 577

def read(f: Path):
    b = zlib.decompress(f.read_bytes()); n = struct.unpack("<II", b[:8])[1]; o = 8 + n; S = M * M; lo, hi = (np.frombuffer(b, np.uint8, S, o + e * S).reshape(M, M).astype(np.int64) for e in (0, 1)); j = json.loads(b[8:o])
    return b, j, o, (lo + (hi << 8)).cumsum(0).cumsum(1) % 65536 + j["base"] * 100, np.frombuffer(b, np.uint8, 9 * S, o + 2 * S).reshape(9, M, M)
def bush(d, t):
    """x, z of the trees that a tile has"""
    b, j, o = d[:3]; o += 11 * M * M; m = j["trees"]; return np.c_[np.frombuffer(b, "<u2", m, o) / 32 - HALF + T * t[0], np.frombuffer(b, "<u2", m, o + 2 * m) / 32 - HALF + T * t[1]]
def soft(g, s, n, sq=(1., 1.)):
    """even noise, s metres wide, spread 1"""
    k = max(1, int(s / C / 3)); q = gaussian_filter(np.random.default_rng(n).standard_normal((g.h // k + 3, g.w // k + 3)), max(.6, s / C / k / 2)); return stretch(q / q.std(), np.arange(g.h) / k, np.arange(g.w) / k)
@nb.njit(parallel=True)
def comb(q, gx, gz, on, n):
    """the mean of q along the way water runs, n steps up and down"""
    h, w = q.shape; o = np.zeros(q.shape, np.float32)
    for r in nb.prange(h):
        for c in range(w):
            if not on[r, c]: continue
            s = q[r, c]; k = 1.
            for e in (-1., 1.):
                y, x = float(r), float(c)
                for i in range(n):
                    a, b = int(y), int(x); u, v = gx[a, b], gz[a, b]; l = math.sqrt(u * u + v * v)
                    if l < .06: break
                    x += e * u / l; y += e * v / l
                    if not (1 <= x < w - 2 and 1 <= y < h - 2): break
                    a, b = int(y), int(x); f, t = y - a, x - b; m = 1. - i / n; s += m * ((q[a, b] * (1 - t) + q[a, b + 1] * t) * (1 - f) + (q[a + 1, b] * (1 - t) + q[a + 1, b + 1] * t) * f); k += m
            o[r, c] = s / k
    return o

@nb.njit(parallel=True)
def step(y, gx, gz, on, least):
    """for every steep cell the heights at which its slope begins and ends, up and down the fall line, and the steepest place between"""
    h, w = y.shape; o = np.zeros((3, h, w), np.float32)
    for r in nb.prange(h):
        for c in range(w):
            if not on[r, c]: continue
            most = 0.
            for e in (-1., 1.):
                a, b = float(r), float(c); last = y[r, c]
                for i in range(160):
                    p, q = int(a + .5), int(b + .5); u, v = gx[p, q], gz[p, q]; l = math.sqrt(u * u + v * v); most = max(most, l)
                    if l < least: break
                    last = y[p, q]; b += e * u / l; a += e * v / l
                    if not (1 <= b < w - 2 and 1 <= a < h - 2): break
                if e < 0: o[0, r, c] = last
                else: o[1, r, c] = last
            o[2, r, c] = most
    return o

def main() -> None:
    raw, src, out = map(Path, sys.argv[1:4]); J = json.loads((src / "amir.json").read_text()); tiles = [(i, k) for i, k, *_ in J["tiles"]]; g = Grid(tiles); D = {t: read(src / f"{t[0]}_{t[1]}.bin") for t in tiles}
    H = np.zeros(g.shape, F32); L = np.zeros((9, *g.shape), np.uint8); own = np.zeros(g.shape, bool); done = np.zeros(g.shape, bool)
    for t in tiles: s = g.tile(*t); new = ~done[s]; H[s] = np.where(new, D[t][3] / 100, H[s]); L[(slice(None), *s)] = np.where(new, D[t][4], L[(slice(None), *s)]); done[s] = True; own[g.tile(*t, 0)] = True
    # ---- where nothing may move: water and shores, roads, houses, fields, dams, and the outer edge, which meets the ground beyond
    wet = np.zeros(g.shape, bool); from shapely.geometry import Polygon; from amir import raster
    for l in J["lakes"]: wet |= raster(g, [Polygon(np.array(l["p"]).reshape(-1, 2))])
    house = np.zeros(g.shape, bool)
    for t in tiles:
        for b in D[t][1]["own"]: p = np.array(b["p"]).reshape(-1, 2); house[g.box(p[:, 0].min() - 3, p[:, 1].min() - 3, p[:, 0].max() + 3, p[:, 1].max() + 3)] = True
    way = L[1] > 90; far = lambda m, a, b: ss((edt(~m).astype(F32) * C - a) / (b - a)); shore = edt(~wet).astype(F32) * C; free = ss((shore - 5) / 14) * far(way, 3, 20) * far(house, 4, 24) * far(L[0] > 60, 4, 24) * far(~own, 24, 120)
    for d in J["dams"]:
        for x, z in np.array(d["p"]).reshape(-1, 2)[::4]: a, b = g.iz(z), g.ix(x); s = np.s_[max(0, a - 22):a + 23, max(0, b - 22):b + 23]; r = np.hypot(*np.meshgrid(g.xs[s[1]] - x, g.zs[s[0]] - z)); free[s] = np.minimum(free[s], ss((r - 16) / 24))
    free *= ss((np.hypot(g.xs[None] - 868, g.zs[:, None] - 18700) - 85) / 60).astype(F32)          # the quay, the old building and the bluff behind it were shaped by hand
    # ---- the plain map of heights has the big shapes: fans, ridges, the step of every wall as a ramp
    top = Height(raw / "cop"); B = blur(top.grid(g.xs, g.zs), 5); lift = blur(np.where(own, H, B) - B, 40); B += np.clip(lift, -6, 6); gz, gx = np.gradient(blur(B, 3), C); sl = np.hypot(gx, gz); hill = ss((sl - .13) / .13)
    G = blur(B, 2); az, ax = np.gradient(G, C); a_ = np.hypot(ax, az); on = own & (a_ > .70); lo, hi, most = step(G, ax, az, on, .70); m = on.astype(F32); u = blur(m, 7) + 1e-4; lo, hi = blur(lo * m, 7) / u, blur(hi * m, 7) / u; rel = np.maximum(hi - lo, 1); steep = blur((on * ss((most - .82) / .14) * ss((rel - 14) / 16)).astype(F32), 9); steep = ss((steep - .25) / .5)
    # ---- rills: noise combed along the fall line, wide and narrow
    on = own & (hill > .02); rng = np.random.default_rng(8); fan = sum(a * (lambda q: q / q[on].std())(comb(blur(rng.standard_normal(g.shape).astype(F32), s), gx, gz, on, n)) for s, n, a in ((9., 170, 1.5), (3.4, 120, .55), (1.3, 70, .20))); rill = -np.maximum(fan - .5, 0) * 1.2 + .5 * fan          # ribs are broad, chutes are narrow
    say("rills", round(float(np.abs(rill[on]).mean()), 2))
    # ---- walls: the upper half of a step stands upright, in buttresses 15 to 40 m wide with clefts between them
    near = own & (a_ > .4); rib, fine = (1 - np.abs(q / q[near].std()).clip(0, 1.8) / .9 for q in (comb(blur(rng.standard_normal(g.shape).astype(F32), v), ax, az, near, n) for v, n in ((6.5, 60), (2.2, 40))))          # noise combed the same way makes buttresses and clefts that stand upright
    f = np.clip((G - lo) / rel, 0, 1); at = np.clip(.47 + (8. * rib + 3. * fine) / rel + .05 * soft(g, 150, 4), .2, .8); w = np.clip(9. / rel, .05, .24); t = np.clip((f - at) / (2 * w) + .5, 0, 1); up = ss(t); led = t + .055 * np.sin(t * 6 * math.pi)          # three beds with ledges between them
    new = np.minimum(f / at, 1)**1.15 * .34 * (1 - t) + (1 - np.minimum((1 - f) / (1 - at), 1) * .12) * t; new += (led - t) * .54; wall = steep * ss(t * 5) * ss((1 - t) * 5); N = B + (lo + new * rel - G) * steep + rill * hill * (1 - .8 * steep * up) * ss((sl - .1) / .3)
    k = free * hill; k = blur(k.astype(F32), 2) * ss(free * 3); O = H.copy(); H = H * (1 - k) + N * k; H = np.where(own | done, H, O); say("moved", round(float(np.abs(H - O)[own].mean()), 2), "most", round(float(np.abs(H - O)[own].max()), 1), "walls", round(float((wall[own] > .4).mean()), 4))
    if len(sys.argv) > 4: np.savez(sys.argv[4], H=H, O=O, k=k, wall=wall, free=free, steep=steep, up=up)
    # ---- willow bushes below the dam of Haibat: a belt at its foot and hundreds in clumps over the flat, as from above; where each one stands is a guess
    d = J["dams"][2]; p = np.array(d["p"]).reshape(-1, 2); s = g.box(p[:, 0].min() - 230, p[:, 1].min() - 60, p[:, 0].max() + 20, p[:, 1].max() + 170); X, Z = (a.astype(F32) for a in np.meshgrid(g.xs[s[1]], g.zs[s[0]])); from scipy.spatial import cKDTree
    q = np.stack(np.meshgrid(np.arange(g.xs[s[1].start] + 4, X.max() - 4, 3.6), np.arange(g.zs[s[0].start] + 4, Z.max() - 4, 3.6)), -1).reshape(-1, 2); q += rng.uniform(-1.7, 1.7, q.shape); at = lambda a, o=1: g.at(a.astype(F32), q[:, 0], q[:, 1], o); e, n = cKDTree(p).query(q); clump = at(soft(g, 34, 21)) + .5 * at(soft(g, 11, 22)); old = np.concatenate([bush(D[t], t) for t in tiles])
    dens = np.where(e < 17, .50 + .30 * clump, .30 * ss((clump - .15) / .9) * (1 - ss((e - 120) / 110)) + .015); ok = (e > 6.5) & (at(H) < 409) & (at(edt(~way) * C) > 3.5) & (at(edt(~house) * C) > 2) & (at(shore) > 9) & (at(np.hypot(*np.gradient(H, C))) < .5) & (cKDTree(old).query(q)[0] > 2.6) & (rng.random(len(q)) < dens); q, e, r = q[ok], e[ok], rng.random((ok.sum(), 2)); say("willow bushes", len(q))
    size = np.where(e < 17, .75 + .8 * r[:, 0], .42 + .75 * r[:, 0]**1.6)
    # ---- the colour of the debris, painted into the pictures from above: marl in two tones, tongues of rust from the walls, chutes washed pale
    gz, gx = np.gradient(blur(H, 1), C); tilt = np.hypot(gx, gz); high = ss((H - 480) / 40); tongue = comb(soft(g, 46, 31).astype(F32), ax, az, own & (tilt > .1), 110); tongue /= tongue[on].std(); near_ = np.clip(blur(maximum_filter(wall[::4, ::4], 41), 6), 0, 1); near_ = stretch(near_, np.arange(g.h) / 4, np.arange(g.w) / 4)
    hue = ss(soft(g, 330, 32) * .5 + .5)[..., None]; col = np.array([.128, .107, .070], F32) * (1 - hue) + np.array([.160, .126, .081], F32) * hue; mix = lambda c, v, m: c + (np.array(v, F32) - c) * m[..., None]; col = mix(col, [.164, .108, .070], ss((tongue - .1) / 1.1) * (.25 + .65 * near_)); col = mix(col, [.225, .180, .122], ss((-rill - .85) / .9) * .75 * hill); col *= (1 + .07 * soft(g, 9, 33) + .08 * np.clip(rill, -1, 1))[..., None]
    cover = np.maximum(ss((tilt - .13) / .09), high) * far(way, 1, 6) * far(L[0] > 60, 2, 10) * ss((shore - 4) / 8); col = np.clip(np.where(col < .0031, col * 12.92, 1.055 * np.maximum(col, 1e-4)**(1 / 2.4) - .055) * 255, 0, 255).astype(F32); say("debris on", round(float((cover[own] > .5).mean()), 2))
    # ---- the files again, all else as it was
    cm = np.rint(H * 100).astype(np.int64); done = {}; Bs = [b for t in tiles for b in D[t][1]["own"]]; where = np.array([t for t in tiles for _ in D[t][1]["own"]]).reshape(-1, 2)
    for t in tiles:
        b, j, o, _, _ = D[t]; i, k = t; h = cm[g.tile(i, k)]; base = math.floor(h.min() / 100); u = np.zeros((M + 1, M + 1), np.int64); u[1:, 1:] = h - base * 100; r2 = ((u[1:, 1:] - u[1:, :-1] - u[:-1, 1:] + u[:-1, :-1]) % 65536).astype("<u2"); a = o + 11 * M * M; m = j["trees"]; T5 = [b[a + x * m:a + y * m] for x, y in ((0, 2), (2, 4), (4, 5), (5, 6), (6, 7))]; x0, z0 = -HALF + T * i, -HALF + T * k
        c = (q[:, 0] >= x0) & (q[:, 0] < x0 + T) & (q[:, 1] >= z0) & (q[:, 1] < z0 + T); more = [np.floor((q[c, 0] - x0) * 32).astype("<u2"), np.floor((q[c, 1] - z0) * 32).astype("<u2"), np.full(c.sum(), 3, np.uint8), np.rint(size[c] * 100).astype(np.uint8), np.floor(r[c, 1] * 256).astype(np.uint8)]; T5 = [v + w.tobytes() for v, w in zip(T5, more)]
        s, w = g.tile(i, k), cover[g.tile(i, k)][..., None]; old = np.asarray(Image.open(io.BytesIO(b[a + 7 * m:])).convert("RGB"), F32); im = io.BytesIO(); Image.fromarray(np.rint(old * (1 - w) + col[s] * w).astype(np.uint8)).save(im, "WEBP", quality=88, method=6); im = im.getvalue()
        head = {**j, "base": base, "trees": m + int(c.sum()), "webp": len(im)}; text = valley.text(head); valley.put(out / f"{i}_{k}.bin", zlib.compress(b"".join([struct.pack("<II", valley.MAGIC, len(text)), text, (r2 & 255).astype(np.uint8).tobytes(), (r2 >> 8).astype(np.uint8).tobytes(), b[o + 2 * M * M:a], *T5, im]), 9)); done[t] = valley.unpack(out / f"{i}_{k}.bin", t)
    valley.put(out / "light.bin", valley.light(g, done, cm, Bs, where)); J["tiles"] = [done[t][0] for t in tiles]; (out / "amir.json").write_text(json.dumps(J, ensure_ascii=False, separators=(",", ":")))
    s = tuple(slice(int(PAD / C) + 3, int(PAD / C) + int(T * n / C), 6) for n in (6, 9)); Image.fromarray(np.clip(np.rint((blur(H, 2)[s] - 370) / 1.6), 0, 255).astype(np.uint8)).save(out / "mirror_h.png", optimize=True); red = np.clip(wall * 1.5, 0, 1)[..., None][s] * ss((H[s] - 520) / 55)[..., None]; w = blur(cover.astype(F32), 2)[s][..., None]; m = np.asarray(Image.open(src / "mirror.webp").convert("RGB"), F32) * (1 - w) + np.stack([blur(col[..., c], 2)[s] for c in range(3)], -1) * w; Image.fromarray(np.rint(m * (1 - red) + np.array([166, 122, 97]) * red).astype(np.uint8)).save(out / "mirror.webp", quality=80); say("written")
if __name__ == "__main__": main()
