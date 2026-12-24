# Lines of the valleys from the open map: roads and their nodes, rivers, bridges, walls, points and places. Heights come later (valley_ground.py).
# Works like roads3.py; what the town already has at its edge (nodes, rivers) goes on from there.
import json, math, re
from pathlib import Path
import numpy as np
from scipy.ndimage import gaussian_filter1d
from shapely import STRtree
from shapely.geometry import LineString, MultiLineString, Point, Polygon, box
from shapely.ops import linemerge
from common import ll2xz
from roads3 import DARI, LEAST, OUT, ROADS, WID, arabic, crossings, line, names, osm, resample
from valley_lib import HALF, Grid, Town, dense, say, ss

Osm = tuple[dict, dict]
EDGE = HALF - 2                             # the roads of the town end here
STUB = 30                                   # shorter road ends at the outer edge are left out
MAIN = {565058362, 444716537, 337593838, 337592901, 337590889}       # the Bamyan river and the Surkhab below Shahr-e Zohak
SIDE = {388321434, 553071492, 765205999, 390329950, 390329955, 388591607}   # Foladi, Kakrak, Ahangaran, Somara, its mouth, Kalu
DRAWN_UP = {390329937}                      # drawn against the stream
BROOK = {390329937: 3.0, 339072112: 2.4}   # not 1057488424: a small canal along the slope at Qoul-i Akram, the 30 m heights would put it on a dam 13 m high
NAMES = {  # way name on the map -> name, English, Dari
    "Kabul-Hajigak-Bamyan Highway": ("Kabul-Hajigak-Bamyan Highway", "Kabul - Hajigak - Bamyan Highway", "سرک کابل – حاجی‌گک – بامیان"),
    "از شش پل الی زیر کوتل": ("از شش پل الی زیر کوتل", "Shash Pul - Zir-e Kotal Road", "سرک شش پل – زیر کوتل"),
    "14.59 km Road Bamyan-Kabul Highway to Amirdad": ("Amirdad Road", "Amirdad Road", "سرک امیرداد"), "15 km Road from Do Rahi to Dara-e-Sadat": ("Dara-e-Sadat Road", "Do Rahi - Dara-e Sadat Road", "سرک دوراهی – دره سادات"),
    "Sarqal road Gunners": ("", "", "")}

def segs(g: object) -> list[LineString]: return [q for q in getattr(g, "geoms", [g]) if q.geom_type == "LineString" and q.length > 0]
def along(L: LineString, g: object) -> list[np.ndarray]:
    """the parts of g (cut out of L), in the direction of L and in their order"""
    m = linemerge(MultiLineString(segs(g))) if len(segs(g)) > 1 else g; out = []
    for q in segs(m):
        p = np.array(q.coords)[:, :2]; k = min(len(p) - 1, max(1, len(p) // 2)); a, b = L.project(Point(p[k - 1])), L.project(Point(p[k])); out.append((min(a, b), p if a <= b else p[::-1]))
    return [p for _, p in sorted(out, key=lambda v: v[0])]

# ---- rivers
def rivers(g: Grid, now: Osm, town: Town) -> list[dict]:
    """w, p (points every 6 m, running down), y0/y1: level at an end that joins the town, core: 1 where the line is the town's own"""
    lines = []; ways = now[1]
    main = linemerge([LineString(line(now, ways[w][0])) for w in sorted(MAIN) if w in ways]); mains = segs(main)
    for q in mains:
        p = np.array(q.coords); lines.append((11.0, p if p[0, 0] < p[-1, 0] else p[::-1]))
    som = linemerge([LineString(line(now, ways[w][0])) for w in (390329950, 390329955)])
    for w in sorted(SIDE - {390329950, 390329955}): lines.append((5.0, np.array(line(now, ways[w][0]))))
    for q in segs(som): p = np.array(q.coords); lines.append((5.0, p if p[0, 1] > p[-1, 1] else p[::-1]))
    for w, wd in sorted(BROOK.items()):
        if w in ways: p = np.array(line(now, ways[w][0])); lines.append((wd, p[::-1] if w in DRAWN_UP else p))
    have = [np.c_[np.array(r["p"]).reshape(-1, 2), r["y"]] for r in town.J["rivers"]]; out = []; inside = box(-HALF, -HALF, HALF, HALF)
    for wd, p in lines:
        L = LineString(p)
        for q in along(L, L.intersection(g.area)):
            if LineString(q).length < 40: continue
            r = dict(w=wd, y0=None, y1=None); tail0 = tail1 = None
            for e in (0, -1):                    # an end at the edge of the town goes on where the town's river stops
                if abs(max(abs(q[e])) - HALF) > 1.5 or not inside.buffer(1.5).contains(Point(q[e])): continue
                best = None
                for c in have:
                    o = np.abs(c[:, :2]).max(1) > HALF; near = np.hypot(*(c[:, :2] - q[e]).T)
                    if near.min() > 90: continue
                    for s in range(len(c) - 1):
                        if o[s] != o[s + 1]:
                            a, b = c[s], c[s + 1]; i = int(np.argmax(np.maximum(np.abs(a[:2]), np.abs(b[:2])))); t = (math.copysign(HALF, (a if o[s] else b)[i]) - a[i]) / (b[i] - a[i]); x = a + (b - a) * t; d = math.dist(x[:2], q[e])
                            if best is None or d < best[0]: best = (d, np.vstack([x, c[s + 1:] if o[s + 1] else c[s::-1]]))
                    for s in (0, len(c) - 1):       # or ends just inside
                        d = math.dist(c[s, :2], q[e])
                        if HALF - np.abs(c[s, :2]).max() < 12 and not o[s] and d < 30 and (best is None or d < best[0]): best = (d, c[s:s + 1])
                if best is None: say("river without a partner in the town", wd, q[e].round()); continue
                say("river joins the town", wd, q[e].round(), "off", round(best[0], 1), "level", round(float(best[1][0, 2]), 2)); t = best[1]
                k = int(np.abs(t[:, :2]).max(1).argmax()) if len(t) > 1 else 0; t = t[:k + 1]        # as far as it runs outside
                if e == 0: tail0 = t; r["y0"] = float(t[0, 2])
                else: tail1 = t; r["y1"] = float(t[0, 2])
            q = resample(q, 6)
            if len(q) > 6: m = np.c_[gaussian_filter1d(q[:, 0], 1.0, mode="nearest"), gaussian_filter1d(q[:, 1], 1.0, mode="nearest")]; m[0], m[-1] = q[0], q[-1]; q = m
            def join(q: np.ndarray, t: np.ndarray) -> np.ndarray:
                end = t[-1, :2]; d = np.hypot(*(q - end).T); k = int(d[:60].argmin()); s = np.r_[0, np.cumsum(np.hypot(*np.diff(q[k:], axis=0).T))]; f = 1 - ss(s / max(60., 5 * d[k]))
                return np.vstack([t[:-1, :2], q[k:] + (end - q[k]) * f[:, None]])
            if tail0 is not None: q = join(q, tail0)
            if tail1 is not None: q = join(q[::-1], tail1)[::-1]
            r["n0"], r["n1"] = 0 if tail0 is None else len(tail0), 0 if tail1 is None else len(tail1)
            r["t0"], r["t1"] = (None if t is None else t[:, 2].tolist() for t in (tail0, tail1)); r["p"] = q.round(2).ravel().tolist(); out.append(r)
    return out

# ---- roads
def ways(g: Grid, now: Osm) -> list[list]:
    """all roads near the tiles as [tags, points, node keys]; loose ends and unmarked crossings are joined"""
    zone = g.area.buffer(200); L = [[t, line(now, nd), [i for i in nd if i in now[0]]] for w, (nd, t, _) in sorted(now[1].items()) if t.get("highway") in WID]
    L = [w for w in L if len(w[1]) > 1 and LineString(w[1]).intersects(zone)]; G = [LineString(w[1]) for w in L]; tree = STRtree(G); use = {}; key = [10**15]; add = {i: [] for i in range(len(L))}; free = g.area.buffer(-5); joined = crossed = 0
    for _, _, k in L:
        for i in k: use[i] = use.get(i, 0) + 1
    def new() -> int: key[0] += 1; return key[0]
    for i, (t, p, k) in enumerate(L):
        if t.get("bridge"): continue
        for e in (0, -1):
            P = Point(p[e])
            if use[k[e]] > 1 or not free.contains(P): continue
            c = [(G[j].distance(P), int(j)) for j in tree.query(P.buffer(8)) if j != i and not L[j][0].get("bridge")]
            if not c or min(c)[0] > 7: continue
            d, j = min(c); s = G[j].project(P); q = G[j].interpolate(s)
            if G[i].length < 15 and G[i].distance(q) < .1: continue
            m = next((a for a, b in zip(L[j][2], L[j][1]) if math.dist(b, (q.x, q.y)) < 1.5), None)
            if m is None: m = new(); add[j].append((s, (q.x, q.y), m)); xy = (q.x, q.y)
            else: xy = L[j][1][L[j][2].index(m)]
            use[m] = use.get(m, 1) + 1; add[i].append((-1 if e == 0 else 1e9, xy, m)); joined += 1
        for j in tree.query(G[i], predicate="crosses"):
            if j <= i or L[j][0].get("bridge"): continue
            x = G[i].intersection(G[j])
            for q in getattr(x, "geoms", [x]):
                if q.geom_type != "Point" or not free.contains(q) or any(math.dist(b, (q.x, q.y)) < 1 for b in p + L[j][1]): continue
                n = new(); crossed += 1; add[i].append((G[i].project(q), (q.x, q.y), n)); add[j].append((G[j].project(q), (q.x, q.y), n))
    for i, A in add.items():
        if not A: continue
        t, p, k = L[i]; s = np.r_[0, np.cumsum(np.hypot(*np.diff(np.array(p), axis=0).T))]; a = sorted([(float(u), q, n) for u, q, n in zip(s, p, k)] + A, key=lambda v: v[0]); L[i] = [t, [v[1] for v in a], [v[2] for v in a]]
    say("loose ends joined", joined, "| crossings joined", crossed); return L

def label(t: dict) -> tuple[str, str, str]:
    n = t.get("name:en") or t.get("name") or ""
    return NAMES.get(n) or ROADS.get(n) or (n, *names(t))

def network(g: Grid, now: Osm, town: Town) -> tuple[list[dict], list[list[float]]]:
    """roads with points q, and the new nodes; a, b count on after the nodes of the town"""
    J = town.J; L = ways(g, now); use = {}; edges = []; n0 = len(J["nodes"])
    for t, p, k in L:
        for j, i in enumerate(k): use[i] = use.get(i, 0) + (2 if j in (0, len(k) - 1) else 1)
    zone = g.area.union(g.area.buffer(2, join_style="mitre").intersection(g.town.difference(box(-EDGE, -EDGE, EDGE, EDGE))))
    for t, p, k in L:
        seg = [p[0]]
        for b, kb in zip(p[1:], k[1:]):
            seg.append(b)
            if use[kb] > 1: edges.append((t, seg)); seg = [b]
    old_ends = {}; border = [(i, n) for i, n in enumerate(J["nodes"]) if max(abs(n[0]), abs(n[2])) > EDGE - 7]
    for r in J["roads"]: old_ends.setdefault(r["a"], []).append(r); old_ends.setdefault(r["b"], []).append(r)
    house = [Polygon(line(now, nd)).buffer(0) for nd, t, _ in now[1].values() if t.get("building") and t["building"] != "roof" and len(line(now, nd)) > 3 and nd[0] == nd[-1]]; ht = STRtree(house)
    nodes: list[list[float]] = []; near: dict[tuple[int, int], list[int]] = {}; used = set()
    def gid(x: float, z: float) -> int:
        for a in (-1, 0, 1):
            for c in (-1, 0, 1):
                for i in near.get((round(x) + a, round(z) + c), []):
                    if math.dist(nodes[i], (x, z)) < .3: return n0 + i
        nodes.append([round(x, 1), round(z, 1)]); near.setdefault((round(x), round(z)), []).append(len(nodes) - 1); return n0 + len(nodes) - 1
    def town_node(q: np.ndarray) -> int | None:
        if max(abs(q)) > HALF + .5: return None
        c = [(math.dist((n[0], n[2]), q), i) for i, n in border]; d, i = min(c); return i if d < 4 else None
    rim = g.area.union(g.town).boundary; out = []; lost = []
    for t, p in edges:
        S = LineString(p)
        if not S.intersects(zone): continue
        for q in along(S, S.intersection(zone)):
            G = LineString(q)
            if G.intersection(g.area).length < 1: continue
            ends = [town_node(q[0]), town_node(q[-1])]; cut = [rim.distance(Point(v)) < .01 for v in (q[0], q[-1])]
            for e in (0, 1):
                if ends[e] is not None: used.add(ends[e]); n = J["nodes"][ends[e]]; q = q.copy(); q[-e] = (n[0], n[2])
                elif max(abs(q[-e])) < HALF - .5: lost.append(q[-e].round(1).tolist())
            if ends[0] is not None and ends[0] == ends[1] and G.length < 12: continue
            if any(cut) and G.length < STUB: continue
            c = t["highway"]; one = t.get("oneway") == "yes"; v = resample(q, 5)
            if len(v) > 6: m = np.c_[gaussian_filter1d(v[:, 0], 1.3, mode="nearest"), gaussian_filter1d(v[:, 1], 1.3, mode="nearest")]; m[0], m[-1] = v[0], v[-1]; v = m
            G = LineString(v); w = float(t["width"]) if t.get("width", "").replace(".", "").isdigit() else 7 if one and c in ("primary", "secondary") else WID[c]
            if c in LEAST and G.length > 24:
                d = [house[ht.nearest(P)].distance(P) for P in (G.interpolate(s) for s in np.arange(8, G.length - 8, 4))]; w = min(w, max(LEAST[c], round(2 * float(np.percentile(d, 15)) - .6, 1)))
            for i in ends:                           # goes on as wide as it comes out of the town
                if i is not None and (f := [r for r in old_ends.get(i, []) if r["cls"] == c]): w = f[0]["w"]
            s = t.get("surface", ""); paved = s in ("asphalt", "paved", "concrete") or (not s and c in ("primary", "secondary")); n, en, dr = label(t)
            r = dict(cls=c, w=int(w) if w == int(w) else w, paved=paved, oneway=one, name=n, a=ends[0] if ends[0] is not None else gid(*v[0]), b=ends[1] if ends[1] is not None else gid(*v[-1]), q=v)
            if en: r["en"] = en
            if dr: r["d"] = dr
            if s: r["s"] = {"ground": "dirt", "unpaved": "dirt", "paved": "asphalt"}.get(s, s)
            if t.get("bridge"): r["bridge"] = 1
            r["out"] = [int(ends[e] is None and cut[e]) for e in (0, 1)]; out.append(r)
    left = [n for i, n in border if i not in used and g.area.distance(Point(n[0], n[2])) < 3 and i in old_ends and max(abs(n[0]), abs(n[2])) > EDGE - .2]
    say("roads", len(out), "new nodes", len(nodes), "| nodes of the town in use", len(used), "| town roads that end at a tile", [(n[0], n[2]) for n in left], "| starts without a node", lost); return out, nodes

def onward(roads: list[dict], n0: int) -> dict[tuple[int, int], tuple[int, int]]:
    """road ends that meet nothing but one other road end: (road, 0 or 1) -> (that road, its end)"""
    at: dict[int, list[tuple[int, int]]] = {}
    for i, r in enumerate(roads): at.setdefault(r["a"], []).append((i, 0)); at.setdefault(r["b"], []).append((i, 1))
    out = {}
    for k, v in at.items():
        if k >= n0 and len(v) == 2 and v[0][0] != v[1][0]: out[v[0]] = v[1]; out[v[1]] = v[0]
    return out
def bend(roads: list[dict], nodes: list[list[float]], n0: int) -> None:
    """two ways of the map that go on as one road meet in a curve, not in a corner: smoothed as the ways themselves are"""
    nxt = onward(roads, n0); done = set(); most = 0.
    for i, r in enumerate(roads):
        if i in done or ((i, 0) in nxt and (i, 1) in nxt): continue
        chain = [(i, 0 if (i, 1) in nxt or (i, 0) not in nxt else 1)]         # (road, the end it is entered at)
        while (e := nxt.get((chain[-1][0], 1 - chain[-1][1]))) and e[0] not in {c for c, _ in chain}: chain.append(e)
        done |= {c for c, _ in chain}
        if len(chain) < 2: continue
        P, cut = [], [0]
        for c, e in chain: q = roads[c]["q"]; P.append((q if e == 0 else q[::-1])[1 if P else 0:]); cut.append(cut[-1] + len(P[-1]))
        P = np.concatenate(P); s = np.r_[0, np.cumsum(np.hypot(*np.diff(P, axis=0).T))]; J = [c - 1 for c in cut[1:-1]]; w = ss(1.4 - np.abs(s[:, None] - s[J]).min(1) / 18)[:, None]; m = np.c_[gaussian_filter1d(P[:, 0], 1.3, mode="nearest"), gaussian_filter1d(P[:, 1], 1.3, mode="nearest")]; m[0], m[-1] = P[0], P[-1]; new = P + (m - P) * w
        most = max(most, float(np.hypot(*(new - P).T).max()))
        for j, (c, e) in enumerate(chain): q = new[max(0, cut[j] - 1):cut[j + 1]]; roads[c]["q"] = q if e == 0 else q[::-1]
        for j, (c, e) in zip(J, chain): k = roads[c]["b" if e == 0 else "a"] - n0; nodes[k] = [round(float(v), 1) for v in new[j]]
    say("ways joined in a curve", len(nxt) // 2, "largest move", round(most, 1), "m")

def turns(roads: list[dict], tight: float = 5.5, most: float = 5.) -> None:
    """no bend of a road for cars is tighter than a car can turn: its tip is drawn in, at most 5 m, which is about how exact the map is"""
    done = []
    for i, r in enumerate(roads):
        if r["w"] < 3 or len(r["q"]) < 7: continue
        o = r["q"]; q = o.copy()
        for _ in range(60):
            a, b, c = q[:-2], q[1:-1], q[2:]; u, v = b - a, c - b; bow = 2 * np.abs(u[:, 0] * v[:, 1] - u[:, 1] * v[:, 0]) / np.maximum(np.hypot(*u.T) * np.hypot(*v.T) * np.hypot(*(c - a).T), 1e-6); hot = np.r_[0, (bow > 1 / tight) & (np.hypot(*(q - o)[1:-1].T) < most), 0]
            if not hot.any(): break
            w = np.convolve(hot, [.4, .8, 1, .8, .4], "same").clip(0, 1); w[[0, -1]] = 0; q[1:-1] += (w[1:-1, None] * .5) * ((a + c) / 2 - b)
        if (d := float(np.hypot(*(q - o).T).max())) > .05: r["q"] = q; done.append((i, round(d, 1)))
    say("tight bends drawn in: road, metres", done)

def apart(riv: list[dict], roads: list[dict], room: float = 2.5, most: float = 5.) -> None:
    """a river beside a road leaves room for a bank: moved away from it, at most 5 m, which is about how exact the map is. Where the two cross, and where the town's river goes on, it stays"""
    A = [(LineString(r["q"]), r["w"]) for r in roads if r["w"] >= 3]; tree = STRtree([a for a, _ in A]); done = []; old = [np.array(r["p"], float).reshape(-1, 2) for r in riv]
    for r, o in zip(riv, old):
        q = o.copy(); L = LineString(o); u = np.r_[0, np.cumsum(np.hypot(*np.diff(o, axis=0).T))]; X = [L.project(Point(c)) for i in tree.query(L) for g in [L.intersection(A[i][0])] for c in ([g.coords[0]] if g.geom_type == "Point" else [e.coords[0] for e in getattr(g, "geoms", [])])]
        free = ss((np.abs(u[:, None] - np.array(X)).min(1) - 10) / 25) if X else np.ones(len(u))
        for e, d in ((r["n0"], u - u[max(r["n0"] - 1, 0)]), (r["n1"], u[-max(r["n1"], 1)] - u)):
            if e: free = np.minimum(free, ss(d / 30))
        for _ in range(12):
            push = np.zeros_like(q)
            for k in np.flatnonzero(free > 0):
                P = Point(q[k])
                for i in tree.query(P.buffer(r["w"] / 2 + 8)):
                    a, w = A[i]; need = w / 2 + r["w"] / 2 + room - a.distance(P)
                    if need > 0: c = a.interpolate(a.project(P)); v = q[k] - (c.x, c.y); push[k] += v / max(math.hypot(*v), .1) * need * free[k]
            if np.hypot(*push.T).max() < .1: break
            q += np.c_[gaussian_filter1d(push[:, 0], 2), gaussian_filter1d(push[:, 1], 2)]; d = q - o; q = o + d * np.minimum(1, most / np.maximum(np.hypot(*d.T), 1e-6))[:, None]
        r["p"] = q.round(2).ravel().tolist(); done.append((r["w"], round(float(np.hypot(*(q - o).T).max()), 1), int((np.hypot(*(q - o).T) > .5).sum() * 6)))
    for r, o in zip(riv, old):                   # a stream still ends in the river it ran into
        for e in (0, -1):
            j = [k for k, l in enumerate(old) if riv[k] is not r and riv[k]["w"] >= r["w"] and LineString(l).distance(Point(o[e])) < 6]
            if not j: continue
            q = np.array(r["p"], float).reshape(-1, 2); L = LineString(np.array(riv[j[0]]["p"], float).reshape(-1, 2)); c = L.interpolate(L.project(Point(q[e]))); r["p"] = (q + (np.array([c.x, c.y]) - q[e]) * (1 - ss(np.hypot(*(q - q[e]).T) / 40))[:, None]).round(2).ravel().tolist()
    say("rivers moved away from roads: width, at most, metres of river", done)

def bridges(roads: list[dict], riv: list[dict], n0: int) -> list[dict]:
    """bridges as roads3.py finds them, over the new rivers; each lies along its road and is only as long as the road stays straight"""
    B = crossings(dict(bridges=[], rivers=[dict(w=r["w"], p=r["p"]) for r in riv]), roads); nxt = onward(roads, n0); water = [(LineString(np.array(r["p"]).reshape(-1, 2)), r["w"]) for r in riv]
    for b in B:
        b.pop("v3"); o = Point(b["x"], b["z"]); i = min((i for i, r in enumerate(roads) if r["w"] + (.8 if r["w"] < 3 else 1.4) >= b["w"] - .06), key=lambda i: LineString(roads[i]["q"]).distance(o)); P = roads[i]["q"]
        for e in (1, 0):                              # the road and what it goes on as
            f = nxt.get((i, e))
            if f: q = roads[f[0]]["q"]; q = q if f[1] == 0 else q[::-1]; P = np.vstack([P, q[1:]]) if e else np.vstack([q[:0:-1], P])
        G = LineString(P); s = G.project(o); f = [math.sin(b["yaw"]), math.cos(b["yaw"])]; L, w = min(water, key=lambda v: v[0].distance(o)); far = L.distance(o) > w / 2 + 3; least = b["len"] if far else b["len"] - (6 if w > 8 else 1); best = None
        for h in np.arange(b["len"] / 2, least / 2 - .3, -.5):
            q = np.array([G.interpolate(max(0, s + t)).coords[0] for t in np.linspace(-h, h, 25)]); m = q.mean(0); d = np.linalg.svd(q - m)[2][0]; off = float(np.abs((q - m) @ [-d[1], d[0]]).max())
            if best is None or off < best[0] - .02: best = (off, h, m, d)
            if off < .4: break
        off, h, m, d = best; d = d if d @ f > 0 else -d; c = m + d * ((np.array([b["x"], b["z"]]) - m) @ d); turn = math.degrees(math.acos(min(1, float(d @ f))))
        if turn > 3 or h < b["len"] / 2: say("bridge", b["x"], b["z"], f"turned by {turn:.0f} degrees, {b['len']} -> {2 * h:.1f} m, road off its middle by {off:.1f} m")
        b.update(x=round(float(c[0]), 1), z=round(float(c[1]), 1), yaw=round(math.atan2(d[0], d[1]), 3), len=round(2 * float(h), 1), w=round(b["w"] + 2 * max(0., off - .4), 1))
        own = {i} | {nxt[i, e][0] for e in (0, 1) if (i, e) in nxt}; R = [(LineString(r["q"]), r["w"], j in own) for j, r in enumerate(roads)]; clear(b, [(q, v / 2 + (1. if v >= 3 else .5)) for q, v, mine in R if not mine], [(q, v / 2 + .3) for q, v, mine in R if mine], L, w, far)
    return B

def clear(b: dict, others: list[tuple], own: list[tuple], river: LineString, w: float, far: bool) -> None:
    """where another road (line, metres to keep from it) meets the end of a bridge the deck ends 1 m before that road's edge; where the water needs the deck longer, only its railing stops there
    (b["cut"]: metres without railing at the corners - side - end, - side + end, + side - end, + side + end)"""
    o, f = np.array([b["x"], b["z"]]), np.array([math.sin(b["yaw"]), math.cos(b["yaw"])]); n = np.array([f[1], -f[0]]); h = b["len"] / 2; others = [(q, v) for q, v in others if q.distance(Point(o)) < h + 20]
    def free(s: int, t: float, R: list[tuple] = others) -> bool: c = Point(o + f * t + n * s * b["w"] / 2); return all(q.distance(c) >= v for q, v in R)
    wet = [t for t in np.arange(-h, h + .01, .25) for s in (-1, 0, 1) if river.distance(Point(o + f * t + n * s * b["w"] / 2)) < w / 2]; bank = 2. if w > 8 else .7; ends = []
    for e in (-1, 1):
        least = h if far or not wet else min(h, max(1.5, max(e * t for t in wet) + bank)); t = h
        while t - .25 >= least and not (free(-1, e * t) and free(1, e * t)): t -= .25
        ends.append(t)
    cut = []
    for s in (-1, 1):
        for e, t in zip((-1, 1), ends): cut.append(next((round(float(k), 1) for k in np.arange(0, h, .25) if all(free(s, e * v, others + own) for v in np.arange(t - k, max(0, t - k - 3), -.5))), round(h, 1)))
    if sum(ends) < 2 * h - .1: say("bridge", b["x"], b["z"], f"{b['len']} -> {sum(ends):.1f} m, clear of the road at its end")
    for k, (s, e) in enumerate((s, e) for s in (-1, 1) for e in (0, 1)):   # a wing wall reaches 4 m out from its corner; one that would stand in a road is left out
        if not cut[k] and not all(q.distance(Point(o + f * (2 * e - 1) * (ends[e] + v * .88) + n * s * (b["w"] / 2 + v * .48))) >= g - .7 for q, g in others for v in (2, 4)): cut[k] = .1
    c = o + f * (ends[1] - ends[0]) / 2; b.update(x=round(float(c[0]), 1), z=round(float(c[1]), 1), len=round(float(sum(ends)), 1))
    if any(cut): b["cut"] = cut; say("bridge", b["x"], b["z"], "len", b["len"], "without railing at its corners", cut)

# ---- walls, points, places
PLACES = {  # what the map names in one script only
    "قریبه سوماره": ("Somara", "قریه سوماره"), "حیدر آباد": ("Haidar Abad", "حیدر آباد"), "خوال": ("Khwal", "خوال"), "تاجیک ده": ("Tajik Deh", "تاجیک ده"), "دانشگاه بامیان": ("Bamyan University", "پوهنتون بامیان"), "Kakrak": ("Kakrak", "ککرک"),
    "Shahr-e Zuhak": ("Shahr-e Zuhak", "شهر ضحاک"), "Jarastooghi": ("Jarastooghi", "قریه جرستوقی"), "قریه ملایان": ("Mollayan", "قریه ملایان")}
OVERTURE = {"Qush Qōl": ("Qush Qol", "قوش قول", "locality"), "Darah-ye Āhangarān (vattendrag i Bamiyan, lat 34,81, long 67,92)": ("Ahangaran Valley", "دره آهنگران", "valley"), "Darah-ye Kakrak (vattendrag i Bamiyan, lat 34,82, long 67,86)": ("Kakrak Valley", "دره ککرک", "valley"), "Jar-e Zuhāk": ("Jar-e Zuhak", "جر ضحاک", "valley")}
def more_places(g: Grid, work: Path) -> list[dict]:
    """names of land and valleys that only Overture has"""
    out = []
    for f in json.loads((work / "overture/place.geojson").read_text())["features"]:
        lon, lat = f["geometry"]["coordinates"]; x, z = ll2xz(lat, lon)
        if (n := OVERTURE.get(f["properties"]["names"]["primary"])) and g.area.contains(Point(x, z)): out.append(dict(n=n[0], d=n[1], x=round(x), z=round(z), t={"place": n[2]}, src="overture:" + f["id"]))
    return out

def extras(g: Grid, now: Osm) -> tuple[list[dict], list[dict], list[dict], list[tuple]]:
    """walls, points, places and areas (areas only help to tell what a house is)"""
    walls, points, places, areas = [], [], [], []; inn = lambda x, z: g.area.contains(Point(x, z)); flat = lambda p: [round(float(v), 1) for q in p for v in q]
    for w, (nd, t, _) in sorted(now[1].items()):
        if w in OUT or t.get("landuse") == "military" or t.get("military"): continue
        p = line(now, nd)
        if len(p) < 2: continue
        if t.get("barrier") in ("wall", "fence"):
            L = LineString(p)
            for q in along(L, L.intersection(g.area)):
                if len(q) > 1 and LineString(q).length > 1: walls.append(dict(k=t["barrier"], h=float(t.get("height") or (2.4 if t["barrier"] == "wall" else 1.8)), p=flat(q)))
        if nd[0] != nd[-1] or len(p) < 4: continue
        c = Polygon(p).buffer(0).representative_point(); a = t.get("amenity")
        if a in ("school", "university", "hospital", "clinic") and g.area.contains(c): areas.append(("hospital" if a == "clinic" else a, p))
        if t.get("historic") == "ruins": areas.append(("ruins", p))
        if t.get("building") == "roof" and g.area.contains(c): points.append(dict(k="shelter", x=round(c.x, 1), z=round(c.y, 1), n=""))
        if g.area.contains(c) and (t.get("name") or t.get("name:en")) and (t.get("place") or t.get("historic") or a in ("school", "university", "hospital")): places.append(place(t, c.x, c.y, f"osm:way/{w}"))
    for i, (x, z, t) in sorted(now[0].items()):
        if not t or not inn(x, z) or t.get("historic") == "tank" or t.get("military") or t.get("police"): continue
        mm, b, h, am = t.get("man_made"), t.get("barrier"), t.get("highway"), t.get("amenity")
        k = (mm if mm in ("tower", "mast") else "gate" if b in ("gate", "lift_gate") else "crossing" if h == "crossing" else "roundabout" if h == "mini_roundabout" else "tree" if t.get("natural") == "tree" else "tomb" if t.get("historic") == "tomb"
             else "shrine" if t.get("historic") == "wayside_shrine" else "viewpoint" if t.get("tourism") == "viewpoint" else am if am in ("fuel", "parking", "bus_station") else "sign" if t.get("traffic_sign") else "shelter" if am == "shelter" else None)
        if k: q = dict(k=k, x=round(x, 1), z=round(z, 1), n=""); points.append(q | ({"t": t["tower:type"]} if t.get("tower:type") else {}))
        n = t.get("name:en") or t.get("name") or ""
        if n and not re.search(r"(?i)abandoned|tank|btr|gun|police|army|military", n) and (t.get("place") or t.get("historic") or t.get("tourism") or am in ("university", "school", "hospital", "place_of_worship")): places.append(place(t, x, z, f"osm:node/{i}"))
    return walls, points, places, areas

def place(t: dict, x: float, z: float, src: str) -> dict:
    n, d = t.get("name:en") or t.get("name") or "", names(t)[1]
    if n in PLACES: n, d = PLACES[n]
    return dict(n=n, d=d or (n if arabic(n) else ""), x=round(x), z=round(z), t={k: v for k, v in t.items() if k in ("amenity", "shop", "tourism", "historic", "place")}, src=src)

def lines(g: Grid, work: Path, town: Town) -> dict:
    now = osm(str(work / "osm/now.json")); riv = rivers(g, now, town); R, nodes = network(g, now, town); n0 = len(town.J["nodes"]); bend(R, nodes, n0); turns(R); apart(riv, R); B = bridges(R, riv, n0); walls, points, places, areas = extras(g, now)
    seen = {}; places = [seen.setdefault(p["n"], p) for p in places + more_places(g, work) if p["n"] not in seen]
    for r in R: r["q"] = r["q"].round(3).tolist()
    say("rivers", [(r["w"], round(LineString(np.array(r["p"]).reshape(-1, 2)).length)) for r in riv]); say("bridges", len(B), "walls", len(walls), "points", len(points), "places", [(p["n"], p["d"]) for p in places])
    return dict(rivers=riv, roads=R, nodes=nodes, bridges=B, walls=walls, points=points, places=places, areas=areas)
