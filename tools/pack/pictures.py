"""Smaller copies of pictures for the download. Run it again after a maker script has written one of them anew: python3 tools/pack/pictures.py [cover fumes gun], or for ground and walls: pictures.py sets <folder of lossless pictures> [find] [names], for models: pictures.py model <folder of lossless pictures> <model.glb> ... (needs Pillow 13).
What is made here from a file of the repository keeps that file beside it, it is the source."""
import io, json, os, struct, sys
import numpy as np
from PIL import Image
import closest

HERE = os.path.dirname(os.path.abspath(__file__))
P = HERE + '/../../public/'
T = P + 'assets/textures/'
# How each picture of textures/ is packed: dots a side, the encoder's tuning, quality. Those in small/ are for what shows them with 1024 (or 512) dots (S in world/terrain.ts and world/town/textures.worker.ts).
HOW = HERE + '/pictures.json'


def off(a, b):
    d = (np.asarray(a, 'f4') - np.asarray(b, 'f4')) ** 2
    return 10 * np.log10(65025 / max(d.mean(), 1e-9))


def sets(src, *names):
    """Ground and walls from the lossless pictures of tools/props/texbuild.py in the folder src. `find` in names: looks for new qualities, so that no file is further from its original than the one it replaces (closest.py); needed after a picture was drawn anew."""
    how, new = json.load(open(HOW)), 'find' in names
    for k, (side, tune, q) in how.items():
        n, to = k.split('/')[-1], f'{T}{k}.avif'
        if not os.path.exists(f'{src}/{n}.png') or set(names) - {'find'} and n.rsplit('_', 1)[0] not in names:
            continue
        im = Image.open(f'{src}/{n}.png').convert('RGB')
        im = im if im.width == side else im.resize((side, side), Image.LANCZOS)
        if new:
            b, tune, q = closest.find(n.rsplit('_', 1)[1], im, Image.open(to))
            how[k] = [side, tune, q]
        else:
            b = closest.pack(im, tune, q)
        print(k, os.path.getsize(to) // 1000, '->', len(b) // 1000, 'kB')
        open(to, 'wb').write(b)
    if new:
        open(HOW, 'w').write('{\n' + ',\n'.join(f' {json.dumps(k)}: {json.dumps(v)}' for k, v in how.items()) + '\n}\n')


def cover():
    """The cover of the ground, not a bit of it changed."""
    a, b = (Image.open(f'{P}data/{n}.png').convert('RGB') for n in ('splat_a', 'splat_b'))
    for n, im in {'splat_a': a, **{f'splat_b_{i}': Image.merge('RGB', [c] * 3) for i, c in enumerate(b.split())}}.items():
        to = f'{P}data/{n}.webp'
        im.save(to, 'WEBP', lossless=True, quality=100, method=6, exact=True)
        assert (np.asarray(Image.open(to).convert('RGB')) == np.asarray(im)).all()
        print(n, os.path.getsize(to) // 1000, 'kB')


def swap(f, new):
    """Puts new pictures (AVIF) into a model: {number of the picture: bytes}."""
    b = open(f, 'rb').read()
    n = struct.unpack('<I', b[12:16])[0]
    j, data = json.loads(b[20 : 20 + n]), b[28 + n :]
    of = {j['images'][i]['bufferView']: i for i in new}
    out = bytearray()
    for k, v in enumerate(j['bufferViews']):
        packed = v.get('extensions', {}).get('EXT_meshopt_compression')
        at = packed or v
        raw = data[at.get('byteOffset', 0) :][: at['byteLength']]
        if k in of:
            raw = new[of[k]]
            j['images'][of[k]]['mimeType'] = 'image/avif'
        out += b'\0' * (-len(out) % 4)
        at.update(byteOffset=len(out), byteLength=len(raw))
        out += raw
    for t in j['textures']:
        i = source(t)
        if i in new:
            t.pop('source', None)
            t['extensions'] = {'EXT_texture_avif': {'source': i}}
    webp = any('EXT_texture_webp' in t.get('extensions', {}) for t in j['textures'])
    for k in ('extensionsUsed', 'extensionsRequired'):
        j[k] = [e for e in j.get(k, []) if e != 'EXT_texture_avif' and (webp or e != 'EXT_texture_webp')] + ['EXT_texture_avif']
    out += b'\0' * (-len(out) % 4)
    j['buffers'][0]['byteLength'] = len(out)
    head = json.dumps(j, separators=(',', ':')).encode()
    head += b' ' * (-len(head) % 4)
    with open(f, 'wb') as o:
        o.write(b'glTF' + struct.pack('<II', 2, 28 + len(head) + len(out)) + struct.pack('<I', len(head)) + b'JSON' + head)
        o.write(struct.pack('<I', len(out)) + b'BIN\0' + out)


def source(t):
    return next((e['source'] for e in t.get('extensions', {}).values() if 'source' in e), t.get('source'))


def pictures_of(f):
    """Number, name, what it is for and the picture itself, for each picture of a model."""
    b = open(f, 'rb').read()
    n = struct.unpack('<I', b[12:16])[0]
    j, use = json.loads(b[20 : 20 + n]), {}
    for m in j.get('materials', []):
        p = m.get('pbrMetallicRoughness', {})
        for kind, t in (('col', p.get('baseColorTexture')), ('arm', p.get('metallicRoughnessTexture')), ('nor', m.get('normalTexture'))):
            if t:
                use[source(j['textures'][t['index']])] = kind
    for i, m in enumerate(j.get('images', [])):
        v = j['bufferViews'][m['bufferView']]
        at = 28 + n + v.get('byteOffset', 0)
        yield i, m.get('name', ''), use.get(i), Image.open(io.BytesIO(b[at : at + v['byteLength']]))


def model(src, *files):
    """Pictures inside models, made anew from the lossless <folder>/<name of the picture>.png."""
    for f in files:
        new = {}
        for i, name, kind, today in pictures_of(f):
            if kind and today.mode == 'RGB' and os.path.exists(f'{src}/{name}.png'):
                b, tune, q = closest.find(kind, Image.open(f'{src}/{name}.png'), today)
                new[i] = b
                print(os.path.basename(f), name, today.size, tune, q, len(b) // 1000, 'kB')
        was = os.path.getsize(f)
        if new:
            swap(f, new)
        print(os.path.basename(f), was // 1000, '->', os.path.getsize(f) // 1000, 'kB')


def inside(f):
    """PNG pictures in a model become AVIF."""
    new = {}
    for i, name, _, im in pictures_of(f):
        if im.format == 'PNG':
            im, w = im.convert('RGB'), io.BytesIO()
            im.save(w, 'AVIF', quality=92, subsampling='4:4:4', speed=3)
            new[i] = w.getvalue()
            print(os.path.basename(f), name, len(new[i]) // 1000, f'kB, {off(im, Image.open(w).convert("RGB")):.1f} dB')
    if new:
        swap(f, new)


def fumes():
    """Smoke, dust, sparks and flames. How far they are see-through was kept exactly, and that was two thirds of the file."""
    for n in ('fx', 'fire'):
        src, to = f'{P}assets/fx/{n}.webp', f'{P}assets/fx/{n}.avif'
        im = Image.open(src).convert('RGBA')
        im.save(to, 'AVIF', quality=80, subsampling='4:4:4', speed=3)
        a, b = (np.asarray(i, 'f4') for i in (im, Image.open(to).convert('RGBA')))
        # as they are drawn: colour times how thick
        print(f'{n} {os.path.getsize(src) // 1000} -> {os.path.getsize(to) // 1000} kB, {off(a[..., :3] * a[..., 3:] / 255, b[..., :3] * b[..., 3:] / 255):.1f} dB, thick {off(a[..., 3], b[..., 3]):.1f} dB')


if __name__ == '__main__':
    parts = {'cover': cover, 'fumes': fumes, 'gun': lambda: inside(P + 'assets/arms/demo_ak.glb')}
    if sys.argv[1:2] in (['sets'], ['model']):
        {'sets': sets, 'model': model}[sys.argv[1]](*sys.argv[2:])
    else:
        for p in sys.argv[1:] or parts:
            parts[p]()
