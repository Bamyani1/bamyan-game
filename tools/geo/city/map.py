# The picture of a city's land for the map screen: map.webp, 4 m for each dot, exactly over its tiles (the box of src/city/tiles.ts). Same colours as Bamyan's survey map.
#   python tools/geo/city/map.py public/data/mazar      a city that is `farmless` in its record: python tools/geo/city/map.py public/data/kabul --farmless
import json, sys
from multiprocessing import Pool
from pathlib import Path
import numpy as np
from PIL import Image
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from valley_map import tile

def small(a: tuple[Path, int, int]) -> np.ndarray:
    f, i, k = a
    g = Path(__file__).resolve().parents[3] / f"public/assets/nature/{f.parent.name}_green.webp"      # of green.py, from the first tile on
    return tile(f, "--farmless" not in sys.argv, np.kron((np.asarray(Image.open(g).convert("L"))[k * 256:k * 256 + 256, i * 256:i * 256 + 256] & 63) / 60., np.ones((2, 2))) if g.exists() else None).reshape(256, 2, 256, 2, 3).mean((1, 3))

def main() -> None:
    root = Path(sys.argv[1]); T = [t[:2] for t in json.loads((root / "valley.json").read_text())["tiles"]]; i0, k0 = min(i for i, _ in T), min(k for _, k in T); out = np.full(((max(k for _, k in T) - k0 + 1) * 256, (max(i for i, _ in T) - i0 + 1) * 256, 3), (226, 209, 178), np.uint8)
    with Pool() as pool:
        for (i, k), p in zip(T, pool.imap(small, [(root / f"{i}_{k}.bin", i - i0, k - k0) for i, k in T])): out[(k - k0) * 256:(k - k0 + 1) * 256, (i - i0) * 256:(i - i0 + 1) * 256] = np.clip(p, 0, 255)
    f = root / "map.webp"; Image.fromarray(out).save(f, quality=72, method=6); print(f, out.shape, f.stat().st_size // 1000, "kB")

if __name__ == "__main__": main()
