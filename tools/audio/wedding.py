"""The fireworks over the wedding hall, cut from CC0 film recordings. python3 tools/audio/wedding.py"""
import json, os, subprocess, tempfile, urllib.parse
import numpy as np
import dsp
from dsp import SR, FF, ROOT, n, fade, filt, level

dsp.OUT = f'{ROOT}/public/assets/sangar/19_wedding'; dsp.WORK = f'{tempfile.gettempdir()}/bamyan_wedding'; os.makedirs(dsp.WORK, exist_ok=True); os.makedirs(dsp.OUT, exist_ok=True)
LIB = 'SSE_Library_FIREWORKS'
SRC = {'rocket': 'COMMERCIAL/FRWKComr_Fireworks rocket launching_CS_USC.wav', 'big': 'COMMERCIAL/FRWKComr_Large fireworks with exploding rockets_CS_USC.wav', 'many': 'COMMERCIAL/FRWKComr_Many fireworks rockets whiz by_CS_USC.wav'}


def src(k):
    f = f'{dsp.WORK}/{k}.wav'
    if not os.path.exists(f): subprocess.run(['curl', '-sfL', '-m', '110', '-o', f, f'https://archive.org/download/{LIB}/{urllib.parse.quote(SRC[k])}'], check=True)
    return np.frombuffer(subprocess.run([FF, '-v', 'error', '-i', f, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout, '<f4').astype(float)


def takes(x, cuts, slot, lvl, out=.25):
    """Several cuts of one recording in one file, each at the head of its slot and equally loud."""
    o = []
    for a, b in cuts: y = level(fade(x[n(a):n(b)], .004, out), lvl); o.append(np.concatenate([y, np.zeros(max(0, n(slot) - len(y)))])[:n(slot)])
    return np.concatenate(o)


rocket, big, many = (filt(src(k), 'high', 45, 2) for k in ('rocket', 'big', 'many'))
dsp.save('w19_burst', takes(big, ((3.1, 4.5), (4.5, 6.3), (7.4, 8.72), (8.72, 10.4)), 1.9, -15, .35), slot=1.9, takes=4)
dsp.save('w19_rise', np.concatenate([takes(rocket, ((0, 1.9),), 2, -24, .5), takes(many, ((.35, 2.3), (15.35, 17.3)), 2, -24, .5)]), slot=2, takes=3)
USED = (('w19_burst', 'big'), ('w19_rise', 'rocket'), ('w19_rise', 'many'))
json.dump([{'what': f'sangar/19_wedding/{w}.m4a', 'title': f'{LIB.replace("_", " ")}: {os.path.basename(SRC[k])[:-4]}', 'author': 'USC School of Cinematic Arts, Sunset Editorial collection', 'link': f'https://archive.org/details/{LIB}', 'licence': 'CC0 1.0'} for w, k in USED], open(f'{ROOT}/docs/credits/sangar_wedding.json', 'w'), indent=1)
