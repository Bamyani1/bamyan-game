"""Reads and writes .glb files with numpy: arrays, pictures, nodes, one recorded movement. Used by jan.py here and by tools/props/kaka.py."""
import io, json, struct
import numpy as np
from PIL import Image

TYPES = {5120: np.int8, 5121: np.uint8, 5122: np.int16, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}
WIDE = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}


def quat(m):
    """turn (n,3,3) -> (n,4) xyzw"""
    from scipy.spatial.transform import Rotation as R

    return R.from_matrix(m).as_quat()


def trs(t, q, s=(1, 1, 1)):
    """(…,3), (…,4) -> (…,4,4)"""
    t, q, s = (np.asarray(v, np.float64) for v in (t, q, s))
    x, y, z, w = np.moveaxis(q / np.linalg.norm(q, axis=-1, keepdims=True), -1, 0)
    r = np.stack(
        [1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w), 2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w), 2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)],
        -1,
    ).reshape(*q.shape[:-1], 3, 3)
    m = np.zeros((*np.broadcast_shapes(t.shape[:-1], q.shape[:-1], s.shape[:-1]), 4, 4))
    m[..., :3, :3] = r * s[..., None, :]
    m[..., :3, 3] = t
    m[..., 3, 3] = 1
    return m


class Glb:
    def __init__(self, path):
        b = open(path, 'rb').read()
        n = struct.unpack('<I', b[12:16])[0]
        self.j, self.data = json.loads(b[20 : 20 + n]), b[28 + n :]
        self.nodes = self.j['nodes']
        self.names = [x.get('name') for x in self.nodes]
        self.up = [-1] * len(self.nodes)
        for i, x in enumerate(self.nodes):
            for c in x.get('children', []):
                self.up[c] = i
        self.order, todo = [], [i for i, u in enumerate(self.up) if u < 0]
        while todo:
            i = todo.pop()
            self.order.append(i)
            todo += self.nodes[i].get('children', [])

    def at(self, name):
        return self.names.index(name)

    def raw(self, view):
        v = self.j['bufferViews'][view]
        o = v.get('byteOffset', 0)
        return self.data[o : o + v['byteLength']]

    def array(self, i):
        a = self.j['accessors'][i]
        t, w = np.dtype(TYPES[a['componentType']]), WIDE[a['type']]
        v = self.j['bufferViews'][a['bufferView']]
        s, o = v.get('byteStride') or t.itemsize * w, v.get('byteOffset', 0) + a.get('byteOffset', 0)
        r = np.ndarray((a['count'], w), t, self.data, o, (s, t.itemsize)).copy()
        if a.get('normalized'):
            r = r.astype(np.float32) / np.iinfo(t).max
        return r[:, 0] if w == 1 else r

    def picture(self, texture):
        x = self.j['textures'][texture]
        k = x.get('extensions', {}).get('EXT_texture_webp', x)['source']
        return Image.open(io.BytesIO(self.raw(self.j['images'][k]['bufferView']))).convert('RGB')

    def mesh(self, name):
        """attributes and triangles of the first part of a mesh"""
        p = next(m for m in self.j['meshes'] if m['name'] == name)['primitives'][0]
        r = {k: self.array(v) for k, v in p['attributes'].items()}
        r['tri'] = self.array(p['indices']).astype(np.int64).reshape(-1, 3)
        return r

    def local(self, times=None):
        """places of all nodes against their parents: (nodes, 4, 4), or (times, nodes, 4, 4) while the movement runs"""
        T = [np.asarray(x.get('translation', (0, 0, 0)), np.float64) for x in self.nodes]
        Q = [np.asarray(x.get('rotation', (0, 0, 0, 1)), np.float64) for x in self.nodes]
        S = [np.asarray(x.get('scale', (1, 1, 1)), np.float64) for x in self.nodes]
        if times is not None:
            times = np.asarray(times, np.float64)
            T, Q, S = ([np.broadcast_to(v, (len(times), len(v))) for v in w] for w in (T, Q, S))
            a = self.j['animations'][0]
            for c in a['channels']:
                s = a['samplers'][c['sampler']]
                k, v = self.array(s['input']).astype(np.float64), self.array(s['output']).astype(np.float64)
                i = np.clip(np.searchsorted(k, times, 'right') - 1, 0, max(0, len(k) - 2))
                e = np.minimum(i + 1, len(k) - 1)
                f = np.clip((times - k[i]) / np.maximum(k[e] - k[i], 1e-9), 0, 1)[:, None]
                n, what = c['target']['node'], c['target']['path']
                b = v[e]
                if what == 'rotation':
                    b = np.where((v[i] * b).sum(1, keepdims=True) < 0, -b, b)
                {'translation': T, 'rotation': Q, 'scale': S}[what][n] = v[i] * (1 - f) + b * f
        m = np.stack([trs(t, q, s) for t, q, s in zip(T, Q, S)], -3)
        for i, x in enumerate(self.nodes):
            if 'matrix' in x:
                m[..., i, :, :] = np.reshape(x['matrix'], (4, 4)).T
        return m

    def world(self, times=None, local=None):
        m = self.local(times) if local is None else local
        w = m.copy()
        for i in self.order:
            if self.up[i] >= 0:
                w[..., i, :, :] = w[..., self.up[i], :, :] @ m[..., i, :, :]
        return w


class Out:
    """A new file: put arrays and pictures in, hang them into `j`, save."""

    def __init__(self):
        self.j = {'asset': {'version': '2.0'}, 'scene': 0, 'scenes': [{'nodes': [0]}], 'nodes': [], 'meshes': [], 'materials': [], 'accessors': [], 'bufferViews': []}
        self.b = bytearray()

    def view(self, raw):
        self.b += b'\0' * (-len(self.b) % 4)
        self.j['bufferViews'].append({'buffer': 0, 'byteOffset': len(self.b), 'byteLength': len(raw)})
        self.b += raw
        return len(self.j['bufferViews']) - 1

    def array(self, a, kind, span=False, norm=False):
        a = np.ascontiguousarray(a)
        code = next(k for k, t in TYPES.items() if t == a.dtype)
        x = {'bufferView': self.view(a.tobytes()), 'componentType': code, 'count': len(a), 'type': kind}
        if norm:
            x['normalized'] = True
        if span:
            q = a.reshape(len(a), -1)
            x['min'], x['max'] = q.min(0).tolist(), q.max(0).tolist()
        self.j['accessors'].append(x)
        return len(self.j['accessors']) - 1

    def picture(self, im, quality=90, name=None):
        f = io.BytesIO()
        im.save(f, 'webp', quality=quality, method=6)
        j = self.j
        j['extensionsUsed'] = j['extensionsRequired'] = ['EXT_texture_webp']
        j.setdefault('images', []).append({'mimeType': 'image/webp', 'bufferView': self.view(f.getvalue()), **({'name': name} if name else {})})
        j.setdefault('textures', []).append({'extensions': {'EXT_texture_webp': {'source': len(j['images']) - 1}}})
        return len(j['textures']) - 1

    def mesh(self, name, m, material):
        """`m`: POSITION, NORMAL, TEXCOORD_0, tri, and for skins JOINTS_0, WEIGHTS_0 (floats)"""
        at = {k: self.array(m[k].astype(np.float32), 'VEC3' if k != 'TEXCOORD_0' else 'VEC2', k == 'POSITION') for k in ('POSITION', 'NORMAL', 'TEXCOORD_0')}
        if 'JOINTS_0' in m:
            at['JOINTS_0'] = self.array(m['JOINTS_0'].astype(np.uint8), 'VEC4')
            w = np.round(m['WEIGHTS_0'] / m['WEIGHTS_0'].sum(1, keepdims=True) * 65535).astype(np.int64)
            w[np.arange(len(w)), w.argmax(1)] += 65535 - w.sum(1)
            at['WEIGHTS_0'] = self.array(w.astype(np.uint16), 'VEC4', norm=True)
        t = m['tri'].astype(np.uint16 if len(m['POSITION']) < 65536 else np.uint32).reshape(-1)
        self.j['meshes'].append({'name': name, 'primitives': [{'attributes': at, 'indices': self.array(t, 'SCALAR'), 'material': material}]})
        return len(self.j['meshes']) - 1

    def save(self, path):
        self.b += b'\0' * (-len(self.b) % 4)
        self.j['buffers'] = [{'byteLength': len(self.b)}]
        h = json.dumps({k: v for k, v in self.j.items() if v != []}, separators=(',', ':')).encode()
        h += b' ' * (-len(h) % 4)
        with open(path, 'wb') as f:
            f.write(struct.pack('<4sII', b'glTF', 2, 28 + len(h) + len(self.b)) + struct.pack('<I4s', len(h), b'JSON') + h + struct.pack('<I4s', len(self.b), b'BIN\0') + self.b)
        return 28 + len(h) + len(self.b)
