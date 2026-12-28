# The mountains round Band-e Amir as they are seen from the lakes: 16 km square with a dot every 8 m, from the 30 m heights and the 10 m satellite pictures (docs/BAND_E_AMIR.md).
# python -I tools/geo/amir_ring.py <raw> <public/data/amir>      (as amir.py, about 1 minute; amir_fetch.py gets the pictures; the finished tiles must lie in the second folder)
import json, struct, sys, zlib
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
import numpy as np
from PIL import Image
from scipy.ndimage import distance_transform_edt as edt, gaussian_filter, map_coordinates, maximum_filter, minimum_filter
import amir
from amir import HALF, T, Height, Sentinel
from amir_gully import erode, seed
from valley_lib import F32, blur, say, ss, stretch
X0, Z0, SIDE, C = -5632., 9216., 16384., 8.; N = int(SIDE / C); M = 577          # a tile's own grid

class Square: xs = X0 + C * (np.arange(N) + .5); zs = Z0 + C * (np.arange(N) + .5); shape = (N, N)
class Ring(Sentinel):
    def read(self, xs, zs, day, bands): return super().read(xs, zs, "ring" + day.removeprefix("ring"), bands)
def tile(f: Path) -> np.ndarray:
    b = zlib.decompress(f.read_bytes()); n = struct.unpack("<II", b[:8])[1]; base = json.loads(b[8:8 + n])["base"]; o = 8 + n; m = M
    lo, hi = (np.frombuffer(b, np.uint8, m * m, o + e * m * m).reshape(m, m).astype(np.int64) for e in (0, 1)); return ((lo + (hi << 8)).cumsum(0).cumsum(1) % 65536 / 100 + base).astype(F32)
def rough(s: float, n: int) -> np.ndarray:
    """even noise, s metres wide, spread 1"""
    k = max(1, int(s / C / 3)); q = gaussian_filter(np.random.default_rng(n).standard_normal((N // k + 3, N // k + 3)), max(.6, s / C / k / 2)); return stretch(q / q.std(), np.arange(N) / k, np.arange(N) / k)
def srgb(a): return np.where(a < .0031, a * 12.92, 1.055 * np.maximum(a, 0)**(1 / 2.4) - .055)

def main() -> None:
    raw, out = Path(sys.argv[1]), Path(sys.argv[2]); g = Square(); top = Height(raw / "cop"); S = Ring(raw / "s2"); J = json.loads((out / "amir.json").read_text())
    H = top.grid(g.xs, g.zs); H += amir.relief(g, S, top, H, np.zeros(g.shape, F32)) * 1.1
    # the walls: a 30 m map makes a ramp of every cliff. The steep part of the ramp becomes upright, in ribs and clefts; what lies below stays scree.
    r = 13; h2 = blur(H, .8); hi, lo = blur(maximum_filter(h2, r), 2), blur(minimum_filter(h2, r), 2); rel = hi - lo; gz, gx = np.gradient(blur(H, 1.5), C); sl = np.hypot(gx, gz); steep = ss((blur(maximum_filter(sl, 3), 1) - .66) / .28) * ss((rel - 34) / 30)
    f = np.clip((H - lo) / np.maximum(rel, 1), 0, 1); clefts = 1 - np.abs(rough(46, 3)).clip(0, 1.5) / .75; at = .50 + .10 * clefts + .05 * rough(130, 4) + .05 * rough(24, 6); up = ss((f - at) / .30 + .5); new = f * .72 * (1 - up) + (1 - (1 - f) * .3) * up; H += ((new - f) * rel * steep).astype(F32); gz, gx = np.gradient(H, C); wall = blur((ss((np.hypot(gx, gz) - .95) / .45) * ss(steep * 1.6)).astype(F32), .6).clip(0, 1); say("walls", round(float((wall > .5).mean()), 4))
    gz, gx = np.gradient(blur(H, 2), C); sl = np.hypot(gx, gz); k = ss((sl - .12) / .2) * (1 - blur(wall, 1.5)).clip(0, 1); h = H.astype(np.float64); rng = np.random.default_rng(5); h += blur(rng.standard_normal(h.shape), 1.) * 1.5 * k; seed(6); b4 = h.copy(); h = erode(h, k, np.flatnonzero(np.ones(N * N, bool)), 14, .02, .2, C); d = (h - b4).astype(F32); H += np.clip(d - blur(d, 9), -9, 6)
    # where the tiles are, the ground they are played on; round them the straight lines between the corners of the far ground, which their edges follow
    inside = np.zeros(g.shape, bool); kn = 128; kx, kz = X0 + kn * np.arange(int(SIDE / kn) + 1), Z0 + kn * np.arange(int(SIDE / kn) + 1); F = stretch(top.grid(kx, kz, 1), (g.zs - Z0) / kn, (g.xs - X0) / kn)
    for i, k_, *_ in J["tiles"]: inside[int((-HALF + T * k_ - Z0) / C):int((-HALF + T * (k_ + 1) - Z0) / C), int((-HALF + T * i - X0) / C):int((-HALF + T * (i + 1) - X0) / C)] = True
    w = 1 - ss(edt(~inside) * C / 180); H = H * (1 - w) + F * w; wall *= 1 - w
    for i, k_, *_ in J["tiles"]:
        a = tile(out / f"{i}_{k_}.bin")[32:-33, 32:-33].reshape(128, 4, 128, 4).mean((1, 3)); r0, c0 = int((-HALF + T * k_ - Z0) / C), int((-HALF + T * i - X0) / C); H[r0:r0 + 128, c0:c0 + 128] = a
    gz, gx = np.gradient(H, C); sl = np.hypot(gx, gz); wall = np.maximum(wall, inside * ss((sl - 1.15) / .7))

    # ---- colours: September and July with the light of the sun and the last snow taken out, the differences of the rock drawn out
    c9, c7 = (np.stack(S.read(g.xs, g.zs, d, "B04 B03 B02"), -1) for d in ("20200918", "20200723")); Hb = blur(H, 1.6); gz, gx = np.gradient(Hb, C); n = np.sqrt(1 + gx**2 + gz**2)
    def flat(c, el, az): el, az = np.radians(el), np.radians(az); s = (np.sin(el) + np.cos(el) * (-gx * np.sin(az) + gz * np.cos(az))) / n / np.sin(el); return c / np.clip(s, .45, 1.5)[..., None]**.75
    a, b = flat(c9, 55.6, 153.), flat(c7, 69.1, 130.5); snow = ss((b.min(-1) - a.min(-1) * 1.25 - 300) / 700)[..., None]; col = a * .65 + (b * (1 - snow) + a * snow) * .35; dark = ss((900 - col.mean(-1)) / 500) * ss((sl - .5) / .4)
    lum = col.mean(-1, keepdims=True); hue = col / np.maximum(lum, 1); wide = np.stack([blur(hue[..., q], 90) for q in range(3)], -1); hue = wide + (hue - wide) * 1.75; l = lum[..., 0]; lw = blur(l, 40); l = lw * (np.maximum(l, 1) / lw)**1.12; col = hue * l[..., None] / 10000 * .70 * np.array([1., .985, .93]); col = col.clip(.01, .8)
    stripe = rough(30, 8) * .5 + rough(70, 9) * .5
    for _ in range(3):          # streaks that run straight down the scree
        px, pz = (gx / np.maximum(np.hypot(gx, gz), .02), gz / np.maximum(np.hypot(gx, gz), .02)); Z, X = np.mgrid[0:N, 0:N].astype(F32); stripe = sum(map_coordinates(stripe, [Z - pz * q, X - px * q], order=1, mode="nearest") for q in (-9, -6, -3, 0, 3, 6, 9)) / 7
    stripe /= stripe.std(); scree = ss((sl - .32) / .2) * (1 - wall) * ss((blur(H, 6) - 470) / 120); rose = np.array([1.13, .97, .88]); sage = np.array([.95, 1.01, .93]); m = ss(stripe * .4 + .5)[..., None]; col *= 1 + scree[..., None] * ((rose * m + sage * (1 - m)) * (.93 + .1 * m) - 1)
    # the rock of the walls: red-brown high up under the rim of the table mountains, cream and tan at the lakes; dark in the clefts
    high = ss((blur(H, 5) - 590) / 130)[..., None]; band = .5 + .5 * np.sin(H / 7.5 + rough(300, 11) * 1.2) * .6 + .12 * rough(20, 12); red = np.array([.255, .130, .076]) * (.72 + .5 * band[..., None]); red = red * (1 - ss((.42 - f) / .2)[..., None] * .5) + np.array([.30, .19, .105]) * ss((.42 - f) / .2)[..., None] * .5; cream = np.array([.36, .285, .195]) * (.74 + .46 * band[..., None]); rock = cream * (1 - high) + red * high
    deep = np.clip((blur(H, 3.5) - H) / 16, -.6, 1.) ; rock = rock * (1 - .55 * np.clip(-clefts * .5 + .1, 0, 1))[..., None]; k = (ss(wall * 1.5) * .88)[..., None]; col = col * (1 - k) + rock * k; col *= (1 - .34 * deep)[..., None]
    say("colour", np.median(col, (0, 1)).round(3))

    # ---- files
    q8 = lambda a: np.clip(np.rint(a * 255), 0, 255).astype(np.uint8); gz, gx = np.gradient(H, C); n = np.sqrt(1 + gx**2 + gz**2)
    Image.fromarray(q8(srgb(col))).save(out / "ring_c.webp", quality=84, method=6); Image.fromarray(q8(np.stack([-gx / n * .5 + .5, wall, -gz / n * .5 + .5], -1))).save(out / "ring_n.webp", quality=90, method=6)
    q = np.arange(0, N + 1, 2) - .5; h = map_coordinates(H, np.meshgrid(q.clip(0, N - 1), q.clip(0, N - 1), indexing="ij"), order=1) # every 16 m
    lo_ = float(h.min()); u = np.rint((h - lo_) * 50).astype(np.int64); p = np.zeros((1026, 1026), np.int64); p[1:, 1:] = u; r = ((p[1:, 1:] - p[1:, :-1] - p[:-1, 1:] + p[:-1, :-1]) % 65536).astype("<u2")
    (out / "ring_h.bin").write_bytes(zlib.compress(struct.pack("<f", lo_) + (r & 255).astype(np.uint8).tobytes() + (r >> 8).astype(np.uint8).tobytes(), 9)); say({f.name: f.stat().st_size // 1000 for f in out.glob("ring_*")})
if __name__ == "__main__": main()
