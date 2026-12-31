"""Smaller copies of pictures for the download. Run it again after a maker script has written one of them anew: python3 tools/pack/pictures.py [cover fumes gun], or for ground and walls: pictures.py sets <folder of lossless pictures> [find] [names] (needs Pillow 13).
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
    for n in ('splat_a', 'splat_b'):
        im = Image.open(f'{P}data/{n}.png').convert('RGB')
        im.save(f'{P}data/{n}.webp', 'WEBP', lossless=True, quality=100, method=6, exact=True)
        assert (np.asarray(Image.open(f'{P}data/{n}.webp').convert('RGB')) == np.asarray(im)).all()
        print(n, os.path.getsize(f'{P}data/{n}.png') // 1000, '->', os.path.getsize(f'{P}data/{n}.webp') // 1000, 'kB')


def inside(f):
    """PNG pictures in a model become AVIF."""
    b = open(f, 'rb').read()
    n = struct.unpack('<I', b[12:16])[0]
    j, data = json.loads(b[20 : 20 + n]), b[28 + n :]
    png = {i for i, m in enumerate(j['images']) if m['mimeType'] == 'image/png'}
    if not png:
        return
    of = {j['images'][i]['bufferView']: i for i in png}
    out = bytearray()
    for k, v in enumerate(j['bufferViews']):
        raw = data[v.get('byteOffset', 0) :][: v['byteLength']]
        if k in of:
            im, w = Image.open(io.BytesIO(raw)).convert('RGB'), io.BytesIO()
            im.save(w, 'AVIF', quality=92, subsampling='4:4:4', speed=3)
            print(os.path.basename(f), len(raw) // 1000, '->', len(w.getvalue()) // 1000, f'kB, {off(im, Image.open(w).convert("RGB")):.1f} dB')
            raw = w.getvalue()
            j['images'][of[k]]['mimeType'] = 'image/avif'
        out += b'\0' * (-len(out) % 4)
        v.update(byteOffset=len(out), byteLength=len(raw))
        out += raw
    for t in j['textures']:
        if t.get('source') in png:
            t['extensions'] = {'EXT_texture_avif': {'source': t.pop('source')}}
    for k in ('extensionsUsed', 'extensionsRequired'):
        j[k] = [*j.get(k, []), 'EXT_texture_avif']
    out += b'\0' * (-len(out) % 4)
    j['buffers'] = [{'byteLength': len(out)}]
    head = json.dumps(j, separators=(',', ':')).encode()
    head += b' ' * (-len(head) % 4)
    with open(f, 'wb') as o:
        o.write(b'glTF' + struct.pack('<II', 2, 28 + len(head) + len(out)) + struct.pack('<I', len(head)) + b'JSON' + head)
        o.write(struct.pack('<I', len(out)) + b'BIN\0' + out)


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
    if sys.argv[1:2] == ['sets']:
        sets(*sys.argv[2:])
    else:
        for p in sys.argv[1:] or parts:
            parts[p]()
