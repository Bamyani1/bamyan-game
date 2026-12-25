"""Planes that can be flown: takes a free model apart into the pieces that move and writes one light file.
python3 -I tools/props/planes.py small <small.glb> ; python3 -I tools/props/planes.py twin <twin.glb> <small.glb>   (source and licence: docs/credits/planes.json)"""
import io, json, struct, sys, os
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../public/assets/planes')
TYPE = {5126: '<f4', 5125: '<u4', 5123: '<u2', 5121: 'u1'}; WIDE = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}

class Glb:
    def __init__(s, path):
        b = open(path, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; s.j = json.loads(b[20:20 + n]); s.b = b[28 + n:]
    def get(s, i):
        a = s.j['accessors'][i]; v = s.j['bufferViews'][a['bufferView']]; c = WIDE[a['type']]; d = np.dtype(TYPE[a['componentType']]); st = v.get('byteStride') or d.itemsize * c
        raw = np.frombuffer(s.b, np.uint8, offset=v.get('byteOffset', 0) + a.get('byteOffset', 0), count=(a['count'] - 1) * st + d.itemsize * c)
        return np.stack([np.frombuffer(raw[k * st:k * st + d.itemsize * c].tobytes(), d) for k in range(a['count'])]) if st != d.itemsize * c else np.frombuffer(raw.tobytes(), d).reshape(-1, c)
    def image(s, tex):
        i = s.j['images'][s.j['textures'][tex]['source']]; v = s.j['bufferViews'][i['bufferView']]; o = v.get('byteOffset', 0); return Image.open(io.BytesIO(s.b[o:o + v['byteLength']])).convert('RGB')

def matrix(n):
    if 'matrix' in n: return np.array(n['matrix'], float).reshape(4, 4).T
    x, y, z, w = n.get('rotation', [0, 0, 0, 1]); M = np.eye(4)
    M[:3, :3] = np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]]) * np.array(n.get('scale', [1, 1, 1]))
    M[:3, 3] = n.get('translation', [0, 0, 0]); return M

class Tris:
    """Loose triangles: v is (n, 3 corners, position 3 + normal 3 + uv 2)."""
    def __init__(s, v): s.v = np.asarray(v, float).reshape(-1, 3, 8)
    def __add__(s, o): return Tris(np.concatenate([s.v, o.v]))
    def pick(s, m): return Tris(s.v[m]), Tris(s.v[~m])
    def parts(s):
        """Number of the connected piece of every triangle."""
        _, w = np.unique(s.v[:, :, :3].reshape(-1, 3).round(4), axis=0, return_inverse=True); t = w.reshape(-1, 3); l = np.arange(t.max() + 1)
        while True:
            m = l[t].min(1); o = l.copy()
            for c in range(3): np.minimum.at(l, t[:, c], m)
            if (l == o).all(): break
        return np.unique(l[t[:, 0]], return_inverse=True)[1]
    def cut(s, n, d, cap=True):
        """Splits at the plane n·p = d into (front, back); the cut is closed on both sides when the outline is simple."""
        n = np.array(n, float); h = s.v[:, :, :3] @ n - d; h[np.abs(h) < 1e-7] = 1e-7; k = (h > 0).sum(1); out = [[s.v[k == 3]], [s.v[k == 0]]]; edge = []
        for t, q in zip(s.v[(k == 1) | (k == 2)], h[(k == 1) | (k == 2)]):
            one = int(np.argmax(q > 0) if (q > 0).sum() == 1 else np.argmax(q < 0)); a, b, c = t[one], t[(one + 1) % 3], t[(one + 2) % 3]; qa, qb, qc = q[one], q[(one + 1) % 3], q[(one + 2) % 3]
            ab = a + (b - a) * qa / (qa - qb); ac = a + (c - a) * qa / (qa - qc); f = 0 if qa > 0 else 1; out[f].append([[a, ab, ac]]); out[1 - f].append([[ab, b, c], [ab, c, ac]]); edge.append((ab, ac) if f else (ac, ab))
        if cap and edge:
            mid = np.mean([e[0] for e in edge], 0)
            for f, sg in ((0, -1), (1, 1)):
                w = [np.array([mid, e[f], e[1 - f]]) for e in edge]
                for x in w: x[:, 3:6] = n * sg
                out[f].append(w)
        return tuple(Tris(np.concatenate([np.asarray(x, float).reshape(-1, 3, 8) for x in o])) for o in out)

class Out:
    def __init__(s): s.j = {'asset': {'version': '2.0', 'generator': 'tools/props/planes.py'}, 'scene': 0, 'scenes': [{'nodes': []}], 'nodes': [], 'meshes': [], 'materials': [], 'accessors': [], 'bufferViews': [], 'buffers': [{}]}; s.b = b''
    def view(s, d, target=None):
        s.b += b'\0' * (-len(s.b) % 4); v = {'buffer': 0, 'byteOffset': len(s.b), 'byteLength': len(d)}
        if target: v['target'] = target
        s.b += d; s.j['bufferViews'].append(v); return len(s.j['bufferViews']) - 1
    def acc(s, a, ct, ty, target, **k):
        v = s.view(a.tobytes(), target)
        if target == 34962: s.j['bufferViews'][v]['byteStride'] = a.shape[1] * a.itemsize
        s.j['accessors'].append({'bufferView': v, 'componentType': ct, 'count': len(a), 'type': ty, **k}); return len(s.j['accessors']) - 1
    def node(s, name, prims, at=(0, 0, 0), extras=None):
        ps = []
        for tris, mat in prims:
            if not len(tris.v): continue
            v = tris.v.reshape(-1, 8).copy(); v[:, :3] -= at; v[:, 3:6] /= np.maximum(1e-9, np.linalg.norm(v[:, 3:6], axis=1, keepdims=True))
            key = np.concatenate([(v[:, :3] * 2e4).round(), (v[:, 3:6] * 60).round(), (v[:, 6:] * 65535).round()], 1); _, i, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); inv = inv.ravel(); u = v[i]
            order = np.full(len(u), -1); seen = np.unique(inv, return_index=True)[1]; order[np.argsort(seen)] = np.arange(len(u)); u = u[np.argsort(seen)]; ix = order[inv].astype('<u2' if len(u) < 65535 else '<u4')
            P = u[:, :3].astype('<f4'); N = np.zeros((len(u), 4), 'i1'); N[:, :3] = (u[:, 3:6] * 127).round(); T = (u[:, 6:].clip(0, 1) * 65535).round().astype('<u2')
            ps.append({'attributes': {'POSITION': s.acc(P, 5126, 'VEC3', 34962, min=P.min(0).tolist(), max=P.max(0).tolist()), 'NORMAL': s.acc(N, 5120, 'VEC3', 34962, normalized=True), 'TEXCOORD_0': s.acc(T, 5123, 'VEC2', 34962, normalized=True)}, 'indices': s.acc(ix.reshape(-1, 1), 5123 if ix.itemsize == 2 else 5125, 'SCALAR', 34963), 'material': mat})
        s.j['meshes'].append({'name': name, 'primitives': ps}); n = {'name': name, 'mesh': len(s.j['meshes']) - 1, 'translation': [float(x) for x in at]}
        if extras: n['extras'] = extras
        s.j['nodes'].append(n); s.j['scenes'][0]['nodes'].append(len(s.j['nodes']) - 1); print(f'{name:9}', sum(len(t.v) for t, _ in prims), 'triangles at', np.round(at, 3))
    def picture(s, im, q):
        f = io.BytesIO(); im.save(f, 'WEBP', quality=q, method=5); s.j.setdefault('images', []).append({'bufferView': s.view(f.getvalue()), 'mimeType': 'image/webp'}); i = len(s.j['images']) - 1
        s.j.setdefault('samplers', [{'magFilter': 9729, 'minFilter': 9987, 'wrapS': 33071, 'wrapT': 33071}]); s.j.setdefault('textures', []).append({'sampler': 0, 'extensions': {'EXT_texture_webp': {'source': i}}}); s.j['extensionsUsed'] = s.j['extensionsRequired'] = ['EXT_texture_webp']; return {'index': len(s.j['textures']) - 1}
    def save(s, path):
        s.b += b'\0' * (-len(s.b) % 4); s.j['buffers'][0]['byteLength'] = len(s.b); h = json.dumps(s.j, separators=(',', ':')).encode(); h += b' ' * (-len(h) % 4)
        with open(path, 'wb') as f: f.write(struct.pack('<4sII', b'glTF', 2, 28 + len(h) + len(s.b)) + struct.pack('<I4s', len(h), b'JSON') + h + struct.pack('<I4s', len(s.b), b'BIN\0') + s.b)
        print(os.path.basename(path), round(os.path.getsize(path) / 1e6, 2), 'MB')

K = 0.92  # the small plane of the file is a little too big
def loose(g, CELL):
    """The pieces of the small plane by name and material. In the file: x to the right, nose to -z, centimetres; in the game x to the left, nose to +z, metres, wheels on y = 0."""
    N = g.j['nodes']; at = {n['name']: n for n in N}; pivot = {}; got = {}
    def walk(i, M):
        n = N[i]; m = matrix(n)
        if n['name'] in ('halerorvert', 'haleror'): m[:3, :3] = np.eye(3)
        M = np.eye(4) if n['name'] == 'plane' else M @ m
        pivot[n['name']] = (np.diag([-1, 1, -1]) @ M[:3, 3] + [0, 131, -83]) * K / 100
        if 'mesh' in n:
            for p in g.j['meshes'][n['mesh']]['primitives']:
                a = p['attributes']; mat = g.j['materials'][p['material']]['name']; F = np.diag([-1, 1, -1]) @ M[:3, :3]; P = g.get(a['POSITION']) @ F.T + np.diag([-1, 1, -1]) @ M[:3, 3]; nn = g.get(a['NORMAL']) @ np.linalg.inv(F); uv = g.get(a['TEXCOORD_0'])
                if mat in CELL: x, y, w = CELL[mat]; uv = uv.clip(.002, .998) * w + [x, y]
                P = (P + [0, 131, -83]) * K / 100; ix = g.get(p['indices']).ravel().astype(int) if 'indices' in p else np.arange(len(P)); v = np.concatenate([P, nn, uv], 1)[ix]; got.setdefault((n['name'].split('_')[0] + n['name'].split('_')[1][:1] if n['name'].startswith('xtras') else n['name'].split('_')[0], mat), []).append(v.reshape(-1, 3, 8))
        for c in n.get('children', []): walk(c, M)
    walk(N.index(at['plane']), np.eye(4)); T = {k: Tris(np.concatenate(v)) for k, v in got.items()}; return T, pivot

def split(t, test):
    """Takes out the connected pieces for which test(low corner, high corner) holds."""
    l = t.parts(); m = np.zeros(len(l), bool)
    for c in range(l.max() + 1):
        q = t.v[l == c][:, :, :3].reshape(-1, 3)
        if test(q.min(0), q.max(0)): m |= l == c
    return t.pick(m)

def beside(t, w, x=.28):
    """The model has one wide place in each row: two narrower ones side by side."""
    def one(c): v = t.v.copy(); m = (v[:, :, 0].min() + v[:, :, 0].max()) / 2; v[:, :, 0] = (v[:, :, 0] - m) * w + c; return Tris(v)
    return one(x), one(-x)

def small(src):
    """High-wing four-seater."""
    g = Glb(src); CELL = {'Main': (0, 0, .5), 'Altbody': (.5, 0, .5), 'interior': (0, .5, .5), 'seats_and_stuff': (.5, .5, .25), 'xtra': (.75, .5, .25)}; T, pivot = loose(g, CELL)
    side = lambda lo, hi: lo[0] > .42 and hi[2] < .6 and lo[2] > -.56 and lo[1] > .6 and hi[1] < 1.95  # everything that belongs to the pilot's door on the left
    M, A, X, I, W, S = (T['xtras2', k] for k in ('Main', 'Altbody', 'xtra', 'interior', 'windows', 'seats_and_stuff'))
    dm, M = split(M, side); da, A = split(A, lambda l, h: side(l, h) and h[2] - l[2] < .8 and l[2] > -.45); dx, X = split(X, side); di, I = split(I, side); dw, W = split(W, lambda l, h: side(l, h) and l[2] > -.45)
    front, rear = split(S, lambda l, h: h[2] > -.05); S = Tris(np.concatenate([q.v for q in beside(front, .74) + beside(rear, .62, .22)])); yoke = beside(T['xtrass', 'seats_and_stuff'], .72)
    rods, X = split(X, lambda l, h: max(abs(l[0]), abs(h[0])) > 5.7 or h[2] < -4)
    tyre = [None] * 3; tyre[0], X = split(X, lambda l, h: h[1] < .6 and l[2] > 1.2 and h[2] - l[2] > .4); tyre[1], X = split(X, lambda l, h: h[1] < .6 and l[0] > 1.2 and h[2] - l[2] < .5); tyre[2], X = split(X, lambda l, h: h[1] < .6 and h[0] < -1.2 and h[2] - l[2] < .5); fork, X = split(X, lambda l, h: h[1] < .75 and l[2] > 1.2)
    # ailerons and flaps are cut out of the wing along the hinge line
    q = M.v[:, :, :3]; skin, M = M.pick((q[:, :, 1].min(1) > 1.68) & (q[:, :, 2].min(1) > -1.7) & (q[:, :, 2].max(1) < 1) & (np.abs(q[:, :, 0]).max(1) > .8)); wing = {}
    for sx, n in ((1, 'L'), (-1, 'R')):
        for name, x0, x1, z0, z1 in (('flap', .95, 2.76, -.83, -.83), ('aileron', 2.8, 5.2, -.83, -.62)):
            inn, a = skin.cut((sx, 0, 0), x0); a2, b2 = inn.cut((sx, 0, 0), x1); h = np.array([-sx * (z1 - z0), 0, x1 - x0]); h /= np.linalg.norm(h); front, back = b2.cut(h, h @ [sx * x0, 0, z0]); fin, back = back.pick(back.v[:, :, 1].max(1) < 1.7); wing[name + n] = (back, (sx * (x0 + x1) / 2, 1.82, (z0 + z1) / 2), -sx * np.arctan2(z1 - z0, x1 - x0)); skin = a + a2 + front + fin
    M = M + skin; o = Out(); o.j['materials'] = [{'name': 'plane', 'doubleSided': True, 'pbrMetallicRoughness': {'baseColorTexture': atlas(g, CELL, 2048, 'c', o, 86, (120, 120, 120)), 'metallicRoughnessTexture': atlas(g, CELL, 1024, 'a', o, 80, (255, 160, 0))}, 'normalTexture': atlas(g, CELL, 1024, 'n', o, 86, (128, 128, 255))}, {'name': 'glass', 'doubleSided': True, 'alphaMode': 'BLEND', 'pbrMetallicRoughness': {'baseColorFactor': [.5, .62, .68, .22], 'metallicFactor': 0, 'roughnessFactor': .06}}]
    o.node('body', [(M + A + X + I + S + T['xtras4', 'Altbody'] + T['xtras4', 'xtra'], 0), (W, 1)]); o.node('door', [(dm + da + dx + di, 0), (dw, 1)], (.6, 1.0, .535)); o.node('yokeL', [(yoke[0], 0)], (.28, 1.33, 1.0)); o.node('yokeR', [(yoke[1], 0)], (-.28, 1.33, 1.0))
    o.node('prop', [(T['xtras3', 'xtra'], 0)], (0, 1.215, 2.3)); o.node('elevator', [(T['haleror', 'Altbody'], 0)], pivot['haleror']); o.node('rudder', [(T['halerorvert', 'Altbody'], 0)], pivot['halerorvert'])
    for n, (t, p, a) in wing.items(): o.node(n, [(t, 0)], p, {'hinge': float(a)})
    for n, t in zip(('wheel0', 'wheelL', 'wheelR'), tyre): q = t.v[:, :, :3].reshape(-1, 3); o.node(n, [(t, 0)], (q.min(0) + q.max(0)) / 2)
    o.node('fork', [(fork, 0)], tuple(np.append((tyre[0].v[:, :, 0].min() + tyre[0].v[:, :, 0].max()) / 2, [.6, 1.4]))); o.save(os.path.join(OUT, 'small.glb')); print('left out', len(rods.v), 'triangles of rods', pivot['haleror'], pivot['halerorvert'])

def twin(src, other):
    """Passenger plane with two propellers. In the file: nose to -x, metres. Its left side has open doors for the cabin and the luggage, so the right side is used twice, which shuts them. Seats and control wheels come from the small plane."""
    g = Glb(src); N = g.j['nodes']; got = {}; W, H = 2048, 1024; UP, BACK = 2.43, 1.2
    NAMES = ['Fuelflow', 'HSI', 'ai', 'ai.png.001', 'alt', 'colors', 'gear-ctl', 'gear', 'geartrans', 'interior', 'itt', 'oilp', 'rmi', 'rpm', 'torque', 'turn', 'vsi', 'warning']; name = lambda m: m['name'].replace('DefaultWhite', '').strip('_').removesuffix('.png')
    CELL = {'oldpanel': (0, 0, 512), 'seats_and_stuff': (0, 512, 512), **{n: (512 + i % 6 * 256, i // 6 * 256, 256) for i, n in enumerate(NAMES)}}
    def walk(i, M):
        n = N[i]; M = M @ matrix(n)
        for p in g.j['meshes'][n['mesh']]['primitives'] if 'mesh' in n else []:
            a = p['attributes']; m = name(g.j['materials'][p['material']]); P = g.get(a['POSITION']) @ M[:3, :3].T + M[:3, 3]; nn = g.get(a['NORMAL']) @ M[:3, :3].T; uv = g.get(a['TEXCOORD_0']) if 'TEXCOORD_0' in a else np.zeros((len(P), 2))
            if m in CELL: x, y, w = CELL[m]; uv = (uv.clip(.003, .997) * w + [x, y]) / [W, H]
            v = np.concatenate([P[:, [2, 1, 0]] * [1, 1, -1] + [0, UP, -BACK], nn[:, [2, 1, 0]] * [1, 1, -1], uv], 1); got.setdefault(m, []).append(v[g.get(p['indices']).ravel().astype(int)].reshape(-1, 3, 8))
        for c in n.get('children', []): walk(c, M)
    for r in g.j['scenes'][0]['nodes']: walk(r, np.eye(4))
    T = {k: Tris(np.concatenate(v)) for k, v in got.items() if k}
    def half(t): return t.cut((-1, 0, 0), 0, False)[0]
    def flip(t): v = t.v[:, ::-1].copy(); v[:, :, [0, 3]] *= -1; return Tris(v)
    def out(t, x0, x1, y0, y1, z0, z1): return split(t, lambda l, h: l[0] > x0 and h[0] < x1 and l[1] > y0 and h[1] < y1 and l[2] > z0 and h[2] < z1)
    near = lambda l, h: l[0] > -7.7 and h[0] < -.7 and l[1] > 2.4 and h[1] < 2.8 and l[2] > -1.3 and h[2] < -.5  # what hangs behind the wing touches its edge: looked for in every part of the file by itself
    cut = [split(half(Tris(v)), near) for v in got['']]; hung = Tris(np.concatenate([c[0].v for c in cut])); T[''] = Tris(np.concatenate([c[1].v for c in cut])); hull, clear, lining = T[''], half(T['transparent'] + T['transparentExt']), half(T['interior']); q = hull.v[:, :, :3]
    door = (q[:, :, 0].min(1) < -.79) & (q[:, :, 0].min(1) > -1.32) & (q[:, :, 2].min(1) > 3.95) & (q[:, :, 2].max(1) < 4.2) & (q[:, :, 1].min(1) > 1.35) & (q[:, :, 1].max(1) < 2.25); door, hull = hull.pick(door); pane, clear = out(clear, -1.32, -.8, 1.5, 2.2, 3.9, 4.3)
    blade, hull = out(hull, -3.95, -1.1, .9, 3.9, 1.7, 2.45); wheel0, hull = out(hull, -.25, 0, -.1, .5, 5.2, 6); wheel, hull = out(hull, -1.85, -1.3, -.1, .8, -1, -.2); fork, hull = out(hull, -.2, .01, .1, 1, 5.4, 5.9)
    aileron, flap = hung.pick(hung.v[:, :, 0].mean(1) < -5.111); tail, hull = out(hull, -3.3, .01, 1.9, 2.3, -9.4, -8.6); rudder, hull = out(hull, -.2, .01, 2, 5, -9.3, -7.9)
    o = Out(); other = Glb(other); S, _ = loose(other, {'seats_and_stuff': (0, 0, 1)})
    def place(t, at, w=1, off=(.28, 1.33, 1.0)): v = t.v.copy(); v[:, :, 6:] = (v[:, :, 6:] * 512 + [0, 512]) / [W, H]; v[:, :, :3] = v[:, :, :3] - off + at; return Tris(v)
    front, _ = split(S['xtras2', 'seats_and_stuff'], lambda l, h: h[2] > -.05); chair = [place(q, (sx * .42, 1.47, 3.38), off=(sx * .28, .93, .14)) for q, sx in zip(beside(front, .74), (1, -1))]; yoke = [place(q, (sx * .42, 1.74, 4.2), off=(sx * .28, 1.33, 1.0)) for q, sx in zip(beside(S['xtrass', 'seats_and_stuff'], .72), (1, -1))]
    def box(mid, size, cell, lean=0):
        """A block with one colour patch of the picture on every side."""
        out = []; mid, size = np.array(mid, float), np.array(size, float) / 2; c, sn = np.cos(lean), np.sin(lean)
        for a in range(3):
            for sg in (1, -1):
                n = np.zeros(3); n[a] = sg; u = np.zeros(3); u[(a + 1) % 3] = 1; w = np.cross(n, u); k = [np.concatenate([(n + x * u + y * w) * size, n, ((np.array([x, y]) * .4 + .5) * cell[2] + cell[:2]) / [W, H]]) for x, y in ((-1, -1), (1, -1), (1, 1), (-1, 1))]; out += [[k[0], k[1], k[2]], [k[0], k[2], k[3]]]
        v = np.array(out); R = np.array([[1, 0, 0], [0, c, -sn], [0, sn, c]]); v[:, :, :3] = v[:, :, :3] @ R.T + mid; v[:, :, 3:6] = v[:, :, 3:6] @ R.T; return Tris(v)
    def join(l): return Tris(np.concatenate([t.v for t in l]))
    CLOTH, METAL = (512, 768, 128), (640, 768, 128); seats = join([q for z in np.arange(2.35, -2.3, -.77) for x in (.4, -.4) for q in (box((x, 1.27, z), (.42, .14, .44), CLOTH), box((x, 1.62, z - .25), (.42, .62, .1), CLOTH, -.16), box((x, 1.06, z), (.3, .28, .3), METAL))] + [box((x, 1.13, 3.33), (.36, .16, .4), METAL) for x in (.42, -.42)])
    ladder = join([box((.92, .6, z), (.03, .94, .04), METAL) for z in (3.69, 4.05)] + [box((.92, y, 3.87), (.09, .03, .34), METAL) for y in (.2, .47, .74)])
    # doors shut
    hinge = np.array([.76, 0, 4.15]); a = 1.391; R = np.array([[np.cos(a), 0, np.sin(a)], [0, 1, 0], [-np.sin(a), 0, np.cos(a)]])
    def shut(t): v = flip(t).v.copy(); v[:, :, :3] = (v[:, :, :3] - hinge) @ R.T + hinge; v[:, :, 3:6] = v[:, :, 3:6] @ R.T; return Tris(v)
    left, glassy = shut(door), shut(pane); both = lambda t: t + flip(t)
    def sheet(sg):
        """The name of the valley under the windows, readable on both sides."""
        x, y0, y1, z0, z1 = sg * .772, 1.37, 1.63, -.15, 2.35; c = lambda y, z, u, v: [x, y, z, sg, 0, 0, u, v]; k = [c(y0, z0 if sg < 0 else z1, .01, .99), c(y0, z1 if sg < 0 else z0, .99, .99), c(y1, z1 if sg < 0 else z0, .99, .26), c(y1, z0 if sg < 0 else z1, .01, .26)]; return Tris([[k[0], k[1], k[2]], [k[0], k[2], k[3]]])
    plain = lambda t: Tris(np.concatenate([t.v[:, :, :6], np.broadcast_to([.5, .1], t.v[:, :, 6:].shape)], 2)); instr = join([split(T[n], lambda l, h: h[1] - l[1] > .025)[0] for n in ['oldpanel'] + NAMES if n in T and n != 'interior'])
    o.j['materials'] = [{'name': 'plane', 'doubleSided': True, 'pbrMetallicRoughness': {'baseColorTexture': o.picture(crisp(g.image(0)), 88), 'metallicFactor': 0, 'roughnessFactor': .42}}, {'name': 'inside', 'doubleSided': True, 'pbrMetallicRoughness': {'baseColorTexture': o.picture(inside(g, other, CELL, name, (W, H), CLOTH, METAL), 84), 'metallicFactor': 0, 'roughnessFactor': .7}}, {'name': 'glass', 'doubleSided': True, 'alphaMode': 'BLEND', 'pbrMetallicRoughness': {'baseColorTexture': o.picture(label(), 90), 'metallicFactor': 0, 'roughnessFactor': .12}}]
    o.node('body', [(both(hull) + flip(left), 0), (both(lining) + instr + seats + join(chair), 1), (plain(both(clear) + flip(glassy)) + sheet(1) + sheet(-1), 2)]); o.node('door', [(left, 0), (plain(glassy), 2)], hinge + [0, 1.75, 0]); o.node('ladder', [(ladder, 1)], (.92, 1.07, 3.87))
    for q, sx, n in zip(yoke, (1, -1), 'LR'): o.node('yoke' + n, [(q, 1)], (sx * .42, 1.74, 4.2))
    for t, n, sx in ((flip(blade), 'prop', 1), (blade, 'prop2', -1)): o.node(n, [(t, 0)], (sx * 2.52, 2.41, 1.83))
    q = rudder.v[:, :, :3].reshape(-1, 3); low, top = q[q[:, 1] < 2.5], q[q[:, 1] > 4.4]; low, top = low[low[:, 2].argmax()], top[top[:, 2].argmax()]; print('rudder line', low, top); o.node('rudder', [(both(rudder), 0)], (0, low[1], low[2]), {'tilt': float(np.arctan2(top[2] - low[2], top[1] - low[1]))}); o.node('elevator', [(both(tail), 0)], (0, 2.09, -8.74))
    for n, sx, f in (('L', 1, flip), ('R', -1, lambda t: t)):
        o.node('flap' + n, [(f(flap), 0)], (sx * 2.95, 2.6, -.72), {'hinge': 0.0}); o.node('aileron' + n, [(f(aileron), 0)], (sx * 6.36, 2.63, -.76), {'hinge': float(sx * .028)}); o.node('wheel' + n, [(f(wheel), 0)], (sx * 1.65, .345, -.605))
    o.node('wheel0', [(both(wheel0), 0)], (0, .235, 5.6)); o.node('fork', [(both(fork), 0)], (0, .55, 5.66)); o.save(os.path.join(OUT, 'twin.glb'))

def crisp(im):
    """Twice as large, with the steps of its painted edges made smooth and sharp again; without the maker's mark on the blades."""
    im.paste((52, 52, 52), (856, 112, 888, 176))
    b = im.resize((im.width * 2,) * 2, Image.BICUBIC).filter(ImageFilter.GaussianBlur(2.6)); lo, hi = (np.asarray(b.filter(f(9))).astype('f4') for f in (ImageFilter.MinFilter, ImageFilter.MaxFilter)); a = np.asarray(b).astype('f4'); d = hi - lo; t = ((a - lo) / np.maximum(d, 1) - .3).clip(0, .4) / .4; k = ((d - 24) / 40).clip(0, 1); return Image.fromarray((a * (1 - k) + (lo + d * t * t * (3 - 2 * t)) * k).astype('u1'))

def inside(g, other, cell, name, size, cloth, metal):
    im = Image.new('RGB', size, (150, 150, 150)); r = np.random.default_rng(3)
    for h in (g, other):
        for m in h.j['materials']:
            n = name(m) if h is g else m['name']
            if n in cell and (h is g) != (n == 'seats_and_stuff'): x, y, w = cell[n]; im.paste(h.image(m['pbrMetallicRoughness']['baseColorTexture']['index']).resize((w, w), Image.LANCZOS), (x, y))
    for (x, y, w), c, k in ((cloth, (38, 62, 104), 9), (metal, (150, 152, 154), 4)): im.paste(Image.fromarray((np.array(c) + r.normal(0, k, (w, w, 1))).clip(0, 255).astype('u1')), (x, y))
    return im

def label():
    """Clear glass above, the writing below."""
    im = Image.new('RGBA', (1024, 160), (26, 52, 104, 0)); im.paste((128, 158, 173, 56), (0, 0, 1024, 32)); a = Image.new('L', im.size, 0); d = ImageDraw.Draw(a); F = os.path.join(OUT, '../fonts/reem-kufi-%s-wght-normal.woff2'); ar, la = (ImageFont.truetype(F % k, n) for k, n in (('arabic', 104), ('latin', 84)))
    for f in (ar, la): f.set_variation_by_axes([700])
    d.text((30, 96), 'BAMYAN', 255, la, 'lm'); d.text((994, 88), 'بامیان', 255, ar, 'rm', direction='rtl', language='fa'); im.paste((26, 52, 104, 255), (0, 34), a.crop((0, 34, 1024, 160))); return im

def atlas(g, cell, size, k, o, q, fill):
    im = Image.new('RGB', (size, size), fill)
    for m in g.j['materials']:
        if m['name'] not in cell: continue
        t = m['normalTexture'] if k == 'n' else m['pbrMetallicRoughness']['baseColorTexture' if k == 'c' else 'metallicRoughnessTexture']; x, y, w = cell[m['name']]; p = g.image(t['index'])
        if k == 'a': f = m['pbrMetallicRoughness']; a = np.asarray(p).copy(); a[..., 1] = (a[..., 1] * f.get('roughnessFactor', 1)).astype('u1'); a[..., 2] = (a[..., 2] * f.get('metallicFactor', 1)).astype('u1'); p = Image.fromarray(a)
        im.paste(p.resize((int(w * size),) * 2, Image.LANCZOS), (int(x * size), int(y * size)))
    return o.picture(im, q)

if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True); globals()[sys.argv[1]](*sys.argv[2:])
