"""All measurements into tools/geo/cities/kabul_roads.json (one line for a stretch) and out/ways.json (one width for a way, for net.py)."""
import collections, json
import numpy as np
from kab import *
from answers import answers

CLASS = dict(trunk=9.0, primary=9.0, secondary=8.0, tertiary=7.0, residential=5.0, unclassified=6.0, living_street=4.0, service=4.0)
LIMIT = dict(residential=(2.5, 9.0), unclassified=(3.0, 10.0), living_street=(2.0, 7.0), service=(2.5, 8.0))
TRUST = dict(high=1.0, medium=0.8, low=0.35); MASK = 0.8      # cut at houses and the other carriageway the mask is as good as Neon (30 stretches read blind)
load = lambda f: json.load(open(W / f)) if (W / f).exists() else {}
A, K, MAINS, SIDES = answers(), load("mask_widths.json"), load("stretches.json"), load("stretches_side.json")
P = {i: p for i, t, p in ways()}
def once(rows, size):
    """each metre of a way once: the pieces that cut() gives, no older ones"""
    want = {w: {(round(float(a), 1), round(float(b), 1)) for a, b in cut(P[w], size)} for w in {r["way"] for r in rows}}
    return list({(r["way"], r["frm"], r["to"]): r for r in rows if (r["frm"], r["to"]) in want[r["way"]]}.values())
n = len(MAINS), len(SIDES); MAINS, SIDES = once(MAINS, 50), once(SIDES, 100); print("cut twice, left out:", n[0] - len(MAINS), "main,", n[1] - len(SIDES), "side")
R = {r["id"]: r for r in MAINS + SIDES}
base = lambda r: r["cls"].split("_")[0]
oneway = lambda r: r["tags"].get("oneway") == "yes" or r["tags"].get("junction") in ("roundabout", "circular")

def wmedian(v, w):
    o = np.argsort(v); v, w = np.array(v, float)[o], np.array(w, float)[o]; c = np.cumsum(w); return float(np.interp(c[-1] / 2, c - w / 2, v))

def chains(rows):
    """the stretch before and after each one: along its way, and over to the next way of the same street"""
    end, start = collections.defaultdict(list), collections.defaultdict(list); nxt, prv = {}, {}
    by = collections.defaultdict(list); [by[r["way"]].append(r) for r in rows]
    for w, rs in by.items():
        rs.sort(key=lambda r: r["frm"])
        for a, b in zip(rs, rs[1:]):
            if b["frm"] - a["to"] < 1: nxt[a["id"]], prv[b["id"]] = b["id"], a["id"]
        start[tuple(P[w][0].round(1))].append(rs[0]); end[tuple(P[w][-1].round(1))].append(rs[-1])
    for k, es in end.items():
        for a in es:
            go = [b for b in start.get(k, []) if b["way"] != a["way"] and b["cls"] == a["cls"] and oneway(a) == oneway(b) and np.dot(a["heading"], b["heading"]) > 0.85]
            if len(go) == 1 and a["id"] not in nxt and go[0]["id"] not in prv: nxt[a["id"]], prv[go[0]["id"]] = go[0]["id"], a["id"]
    return nxt, prv

def hem(r, lo, hi):
    """a road ends at the houses and halfway to the other carriageway"""
    for s, sign in (("l", -1), ("r", 1)):
        stop = [x for x in (r["house_" + s] if r["seen_" + s] >= 0.7 else None, r["sib_" + s] * 0.5 if r["sib_" + s] and oneway(r) else None) if x is not None]
        if stop and sign < 0: lo = max(lo, -max(min(stop), 1.0))
        if stop and sign > 0: hi = min(hi, max(min(stop), 1.0))
    return lo, hi

def views(i):
    """every reading of the two edges of a stretch, with its weight"""
    v = []
    if i in A: v.append((A[i]["top_m"], A[i]["bottom_m"], TRUST[A[i]["confidence"]]))
    if i in K:
        lo, hi = hem(R[i], K[i]["lo"], K[i]["hi"])
        if K[i]["seen"] >= 0.6 and 4 <= hi - lo <= 24: v.append((lo, hi, MASK))
    return v

def vote(ids, key):
    c = collections.Counter()
    for i, w in ids:
        if i in A: c[A[i][key]] += w * TRUST[A[i]["confidence"]]
    return c.most_common(1)[0][0] if c else None

surface = {}
for f in json.load(open(D / "road_surface.geojson"))["features"]:
    q = f["properties"]
    if q.get("combined_surface_DL_priority") and q.get("osm_id"): surface[int(q["osm_id"])] = q["combined_surface_DL_priority"]
PAVED = {"asphalt", "paved", "concrete", "concrete:plates", "concrete:lanes", "paving_stones", "sett"}
def surf(r):
    t = r["tags"].get("surface")
    if t: return ("concrete" if t.startswith("concrete") else "asphalt" if t == "asphalt" else "paved" if t in PAVED else "unpaved"), "tag"
    if r["way"] in surface: return surface[r["way"]], "tag"
    return None, None

nxt, prv = chains(MAINS); edge = {}
for r in MAINS:
    if r.get("construction"): continue
    i = r["id"]; v = [(a, b, 2 * w) for a, b, w in views(i)]
    if not v and not any(j in A for j in (nxt.get(i), prv.get(i))): continue
    for j in (prv.get(i), nxt.get(i)):
        if j: v += views(j)
    if v: edge[i] = hem(r, wmedian([a for a, _, _ in v], [w for *_, w in v]), wmedian([b for _, b, _ in v], [w for *_, w in v]))

at = np.array([r["at"] for r in MAINS]); mid = [r["id"] for r in MAINS]
def middle(r):
    """the strip between this carriageway and the other one: distance of the two map lines less the tar on both sides of it"""
    lo, hi = edge[r["id"]]; d = np.array(r["heading"]); left = np.array([d[1], -d[0]]); best = None
    for s, sign in (("l", 1), ("r", -1)):
        g = r["sib_" + s]
        if not g or g > 40: continue
        k = np.hypot(*(at - (np.array(r["at"]) + sign * left * g)).T); near = [j for j in np.argsort(k)[:6] if k[j] < 35 and mid[j] in edge and MAINS[j]["way"] != r["way"] and abs(np.dot(MAINS[j]["heading"], d)) > 0.9]
        if not near: continue
        o = MAINS[near[0]]; elo, ehi = edge[o["id"]]; same = np.dot(o["heading"], d) > 0; there = (ehi if same else -elo) if s == "l" else (-elo if same else ehi)
        m = g - (-lo if s == "l" else hi) - there
        if best is None or g < best[1]: best = (max(0.0, m), g, s)
    return best

rows, per, count = [], collections.defaultdict(list), collections.Counter()
for r in MAINS:
    if r.get("construction"): continue
    i = r["id"]; near = [(i, 2)] + [(j, 1) for j in (prv.get(i), nxt.get(i)) if j]; one = oneway(r); s, sby = surf(r)
    if i in edge: lo, hi = edge[i]; w = max(3.0, hi - lo); src = "m"; by = ("n" if i in A else "") + ("k" if i in K else "") or "s"
    else: w = CLASS[base(r)]; lo, hi = -w / 2, w / 2; src = "c"; by = ""
    mid_ = middle(r) if i in edge else None; kind_ = vote(near, "median"); carr = vote(near, "carriageways")
    if mid_ and mid_[1] <= 25 and kind_ not in (None, "none"):      # tar runs over a thin strip in the picture, but Neon saw one: half of it comes off each side
        pull = min(1.5, max(0.0, (vote(near, "median_m") or 0) - mid_[0]) / 2, (w - 5) / 2 if w > 5 else 0)
        if mid_[2] == "l": lo += pull
        else: hi -= pull
        w = max(3.0, hi - lo); mid_ = (mid_[0] + 2 * pull, *mid_[1:])
    parked = vote(near, "parked_rows") or 0; free = w - 2.4 * parked
    if free < 3.0 * (1 if one else 2): parked, free = 0, w
    lanes = max(1 if one or free < 5.5 else 2, round((free - 1.5) / 3.6))      # fitted to the map's own lane tags
    tag = r["tags"].get("lanes", ""); told = tag.isdigit() and 2.6 <= free / int(tag) <= 6      # somebody counted these lanes, and they fit the tar
    if told: lanes = int(tag)
    if s is None: s, sby = vote(near, "surface"), "seen"
    med = round(mid_[0], 1) if mid_ else (vote(near, "median_m") if (carr or 1) > 1 else 0)
    if mid_ and kind_ in (None, "none"): kind_ = "thin" if med < 2 else "earth"
    gl, gr = r["house_l"], r["house_r"]; side = lambda g, e: None if g is None else round(max(0.0, g - e), 1)
    rows.append(dict(way=r["way"], a=r["frm"], b=r["to"], cls=r["cls"], w=round(w, 1), off=round((lo + hi) / 2, 1), lanes=lanes, one=int(one), carr=carr or (2 if mid_ else 1), med=med, medk=kind_ or "none", meds=mid_[2] if mid_ else "",
                     serv=int(bool(vote(near, "service"))), park=parked, trees=vote(near, "trees"), hl=side(gl, -lo), hr=side(gr, hi), surf=s, sby=sby, conf=A[i]["confidence"][0] if i in A else "", src=src, by=by, tag=tag, lby="tag" if told else ""))
    per[r["way"]].append((r["to"] - r["frm"], w, one, lanes)); count[src + ":" + by] += 1
for r in SIDES:
    c = r["cls"]; gap = r["house_l"] + r["house_r"] if r["house_l"] is not None and r["house_r"] is not None else None; m = K.get(r["id"]); low, top = LIMIT[c]; w, src, by, off = CLASS[c], "c", "", 0.0
    if m and m["seen"] >= 0.6: w, src, by, off = m["hi"] - m["lo"], "m", "k", (m["lo"] + m["hi"]) / 2
    elif gap: w, src, by, off = gap * 0.7, "m", "g", (r["house_r"] - r["house_l"]) / 2 * 0.7
    if gap and w > gap: w, off, by = gap, (r["house_r"] - r["house_l"]) / 2, by + "g"
    w = float(np.clip(w, low, top)); s, sby = surf(r)
    rows.append(dict(way=r["way"], a=r["frm"], b=r["to"], cls=c, w=round(w, 1), off=round(off, 1), lanes=1 if w < 5.5 or oneway(r) else 2, one=int(oneway(r)), gap=None if gap is None else round(gap, 1), surf=s, sby=sby, src=src, by=by)); count["side " + src + ":" + by] += 1
    per[r["way"]].append((r["to"] - r["frm"], w, oneway(r), rows[-1]["lanes"]))

# Seen on street videos (by Neon, not checked frame by frame; the two video notes of 31 Dec 2026). What differs from the 2022 picture stands here, not in the numbers.
VIDEO = [
  dict(road="Jada-e Maiwand", ways=[198680933, 198680937, 198680963, 198680966], links=["https://www.youtube.com/watch?v=AnxHeQ07lMw", "https://www.youtube.com/watch?v=1_G7GUvzxJY"], when="about 2023 and early 2026",
       says="2 to 3 vehicle widths each way, no lane paint, pavements 4 to 6 m, open concrete drain along the kerb. Middle strip about 2023: 1.5 to 2 m of dirt and shrubs with kerbs, no fence; about early 2026: a row of angled grey concrete blocks instead."),
  dict(road="Kote Sangi to Deh Mazang", ways=[198613074, 751809148, 938528061, 9934155, 751761671, 784170228, 784170234, 784170235, 198613064, 7982057], links=["https://www.youtube.com/watch?v=Qr5AqnQby9M"], when="30 Dec 2026",
       says="Half rebuilt. New side: smooth asphalt, yellow edge line, white dashed lanes and arrows, 2 to 3 lanes, further on a 2-lane service road and a 3-lane main road with a planted strip of 1.5 to 2 m between. Old side: cracked asphalt, 2 to 3 lanes, hardly any paint. Middle strip between 0.4 and 4 m, changing along the way, partly unfinished. The video doesn't say which side is the new one."),
  dict(road="Kote Sangi flyover", ways=[292826355, 661839841], links=["https://www.youtube.com/watch?v=pDCbub7xIbY"], when="about Sept 2026",
       says="About 2 to 3 lanes each way, walkways of 1.5 to 2 m, a narrow planted middle strip on the ramps, wider paving with concrete blocks near the top.")]
for v in VIDEO:
    got = [r for r in rows if r["way"] in v["ways"] and r["src"] == "m" and "conf" in r]
    if got: v["picture_2022"] = "tar {:.0f} m each way, {} lanes, middle strip {:.0f} m (middle values)".format(np.median([r["w"] for r in got]), int(np.median([r["lanes"] for r in got])), np.median([r["med"] or 0 for r in got]))
    print(v["road"], "|", v.get("picture_2022"))
about = {"about": "Kabul's roads as measured on 2026-12-31. No game numbers, so it survives every rebuild. a to b are metres along the OSM way as mapped.",
  "credit": "Contains Satellogic EarthView imagery (2022), CC BY 4.0. (c) OpenStreetMap contributors, ODbL. Overture Maps Foundation (house outlines), ODbL.",
  "fields": {"w": "tar edge to edge in metres, parked rows in it", "off": "middle of the tar from the map line, plus is right of the way's direction", "lanes": "the map's tag where it fits the tar (lby = tag), else (w less 2.4 m a parked row, less 1.5 m) / 3.6 m, which fits the tagged roads best", "one": "one-way", "carr": "driving strips of the street side by side", "med": "strip between this and the next carriageway in metres; 0 with medk thin = the street has two mapped carriageways but the strip is too narrow to show at 1 m", "medk": "none, thin, trees, earth, water", "meds": "side of that strip, l or r, when the other carriageway is a way of its own", "serv": "side lane for local traffic", "park": "parked rows", "trees": "none, one or both sides", "hl hr": "from the tar's edge to the first house on the left and right, null = none within 40 m of the map line", "gap": "house to house, side streets", "surf": "surface; sby tag = map tag, seen = judged on the picture", "conf": "how sure the reading was: h, m, l", "src": "m measured, c class default", "by": "n Neon, k road mask, g house gap, s neighbours of the street only", "accuracy": "main roads against 36 stretches read blind by eye, which the mask had not learned from: typically 1 m off in width, 27 within 3 m, worst 4.4; smooth along a street before building, neighbours can jump by a few metres. Side streets were not checked that way", "tag": "lanes tag of the map, for checking"},
  "video": VIDEO,
  "not_seen": "Drains, kerbs and pavement edges don't show at 1 m: use hl and hr. The unbuilt north flyover is left out."}
out = ROOT / "tools/geo/cities/kabul_roads.json"
with open(out, "w") as f:
    f.write(json.dumps(about, ensure_ascii=False)[:-1] + ',\n"stretches": [\n' + ",\n".join(json.dumps({k: v for k, v in r.items() if v not in (None, "")}, ensure_ascii=False, separators=(",", ":")) for r in rows) + "\n]}\n")
json.dump({str(k): dict(w=round(wmedian([x[1] for x in v], [x[0] for x in v]), 1), oneway=v[0][2], lanes=round(wmedian([x[3] for x in v], [x[0] for x in v]))) for k, v in per.items()}, open(W / "ways.json", "w"))
print(out.name, round(out.stat().st_size / 1e6, 2), "MB", len(rows), "lines", dict(count))
M = [r for r in rows if "conf" in r]
for c in ("trunk", "primary", "secondary", "tertiary"):
    w = [r["w"] for r in M if r["cls"] == c and r["src"] == "m"]; print(c, len(w), "measured, width 10/50/90 %", np.percentile(w, [10, 50, 90]).round(1) if w else "")
t = [(r["lanes"], int(r["tag"])) for r in M if (r.get("tag") or "").isdigit() and r["src"] == "m"]
if t: print("lanes against the map's tag:", len(t), "same", sum(a == b for a, b in t), "one off", sum(abs(a - b) == 1 for a, b in t))
