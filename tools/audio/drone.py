"""The surveillance drone's own sounds, cut from a CC0 recording of The Designer's Choice (Nicholas A. Judy): a small
two-stroke engine running steadily, close for drone_near, turned lower and dulled as from far off for drone_far.
(The electric winch is the game's own audio/winch.m4a.) python3 tools/audio/drone.py"""
import json, os, subprocess, tempfile, urllib.parse
import numpy as np
from scipy.signal import resample_poly
import dsp
from dsp import SR, FF, ROOT, n, filt, loopfilt, level

FOLDER = '20_drone'
dsp.OUT = f'{ROOT}/public/assets/sangar/{FOLDER}'; dsp.WORK = f'{tempfile.gettempdir()}/bamyan_drone'; os.makedirs(dsp.WORK, exist_ok=True); os.makedirs(dsp.OUT, exist_ok=True)
LIB = 'Designers-Choice-Collection-'
CAT, NAME = 'Machines', 'MACHINES/GARDEN/MACHGrdn-Samsung Galaxy Smartphone, CU_Weed Eater, Start, Run, Stop_Nicholas Judy_TDC.wav'


def src():
    f = f'{dsp.WORK}/engine.wav'
    if not os.path.exists(f): subprocess.run(['curl', '-sfL', '-m', '170', '-o', f, f'https://archive.org/download/{LIB}{CAT}/{urllib.parse.quote(NAME)}'], check=True)
    return np.frombuffer(subprocess.run([FF, '-v', 'error', '-i', f, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout, '<f4').astype(float)


def seam(x, a, b, over=.5):
    """A loop of about b - a seconds: the end is moved until the engine is in step with the beginning, then runs over into it."""
    i, k, w = n(a), n(over), n(.06); ref = x[i:i + w]
    j = max(range(n(b) - n(.04), n(b) + n(.04)), key=lambda j: np.dot(ref, x[j:j + w]) / np.linalg.norm(x[j:j + w]))
    y = x[i:j].copy(); r = np.linspace(0, 1, k); y[:k] = y[:k] * r + x[j:j + k] * (1 - r); return y


def steady(y, win=.25):
    """Takes out the slow swelling of the hand throttle and the moving telephone."""
    k = n(win); p = np.concatenate([y[-k:], y, y[:k]]) ** 2; e = np.sqrt(np.convolve(p, np.ones(k) / k, 'same'))[k:-k]; return y * (np.median(e) / e) ** .8


x = src()
# close: the engine with its rasp
dsp.save('drone_near', level(steady(seam(filt(x, 'high', 80, 2), 92.0, 98.5)), -20), loop=True)
# far: the same engine, a little lower in pitch, the air has taken the top off and only the drone of it is left
low = resample_poly(filt(x[n(99):n(108)], 'high', 90, 2), 6, 5)
dsp.save('drone_far', level(loopfilt(steady(seam(low, .5, 7.5)), 'low', 900, 3), -24), loop=True)

json.dump({k: dsp.INDEX[k] for k in ('drone_far', 'drone_near')}, open(f'{ROOT}/src/game/sangar/missions/{FOLDER}/sounds.json', 'w'), indent=1)
credit = lambda w, **kw: dict(what=w, **kw)
SOUND = {'title': f"The Designer's Choice UCS Collection, {CAT}: {os.path.basename(NAME)[:-4]}", 'author': "Nicholas A. Judy, The Designer's Choice", 'link': f'https://archive.org/details/{LIB}{CAT}', 'licence': 'CC0 1.0'}
MODEL = {'title': 'Low-Poly UAV', 'author': 'Konstantinos.Simantiras (Sketchfab)', 'link': 'https://sketchfab.com/3d-models/9d1c8f03c156419790c1ed803e4ef34e',
         'copied from': 'Objaverse, https://huggingface.co/datasets/allenai/objaverse', 'licence': 'CC BY 4.0', 'licence link': 'https://creativecommons.org/licenses/by/4.0/',
         'changes': 'brought to size; missiles, their pylons and the nose probe taken off; wings cut off at the roots and the propeller made a part of its own; three wheels on legs added; plain grey colours', 'retrieved': '2027-01-02'}
json.dump([credit(f'sangar/{FOLDER}/drone.glb', **MODEL)] + [credit(f'sangar/{FOLDER}/{w}.m4a', **SOUND, changes='cut, filtered, looped, loudness matched' + (', pitch lowered' if w == 'drone_far' else '') + ' (tools/audio/drone.py)') for w in ('drone_far', 'drone_near')],
          open(f'{ROOT}/docs/credits/sangar_drone.json', 'w'), indent=1)
