"""Shared loading for the Kabul road measuring: the game frame, the OSM ways, the house outlines, the pictures."""
import json, math, sys
import xml.etree.ElementTree as ET
from pathlib import Path
import numpy as np, shapely
from pyproj import Transformer

ROOT = Path(__file__).resolve().parents[3]
S = ROOT / "work"
D, W = S / "data", S / "out"
LA, LO = 34.54224, 69.10934
MX, MZ = 111320 * math.cos(math.radians(LA)), 110940
BOX = (-2048.0, -2048.0, 6144.0, 4096.0)   # game x0, z0, x1, z1
UTM = Transformer.from_crs(4326, 32642, always_xy=True)
MAIN = {"trunk", "primary", "secondary", "tertiary"}
MAIN |= {c + "_link" for c in MAIN}
SIDE = {"residential", "unclassified", "living_street", "service"}

def game(lon, lat): return (np.asarray(lon) - LO) * MX - 2048, (LA - np.asarray(lat)) * MZ - 2048
def lonlat(x, z): return LO + (np.asarray(x) + 2048) / MX, LA - (np.asarray(z) + 2048) / MZ

def pixel(x, z):
    """game metres -> pixel of the 1 m UTM pictures"""
    e, n = UTM.transform(*lonlat(x, z))
    return np.asarray(e) - 509832.0, 3822500.0 - np.asarray(n)

def ways():
    """every highway way: id, tags, game points"""
    root = ET.parse(D / "roads.osm").getroot()
    node = {n.get("id"): (float(n.get("lon")), float(n.get("lat"))) for n in root.iter("node")}
    for w in root.iter("way"):
        tags = {t.get("k"): t.get("v") for t in w.iter("tag")}
        if "highway" not in tags or tags.get("area") == "yes": continue
        ll = np.array([node[r.get("ref")] for r in w.iter("nd") if r.get("ref") in node])
        if len(ll) < 2: continue
        yield int(w.get("id")), tags, np.c_[game(ll[:, 0], ll[:, 1])]

def kind(tags):
    k = tags["highway"]
    return (tags.get("construction", ""), True) if k == "construction" else (k, False)

def buildings():
    import duckdb
    rows = duckdb.sql(f"SELECT g FROM '{D / 'building.parquet'}'").fetchall()
    geo = shapely.from_wkb([bytes(r[0]) for r in rows])
    return shapely.transform(geo, lambda c: np.c_[game(c[:, 0], c[:, 1])])

def along(p, cum, s):
    return np.c_[np.interp(s, cum, p[:, 0]), np.interp(s, cum, p[:, 1])]

def lengths(p): return np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))]

def cut(p, size):
    """the parts of a way inside the box, cut into stretches of about `size` metres: (from, to) along the way"""
    from shapely.geometry import LineString, box
    cum = lengths(p)
    if cum[-1] < 2: return []
    line = LineString(p)
    got = []
    inside = line.intersection(box(*BOX))
    for part in getattr(inside, "geoms", [inside]):
        if part.geom_type != "LineString" or part.length < 4: continue
        a, b = sorted(line.project(shapely.geometry.Point(part.coords[i])) for i in (0, -1))
        if b - a < 4: return [(cum[-1] * i / m, cum[-1] * (i + 1) / m) for m in [max(1, round(cum[-1] / size))] for i in range(m)]      # a loop projects both ends to one spot: take the whole way, once
        n = max(1, round((b - a) / size))
        got += [(a + (b - a) * i / n, a + (b - a) * (i + 1) / n) for i in range(n)]
    if any(y[0] < x[1] - 0.3 for x, y in zip(sorted(got), sorted(got)[1:])): m = max(1, round(cum[-1] / size)); return [(cum[-1] * i / m, cum[-1] * (i + 1) / m) for i in range(m)]      # a way that crosses itself
    return got

def samples(p, cum, a, b, step=5.0):
    """points along a stretch with the unit direction and the unit normal to the left"""
    s = np.linspace(a, b, max(3, int((b - a) / step) + 1))
    q = along(p, cum, s)
    d = along(p, cum, np.minimum(s + 4, cum[-1])) - along(p, cum, np.maximum(s - 4, 0))
    d /= np.maximum(np.hypot(d[:, 0], d[:, 1])[:, None], 1e-9)
    return q, d, np.c_[d[:, 1], -d[:, 0]]
