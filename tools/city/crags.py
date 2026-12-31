# Where the rock breaks through at the top of Koh-e Asmai: ground heights and how much bare rock there is, every 2 m, into src/city/kabul/landmarks/asmai/crag.json. Run after asmai.py:
# uv run --with numpy --with scipy --with pillow python tools/city/crags.py
import base64, json, struct, sys, zlib
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import distance_transform_edt, gaussian_filter
ROOT = Path(__file__).resolve().parents[2]; D = ROOT / "public/data/kabul"; HERE = ROOT / "src/city/kabul/landmarks/asmai"; N = 577
X0, Z0, W, H, STEP, FINE = 2600, 600, 105, 85, 2, 4
def tile(i: int, k: int) -> np.ndarray:
    b = zlib.decompress((D / f"{i}_{k}.bin").read_bytes()); n = struct.unpack("<I", b[4:8])[0]; j = json.loads(b[8:8 + n])
    lo, hi = (np.frombuffer(b, np.uint8, N * N, 8 + n + e * N * N).reshape(N, N).astype(np.int64) for e in (0, 1)); return ((lo + (hi << 8)).cumsum(0).cumsum(1) % 65536 / 100 + j["base"])[32:545, 32:545]
g = tile(4, 2)[(Z0 - 0) // 2:, (X0 - 2048) // 2:][:H, :W]
site = json.loads((HERE / "site.json").read_text()); valley = json.loads((D / "valley.json").read_text())
im = Image.new("L", (W * STEP * FINE, H * STEP * FINE), 0); d = ImageDraw.Draw(im); at = lambda p: [((x - X0) * FINE, (z - Z0) * FINE) for x, z in p]
def line(p: list, w: float) -> None:
    d.line(at(p), fill=255, width=int(w * FINE), joint="curve")
    for x, z in at(p): d.ellipse([x - w * 2, z - w * 2, x + w * 2, z + w * 2], fill=255)
# free of rock: roads with their edge, houses, feet of masts, terrace, stair
for r in valley["roads"]: line(np.reshape(r["p"], (-1, 3))[:, [0, 2]].tolist(), r["w"] + 2.4)
for h in site["huts"]: d.polygon(at(np.reshape(h["p"], (-1, 2)).tolist()), fill=255)
for x, z, _ in site["masts"].values(): line([[x - .1, z], [x, z]], 4.6)
terrace = [[2700.5, 667.5], [2700, 678], [2702.6, 688], [2707.4, 696.5], [2714.5, 701.6], [2723, 702.4], [2731, 698.4], [2736.2, 690], [2737, 680], [2734.4, 676], [2731.6, 675.2], [2724, 675.2], [2721, 666.8], [2711, 667.4]]
d.polygon(at(terrace), fill=255); line([[2690, 670], [2701, 665.6], [2704.6, 663.5], [2712, 663.5]], 5)
far = distance_transform_edt(np.asarray(im) == 0)[::STEP * FINE, ::STEP * FINE] / FINE
soft = lambda a, b, v: np.clip((v - a) / (b - a), 0, 1)
gz, gx = np.gradient(gaussian_filter(g, .7), STEP); steep = np.hypot(gx, gz); z, x = np.mgrid[0:H, 0:W] * STEP + np.array([Z0, X0])[:, None, None]
edge = np.minimum.reduce([x - X0, X0 + (W - 1) * STEP - x, z - Z0, Z0 + (H - 1) * STEP - z])
rock = soft(.8, 4, far) * soft(.22, .5, steep) * soft(0, 14, edge) * (1 - .75 * soft(45, 85, np.hypot(x - 2706, z - 678)))
b64 = lambda a, t: base64.b64encode(np.round(a).astype(t).tobytes()).decode()
(HERE / "crag.json").write_text(json.dumps(dict(x=X0, z=Z0, step=STEP, w=W, h=H, base=200, y=b64((g - 200) * 100, "<u2"), rock=b64(rock * 255, "u1")), separators=(",", ":")))
print("steep", np.percentile(steep, [10, 50, 90]).round(2), "rock m2", int((rock > .3).sum() * 4), "heights", g.min(), g.max())
if len(sys.argv) > 1: Image.fromarray((rock * 255).astype(np.uint8)).resize((W * 6, H * 6)).save(sys.argv[1])
