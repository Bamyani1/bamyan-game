# Where a city lies: its own metres (x east, z south, 0 at the north-west corner of its first tile) moved to the tiles it gets in the game.
import json, math, sys
from pathlib import Path
import numpy as np, shapely
from shapely.geometry import box
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from valley_lib import C, F32, HALF, T, Grid

class Frame(Grid):
    """The 2 m grid over all tiles of the city (see Grid), and the way from longitude and latitude into it."""
    def __init__(self, city: dict, at: tuple[int, int]) -> None:
        self.city = city; self.la, self.lo = city["corner"]; self.mx, self.mz = 111320 * math.cos(math.radians(city.get("metres_at", self.la))), 110940      # metres_at: the latitude of the city these tiles go on from, or its metres and ours drift apart
        n, m = city["size"]; self.i0, self.k0 = at; super().__init__(city.get("tiles") or [(at[0] + i, at[1] + k) for i in range(n) for k in range(m)])
        self.wx, self.wz = -HALF + T * at[0], -HALF + T * at[1]; self.wide, self.deep = n * T, m * T; self.zone = box(self.wx, self.wz, self.wx + self.wide, self.wz + self.deep)
        self.cx, self.cz = self.wx + self.wide / 2, self.wz + self.deep / 2; self.bx, self.bz = city.get("centre", (self.cx, self.cz))      # the earth bends away from there
        i, k = city.get("corner_of", at); self.ox, self.oz = -HALF + T * i, -HALF + T * k      # the corner is that of this tile, if the city has grown since
    def xz(self, lonlat: np.ndarray) -> np.ndarray: return np.c_[(lonlat[:, 0] - self.lo) * self.mx + self.ox, (self.la - lonlat[:, 1]) * self.mz + self.oz]
    def lonlat(self, x: np.ndarray, z: np.ndarray) -> tuple[np.ndarray, np.ndarray]: return self.lo + (x - self.ox) / self.mx, self.la - (z - self.oz) / self.mz
    def shapes(self, wkt: list[str]) -> np.ndarray: return shapely.transform(shapely.from_wkt(wkt), self.xz)
    def degrees(self, rim: float) -> tuple[float, float, float, float]:
        """west, south, east, north of all tiles and `rim` metres around them"""
        (w, e), (n, s) = self.lonlat(np.array([self.wx - rim, self.wx + self.wide + rim]), np.array([self.wz - rim, self.wz + self.deep + rim])); return float(w), float(s), float(e), float(n)
    def picture(self, f: Path, x: np.ndarray, z: np.ndarray, order: int = 1) -> np.ndarray:
        """a map picture (GeoTIFF) read at the crossings of the columns x and the rows z"""
        import rasterio
        from rasterio.warp import transform
        from scipy.ndimage import map_coordinates
        with rasterio.open(f) as r: a, t, crs = r.read(1).astype(F32), ~r.transform, r.crs
        n = lambda q: np.linspace(q[0], q[-1], min(len(q), 65)); X, Z = np.meshgrid(n(x), n(z)); lo, la = self.lonlat(X.ravel(), Z.ravel())   # the way into the picture bends so little that 65 points a side are enough
        if not crs.is_geographic: lo, la = map(np.array, transform("EPSG:4326", crs, lo, la))
        at = [q.reshape(X.shape) for q in t * (lo, la)]; k = lambda q: np.interp(q, n(q), np.arange(len(n(q)))); grid = np.meshgrid(k(z), k(x), indexing="ij"); u, v = (map_coordinates(q, grid, order=1, mode="nearest") for q in at)
        return map_coordinates(a, [v - .5, u - .5], order=order, mode="nearest", output=F32)

def load(name: str, bamyan: bool) -> tuple[dict, Frame]:
    c = json.loads((Path(__file__).resolve().parents[1] / "cities" / f"{name}.json").read_text()); return c, Frame(c, tuple(c["place_in_bamyan"]) if bamyan else tuple(c.get("at", (0, 0))))
