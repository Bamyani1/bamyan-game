# Which pieces of the mountains round Band-e Amir need fine ground: those that make a line against the sky or against mountains behind them, seen from anywhere on the tiles. All else gets its shape from the picture.
# python -I tools/geo/amir_ring_sight.py <public/data/amir>      (after amir_ring.py, about a minute; writes ring_s.bin: for each piece of 256 m the knots left out between two, 1, 2, 4 or 8)
import json, struct, sys, zlib
from pathlib import Path
import numpy as np
from scipy.ndimage import map_coordinates
X0, Z0, N, GAP, B, T, T0 = -5632., 9216., 1025, 16., 16, 1024., -2048.; M = (N - 1) // B
LINE, OPEN, HID, CAP = .002, .005, .008, 16.          # metres of error allowed for each metre of distance: at a line, in plain sight, out of sight; never more than CAP

def heights(f: Path) -> np.ndarray:
    b = zlib.decompress(f.read_bytes()); s = N * N; lo, hi = (np.frombuffer(b, np.uint8, s, 4 + e * s).reshape(N, N).astype(np.int64) for e in (0, 1)); return struct.unpack("<f", b[:4])[0] + ((lo + (hi << 8)).cumsum(0).cumsum(1) & 65535) / 50
def off(b: np.ndarray, s: int) -> float:
    """how far the true ground lies from a grid with only every sth knot"""
    i = np.arange(B + 1); a = np.minimum(B // s - 1, i // s); u = (i - a * s) / s; c = b[::s, ::s]; r = c[:, a] * (1 - u) + c[:, a + 1] * u; return float(abs(r[a] * (1 - u)[:, None] + r[a + 1] * u[:, None] - b).max())

def main() -> None:
    out = Path(sys.argv[1]); h = heights(out / "ring_h.bin"); tiles = [(i, k) for i, k, *_ in json.loads((out / "amir.json").read_text())["tiles"]]; near = np.full((3, M * M), 1e9)          # line, open, any
    d = [60.]
    while d[-1] < 17000: d.append(d[-1] + max(12, d[-1] * .003))
    d = np.array(d); a = np.linspace(0, 2 * np.pi, 2400, endpoint=False)[:, None]; sx, sz = np.sin(a) * d / GAP, np.cos(a) * d / GAP
    for i, k in tiles:
        for u in (.02, .35, .65, .98):
            for w in (.02, .35, .65, .98):
                x, z = (T0 + T * (i + u) - X0) / GAP, (T0 + T * (k + w) - Z0) / GAP; px, pz = x + sx, z + sz; ok = (px > 0) & (pz > 0) & (px < N - 1) & (pz < N - 1); y = map_coordinates(h, [pz, px], order=1, cval=-1e4)
                cell = np.minimum(pz.clip(0) // B, M - 1).astype(int) * M + np.minimum(px.clip(0) // B, M - 1).astype(int); np.minimum.at(near[2], cell[ok], np.broadcast_to(d, y.shape)[ok])
                for up in (2.5, 30.):
                    g = np.where(ok, (y - map_coordinates(h, [[z], [x]], order=1) - up) / d, -9.); top = np.maximum.accumulate(g, 1); seen = ok & (g >= top - .0006); real = g >= top
                    nxt = np.where(real, d, 1e6); nxt = np.minimum.accumulate(nxt[:, ::-1], 1)[:, ::-1]; gap = np.concatenate([nxt[:, 1:], np.full((len(a), 1), 1e6)], 1) - d; line = ok & real & (gap > np.maximum(150, d * .03)); D = np.broadcast_to(d, y.shape)
                    np.minimum.at(near[0], cell[line], D[line]); np.minimum.at(near[1], cell[seen], D[seen])
    s = np.zeros(M * M, np.uint8)
    for q in range(M * M):
        k, i = divmod(q, M); b = h[k * B:k * B + B + 1, i * B:i * B + B + 1]; free = min(CAP, near[0][q] * LINE, near[1][q] * OPEN, near[2][q] * HID); s[q] = next((v for v in (8, 4, 2) if off(b, v) < max(free, 2.2 if v > 2 else 5.)), 1)
    (out / "ring_s.bin").write_bytes(s.tobytes()); far = np.array([(int((X0 + (i + .5) * 256 - T0) // T), int((Z0 + (k + .5) * 256 - T0) // T)) not in set(tiles) for k in range(M) for i in range(M)])
    print("pieces", {v: int((s[far] == v).sum()) for v in (1, 2, 4, 8)}, "at a line", int((near[0][far] < 1e8).sum()), "in sight", int((near[1][far] < 1e8).sum()), "of", int(far.sum()), "triangles", int((2 * (B // s[far].astype(int) + 2)**2).sum()))
if __name__ == "__main__": main()
