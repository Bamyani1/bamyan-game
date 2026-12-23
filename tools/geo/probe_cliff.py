import sys, json, numpy as np
from common import *
from scipy.ndimage import gaussian_filter
src = sys.argv[1]; O = json.load(open(src + "/osm_merged.json")); N = O["nodes"]
g = np.linspace(-HALF, HALF, 1025); X, Z = np.meshgrid(g, g)
H = sample(src, "dem", 14, X, Z, 3)
print("height range", H.min(), H.max(), "centre", H[512, 512])
for w, (nd, t) in O["ways"].items():
    if t.get("historic") or t.get("natural"):
        p = [ll2xz(*N[str(i)][:2]) for i in nd if str(i) in N]
        print(w, t.get("name:en", t.get("name")), t.get("historic"), t.get("natural"), [(round(a), round(b)) for a, b in p][:40])
from scipy.interpolate import RegularGridInterpolator as R
f = R((g, g), H)
for x in (-1100, -1000, -900, -800, -700, -600, -500, -400, -300, -200, -100, 0, 50):
    print(x, [int(f((z, x))) for z in range(-1300, -500, 50)])
gy, gx = np.gradient(H, 4); s = np.clip(.5 + .5 * (-gx * .7 + -gy * .7), 0, 1)
Image.fromarray((s * 255).astype(np.uint8)).save(src + "/shade.png")
