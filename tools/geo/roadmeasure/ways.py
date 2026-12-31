"""What tools/geo/city/roadform.py needs of the open map, as one small file in git: the lines the measurements count their metres along, steps, squares, crossings.
usage: ways.py <roads.osm> <city.osm.pbf> <out.json.gz>   (needs osmium, numpy, shapely)   (c) OpenStreetMap contributors, ODbL"""
import gzip, json, sys
import osmium

CLS = {"trunk", "primary", "secondary", "tertiary", "residential", "unclassified", "living_street", "service", "steps", "pedestrian", "footway"}
POINT = {("highway", "crossing"): "cross", ("traffic_calming", "bump"): "bump", ("traffic_calming", "hump"): "bump", ("highway", "bus_stop"): "stop"}
# a road or path that closes in a ring is no square: only with area=yes
PAVED = {("place", "square"), ("highway", "pedestrian"), ("highway", "footway"), ("man_made", "courtyard")}
PARK = {("amenity", "parking")}
TAR = {("highway", "service"), ("highway", "secondary"), ("highway", "tertiary"), ("highway", "trunk")}

def flat(ll):
    """degrees x 1e6, each point as the step from the one before"""
    q = [(round(a * 1e6), round(b * 1e6)) for a, b in ll]; return [v for i, p in enumerate(q) for v in (p if not i else (p[0] - q[i - 1][0], p[1] - q[i - 1][1]))]

def main(roads, pbf, out):
    ways, areas, points = {}, [], []
    for o in osmium.FileProcessor(roads).with_locations():
        t = dict(o.tags)
        if not o.is_way() or t.get("highway", "").replace("_link", "") not in CLS or t.get("area") == "yes": continue
        ll = [(n.lon, n.lat) for n in o.nodes if n.location.valid()]
        if len(ll) > 1: ways[o.id] = [t["highway"], 1 if t.get("junction") in ("roundabout", "circular") else 0, flat(ll)]
    for o in osmium.FileProcessor(pbf).with_areas():
        t = dict(o.tags)
        if o.is_node():
            for (k, v), n in POINT.items():
                if t.get(k) == v: points.append([n, round(o.location.lon * 1e6), round(o.location.lat * 1e6)])
        elif o.is_area():
            got = {(k, v) for k, v in t.items() if k != "highway" or t.get("area") == "yes"}; kind = "paved" if got & PAVED else "park" if got & PARK and t.get("parking", "surface") == "surface" else "tar" if got & TAR else None
            if kind:
                for ring in o.outer_rings(): areas.append([kind, flat([(n.lon, n.lat) for n in ring]), [flat([(n.lon, n.lat) for n in r]) for r in o.inner_rings(ring)]])
    with open(out, "wb") as f: f.write(gzip.compress(json.dumps(dict(credit="(c) OpenStreetMap contributors, ODbL", ways=ways, areas=areas, points=points), separators=(",", ":")).encode(), 9, mtime=0))
    print(len(ways), "ways", len(areas), "areas", len(points), "points")

if __name__ == "__main__": main(*sys.argv[1:])
