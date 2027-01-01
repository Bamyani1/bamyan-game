# The picture of the whole land for the survey map in the game: public/data/valley/map.webp, 8 m for each dot.
# Tiles are read from their finished files, the land around them from Copernicus GLO-30. Same colours as src/ui/survey.ts.
# Green beyond the tiles comes from the Sentinel-2 pictures, in the colours that the tiles have at the same greenness; at their outer sides the tiles run over into it.
# Run after valley.py: python -I tools/geo/valley_map.py <raw/geo> <work/geo2>
import json, struct, sys, zlib
from pathlib import Path
import numpy as np
from PIL import Image
sys.path.insert(0, str(Path(__file__).resolve().parent))
from valley_base import Copernicus, Sentinel
from valley_lib import say, ss
from scipy.ndimage import distance_transform_edt, gaussian_filter

X0, Z0, X1, Z1, S = -10240, -4096, 16384, 8192, 8          # LAND in src/ui/valleymap.ts
N, PAD, STEP, T = 577, 64, 2, 1024
GROUND = np.array([226, 209, 178.]); FIELD = np.array([[178, 190, 128], [150, 176, 108], [222, 198, 116], [138, 172, 104], [198, 168, 130], [156, 172, 108.]])

def survey(dx: np.ndarray, dz: np.ndarray, st: float, crop: np.ndarray, edge: np.ndarray, wood: np.ndarray) -> np.ndarray:
    s = 1 - (dx * .55 + dz * .75) / (st * 2) * .6; s = np.where(s < 1, 1 - (1 - s) / (1 + (1 - s) * 1.2), s); q = np.where((crop >= 0)[..., None], FIELD[np.clip(crop, 0, 5)], GROUND)
    s = np.clip(np.where((crop >= 0) & (edge < 1.6), s * .86, s), .5, 1.12)[..., None]; t = np.minimum(.85, np.hypot(dx, dz) / (2 * st) * .8)[..., None]; g = wood[..., None]
    return ((q * (1 - t) + np.array([196, 152, 108.]) * t) * (1 - g) + np.array([104, 142, 78.]) * g) * s

def tile(p: Path, farms: bool = True, lush: np.ndarray | None = None) -> np.ndarray:
    """one tile in the colours of the map, 512 x 512; without farms as fallow() in src/world/valley/byhand.ts: lawn or bare ground, no plots; lush: 0 to 1, what is really green"""
    b = zlib.decompress(p.read_bytes()); magic, size = struct.unpack("<2I", b[:8]); assert magic == 0x31545642, p; j = json.loads(b[8:8 + size]); o = 8 + size; P = np.frombuffer(b, np.uint8, 11 * N * N, o).reshape(11, N, N)
    r = P[0].astype(np.int64) + (P[1].astype(np.int64) << 8); h = (np.cumsum(np.cumsum(r, 0), 1) & 0xffff) / 100.; q = o + 11 * N * N; n = j["trees"]
    x = np.frombuffer(b, "<u2", n, q) / 32; z = np.frombuffer(b, "<u2", n, q + 2 * n) / 32; w = np.zeros((512, 512)); np.add.at(w, (np.minimum(511, z / STEP).astype(int), np.minimum(511, x / STEP).astype(int)), 1); w = np.minimum(1, gaussian_filter(w, 1.4) * 14 * .12) * .55
    c = slice(PAD // STEP, PAD // STEP + 512); dx, dz = np.zeros_like(h), np.zeros_like(h); dx[:, 1:-1] = h[:, 2:] - h[:, :-2]; dz[1:-1] = h[2:] - h[:-2]
    crop, edge = np.where(P[2] > 127, np.rint(P[5] / 40).astype(int), -1), P[6] / 255 * 6
    if not farms: crop, edge = np.where((crop == 3) | (crop == 5), 3, -1), edge + 9
    crop = crop[c, c]
    if lush is not None: crop = np.where(lush > .15, crop, -1)
    return survey(dx[c, c], dz[c, c], STEP, crop, edge[c, c], w)

def green(work: Path, xs: np.ndarray, zs: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
    """greenness of the land in four summer pictures of 2020, and 0-1 where the pictures reach (soft at their edge)"""
    S = Sentinel(work / "s2"); rc = S.where(xs, zs); w = S.m; m = np.minimum(np.minimum(rc[0], w["h"] - 1 - rc[0]), np.minimum(rc[1], w["w"] - 1 - rc[1])); q = []
    for d in ("2020-05-31", "2020-07-05", "2020-07-25", "2020-08-24"): a, b = S.band(d, "red"), S.band(d, "nir"); q.append(gaussian_filter(S.read((b - a) / np.maximum(a + b, 1), rc), .7))
    return np.stack(q, -1), ss(m / 40)

def main() -> None:
    root = Path(__file__).resolve().parents[2] / "public/data/valley"; xs, zs = np.arange(X0 + S / 2 - S, X1 + S, S), np.arange(Z0 + S / 2 - S, Z1 + S, S)
    h = Copernicus(Path(sys.argv[1]) / "cop").grid(xs, zs).astype(np.float64); h = gaussian_filter(h, 1.2); no = np.full((len(zs) - 2, len(xs) - 2), -1); dx, dz = h[1:-1, 2:] - h[1:-1, :-2], h[2:, 1:-1] - h[:-2, 1:-1]; bare = survey(dx, dz, S, no, no + 9., np.zeros(no.shape)); say("land", bare.shape)
    mine = [(i, k) for i, k, *_ in json.loads((root / "valley.json").read_text())["tiles"]]; full = np.zeros(no.shape, bool); known = full.copy(); out = np.zeros((*no.shape, 3)); place = lambda i, k: (slice((-2048 + T * k - Z0) // S, (-2048 + T * k - Z0) // S + 128), slice((-2048 + T * i - X0) // S, (-2048 + T * i - X0) // S + 128))
    for i, k in mine: p = place(i, k); out[p] = tile(root / f"{i}_{k}.bin").reshape(128, 4, 128, 4, 3).mean((1, 3)); known[p] = full[p] = True
    for i in range(4):
        for k in range(4): full[place(i, k)] = True
    G, reach = green(Path(sys.argv[2]), xs[1:-1], zs[1:-1]); most = G.max(-1); w = ss((most - .30) / .14) * (1 - ss((np.hypot(dx, dz) / (2 * S) - .33) / .1)) * reach
    # colour of a green place, learned from the tiles: brightness of the slope and the four greennesses
    light = bare.mean(-1, keepdims=True) / 200; X = np.concatenate([np.ones((*no.shape, 1)), light, G, G * G], -1); m = known & (w > .9); fit = np.linalg.lstsq(X[m], out[m], rcond=None)[0]; veg = np.clip(X @ fit, 60, 235); land = bare * (1 - w[..., None]) + veg * w[..., None]
    say("green cells in the tiles", int(m.sum()), "mean error of the learned colour 0-255", np.abs(veg - out)[m].mean().round(1)); f = ss(distance_transform_edt(full) / 24)[..., None] * known[..., None]     # over the last 190 m of an outer side
    out = out * f + land * (1 - f); Image.fromarray(np.clip(out, 0, 255).astype(np.uint8)).save(root / "map.webp", quality=72, method=6); say("map.webp kB", (root / "map.webp").stat().st_size // 1000)

if __name__ == "__main__": main()
