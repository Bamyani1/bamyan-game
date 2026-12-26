"""The tightest outline round each of the twelve leaf pictures of the trees, written into their manifest.

python3 tools/props/leaf_outline.py      needs Pillow and numpy
Two thirds of a leaf card are empty, yet the graphics chip looks at every dot of it. src/world/leafcut.ts cuts the cards to these outlines.
"""
import io
import json
import struct
from pathlib import Path

import numpy as np
from PIL import Image

HERE = Path(__file__).resolve().parents[2] / "public/assets/nature/trees"
SIDE = 512  # one leaf picture; they fill columns 2 to 4 of a sheet of 4 x 4, the first is bark
SPARE = 9  # dots left round the leaves: smaller copies of the picture are blurred that far


def alpha():
    raw = (HERE / "trees.glb").read_bytes()
    size = struct.unpack("<I", raw[12:16])[0]
    j, data = json.loads(raw[20 : 20 + size]), raw[28 + size :]
    v = j["bufferViews"][j["images"][0]["bufferView"]]
    at = v.get("byteOffset", 0)
    return np.asarray(Image.open(io.BytesIO(data[at : at + v["byteLength"]])).convert("RGBA"))[..., 3] / 255


def wider(m, n):
    c = np.pad(np.pad(m.astype(int), n).cumsum(0).cumsum(1), ((1, 0), (1, 0)))
    k = 2 * n + 1
    return c[k:, k:] - c[:-k, k:] - c[k:, :-k] + c[:-k, :-k] > 0


def hull(points):
    points = sorted(map(tuple, points))

    def half(row):
        h = []
        for p in row:
            while len(h) > 1 and (h[-1][0] - h[-2][0]) * (p[1] - h[-2][1]) <= (h[-1][1] - h[-2][1]) * (p[0] - h[-2][0]):
                h.pop()
            h.append(p)
        return h[:-1]

    return half(points) + half(points[::-1])


def fewer(p, k):
    """Takes away the side whose neighbours, made longer until they meet, add least."""
    p = list(p)
    while len(p) > k:
        best = None
        for i in range(len(p)):
            a, b, c, d = p[i - 1], p[i], p[(i + 1) % len(p)], p[(i + 2) % len(p)]
            x, y = (b[0] - a[0], b[1] - a[1]), (c[0] - d[0], c[1] - d[1])
            det = x[0] * y[1] - x[1] * y[0]
            if abs(det) < 1e-9:
                continue
            t = ((d[0] - a[0]) * y[1] - (d[1] - a[1]) * y[0]) / det
            q = (a[0] + t * x[0], a[1] + t * x[1])
            if t <= 1 or min(q) < 0 or max(q) > SIDE:
                continue
            more = abs((q[0] - b[0]) * (c[1] - b[1]) - (c[0] - b[0]) * (q[1] - b[1]))
            if best is None or more < best[0]:
                best = (more, i, q)
        if not best:
            break
        p[best[1]] = best[2]
        p.pop((best[1] + 1) % len(p))
    return p


def main():
    whole, out = alpha(), {"6": [], "8": []}
    for column in (1, 2, 3):
        for row in range(4):
            a = whole[row * SIDE : (row + 1) * SIDE, column * SIDE : (column + 1) * SIDE]
            soft = a.reshape(32, 16, 32, 16).mean((1, 3)) > 0.16  # bare twigs are read from a small copy
            m = wider(a > 0.2, SPARE) | (np.kron(soft, np.ones((16, 16))) > 0)
            y, x = np.nonzero(m)
            h = hull({(int(u + i), int(v + k)) for u, v in zip(x, y) for i in (0, 1) for k in (0, 1)})
            for k in out:
                out[k].append([round(n) for q in fewer(h, int(k)) for n in q])
    f = HERE / "manifest.json"
    j = json.loads(f.read_text())
    j["outlines"] = {k: json.dumps(v) for k, v in out.items()}
    s = json.dumps(j, indent=1, ensure_ascii=False)
    for v in j["outlines"].values():
        s = s.replace(json.dumps(v), v)
    f.write_text(s + "\n" * f.read_text().endswith("\n"))


main()
