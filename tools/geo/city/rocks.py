# The rock pattern of the bare hills into the finished tiles of a city. The colour of the ground comes from Sentinel-2 (10 m), so slopes were one smooth colour; the open 1 m pictures of Satellogic show each outcrop, scree and footpath. Only light against dark is taken, nothing wider than 25 m, and only on open slopes away from roads, houses and fields:
# uv run --with numpy --with scipy --with pillow python -I tools/geo/city/rocks.py kabul <pictures, one i_k.jpg of 1024 m a tile> <public/data>
# Tiles that have it carry "rocks": 1 and are left alone. After a fresh build with city.py it is run again.
import argparse, io, json, struct, zlib
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import distance_transform_edt, gaussian_filter

M, T, PAD = 577, 512, 32
def read(f: Path) -> tuple[bytes, dict, np.ndarray, bytes]:
    b = zlib.decompress(f.read_bytes()); n = struct.unpack("<I", b[4:8])[0]; j = json.loads(b[8:8 + n]); return b[:4], j, np.frombuffer(b, np.uint8, 11 * M * M, 8 + n).reshape(11, M, M), b[8 + n + 11 * M * M:]

def tone(D: Path, P: Path, i: int, k: int, size: tuple[int, int]) -> tuple[Path, float]:
    f = D / f"{i}_{k}.bin"; magic, j, L, rest = read(f)
    if j.get("rocks"): return f, 0.
    big = np.zeros((1024 + 256, 1024 + 256), np.float32); big[:] = np.nan      # 128 m of the neighbours on each side
    for a in (-1, 0, 1):
        for c in (-1, 0, 1):
            if 0 <= i + a < size[0] and 0 <= k + c < size[1]:
                v = np.asarray(Image.open(P / f"{i + a}_{k + c}.jpg").convert("L"), np.float32); x0, z0 = 128 + 1024 * a, 128 + 1024 * c; q = [max(x0, 0), min(x0 + 1024, 1280), max(z0, 0), min(z0 + 1024, 1280)]; big[q[2]:q[3], q[0]:q[1]] = v[q[2] - z0:q[3] - z0, q[0] - x0:q[1] - x0]
    big = np.where(np.isnan(big), np.nanmedian(big), big)
    at = lambda a: gaussian_filter(a, .9)[63:63 + 2 * M:2, 63:63 + 2 * M:2]      # the tile has a height every 2 m, 64 m more on each side
    h = (L[0].astype(np.int64) + (L[1].astype(np.int64) << 8)).cumsum(0).cumsum(1) % 65536 / 100; gz, gx = np.gradient(gaussian_filter(h, 4), 2.); slope = np.hypot(gx, gz)
    im = Image.new("L", (M, M), 1); d = ImageDraw.Draw(im); X, Z = -2048 + 1024 * i - 64, -2048 + 1024 * k - 64
    for b in j["own"] + j["near"]: d.polygon([((v - (X, Z)[e & 1]) / 2) for e, v in enumerate(b["p"])], fill=0, outline=0)
    free = np.minimum(np.clip(distance_transform_edt(np.asarray(im)) * .4 - .6, 0, 1), np.clip(distance_transform_edt((L[3] < 90) & (L[2] < 60) & (L[4] < 60)) - .5, 0, 1)) * np.clip((slope - .1) / .12, 0, 1); m = gaussian_filter(free, 1.)
    s = np.log(at(big) + 12); w = (free > .2) + 1e-4; mean = lambda a, r: gaussian_filter(a * w, r) / gaussian_filter(w, r); t = s - mean(s, 12); t *= np.minimum(1, .16 / np.sqrt(mean(t * t, 14) + 1e-4)); t = np.clip(t, -.5, .32) * m      # what lay in shade that day has the hardest contrast: evened out
    n = j["trees"] * 7; c = np.asarray(Image.open(io.BytesIO(rest[n:])).convert("RGB"), np.float32); c = c * np.exp(t * 1.15)[..., None]; g = c.mean(2, keepdims=True); c = c + (g - c) * (np.clip(-t, 0, .5) * m)[..., None]      # broken rock is greyer than the earth between
    o = io.BytesIO(); Image.fromarray(np.clip(np.rint(c), 0, 255).astype(np.uint8)).save(o, "WEBP", quality=84, method=6); o = o.getvalue(); j |= dict(webp=len(o), rocks=1); q = json.dumps(j, ensure_ascii=False, separators=(",", ":")).encode(); q += b" " * (-len(q) % 4)
    out = zlib.compress(b"".join([magic, struct.pack("<I", len(q)), q, L.tobytes(), rest[:n], o]), 9); f.with_suffix(".new").write_bytes(out); return f, float((m > .3).mean())

def main() -> None:
    a = argparse.ArgumentParser(); a.add_argument("name"); a.add_argument("pictures", type=Path); a.add_argument("out", type=Path); a = a.parse_args(); D = a.out / a.name; size = json.loads((Path(__file__).resolve().parents[1] / "cities" / f"{a.name}.json").read_text())["size"]; was = sum(f.stat().st_size for f in D.glob("?_?.bin"))
    with ThreadPoolExecutor(4) as pool: done = list(pool.map(lambda t: tone(D, a.pictures, *t, size), [(i, k) for i in range(size[0]) for k in range(size[1])]))
    for f, s in done:
        if (n := f.with_suffix(".new")).exists(): n.rename(f)
    print("tiles with open slopes", sum(s > .01 for _, s in done), "of", len(done), "MB more", round((sum(f.stat().st_size for f in D.glob("?_?.bin")) - was) / 1e6, 2))

if __name__ == "__main__": main()
