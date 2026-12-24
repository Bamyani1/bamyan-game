"""The picture of the land around Band-e Amir for the survey map in the game: public/data/amir/map.webp, 4 m for each dot.
Tiles are read from their finished files, the land beyond them from Copernicus GLO-30. The game draws lakes and roads over it.
Run after amir.py: python3 -I tools/geo/amir_map.py <raw> [public/data/amir]"""
import json, sys
from pathlib import Path
import numpy as np
from PIL import Image
from scipy.ndimage import distance_transform_edt, gaussian_filter
sys.path.insert(0, str(Path(__file__).resolve().parent))
from amir import Height
from valley_lib import say, ss
from valley_map import survey, tile

X0, Z0, X1, Z1, S = -2048, 14336, 7168, 20480, 4          # AMIR in src/ui/valleymap.ts

def main() -> None:
    root = Path(sys.argv[2]) if len(sys.argv) > 2 else Path(__file__).resolve().parents[2] / "public/data/amir"; xs, zs = np.arange(X0 - S / 2, X1 + S, S), np.arange(Z0 - S / 2, Z1 + S, S)
    h = gaussian_filter(Height(Path(sys.argv[1]) / "cop").grid(xs, zs).astype(np.float64), 2); no = np.full((len(zs) - 2, len(xs) - 2), -1); land = survey(h[1:-1, 2:] - h[1:-1, :-2], h[2:, 1:-1] - h[:-2, 1:-1], S, no, no + 9., np.zeros(no.shape))
    out, full = np.zeros_like(land), np.zeros(no.shape, bool); n = 1024 // S
    for i, k, *_ in json.loads((root / "amir.json").read_text())["tiles"]: p = slice((k - 16) * n, (k - 15) * n), slice(i * n, (i + 1) * n); out[p] = tile(root / f"{i}_{k}.bin").reshape(n, 2, n, 2, 3).mean((1, 3)); full[p] = True
    f = ss(distance_transform_edt(np.pad(full, 1, mode="edge"))[1:-1, 1:-1] / 40)[..., None]; Image.fromarray(np.clip(out * f + land * (1 - f), 0, 255).astype(np.uint8)).save(root / "map.webp", quality=74, method=6); say("map.webp kB", (root / "map.webp").stat().st_size // 1000)

if __name__ == "__main__": main()
