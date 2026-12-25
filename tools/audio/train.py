"""Sounds of the train (game/sangar/pieces/train_sound.ts) from two free libraries on archive.org.
python3 -I tools/audio/train.py <folder with the wav files>   needs numpy and ffmpeg; writes public/assets/sangar/train/*.m4a and prints the list for train_sound.ts"""
import json, os, shutil, subprocess, sys
import numpy as np
SR, PAD, SRC = 44100, 0.1, sys.argv[1]; ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../..')); OUT = ROOT + '/public/assets/sangar/train'; FF = shutil.which('ffmpeg')
RED, SSE = 'https://archive.org/details/Red_Library_Trains', 'https://archive.org/details/SSE_Library_TRAINS'
FILES = dict(steady='R29-12-Large_Constant_Train_Moving_By', inside='R20-47-Interior_of_Moving_Train', couple='R20-33-Train_Cars_Coupling', bump='TRNMech_Freight_train_car_bumps_&_couples_steam_CS_USC', click='TRNClak_Train_wheels_clicking__isolated_sweetener_CS_USC', brake='TRNBrake_Train_wheels_stopping_hard_rusty_squeaks_CS_USC')
used, index = {}, {}


def cut(k, at, sec, name, flt=''):
    used.setdefault(name, set()).add(k); raw = subprocess.run([FF, '-v', 'error', '-i', f'{SRC}/{FILES[k]}.wav', '-af', (flt + ',' if flt else '') + f'atrim={at}:{at + sec}', '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    return np.frombuffer(raw, '<f4').astype(float)[:int(sec * SR)]


def shape(x, a=0.003, b=0.08):
    x = x.copy(); i, j = int(a * SR), int(b * SR); x[:i] *= np.linspace(0, 1, i); x[-j:] *= np.linspace(1, 0, j) ** 1.6; return x


def loud(x, rms=None, peak=None): return x * (10 ** (rms / 20) / np.sqrt((x ** 2).mean()) if rms is not None else 10 ** (peak / 20) / np.abs(x).max())


def save(name, x, **meta):
    os.makedirs(OUT, exist_ok=True); x = np.clip(x, -0.97, 0.97).astype('<f4'); subprocess.run([FF, '-y', '-v', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-c:a', 'aac', '-b:a', '64k', '-map_metadata', '-1', '-movflags', '+faststart', '-f', 'ipod', f'{OUT}/{name}.m4a'], input=x.tobytes(), check=True); index[name] = meta


def loop(name, x, over=1.5, rms=-20):
    """The end fades into the beginning, then a little of both ends is put around it."""
    k = int(over * SR); L = len(x) - k; y = x[:L].copy(); w = np.linspace(0, 1, k); y[:k] = y[:k] * np.sqrt(w) + x[L:] * np.sqrt(1 - w); y = loud(y, rms=rms); p = int(PAD * SR); save(name, y[np.arange(-p, L + p) % L], loop=[PAD, round(L / SR, 5)])


def takes(name, l, peak=-3):
    slot = max(len(x) for x in l) / SR + 0.05; s = int(slot * SR); y = np.zeros(s * len(l))
    for i, x in enumerate(l): y[i * s:i * s + len(x)] = loud(x, peak=peak)
    save(name, y, slot=round(s / SR, 5), takes=len(l))


loop('train_roll', cut('steady', 5, 15.5, 'train_roll', 'highpass=f=45'))
loop('train_inside', cut('inside', 5, 15.5, 'train_inside', 'highpass=f=35'))
loop('train_squeal', cut('brake', 0.6, 3.1, 'train_squeal', 'highpass=f=500'), 0.5)
takes('train_click', [shape(cut('click', a, s, 'train_click', 'highpass=f=70')) for a, s in ((0.045, 0.27), (0.345, 0.3), (0.695, 0.25), (1.12, 0.4))])
takes('train_clank', [shape(cut(k, a, s, 'train_clank', 'highpass=f=40'), b=s * 0.6) for k, a, s in (('couple', 1.93, 0.95), ('couple', 1.29, 0.6), ('couple', 2.21, 0.9), ('bump', 1.85, 1.2))])
a, b = shape(cut('couple', 2.41, 0.6, 'train_hook'), b=0.4), shape(cut('couple', 1.95, 0.8, 'train_hook', 'highpass=f=60'), b=0.6); y = np.zeros(int(1.1 * SR)); y[:len(a)] += a * 0.7; y[int(0.2 * SR):int(0.2 * SR) + len(b)] += b; takes('train_hook', [y])
takes('train_tight', [shape(cut('couple', a, 0.22, 'train_tight', 'lowpass=f=1400,highpass=f=90'), b=0.16) for a in (1.3, 1.38)], -8)
takes('train_rung', [shape(cut('click', a, 0.12, 'train_rung', 'highpass=f=420,lowpass=f=5000'), b=0.09) for a in (0.05, 0.36, 0.71, 1.15)], -9)
one = [shape(cut('click', a, 0.05, 'train_ratchet', 'highpass=f=900'), b=0.04) for a in (0.06, 0.37, 0.72, 0.99, 1.15, 0.42)]; y = np.zeros(int(1.0 * SR))
for i, x in enumerate(one): j = int(i * 0.135 * SR); y[j:j + len(x)] += loud(x, peak=-6 - i % 2 * 3)
takes('train_ratchet', [y], -8)
json.dump([dict(what=f'sangar/train/{n}.m4a', title=FILES[k].replace('_', ' '), author='USC Cinema and/or the Sunset Editorial Collection', link=RED if FILES[k][0] == 'R' else SSE, licence='CC0 1.0', changes='cut, filtered, looped or put behind each other, loudness matched') for n, ks in used.items() for k in sorted(ks)] + [dict(what='sangar/train/engine.glb', title='060 DA Diesel Locomotive', author='aocrisan', link='https://sketchfab.com/3d-models/7ec2fb3bf0664da5979a55a86f5cdbc5', licence='CC BY 4.0', changes='fewer triangles, scaled, name of the railway and flag colours painted over, recompressed')], open(ROOT + '/docs/credits/sangar_train.json', 'w'), indent=1)
print(json.dumps(index)); print({f: os.path.getsize(f'{OUT}/{f}') // 1024 for f in sorted(os.listdir(OUT))})
