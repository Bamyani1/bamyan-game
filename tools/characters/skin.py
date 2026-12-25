"""The skin of a painted head in the tone of the other heads, without its stains; beard, hair and cap stay.
python3 -I tools/characters/skin.py public/assets/characters/h_wool.glb public/assets/characters/h_wool_lod1.glb"""
import io, json, struct, sys
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter as blur
TONE = (168, 120, 91)

def level(im):
    a = np.asarray(im.convert('RGB')).astype(np.float32) + 1; k = a.shape[0] / 1024; h = int(745 * k); f = a[:h]; y, x = np.mgrid[:h, :a.shape[1]] / k
    # dark stains between cap and beard, not the brows, eyes and nose
    face = (((x - 514) / 182) ** 2 + ((y - 268) / 102) ** 2 < 1) & (y > 194 + 0.38 * np.abs(x - 512)) & ~((np.abs(np.abs(x - 512) - 72) < 58) & (y > 236) & (y < 312)) & ~((np.abs(x - 512) < 62) & (y > 300)); m = lambda q, s: np.stack([blur(f[..., c] * q, s * k) for c in range(3)], 2) / (blur(q.astype(np.float32), s * k)[..., None] + 1e-3)
    low = m(np.ones_like(face), 2.5); clean = m(face & (low.mean(2) > 97), 22); s = (np.clip((1.02 - low.mean(2) / (clean.mean(2) + 1)) / 0.1, 0, 1) * blur(face.astype(np.float32), 3 * k))[..., None]; f = f * (1 - s) + f / (low + 1) * clean * s
    L = f.mean(2); skin = ((f[..., 0] > 1.28 * f[..., 2]) & (f[..., 0] > 1.12 * f[..., 1]) & (L > 62)).astype(np.float32); skin = (blur(skin, 3 * k) > 0.72).astype(np.float32); log = np.log(f)
    near = lambda s: np.stack([blur(log[..., c] * skin, s * k) for c in range(3)], 2) / (blur(skin, s * k)[..., None] + 1e-3)
    base, wide = near(11), near(70); shade = (base - wide).mean(2, keepdims=True) * 0.55  # nose, eye sockets and jaw keep their shade
    gain = np.log(np.array(TONE, np.float32)) + np.clip(shade, -0.35, 0.2) - base; w = (np.clip((L - 34) / 40, 0, 1) * np.clip(blur(skin, 5 * k) * 1.8, 0, 1))[..., None]
    a[:h] = f * np.exp(np.clip(gain, -0.3, 0.75) * w); return Image.fromarray(np.clip(a - 1, 0, 255).round().astype(np.uint8))

for p in sys.argv[1:]:
    b = open(p, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + n]); data = b[28 + n:]
    views = [v.get('extensions', {}).get('EXT_meshopt_compression', v) for v in j['bufferViews']]; parts = [data[v.get('byteOffset', 0):v.get('byteOffset', 0) + v['byteLength']] for v in views]
    for i in j['images']:
        if i.get('name', '').startswith('head_c'): o = io.BytesIO(); level(Image.open(io.BytesIO(parts[i['bufferView']]))).save(o, 'WEBP', quality=84, method=6); parts[i['bufferView']] = o.getvalue()
    out = b''
    for v, d in zip(views, parts): out += b'\0' * (-len(out) % 4); v['byteOffset'], v['byteLength'] = len(out), len(d); out += d
    out += b'\0' * (-len(out) % 4); j['buffers'][0]['byteLength'] = len(out); t = json.dumps(j, separators=(',', ':')).encode(); t += b' ' * (-len(t) % 4)
    open(p, 'wb').write(struct.pack('<4sII', b'glTF', 2, 28 + len(t) + len(out)) + struct.pack('<I4s', len(t), b'JSON') + t + struct.pack('<I4s', len(out), b'BIN\0') + out); print(p, len(b), '->', 28 + len(t) + len(out))
