"""Junction outlines, lanes and lane links from fresh OSM with SUMO's netconvert, in game metres. usage: net.py [measured.json]
Heights and the flyover are left out on purpose: joined nodes would mix the flyover with the road beneath (roads-design.md section 7)."""
import json, subprocess, sys
import xml.etree.ElementTree as ET
from kab import *

N = S / "net"; N.mkdir(exist_ok=True)
FLY = {i for i, t, p in ways() if kind(t)[0].split("_")[0] in ("trunk", "primary") and t.get("bridge") and t.get("layer") == "1" and lengths(p)[-1] > 300}
KEEP = MAIN | SIDE
def lanes_of(m): return max(1, round(m["w"] / 3.3)) if m["oneway"] else max(2 if m["w"] >= 5.5 else 1, round(m["w"] / 3.3))

def make(measured):
    root = ET.parse(D / "roads.osm").getroot(); n = 0
    for w in list(root.iter("way")):
        tags = {t.get("k"): t for t in w.iter("tag")}; hw = tags["highway"].get("v") if "highway" in tags else ""
        if hw not in KEEP or int(w.get("id")) in FLY: root.remove(w); continue
        m = measured.get(w.get("id"))
        if m:
            for k in ("lanes", "lanes:forward", "lanes:backward", "width"):
                if k in tags: w.remove(tags[k])
            ET.SubElement(w, "tag", k="lanes", v=str(lanes_of(m))); ET.SubElement(w, "tag", k="width", v=str(m["w"])); n += 1
    for r in list(root.iter("relation")): root.remove(r)
    ET.ElementTree(root).write(N / "in.osm"); return n

def run(name):
    sumo = S / "venv/lib/python3.12/site-packages/sumo"
    cmd = [sumo / "bin/netconvert", "--osm-files", N / "in.osm", "--type-files", sumo / "data/typemap/osmNetconvert.typ.xml", "-o", N / f"{name}.net.xml", "--geometry.remove", "--junctions.join", "--junctions.join-dist", "12",
           "--roundabouts.guess", "--output.street-names", "--output.original-names", "--tls.discard-simple", "--default.lanewidth", "3.3", "--proj.plain-geo", "--no-turnarounds.except-deadend", "--ignore-errors", "--default.junctions.type", "priority"]
    r = subprocess.run([str(c) for c in cmd], capture_output=True, text=True, env={"SUMO_HOME": str(sumo), "PATH": "/usr/bin:/bin"}); print((r.stdout + r.stderr)[-600:]); return N / f"{name}.net.xml"

def read(f):
    from pyproj import Transformer as T
    root = ET.parse(f).getroot(); loc = root.find("location"); ox, oy = map(float, loc.get("netOffset").split(",")); t = T.from_crs(loc.get("projParameter"), 4326, always_xy=True)
    def pts(s):
        a = np.array([[float(v) for v in q.split(",")[:2]] for q in s.split()]); x, z = game(*t.transform(a[:, 0] - ox, a[:, 1] - oy)); return np.round(np.c_[x, z], 1)
    inbox = lambda p: ((p[:, 0] > BOX[0]) & (p[:, 0] < BOX[2]) & (p[:, 1] > BOX[1]) & (p[:, 1] < BOX[3])).any()
    edges, lane_of = {}, {}
    for e in root.iter("edge"):
        if e.get("function") == "internal": continue
        ln = e.findall("lane"); p = pts(ln[len(ln) // 2].get("shape"))
        ids = sorted({int(v) for l in ln for q in l.iter("param") if q.get("key") == "origId" for v in q.get("value").split()})
        edges[e.get("id")] = dict(way=ids, cls=e.get("type", "").replace("highway.", ""), a=e.get("from"), b=e.get("to"), lanes=len(ln), lane_w=round(float(ln[0].get("width", 3.3)), 2), len=float(ln[0].get("length")), back=e.get("id").startswith("-"))
        for l in ln: lane_of[l.get("id")] = (e.get("id"), int(l.get("index")))
        edges[e.get("id")]["in"] = bool(inbox(p))
    links = {}
    for c in root.iter("connection"):
        if c.get("from") in edges and c.get("to") in edges: links.setdefault(edges[c.get("from")]["b"], []).append([c.get("from"), int(c.get("fromLane")), c.get("to"), int(c.get("toLane")), c.get("dir")])
    J = []
    for j in root.iter("junction"):
        if j.get("type") in ("internal", "dead_end") or not j.get("shape"): continue
        p = pts(j.get("shape"))
        if len(p) < 3 or not inbox(p): continue
        osm = [int(v) for v in j.get("id").replace("cluster_", "").replace("joinedS_", "").split("_") if v.isdigit()]
        arms = sorted({e for e, v in edges.items() if j.get("id") in (v["a"], v["b"])}) if False else None
        J.append(dict(id=j.get("id"), nodes=osm, at=[float(v) for v in pts(f"{j.get('x')},{j.get('y')}")[0]], p=p.ravel().tolist(), links=links.get(j.get("id"), [])))
    arms = {}
    for e, v in edges.items():
        arms.setdefault(v["a"], []).append(["out", e]); arms.setdefault(v["b"], []).append(["in", e])
    for j in J: j["arms"] = arms.get(j["id"], [])
    rings = [dict(nodes=r.get("nodes").split(), edges=r.get("edges").split()) for r in root.iter("roundabout")]
    return dict(junctions=J, edges={k: v for k, v in edges.items() if v.pop("in")}, roundabouts=rings)

if __name__ == "__main__":
    measured = json.load(open(sys.argv[1])) if len(sys.argv) > 1 else {}
    print("left out as flyover:", sorted(FLY), "| ways with a measured width:", make(measured))
    out = read(run("measured" if measured else "plain")); f = W / ("net.json" if measured else "net_plain.json"); json.dump(out, open(f, "w"), separators=(",", ":"))
    J = out["junctions"]; main = [j for j in J if any(out["edges"].get(e, {}).get("cls", "").split("_")[0] in ("trunk", "primary", "secondary", "tertiary") for _, e in j["arms"])]
    print(f.name, round(f.stat().st_size / 1e6, 1), "MB:", len(J), "junctions,", len(main), "with a main road,", len(out["edges"]), "edges,", sum(len(j["links"]) for j in J), "lane links,", len(out["roundabouts"]), "roundabouts")
