#!/usr/bin/env python3
"""prep_geo.py: writes data/geo.js (window.GEO) for src/maps.js.

Run from anywhere:  python3 -I tools/prep_geo.py

Reads (all read only):
  data/route_{east,west,north,south}.json   OSRM routes on OpenStreetMap data, [lon, lat]
  tools/raw_outline/afghanistan_nominatim.json   country outline (Nominatim, OpenStreetMap data, ODbL)
  <repo>/public/data/world.json      the game's town map (metres, x east, z SOUTH)
  <repo>/public/data/buildings.json  one faint box per house
  <repo>/src/ui/places.ts            named places (GUIDE and PLAIN)

Nothing is drawn from memory: every line and point comes from these files, or from the
coordinates of towns and passes given in the map brief (the TOWNS table below).
"""
import json, math, os, re, sys

HERE = os.path.dirname(os.path.abspath(__file__))
PLAN = os.path.dirname(HERE)
GAME = os.path.abspath(os.path.join(PLAN, '..', '..', '..'))   # the repository root
OUT = os.path.join(PLAN, 'data', 'geo.js')
K35 = math.cos(math.radians(35.0))          # the country map's one projection constant

# ---------------------------------------------------------------- helpers
def hav(p, q):
    """Great-circle distance in km between [lon, lat] points."""
    la1, la2 = math.radians(p[1]), math.radians(q[1])
    dl = math.radians(q[0] - p[0])
    h = math.sin((la2 - la1) / 2) ** 2 + math.cos(la1) * math.cos(la2) * math.sin(dl / 2) ** 2
    return 2 * 6371.0088 * math.asin(math.sqrt(h))

def chainage(c):
    s = [0.0]
    for i in range(1, len(c)):
        s.append(s[-1] + hav(c[i - 1], c[i]))
    return s

def dp_keep(pts, tol):
    """Douglas-Peucker, iterative. pts = [(x, y)], returns the sorted indices to keep."""
    n = len(pts)
    if n < 3:
        return list(range(n))
    keep = [False] * n
    keep[0] = keep[-1] = True
    stack = [(0, n - 1)]
    while stack:
        a, b = stack.pop()
        if b <= a + 1:
            continue
        ax, ay = pts[a]; bx, by = pts[b]
        dx, dy = bx - ax, by - ay
        L = dx * dx + dy * dy
        worst, wi = -1.0, -1
        for i in range(a + 1, b):
            px, py = pts[i]
            if L == 0:
                d = math.hypot(px - ax, py - ay)
            else:
                t = max(0.0, min(1.0, ((px - ax) * dx + (py - ay) * dy) / L))
                d = math.hypot(px - (ax + t * dx), py - (ay + t * dy))
            if d > worst:
                worst, wi = d, i
        if worst > tol:
            keep[wi] = True
            stack.append((a, wi)); stack.append((wi, b))
    return [i for i in range(n) if keep[i]]

def nearest_on_line(c, ch, lon, lat):
    """Nearest point of the full road line to a place. Returns (km off the road, km along it, [lon, lat])."""
    best = (1e9, 0.0, None)
    px, py = lon * K35, lat
    for i in range(len(c) - 1):
        ax, ay = c[i][0] * K35, c[i][1]
        bx, by = c[i + 1][0] * K35, c[i + 1][1]
        dx, dy = bx - ax, by - ay
        L = dx * dx + dy * dy
        t = 0.0 if L == 0 else max(0.0, min(1.0, ((px - ax) * dx + (py - ay) * dy) / L))
        qx, qy = ax + t * dx, ay + t * dy
        d = math.hypot(px - qx, py - qy) * 111.195
        if d < best[0]:
            best = (d, ch[i] + t * (ch[i + 1] - ch[i]), [qx / K35, qy])
    return best

def common_prefix(a, b):
    i = 0
    while i < min(len(a), len(b)) and a[i] == b[i]:
        i += 1
    return i

# ---------------------------------------------------------------- 1. country roads
def load_route(name):
    with open(os.path.join(PLAN, 'data', 'route_%s.json' % name), encoding='utf-8') as f:
        return json.load(f)['routes'][0]['geometry']['coordinates']

east, west, north, south = (load_route(n) for n in ('east', 'west', 'north', 'south'))
ch = {'A': chainage(east), 'B': chainage(west), 'C': chainage(north), 'S': chainage(south)}
full = {'A': east, 'B': west, 'C': north, 'S': south}

i_s = common_prefix(east, south) - 1        # last point shared by the east, north and south roads
i_n = common_prefix(east, north) - 1        # last point shared by the east and north roads
assert 0 < i_s < i_n and common_prefix(north, south) - 1 == i_s, 'the shared trunk is not as expected'

ROAD_TOL_KM = 0.07                           # a tenth of a pixel on the 1200 wide map, a third in the detail inset
def simp(c, chn, a, b):
    """Simplify the piece a..b of a road; returns ([lon, lat, km] rows) with the true chainage kept."""
    pts = [(c[i][0] * K35 * 111.195, c[i][1] * 111.195) for i in range(a, b + 1)]
    return [[c[a + j][0], c[a + j][1], chn[a + j]] for j in dp_keep(pts, ROAD_TOL_KM)]

trunk1 = simp(east, ch['A'], 0, i_s)                 # Bamyan .. where the south road leaves
trunk2 = simp(east, ch['A'], i_s, i_n)               # .. where the north road leaves
restA = simp(east, ch['A'], i_n, len(east) - 1)
restC = simp(north, ch['C'], i_n, len(north) - 1)
restS = simp(south, ch['S'], i_s, len(south) - 1)
lineB = simp(west, ch['B'], 0, len(west) - 1)
trunk = trunk1 + trunk2[1:]

def pack(rows):
    """[lon, lat, km] rows -> flat ints: lon*1e4, lat*1e4, km*10."""
    out = []
    for lon, lat, km in rows:
        out += [round(lon * 1e4), round(lat * 1e4), round(km * 10)]
    return out

roads = {
    'A': {'p': pack(trunk + restA[1:]), 'shared': len(trunk) - 1, 'km': round(ch['A'][-1], 1)},
    'C': {'p': pack(trunk + restC[1:]), 'shared': len(trunk) - 1, 'km': round(ch['C'][-1], 1)},
    'B': {'p': pack(lineB), 'km': round(ch['B'][-1], 1)},
    'S': {'p': pack(restS), 'km': round(ch['S'][-1], 1)},     # only the part that is no story's road
}

# Towns and passes: coordinates as given in the map brief. kind: start | town | pass | near.
TOWNS = [
    ('Bamyan', 34.825, 67.828, 'start', None), ('Shahr-e Zohak', 34.827, 67.990, 'town', None),
    ('Charikar', 35.013, 69.170, 'town', None), ('Kabul', 34.515, 69.180, 'town', None),
    ('Maidan Shahr', 34.396, 68.866, 'town', None), ('Band-e Amir', 34.840, 67.230, 'town', None),
    ('Yakawlang', 34.735, 66.960, 'town', None), ('Chaghcharan', 34.522, 65.252, 'town', None),
    ('Herat', 34.345, 62.200, 'town', None), ('Doshi', 35.611, 68.680, 'town', None),
    ('Pul-e Khumri', 35.945, 68.710, 'town', None), ('Aybak', 36.265, 68.015, 'town', None),
    ('Mazar-e Sharif', 36.709, 67.110, 'town', None),
    ('Shibar pass', 34.90, 68.24, 'pass', '3,000 m'), ('Hajigak pass', 34.66, 68.07, 'pass', 'about 3,700 m'),
    ('Salang tunnel', 35.32, 69.03, 'near', '3,400 m'),
]
ON_ROAD_KM = 3.0      # a place counts as "on" a road when the line passes within this distance
towns, report = [], []
for name, lat, lon, kind, height in TOWNS:
    on, draw, best = {}, None, 1e9
    for key in ('A', 'B', 'C', 'S'):
        off, km, q = nearest_on_line(full[key], ch[key], lon, lat)
        if off <= ON_ROAD_KM:
            on[key] = round(km, 1)
            # the mark sits on a story road when one passes; on the south road only when none does
            if key != 'S' and off < best - 1e-9 or key == 'S' and draw is None:
                best, draw = off, q
        report.append('%-15s %s  %6.2f km off the line, at km %6.1f' % (name, key, off, km))
    if kind == 'near' or draw is None:
        draw, on = [lon, lat], {}
    t = {'n': name, 'k': kind, 'lon': round(draw[0], 4), 'lat': round(draw[1], 4), 'on': on}
    if height:
        t['h'] = height
    if best < 1e9:
        t['off'] = round(best, 2)
    towns.append(t)

# ---------------------------------------------------------------- 2. country outline
outline, outline_note = [], ''
raw = os.path.join(HERE, 'raw_outline', 'afghanistan_nominatim.json')
try:
    with open(raw, encoding='utf-8') as f:
        hit = json.load(f)[0]
    g = hit['geojson']
    rings = [g['coordinates'][0]] if g['type'] == 'Polygon' else [poly[0] for poly in g['coordinates']]
    for ring in rings:
        pts = [(p[0] * K35, p[1]) for p in ring]
        idx = dp_keep(pts, 0.006)             # about 0.7 km: one pixel on the country map
        if len(idx) >= 4:
            flat = []
            for i in idx:
                flat += [round(ring[i][0] * 1e3), round(ring[i][1] * 1e3)]
            outline.append(flat)
    outline_note = 'osm relation %s, %s' % (hit.get('osm_id'), hit.get('licence', ''))
except Exception as e:                        # no outline: the map says so and draws none
    outline, outline_note = [], 'missing: %s' % e

# ---------------------------------------------------------------- 3. the town (4 x 4 km, metres)
with open(os.path.join(GAME, 'public', 'data', 'world.json'), encoding='utf-8') as f:
    W = json.load(f)
HALF = W['half']

def simp_xz(flat, step, tol):
    """flat list with `step` numbers per point (x first, z last) -> simplified flat ints [x, z, ...]."""
    pts = [(flat[i], flat[i + step - 1]) for i in range(0, len(flat), step)]
    out, last = [], None
    for i in dp_keep(pts, tol):
        q = (round(pts[i][0]), round(pts[i][1]))
        if q != last:
            out += [q[0], q[1]]; last = q
    return out

CLASS = {'primary': 'primary', 'secondary': 'secondary', 'tertiary': 'mid', 'unclassified': 'mid',
         'residential': 'minor', 'service': 'minor', 'track': 'minor', 'footway': 'path', 'path': 'path'}
t_roads = {'primary': [], 'secondary': [], 'mid': [], 'minor': [], 'path': []}
segs = []                                     # all road segments, for the bridges
for r in W['roads']:
    p = r['p']
    line = simp_xz(p, 3, 1.5)
    if len(line) >= 4:
        t_roads[CLASS.get(r['cls'], 'minor')].append(line)
    for i in range(0, len(p) - 3, 3):
        segs.append((p[i], p[i + 2], p[i + 3], p[i + 5]))

t_rivers = [{'w': r['w'], 'p': simp_xz(r['p'], 2, 2.0)} for r in W['rivers']]

def road_dir(x, z):
    best, d = 1e18, (1.0, 0.0)
    for ax, az, bx, bz in segs:
        dx, dz = bx - ax, bz - az
        L = dx * dx + dz * dz
        if L == 0:
            continue
        t = max(0.0, min(1.0, ((x - ax) * dx + (z - az) * dz) / L))
        dd = (x - ax - t * dx) ** 2 + (z - az - t * dz) ** 2
        if dd < best:
            n = math.sqrt(L); best, d = dd, (dx / n, dz / n)
    return d, math.sqrt(best)

t_bridges = []
for b in W['bridges']:
    (dx, dz), off = road_dir(b['x'], b['z'])
    if off > 25:                               # a foot bridge away from any road: use its own yaw
        dx, dz = math.sin(b['yaw']), math.cos(b['yaw'])
    t_bridges.append([round(b['x']), round(b['z']), round(dx, 2), round(dz, 2), round(b['len']), round(b['w'], 1)])

cl = W['cliff']
face = simp_xz(cl['pts'], 2, 1.5)
t_cliff = {'face': face, 'big': [round(cl['big']['x']), round(cl['big']['z'])],
           'small': [round(cl['small']['x']), round(cl['small']['z'])],
           # the data's own normal points away from the rock; on this map that is south (z grows)
           'rockSide': 'north' if cl['normal'][1] > 0 else 'south'}

t_hill = simp_xz(W['gholghola'], 2, 2.0)
KEEP_AREAS = ('airport', 'university', 'hospital', 'cemetery', 'park', 'school', 'pitch')
t_areas = [{'k': a['k'], 'n': a.get('n', ''), 'p': simp_xz(a['p'], 2, 1.5)} for a in W['areas'] if a['k'] in KEEP_AREAS]

# runway centre line: the long axis of the strip part of the airport polygon (west of the apron)
t_runway = None
for a in W['areas']:
    if a['k'] == 'airport' and len(a['p']) > 100:
        v = [(a['p'][i], a['p'][i + 1]) for i in range(0, len(a['p']), 2) if a['p'][i] < -460]
        mx, mz = sum(q[0] for q in v) / len(v), sum(q[1] for q in v) / len(v)
        sxx = sum((q[0] - mx) ** 2 for q in v); szz = sum((q[1] - mz) ** 2 for q in v)
        sxz = sum((q[0] - mx) * (q[1] - mz) for q in v)
        ang = 0.5 * math.atan2(2 * sxz, sxx - szz)
        ux, uz = math.cos(ang), math.sin(ang)
        ts_ = [(q[0] - mx) * ux + (q[1] - mz) * uz for q in v]
        # the middle of the strip: halfway between its two long sides
        side = [-(q[0] - mx) * uz + (q[1] - mz) * ux for q in v]
        mid = (max(side) + min(side)) / 2
        cx, cz = mx - uz * mid, mz + ux * mid
        t0, t1 = min(ts_) - 200, max(ts_) + 60       # runs on past the west edge; clipped by the frame
        t_runway = [round(cx + ux * t0), round(cz + uz * t0), round(cx + ux * t1), round(cz + uz * t1)]

# houses: one 6 m cell per building centre, row by row, x as steps from the cell before
CELL = 6
with open(os.path.join(GAME, 'public', 'data', 'buildings.json'), encoding='utf-8') as f:
    B = json.load(f)
cells = set()
for b in B:
    p = b['p']; n = len(p) // 2
    cx, cz = sum(p[0::2]) / n, sum(p[1::2]) / n
    if abs(cx) < HALF and abs(cz) < HALF:
        cells.add((int((cz + HALF) // CELL), int((cx + HALF) // CELL)))
rows = {}
for rz, cx in cells:
    rows.setdefault(rz, []).append(cx)
t_houses = []
for rz in sorted(rows):
    xs = sorted(rows[rz]); row = [rz, xs[0]]
    for i in range(1, len(xs)):
        row.append(xs[i] - xs[i - 1])
    t_houses.append(row)

# named places: the game's own list first
with open(os.path.join(GAME, 'src', 'ui', 'places.ts'), encoding='utf-8') as f:
    ts = f.read()
g0, p0, p1 = ts.index('export const GUIDE'), ts.index('const PLAIN'), ts.index('export const PLACES')
places, fuels = {}, []
Q = r"""('(?:[^'\\]|\\.)*'|"(?:[^"\\]|\\.)*")"""
def unq(s):
    return re.sub(r'\\(.)', r'\1', s[1:-1])
for m in re.finditer(r"\{ id: '[^']+', en: " + Q + r", fa: " + Q + r", x: (-?[\d.]+), z: (-?[\d.]+), k: '([^']*)', imp: (\d)", ts[g0:p0]):
    places[unq(m.group(1))] = {'x': round(float(m.group(3))), 'z': round(float(m.group(4))), 'k': m.group(5), 'imp': int(m.group(6)), 'src': 'guide'}
for m in re.finditer(r"\[" + Q + r", " + Q + r", (-?[\d.]+), (-?[\d.]+), '([^']*)', (\d), (\d+)\]", ts[p0:p1]):
    name = unq(m.group(1)); x, z = round(float(m.group(3))), round(float(m.group(4)))
    if name == 'Fuel':
        fuels.append((x, z, 'places.ts'))
        continue
    places.setdefault(name, {'x': x, 'z': z, 'k': m.group(5), 'imp': int(m.group(6)), 'src': 'plain'})
n_game = len(places)

# world.json points: bus station and fuel
for pt in W['points']:
    if pt['k'] == 'fuel':
        if not any(math.hypot(pt['x'] - fx, pt['z'] - fz) < 30 for fx, fz, _ in fuels):
            fuels.append((round(pt['x']), round(pt['z']), 'world.json points'))
    if pt['k'] == 'bus_station' and 'Bus station' not in places:
        places['Bus station'] = {'x': round(pt['x']), 'z': round(pt['z']), 'k': 'bus', 'imp': 1, 'src': 'world'}
for a in W['areas']:
    if a['k'] == 'fuel':
        p = a['p']; n = len(p) // 2
        cx, cz = sum(p[0::2]) / n, sum(p[1::2]) / n
        if not any(math.hypot(cx - fx, cz - fz) < 30 for fx, fz, _ in fuels):
            fuels.append((round(cx), round(cz), 'world.json areas'))
# "Fuel station" = the fuel point nearest the bazaar: nearest to the game's place "Bamyan bazaar"
bazaar_pl = places['Bamyan bazaar']
def d_bazaar(x, z):
    return math.hypot(x - bazaar_pl['x'], z - bazaar_pl['z'])
fuel_rank = sorted(fuels, key=lambda f: d_bazaar(f[0], f[1]))
if fuel_rank:
    fx, fz, fsrc = fuel_rank[0]
    places['Fuel station'] = {'x': fx, 'z': fz, 'k': 'fuel', 'imp': 0, 'src': 'world'}

# Shahr-e Zohak lies outside the square: true position in the game's metres, flagged for the east edge
o = W['origin']
zx = (67.990 - o['lon']) * math.cos(math.radians(o['lat'])) * 111320.0
zz = -(34.827 - o['lat']) * 110950.0
exit_e, exit_line = None, None
for r in W['roads']:
    if r['cls'] == 'primary':
        p = r['p']
        for i in range(0, len(p), 3):
            if p[i] > HALF - 4 and (exit_e is None or p[i] > exit_e[0]):
                exit_e, exit_line = (p[i], p[i + 2]), p
# a spot on that road 180 m inside the edge: a pin for Shahr-e Zohak sits there, beside the arrow
pin_x, pin_z = HALF - 180.0, exit_e[1] if exit_e else zz
if exit_line:
    for i in range(0, len(exit_line) - 3, 3):
        ax, az, bx, bz = exit_line[i], exit_line[i + 2], exit_line[i + 3], exit_line[i + 5]
        if min(ax, bx) <= pin_x <= max(ax, bx) and ax != bx:
            pin_z = az + (pin_x - ax) / (bx - ax) * (bz - az)
places['Shahr-e Zohak'] = {'x': round(zx), 'z': round(zz), 'k': 'fort', 'imp': 2, 'src': 'brief', 'edge': 'E',
                           'ez': round(exit_e[1]) if exit_e else round(zz), 'px': round(pin_x), 'pz': round(pin_z),
                           'km': round(math.hypot(zx, zz) / 1000)}

# the open map's own names that the game list does not have (Latin script only)
for pl in W['places']:
    name = pl['n']
    if not name or not re.match(r'^[\x20-\x7e]+$', name):
        continue
    if any(math.hypot(pl['x'] - q['x'], pl['z'] - q['z']) < 12 for q in places.values()):
        continue
    places.setdefault(name, {'x': round(pl['x']), 'z': round(pl['z']), 'k': '', 'imp': 0, 'src': 'osm'})

town = {'half': HALF, 'origin': {'lat': o['lat'], 'lon': o['lon']}, 'roads': t_roads, 'rivers': t_rivers,
        'bridges': t_bridges, 'cliff': t_cliff, 'hill': t_hill, 'areas': t_areas, 'runway': t_runway,
        'houses': {'cell': CELL, 'rows': t_houses}, 'places': places}

GEO = {
    'note': 'Made by tools/prep_geo.py. Roads and places: OpenStreetMap contributors (ODbL), road lines by OSRM. '
            'Country outline: OpenStreetMap via Nominatim (ODbL). Town map: the game BAMYAN (public/data/world.json, '
            'buildings.json, src/ui/places.ts), itself from OpenStreetMap (ODbL) and Microsoft building footprints (ODbL).',
    'country': {'k35': round(K35, 6), 'roads': roads, 'towns': towns, 'outline': outline, 'outlineNote': outline_note,
                'split': {'southKm': round(ch['A'][i_s], 1), 'northKm': round(ch['A'][i_n], 1)}},
    'town': town,
}
js = '/* ' + GEO['note'] + ' */\nwindow.GEO = ' + json.dumps(GEO, ensure_ascii=False, separators=(',', ':')) + ';\n'
with open(OUT, 'w', encoding='utf-8') as f:
    f.write(js)

# ---------------------------------------------------------------- report
print('wrote %s  %.1f kB' % (OUT, len(js.encode('utf-8')) / 1000))
print('roads: points kept  A %d  B %d  C %d  S %d   (trunk %d; south leaves at km %.1f, north leaves at km %.1f)' % (
    len(roads['A']['p']) // 3, len(roads['B']['p']) // 3, len(roads['C']['p']) // 3, len(roads['S']['p']) // 3,
    len(trunk), ch['A'][i_s], ch['A'][i_n]))
print('road lengths km: east %.1f  west %.1f  north %.1f  south %.1f' % (ch['A'][-1], ch['B'][-1], ch['C'][-1], ch['S'][-1]))
print('outline: %d ring(s), %d points; %s' % (len(outline), sum(len(r) // 2 for r in outline), outline_note))
for t in towns:
    print('  %-15s %-5s on %s  off %s' % (t['n'], t['k'], t['on'], t.get('off', '-')))
print('town: road points %s, river points %d, houses %d cells, places %d (game %d)' % (
    {k: sum(len(l) // 2 for l in v) for k, v in t_roads.items()}, sum(len(r['p']) // 2 for r in t_rivers),
    len(cells), len(places), n_game))
print('fuel points, nearest the bazaar first:', [(f[0], f[1], f[2], round(d_bazaar(f[0], f[1]))) for f in fuel_rank])
print('Shahr-e Zohak:', places['Shahr-e Zohak'])
PINS = ["Salsal, the great niche", "Shahmama, the smaller niche", "The painted caves", "Shahr-e Gholghola", "Ticket office",
        "Kakrak caves", "Bamyan bazaar", "The tea house", "Kaka Qurban's tea house", "Potato market", "Car repair",
        "Mahdi hospital", "Old Bamyan hospital", "Bamyan University", "Bamyan airport", "The runway", "Yakhsoz shrine",
        "Yurt hill", "Sayedabad", "North bridge", "West bridge", "Police station", "Bus station", "Home", "Dawudi",
        "Tolwara", "Kakrak", "Municipality", "Farhad bakery", "Fuel station", "Shahr-e Zohak"]
missing = [n for n in PINS if n not in places]
print('pin names without data:', missing or 'none')
if '-v' in sys.argv:
    print('\n'.join(report))
