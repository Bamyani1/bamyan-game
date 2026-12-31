"""Smaller copies of pictures for the download. Run it again after a maker script has written one of them anew: python3 tools/pack/pictures.py [cover fumes gun], or for ground and walls: pictures.py sets <folder of lossless pictures> [find] [names], for models: pictures.py model <folder of lossless pictures> <model.glb> ..., for the pictures of models whose originals are gone: pictures.py edges <model.glb> ... (needs Pillow 13, scipy).
What is made here from a file of the repository keeps that file beside it, it is the source."""
import io, json, os, struct, subprocess, sys, tempfile
from concurrent.futures import ProcessPoolExecutor
import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import binary_dilation, binary_erosion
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
            b = closest.even(im, tune, q) if n.endswith('_col') else closest.pack(im, tune, q)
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
    """Puts new pictures (AVIF or WebP) into a model: {number of the picture: bytes}."""
    form = lambda raw: 'avif' if raw[4:12] == b'ftypavif' else 'webp'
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
            j['images'][of[k]]['mimeType'] = 'image/' + form(raw)
        out += b'\0' * (-len(out) % 4)
        at.update(byteOffset=len(out), byteLength=len(raw))
        out += raw
    for t in j['textures']:
        i = source(t)
        if i in new:
            t.pop('source', None)
            t['extensions'] = {'EXT_texture_' + form(new[i]): {'source': i}}
    forms = ('EXT_texture_webp', 'EXT_texture_avif')
    for k in ('extensionsUsed', 'extensionsRequired'):
        j[k] = [e for e in j.get(k, []) if e not in forms] + [e for e in forms if any(e in t.get('extensions', {}) for t in j['textures'])]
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
        raw = b[at : at + v['byteLength']]
        im = Image.open(io.BytesIO(raw))
        im.raw = raw
        yield i, m.get('name', ''), use.get(i), im


def worn(files):
    """Which dots of its pictures each model shows, by used.mjs: {model: {number: mask}}."""
    out = {}
    with tempfile.TemporaryDirectory() as d:
        subprocess.run(['node', f'{HERE}/used.mjs', d, *files], check=True)
        for n, f in enumerate(files):
            out[f] = {}
            for i, _, _, im in pictures_of(f):
                corners = f'{d}/{n}.{i}.uv'
                if os.path.exists(corners):
                    out[f][i] = mask(np.fromfile(corners, '<f4').reshape(-1, 3, 2), *im.size)
    return out


def mask(uv, w, h):
    im = Image.new('L', (w, h))
    d = ImageDraw.Draw(im)
    uv = uv - np.floor(uv.min(1, keepdims=True) + 1e-4)
    if uv.max() > 1.01:
        return np.ones((h, w), bool)  # laid out more than once
    for t in (uv * (w, h)).tolist():
        d.polygon([tuple(p) for p in t], fill=1)
    return np.asarray(im) > 0


def soft(im, m):
    """Unused parts drawn softly on from the used ones, which keep a rim."""
    m = binary_dilation(m, iterations=max(2, im.width // 512))
    return Image.fromarray((closest.fill(closest.arr(im), m) + 0.5).clip(0, 255).astype('u1'))


def model(src, *files):
    """Pictures inside models, made anew from the lossless <folder>/<name of the picture>.png."""
    shown = worn(files)
    for f in files:
        new = {}
        for i, name, kind, today in pictures_of(f):
            if kind and today.mode == 'RGB' and os.path.exists(f'{src}/{name}.png'):
                m = shown[f].get(i, np.ones(today.size[::-1], bool))
                b, tune, q = closest.find(kind, soft(Image.open(f'{src}/{name}.png').convert('RGB'), m), today, binary_erosion(m))
                print(os.path.basename(f), name, today.size, tune, q, len(today.raw) // 1000, '->', len(b) // 1000, 'kB')
                if len(b) < len(today.raw):
                    new[i] = b
        change(f, new)


def change(f, new):
    was = os.path.getsize(f)
    if new:
        swap(f, new)
    print(os.path.basename(f), was // 1000, '->', os.path.getsize(f) // 1000, 'kB')


def one(job):
    raw, kind, m = job
    today = Image.open(io.BytesIO(raw)).convert('RGB')
    return closest.again(kind, today, m, soft(today, m))


def edges(*files):
    """Pictures of models whose originals are gone, with soft unused parts. A picture that several models hold stays the same in all of them, so name them all."""
    shown, held, jobs = worn(files), {}, {}
    for f in files:
        for i, _, kind, im in pictures_of(f):
            if kind and im.format == 'WEBP' and im.mode == 'RGB':
                raw = im.raw
                held.setdefault(raw, []).append((f, i))
                m = shown[f].get(i, np.ones(im.size[::-1], bool))
                jobs[raw] = (raw, kind, m | jobs[raw][2] if raw in jobs else m)
    raws = [r for r in sorted(jobs, key=len, reverse=True) if len(r) > 6000 and jobs[r][2].mean() < 0.97]
    new = {}
    with ProcessPoolExecutor(4) as p:
        for raw, b in zip(raws, p.map(one, [jobs[r] for r in raws])):
            if b and len(b[0]) < 0.9 * len(raw):
                print(len(raw) // 1000, '->', len(b[0]) // 1000, 'kB', *b[1:], *(f'{os.path.basename(f)}#{i}' for f, i in held[raw][:4]), flush=True)
                for f, i in held[raw]:
                    new.setdefault(f, {})[i] = b[0]
    for f, n in new.items():
        change(f, n)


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
    if sys.argv[1:2] in (['sets'], ['model'], ['edges']):
        {'sets': sets, 'model': model, 'edges': edges}[sys.argv[1]](*sys.argv[2:])
    else:
        for p in sys.argv[1:] or parts:
            parts[p]()
