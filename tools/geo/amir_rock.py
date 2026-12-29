# Makes of the scanned cliff "Coastal Cliff 02" (Poly Haven, CC0) a picture that repeats sideways, 33 m wide and 6.6 m high: colour, fine relief and depth (docs/BAND_E_AMIR.md).
# python -I tools/geo/amir_rock.py <folder with the 4k glTF of coastal_cliff_02> <public/data/amir>
import json, sys
from pathlib import Path
import numba as nb
import numpy as np
from PIL import Image
from scipy.ndimage import distance_transform_edt as edt, gaussian_filter as G
Image.MAX_IMAGE_PIXELS = None; NAME = "coastal_cliff_02"; PX = .016

def load(p: Path):
    g = json.loads(next(p.glob("*.gltf")).read_text()); b = (p / f"{NAME}.bin").read_bytes(); T = {5126: np.float32, 5123: np.uint16, 5125: np.uint32}; C = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4}
    def acc(i): q = g["accessors"][i]; v = g["bufferViews"][q["bufferView"]]; n = C[q["type"]]; return np.frombuffer(b, T[q["componentType"]], q["count"] * n, v.get("byteOffset", 0) + q.get("byteOffset", 0)).reshape(-1, n)
    a = g["meshes"][0]["primitives"][0]; A = a["attributes"]; im = lambda s: np.asarray(Image.open(p / f"textures/{NAME}_{s}_4k.jpg").convert("RGB"))
    return acc(A["POSITION"]).astype(float), acc(A["NORMAL"]).astype(float), acc(A["TEXCOORD_0"]).astype(float), acc(a["indices"]).reshape(-1, 3).astype(np.int64), im("diff"), im("nor_gl"), im("arm")
@nb.njit
def front(P, N, U, I, D, M, A, x0, y0, W, H):
    """the scan seen straight from the front: depth, colour, slope and shade of the hollows"""
    z = np.full((H, W), -1e9); col = np.zeros((H, W, 3)); nor = np.zeros((H, W, 3)); ao = np.ones((H, W)); th, tw = D.shape[:2]
    for t in range(len(I)):
        a, b, c = I[t]; ax, ay = (P[a, 0] - x0) / PX, (y0 - P[a, 1]) / PX; bx, by = (P[b, 0] - x0) / PX, (y0 - P[b, 1]) / PX; cx, cy = (P[c, 0] - x0) / PX, (y0 - P[c, 1]) / PX; d = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax)
        if abs(d) < 1e-9 or N[a, 2] + N[b, 2] + N[c, 2] <= 0: continue
        e1, e2 = P[b] - P[a], P[c] - P[a]; du1, dv1, du2, dv2 = U[b, 0] - U[a, 0], U[b, 1] - U[a, 1], U[c, 0] - U[a, 0], U[c, 1] - U[a, 1]; r = du1 * dv2 - du2 * dv1; r = r if abs(r) > 1e-14 else 1e-14; T = (e1 * dv2 - e2 * dv1) / r; B = -(e2 * du1 - e1 * du2) / r; T = T / (np.sqrt((T * T).sum()) + 1e-12); B = B / (np.sqrt((B * B).sum()) + 1e-12)
        for j in range(max(0, int(np.floor(min(ay, by, cy)))), min(H - 1, int(np.ceil(max(ay, by, cy)))) + 1):
            for i in range(max(0, int(np.floor(min(ax, bx, cx)))), min(W - 1, int(np.ceil(max(ax, bx, cx)))) + 1):
                fx, fy = i + .5, j + .5; w1 = ((fx - ax) * (cy - ay) - (fy - ay) * (cx - ax)) / d; w2 = ((bx - ax) * (fy - ay) - (by - ay) * (fx - ax)) / d; w0 = 1 - w1 - w2
                if w0 < -1e-6 or w1 < -1e-6 or w2 < -1e-6: continue
                q = w0 * P[a, 2] + w1 * P[b, 2] + w2 * P[c, 2]
                if q <= z[j, i]: continue
                z[j, i] = q; tx = min(tw - 1, max(0, int((w0 * U[a, 0] + w1 * U[b, 0] + w2 * U[c, 0]) * tw))); ty = min(th - 1, max(0, int((w0 * U[a, 1] + w1 * U[b, 1] + w2 * U[c, 1]) * th)))
                n = (w0 * N[a] + w1 * N[b] + w2 * N[c]) * (M[ty, tx, 2] / 127.5 - 1) + T * (M[ty, tx, 0] / 127.5 - 1) + B * (M[ty, tx, 1] / 127.5 - 1); nor[j, i] = n / (np.sqrt((n * n).sum()) + 1e-9); col[j, i, 0], col[j, i, 1], col[j, i, 2] = D[ty, tx, 0], D[ty, tx, 1], D[ty, tx, 2]; ao[j, i] = A[ty, tx, 0] / 255
    return z, col, nor, ao

def main() -> None:
    P, N, U, I, D, M, A = load(Path(sys.argv[1])); out = Path(sys.argv[2]); lo, hi = P.min(0), P.max(0); z, col, nor, ao = front(P, N, U, I, D, M, A, lo[0], hi[1], int((hi[0] - lo[0]) / PX), int((hi[1] - lo[1]) / PX))
    ix = tuple(edt(z < -1e8, return_indices=True)[1]); z, col, nor, ao = z[ix], col[ix] / 255, nor[ix], ao[ix]; y0, y1, x0, x1, F = (int(v / PX) for v in (2.3, 8.9, 4.24, 40.6, 3.6)) # the part without holes, F: metres over which the end runs into the start
    m = np.arange(z.shape[1]); z = z - np.interp(m, [x0, x1], [z[y0:y1, x0:x0 + F].mean(), z[y0:y1, x1 - F:x1].mean()]); z = z - .45 * G(z, (1.2 / PX, 3 / PX))
    def loop(a): b = a[y0:y1, x0:x1]; w = b.shape[1] - F; k = np.linspace(0, 1, F); k = (k * k * (3 - 2 * k)).reshape((1, F) + (1,) * (a.ndim - 2)); o = b[:, :w].copy(); o[:, :F] = b[:, :F] * k + b[:, w:] * (1 - k); return o
    z, col, nor, ao = loop(z), loop(col), loop(nor), loop(ao); z -= z.mean(); soft = G(z, .3 / PX, mode=("nearest", "wrap")); gy, gx = np.gradient(soft, PX); nz = np.maximum(nor[..., 2], .3); sx, sy = -nor[..., 0] / nz + 0 * gx, -nor[..., 1] / nz; sx, sy = sx - gx, sy + gy # relief finer than the mesh, which carries the rest
    lum = col.mean(-1, keepdims=True); green = np.clip((col[..., 1:2] - np.maximum(col[..., :1], col[..., 2:])) * 30, 0, 1); col = col * (1 - green) + lum * np.array([1.05, 1., .9]) * green # the grass of the place it was scanned
    say = lambda a, s: Image.fromarray(np.clip(np.rint(a * 255), 0, 255).astype(np.uint8)).resize(s, Image.LANCZOS); fine = (2048, 512)
    say(col, fine).save(out / "rock_c.webp", quality=86, method=6); say(np.stack([sx / 5 + .5, sy / 5 + .5, ao * np.clip(.75 + (z - soft) * 2.2, .3, 1)], -1), fine).save(out / "rock_n.webp", quality=88, method=6); say((z + 3) / 6, (512, 104)).save(out / "rock_h.png", optimize=True)
    print("metres", round(z.shape[1] * PX, 2), round(z.shape[0] * PX, 2), "depth", z.min().round(2), z.max().round(2), z.std().round(2), "mean colour", col.mean((0, 1)).round(3), {f.name: f.stat().st_size // 1000 for f in out.glob("rock_*")})
if __name__ == "__main__": main()
