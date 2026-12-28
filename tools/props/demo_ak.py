"""Arms and AK of the test fight: python3 demo_ak.py <fps_ak_animated.glb as downloaded> public/assets/arms/demo_ak.glb
Drops what the game does not read, packs the pictures, turns the wine red of the wood towards brown. Needs Pillow and numpy; docs/credits/try_arms.json says where the model comes from."""
import io, json, struct, sys
import numpy as np
from PIL import Image

BROWN = 0.24  # how far green follows red in the wood, 0 as it came
SIZE = {5126: 4, 5123: 2, 5125: 4, 5121: 1}
WIDE = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}

b = open(sys.argv[1], 'rb').read()
n = struct.unpack('<I', b[12:16])[0]
j, data = json.loads(b[20 : 20 + n]), b[28 + n :]
part = lambda v: data[v.get('byteOffset', 0) : v.get('byteOffset', 0) + v['byteLength']]
out, views = bytearray(), []


def put(raw, **more):
    while len(out) % 4:
        out.append(0)
    views.append({'buffer': 0, 'byteOffset': len(out), 'byteLength': len(raw), **more})
    out.extend(raw)
    return len(views) - 1


def tight(a):
    v = j['bufferViews'][a['bufferView']]
    w = SIZE[a['componentType']] * WIDE[a['type']]
    s, o, raw = v.get('byteStride', w), a.get('byteOffset', 0), part(v)
    return b''.join(raw[o + i * s : o + i * s + w] for i in range(a['count']))


for m in j['meshes']:
    for p in m['primitives']:
        for k in ('TANGENT', 'TEXCOORD_1', 'TEXCOORD_2'):
            p['attributes'].pop(k, None)
use, accs = {}, []


def keep(i):
    if i not in use:
        a = dict(j['accessors'][i])
        a['bufferView'] = put(tight(a))
        a.pop('byteOffset', None)
        use[i] = len(accs)
        accs.append(a)
    return use[i]


for m in j['meshes']:
    for p in m['primitives']:
        p['indices'] = keep(p['indices'])
        p['attributes'] = {k: keep(v) for k, v in p['attributes'].items()}
for s in j['skins']:
    s['inverseBindMatrices'] = keep(s['inverseBindMatrices'])
for a in j['animations']:
    for s in a['samplers']:
        s['input'], s['output'] = keep(s['input']), keep(s['output'])
for i, t in enumerate(j['images']):
    im = Image.open(io.BytesIO(part(j['bufferViews'][t['bufferView']]))).convert('RGB')
    f = io.BytesIO()
    if i == 3:
        p = np.asarray(im).astype(np.float32)
        r, g, bl = p[..., 0], p[..., 1], p[..., 2]
        red = np.clip((r - g) / np.maximum(r, 1) * 3 - 0.9, 0, 1) * np.clip((bl - 0.55 * g) / np.maximum(g, 1) * 3, 0, 1)
        g += red * BROWN * (r - g)
        bl -= red * 0.25 * bl
        im = Image.fromarray(np.clip(p, 0, 255).astype(np.uint8))
    if i in (2, 5):
        im.save(f, 'avif', quality=92, subsampling='4:4:4', speed=3)
        t['mimeType'] = 'image/avif'
    else:
        im.save(f, 'webp', quality=92, method=6)
        t['mimeType'] = 'image/webp'
    t['bufferView'] = put(f.getvalue())
for t, x in enumerate(j['textures']):
    k = 'EXT_texture_' + j['images'][x['source']]['mimeType'].split('/')[1]
    x['extensions'] = {k: {'source': x.pop('source')}}
j['extensionsUsed'] = j['extensionsRequired'] = ['EXT_texture_webp', 'EXT_texture_avif']
j['accessors'], j['bufferViews'], j['buffers'] = accs, views, [{'byteLength': len(out)}]
h = json.dumps(j, separators=(',', ':')).encode()
h += b' ' * (-len(h) % 4)
out += b'\0' * (-len(out) % 4)
with open(sys.argv[2], 'wb') as f:
    f.write(struct.pack('<4sII', b'glTF', 2, 28 + len(h) + len(out)) + struct.pack('<I4s', len(h), b'JSON') + h + struct.pack('<I4s', len(out), b'BIN\0') + out)
print(len(out) / 1e6, 'MB')
