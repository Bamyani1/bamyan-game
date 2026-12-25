# Shared parts of the valley build: the one big 2 m grid over all tiles, the town as the game has it, the far ground lines, cached stages.
# Used by valley.py and valley_check.py.
import json, math, os, shutil, subprocess, time, zlib
from collections.abc import Callable, Iterable
from pathlib import Path
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, map_coordinates
from scipy.spatial import cKDTree
from shapely.geometry import box
from shapely.geometry.base import BaseGeometry
from shapely.ops import unary_union

LAT0, LON0, Y0 = 34.8230, 67.8290, 2490.0
MX, MZ = 111320 * math.cos(math.radians(LAT0)), 110940
HALF, T, C, M = 2048.0, 1024.0, 2.0, 577   # half of the town, tile size, cell, samples along a tile picture
PAD = 384.0                                # ground worked out around the outermost tiles
STAY = 350.0                               # so far from the end of the last tile the game holds the player back (src/world/end.ts)
FR, FH, FLO, FHI = 2049, 40960.0, -1100.0, 2600.0   # far_height.bin
CURVE = 0.87 / (2 * 6371000)
F32 = np.float32
_t0 = time.time()

BUSY = Path("/tmp/bamyan-measuring")       # another program on this computer measures speed while this file exists
def quiet() -> None:
    """waits while a measurement runs; called before every long step"""
    if BUSY.exists():
        print("a measurement runs, waiting", flush=True)
        while BUSY.exists(): time.sleep(5)
def pausable() -> None:
    """a small watcher stops this program within a second when a measurement starts, also in the middle of a long step, and lets it go on afterwards"""
    loop = 'while kill -0 $1 2>/dev/null; do if [ -e "$2" ]; then kill -STOP $1; while [ -e "$2" ]; do sleep 1; done; kill -CONT $1; fi; sleep 1; done'
    subprocess.Popen(["/bin/sh", "-c", loop, "sh", str(os.getpid()), str(BUSY)], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
def say(*a: object) -> None: print(f"[{time.time() - _t0:6.1f}s]", *a, flush=True); quiet()
def ss(t: np.ndarray) -> np.ndarray: t = np.clip(t, 0, 1); return t * t * (3 - 2 * t)
def blur(a: np.ndarray, s: float) -> np.ndarray: return gaussian_filter(a, s, output=F32)

Tiles = list[tuple[int, int]]
TOWN: Tiles = [(i, k) for i in range(4) for k in range(4)]
def ring(heart: Tiles) -> Tiles:
    """the tiles players come for, and all their neighbours: scenery, so that nobody sees the map end"""
    on = {*map(tuple, heart), *TOWN}; return sorted({(i + a, k + b) for i, k in on for a, b in ((0, 0), (1, 0), (-1, 0), (0, 1), (0, -1))} - set(TOWN))
def room(tiles: Tiles, x: np.ndarray, z: np.ndarray) -> np.ndarray:
    """metres from each spot to the nearest ground without a tile, counted up to one tile (0: there is none right here)"""
    x, z = np.atleast_1d(np.asarray(x, float)), np.atleast_1d(np.asarray(z, float)); on = {*map(tuple, tiles), *TOWN}; i, k = (np.floor((v + HALF) / T).astype(int) for v in (x, z)); d = np.full(len(x), T)
    for a in (-1, 0, 1):
        for b in (-1, 0, 1):
            off = np.array([(p, q) not in on for p, q in zip((i + a).tolist(), (k + b).tolist())]); x0, z0 = -HALF + T * (i + a), -HALF + T * (k + b); far = np.hypot(np.maximum(np.maximum(x0 - x, x - x0 - T), 0), np.maximum(np.maximum(z0 - z, z - z0 - T), 0)); d = np.where(off, np.minimum(d, far), d)
    return d

class Grid:
    """The mosaic: all tiles and PAD metres around them, 2 m cells, row = z, column = x."""
    def __init__(self, tiles: Iterable[tuple[int, int]]) -> None:
        self.tiles = sorted(map(tuple, tiles)); i, k = np.array(self.tiles).T
        self.x0, self.z0 = -HALF + T * i.min() - PAD, -HALF + T * k.min() - PAD
        self.w, self.h = int((i.max() - i.min() + 1) * T / C + 2 * PAD / C) + 1, int((k.max() - k.min() + 1) * T / C + 2 * PAD / C) + 1
        self.shape = (self.h, self.w); self.xs = self.x0 + C * np.arange(self.w); self.zs = self.z0 + C * np.arange(self.h)
        self.area: BaseGeometry = unary_union([box(-HALF + T * a, -HALF + T * b, -HALF + T * (a + 1), -HALF + T * (b + 1)) for a, b in self.tiles])
        self.town = box(-HALF, -HALF, HALF, HALF)
    def ix(self, x: float) -> int: return int(round((x - self.x0) / C))
    def iz(self, z: float) -> int: return int(round((z - self.z0) / C))
    def box(self, x0: float, z0: float, x1: float, z1: float) -> tuple[slice, slice]:
        """cells from x0..x1, z0..z1, both ends included, cut to the grid"""
        return slice(max(0, self.iz(z0)), max(0, self.iz(z1) + 1)), slice(max(0, self.ix(x0)), max(0, self.ix(x1) + 1))
    def tile(self, i: int, k: int, rim: float = 64.0) -> tuple[slice, slice]:
        x, z = -HALF + T * i, -HALF + T * k; return self.box(x - rim, z - rim, x + T + rim, z + T + rim)
    def near(self, rim: float, tiles: list[tuple[int, int]] | None = None) -> np.ndarray:
        """true within `rim` metres (square) of a tile"""
        m = np.zeros(self.shape, bool)
        for i, k in self.tiles if tiles is None else tiles: m[self.tile(i, k, rim)] = True
        return m
    def core(self) -> tuple[slice, slice]: return self.box(-HALF, -HALF, HALF, HALF)
    def core_part(self) -> tuple[tuple[slice, slice], tuple[slice, slice]]:
        """the town in the mosaic, and the same cells in the town's own 2049 grid"""
        a = self.core(); r0, c0 = int(round((self.zs[a[0].start] + HALF) / C)), int(round((self.xs[a[1].start] + HALF) / C))
        n, m = len(self.zs[a[0]]), len(self.xs[a[1]]); return a, (slice(r0, r0 + n), slice(c0, c0 + m))
    def at(self, a: np.ndarray, x: np.ndarray, z: np.ndarray, order: int = 1) -> np.ndarray:
        x, z = np.atleast_1d(np.asarray(x, float)), np.atleast_1d(np.asarray(z, float))
        return map_coordinates(a, [(z - self.z0) / C, (x - self.x0) / C], order=order, mode="nearest", output=np.float64 if order else None)
    def points(self, m: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
        """flat index and x, z of the cells where m is true"""
        i = np.flatnonzero(m); return i, np.c_[self.xs[i % self.w], self.zs[i // self.w]]
    def around(self, q: np.ndarray, far: float) -> np.ndarray:
        """cells that can lie within `far` metres of the points q (a little more, in squares of 16 m)"""
        s = 8; n = int(math.ceil(far / 16)) + 1; h, w = self.h // s + 1, self.w // s + 1; m = np.zeros((h, w), bool)
        a, b = ((q[:, 1] - self.z0) / 16).astype(int), ((q[:, 0] - self.x0) / 16).astype(int); ok = (a >= 0) & (b >= 0) & (a < h) & (b < w); m[a[ok], b[ok]] = True
        from scipy.ndimage import maximum_filter
        m = maximum_filter(m, 2 * n + 1); return np.repeat(np.repeat(m, s, 0), s, 1)[:self.h, :self.w]
    def reach(self, q: np.ndarray, far: float, only: np.ndarray | None = None, who: bool = True) -> tuple[np.ndarray, np.ndarray | None]:
        """distance of every cell to the nearest point of q (9000 beyond far) and, with who, the number of that point"""
        m = self.around(q, far)
        if only is not None: m &= only
        f, p = self.points(m); d, i = cKDTree(q).query(p, distance_upper_bound=far, workers=4); ok = np.isfinite(d)
        D = np.full(self.shape, 9e3, F32); D.ravel()[f] = np.where(ok, d, 9e3)
        if not who: return D, None
        I = np.zeros(self.shape, np.int32); I.ravel()[f] = np.where(ok, i, 0); return D, I

def stretch(a: np.ndarray, r: np.ndarray, c: np.ndarray, order: int = 1) -> np.ndarray:
    """a read at rows r and columns c (both 1-d), in strips to save memory"""
    from scipy.ndimage import spline_filter
    f = spline_filter(a.astype(np.float64), order=order, mode="nearest") if order > 1 else a; out = np.empty((len(r), len(c)), F32)
    for s in range(0, len(r), 256):
        q = r[s:s + 256]; out[s:s + 256] = map_coordinates(f, np.meshgrid(q, c, indexing="ij"), order=order, mode="nearest", prefilter=False)
    return out

def dense(p: np.ndarray, step: float) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
    """points along a line, their way along it, and the way of the given points"""
    s = np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))]; k = max(2, int(math.ceil(s[-1] / step)) + 1); u = np.linspace(0, s[-1], k)
    return np.c_[np.interp(u, s, p[:, 0]), np.interp(u, s, p[:, 1])], u, s

def strips(n: int, step: int = 256) -> list[slice]: return [slice(a, min(n, a + step)) for a in range(0, n, step)]
def each(f: Callable, *a: np.ndarray, kind: type = F32) -> np.ndarray:
    """f worked out cell by cell from the arrays a, in strips, so that nothing in between takes much memory"""
    out = np.empty(a[0].shape, kind)
    for s in strips(len(out)): out[s] = f(*(v[s] for v in a))
    return out
def tilt(a: np.ndarray, s: slice, c: float = 1.) -> list[np.ndarray]:
    """np.gradient(a, c) for the rows s only"""
    p, q = max(0, s.start - 1), min(len(a), s.stop + 1)
    if p == s.start: q = min(len(a), max(q, 3))
    if q == s.stop: p = max(0, min(p, q - 3))
    return [v[s.start - p:s.stop - p] for v in np.gradient(a[p:q], c)]

# ---- stages that are kept between runs
Keep = Callable[[str, np.ndarray], np.ndarray]
class Cache:
    """arrays and json kept in work/geo2/cache/<stage>/ under a key made of the code and the inputs. Arrays are read from the disk piece by piece, so they take no memory of their own"""
    def __init__(self, d: Path, trust: Iterable[str] = ()) -> None: self.d = d; self.trust = set(trust); self.sum: dict[str, str] = {}; d.mkdir(parents=True, exist_ok=True)
    def load(self, f: Path) -> dict: return {p.stem: json.loads(p.read_text()) if p.suffix == ".json" else np.load(p, mmap_mode="r") for p in sorted(f.iterdir()) if p.name != "key"}
    def get(self, name: str, key: str, make: Callable[[Keep], dict]) -> dict:
        """make gets keep(name, array): writes a layer at once and gives it back as a file; names with _ are only for the time of the stage"""
        f = self.d / name; k = f"{zlib.crc32(key.encode()):08x}"; old = (f / "key").read_text().split() if (f / "key").exists() else []
        if old and (old[0] == k or name in self.trust): (f / "key").write_text(f"{k} {old[1]}"); self.sum[name] = old[1]; say("kept:", name); return self.load(f)
        quiet(); t = self.d / f"{name}.part"; shutil.rmtree(t, ignore_errors=True); t.mkdir()
        def keep(n: str, v: np.ndarray) -> np.ndarray: np.save(t / f"{n}.npy", v); return np.load(t / f"{n}.npy", mmap_mode="r")
        r = make(keep)
        for n in list(r):
            v = r.pop(n)
            if n.startswith("j_"): (t / f"{n}.json").write_text(json.dumps(v))
            elif not (t / f"{n}.npy").exists(): np.save(t / f"{n}.npy", v)
        for p in t.glob("_*"): p.unlink()
        c = 0
        for p in sorted(t.iterdir()):
            with p.open("rb") as h:
                while b := h.read(1 << 24): c = zlib.crc32(b, c)
        self.sum[name] = f"{c:08x}"; (t / "key").write_text(f"{k} {c:08x}"); shutil.rmtree(f, ignore_errors=True); t.replace(f); say("made:", name); return self.load(f)
_SRC = {f.stem: f.read_text() for f in sorted(Path(__file__).resolve().parent.glob("*.py"))}    # as they were at the start: an edit during a run does not count
def code(*names: str) -> str:
    """the source of modules of this folder: part of the key of a stage"""
    return "".join(_SRC[n] for n in names)

# ---- the town as the game reads it
class Town:
    def __init__(self, d: Path) -> None:
        self.d = d; self.J = json.loads((d / "world.json").read_text()); w = self.J["height"]; n = self.n = w["res"]
        self.h = w["min"] + (w["max"] - w["min"]) / 65535 * np.fromfile(d / "height.bin", "<u2").reshape(n, n).astype(np.float64)
        self.A = np.asarray(Image.open(d / "splat_a.png").convert("RGB")); self.B = np.asarray(Image.open(d / "splat_b.png").convert("RGB"))
        self.houses = json.loads((d / "buildings.json").read_text())
    def at(self, x: np.ndarray, z: np.ndarray) -> np.ndarray:
        n = self.n; u, v = np.clip((np.asarray(x, float) + HALF) / C, 0, n - 1.001), np.clip((np.asarray(z, float) + HALF) / C, 0, n - 1.001); i, j = u.astype(int), v.astype(int); f, g = u - i, v - j; h = self.h
        return (h[j, i] * (1 - f) + h[j, i + 1] * f) * (1 - g) + (h[j + 1, i] * (1 - f) + h[j + 1, i + 1] * f) * g

# ---- the far ground (farMesh in terrain.ts, with the lines of docs/BIGGER_MAP.md)
class Far:
    def __init__(self, q: np.ndarray, town: Town) -> None:
        """q: the u16 values of far_height.bin, with the marks in the lowest bit, as the game reads them"""
        self.f = FLO + (FHI - FLO) / 65535 * q.reshape(FR, FR).astype(np.float64); self.town = town
        half = np.r_[np.arange(0, 2048, 128), 2048 + np.arange(56) * 1024 / 11, 7168 + np.arange(1, 55) * 1024 / 6, 16384 + np.arange(1, 155) * (FH - 16384) / 154]; self.lines = np.r_[-half[:0:-1], half]
    def raw(self, x: np.ndarray, z: np.ndarray) -> np.ndarray:
        n, c = FR, 2 * FH / (FR - 1); a, b = np.clip((np.asarray(x, float) + FH) / c, 0, n - 1.001), np.clip((np.asarray(z, float) + FH) / c, 0, n - 1.001); i, k = a.astype(int), b.astype(int); u, v = a - i, b - k; f = self.f
        return (f[k, i] * (1 - u) + f[k, i + 1] * u) * (1 - v) + (f[k + 1, i] * (1 - u) + f[k + 1, i + 1] * u) * v
    def knot(self, x: np.ndarray, z: np.ndarray) -> np.ndarray:
        """height of the far mesh at a crossing of its lines"""
        cx, cz = np.clip(x, -HALF, HALF), np.clip(z, -HALF, HALF); d = np.hypot(x - cx, z - cz)
        return self.raw(x, z) + (self.town.at(cx, cz) - self.raw(cx, cz)) * np.exp(-d / 420)
    def mesh(self, x: np.ndarray, z: np.ndarray) -> np.ndarray:
        """height on the triangles of the far mesh"""
        L = self.lines; x, z = np.asarray(x, float), np.asarray(z, float); i, k = np.clip(np.searchsorted(L, x, "right") - 1, 0, len(L) - 2), np.clip(np.searchsorted(L, z, "right") - 1, 0, len(L) - 2)
        u, v = (x - L[i]) / (L[i + 1] - L[i]), (z - L[k]) / (L[k + 1] - L[k]); a, b, c, d = self.knot(L[i], L[k]), self.knot(L[i + 1], L[k]), self.knot(L[i], L[k + 1]), self.knot(L[i + 1], L[k + 1])
        return np.where(u + v <= 1, a + (b - a) * u + (c - a) * v, d + (c - d) * (1 - u) + (b - d) * (1 - v))

def curve(x: np.ndarray, z: np.ndarray) -> np.ndarray:
    """how much the curve of the earth lowers the ground, counted from the edge of the town"""
    return (x * x + z * z - np.clip(x, -HALF, HALF)**2 - np.clip(z, -HALF, HALF)**2) * CURVE
