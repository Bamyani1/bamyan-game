"""Smaller copies of pictures for the download. Run it again after a maker script has written one of them anew: python3 tools/pack/pictures.py [cover fumes gun small] (needs Pillow 11.3 or later).
The large ones stay in the repository: they are the source, and some places show them in full."""
import io, json, os, struct, sys
import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
P = HERE + '/../../public/'
T = P + 'assets/textures/'
# The game shrinks these to this many dots a side before it shows them (S in world/terrain.ts and world/town/textures.worker.ts)
SMALL = {
    1024: ['dry_dirt', 'gravel', 'green_grass', 'dry_grass', 'ploughed_field', 'crop_field', 'river_pebbles'],
    512: ['wood_planks'],  # not painted_shutter: the town cuts a part out of it first
}
# Reliefs keep all their colour points (4:4:4): two directions lie in red and green, and half the points would bend them
QUALITY = {'col': 83, 'nor': 80, 'arm': 80}


def off(a, b):
    d = (np.asarray(a, 'f4') - np.asarray(b, 'f4')) ** 2
    return 10 * np.log10(65025 / max(d.mean(), 1e-9))


def small():
    os.makedirs(T + 'small', exist_ok=True)
    for side, names in SMALL.items():
        for n in names:
            for k, q in QUALITY.items():
                src, to = f'{T}{n}_{k}.webp', f'{T}small/{n}_{k}.avif'
                im = Image.open(src).convert('RGB')
                if im.width == side:
                    continue  # small enough: the game takes the file as it is
                im = im.resize((side, side), Image.LANCZOS)
                im.save(to, 'AVIF', quality=q, subsampling='4:4:4', speed=3)
                print(f'{n}_{k} {os.path.getsize(src) // 1000} -> {os.path.getsize(to) // 1000} kB, {off(im, Image.open(to).convert("RGB")):.1f} dB')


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
    parts = {'cover': cover, 'fumes': fumes, 'gun': lambda: inside(P + 'assets/arms/demo_ak.glb'), 'small': small}
    for p in sys.argv[1:] or parts:
        parts[p]()
